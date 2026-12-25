"""Evaluasi keandalan offline. Model yang dilatih di sini hanya hidup di memori: artefak produksi tidak ditulis.

Pemakaian:
  python evaluate_reliability.py --data data/uci --out ../docs/ml-reliability/evaluation.json --svg ../docs/ml-reliability/reliability-diagram.svg

Skor yang diukur kalibrasinya adalah p_degraded = 1 - P(tingkat sehat) per komponen, bukan skor diagnosis gabungan.
Tidak ada kalibrator atau penskalaan yang dilatih untuk Random Forest; ambang Isolation Forest dipilih ulang di tiap fold.
"""
import argparse
import hashlib
import json
from pathlib import Path

import numpy as np
from sklearn.metrics import confusion_matrix, f1_score
from sklearn.model_selection import GroupKFold, train_test_split

from data import SENSORS
from train import COMPONENTS, SEED, dataset_source, fit_anomaly, load_uci, new_forest

MULTI_THRESHOLD = 0.8   # harus sama dengan multipleFaults di backend/src/agent/decision.policy.ts
GROUP_FOLDS = 5


def not_evaluable(reason):
    return {"status": "NOT_EVALUABLE", "reason": reason}


def ratio(hit, n, reason):
    return round(float(hit / n), 4) if n else not_evaluable(reason)


def calibration(y, p):
    """Brier dan ECE (10 desil) untuk hasil biner terdegradasi/sehat."""
    y, p = np.asarray(y, dtype=float), np.asarray(p, dtype=float)
    if (y.ndim != 1 or not y.size or y.shape != p.shape or not np.isin(y, [0, 1]).all()
            or not np.isfinite(p).all() or (p < 0).any() or (p > 1).any()):
        raise ValueError("Expected paired binary outcomes and probabilities in [0,1]")
    if np.unique(y).size < 2:
        return not_evaluable("data uji hanya berisi satu hasil (semua sehat atau semua terdegradasi)")
    ids = np.minimum((p * 10).astype(int), 9)
    bins, ece = [], 0.
    for i in np.unique(ids):
        mask = ids == i
        observed, score = float(y[mask].mean()), float(p[mask].mean())
        bins.append({"decile": int(i), "n": int(mask.sum()), "observed": round(observed, 4), "mean_score": round(score, 4)})
        ece += float(mask.mean()) * abs(observed - score)
    return {"brier": round(float(np.mean((p - y) ** 2)), 4), "ece": round(ece, 4), "bins": bins}


def condition_groups(Y):
    """Satu kelompok = satu kombinasi tingkat keempat komponen."""
    return Y[list(COMPONENTS)].astype(str).agg("/".join, axis=1).to_numpy()


def splits(Y):
    n = len(Y)
    strat = Y["cooler"].astype(str) + "_" + Y["pump"].astype(str)
    cut = int(n * 0.75)
    return {
        "random_stratified_75_25": [tuple(train_test_split(np.arange(n), test_size=0.25, random_state=SEED, stratify=strat))],
        "chronological_75_25": [(np.arange(cut), np.arange(cut, n))],
        "group_by_condition": list(GroupKFold(GROUP_FOLDS).split(np.arange(n), groups=condition_groups(Y))),
    }


def component_report(spec, truth, pred, p, unseen):
    levels = list(spec["levels"])
    cm = confusion_matrix(truth, pred, labels=levels)
    support, predicted = cm.sum(axis=1), cm.sum(axis=0)
    missing = [lv for lv, n in zip(levels, support) if not n]
    absent = f"tingkat {missing} tidak ada di data uji"
    recall = [ratio(hit, n, "tingkat ini tidak ada di data uji") for hit, n in zip(cm.diagonal(), support)]
    bad, called = truth != levels[0], pred != levels[0]
    return {
        "levels": levels, "n_test_per_level": support.tolist(), "levels_missing_in_training": unseen,
        "confusion_matrix": cm.tolist(), "accuracy": round(float((pred == truth).mean()), 4),
        "balanced_accuracy": not_evaluable(absent) if missing else round(float((cm.diagonal() / support).mean()), 4),
        "macro_f1": not_evaluable(absent) if missing else round(float(f1_score(truth, pred, labels=levels, average="macro")), 4),
        "precision": [ratio(hit, n, "tingkat ini tidak pernah diprediksi") for hit, n in zip(cm.diagonal(), predicted)],
        "recall": recall,
        "false_alarm_rate": ratio((called & ~bad).sum(), (~bad).sum(), "tidak ada siklus sehat di data uji"),
        "fault_detection_rate": ratio((called & bad).sum(), bad.sum(), "tidak ada siklus terdegradasi di data uji"),
        "calibration": not_evaluable("skor tidak tersedia: tingkat sehat atau terdegradasi tidak ada di data latih")
        if np.isnan(p).any() else calibration(bad, p),
    }


def multiple_fault_report(truth, score):
    """Matriks aturan operasional: minimal dua komponen dengan p_degraded (4 desimal, seperti /predict) >= 0,8."""
    if np.isnan(score).any():
        return not_evaluable("skor tidak tersedia untuk semua komponen")
    actual, flagged = truth.sum(axis=0) >= 2, (np.round(score, 4) >= MULTI_THRESHOLD).sum(axis=0) >= 2
    (_, false), (missed, hit) = confusion_matrix(actual, flagged, labels=[False, True]).tolist()
    return {"threshold": MULTI_THRESHOLD, "n_not_multiple": int((~actual).sum()), "n_multiple": int(actual.sum()),
            "false_alarms": false, "missed": missed, "detected": hit,
            "false_alarm_rate": ratio(false, (~actual).sum(), "tidak ada siklus tanpa gangguan majemuk di data uji"),
            "detection_rate": ratio(hit, actual.sum(), "tidak ada siklus gangguan majemuk di data uji")}


def evaluate_split(X, Y, folds):
    test = np.concatenate([b for _, b in folds])
    out = {"folds": [{"n_train": len(a), "n_test": len(b)} for a, b in folds], "n_test": len(test), "components": {}}
    truth, scores = [], []
    for name, spec in COMPONENTS.items():
        y, healthy = Y[name].to_numpy(), spec["levels"][0]
        if not np.isin(y, spec["levels"]).all():
            raise ValueError(f"Unknown class for {name}")
        pred, p, unseen = [], [], set()
        for a, b in folds:
            rf = new_forest().fit(X.iloc[a], y[a])
            pred.append(rf.predict(X.iloc[b]))
            classes = rf.classes_.tolist()
            unseen |= set(spec["levels"]) - set(classes)
            usable = healthy in classes and len(classes) > 1
            p.append(1 - rf.predict_proba(X.iloc[b])[:, classes.index(healthy)] if usable else np.full(len(b), np.nan))
        p = np.clip(np.concatenate(p), 0, 1)
        out["components"][name] = component_report(spec, y[test], np.concatenate(pred), p, sorted(unseen))
        truth.append(y[test] != healthy)
        scores.append(p)
    out["multiple_faults"] = multiple_fault_report(np.array(truth), np.array(scores))
    return out


def evaluate(X, Y):
    if len(X) != len(Y):
        raise ValueError("Need aligned cycles")
    plan = splits(Y)
    out = {"n_cycles": len(X), "splits": {name: evaluate_split(X, Y, folds) for name, folds in plan.items()}}
    groups = condition_groups(Y)
    grouped = out["splits"]["group_by_condition"]
    grouped["group_method"] = "/".join(COMPONENTS)
    grouped["group_sizes"] = {str(k): int(n) for k, n in zip(*np.unique(groups, return_counts=True))}
    for row, (_, b) in zip(grouped["folds"], plan["group_by_condition"]):
        row["n_groups_test"] = len(np.unique(groups[b]))
    return out


def anomaly_report(X, Y):
    report = fit_anomaly(X, Y)[2]
    if report["false_alarm_rate_unseen_session"] is None:
        report["false_alarm_rate_unseen_session"] = not_evaluable("tidak ada kelompok sehat yang cukup untuk diuji terpisah")
    return report


def dataset_hash(folder):
    digest = hashlib.sha256()
    for name in [*SENSORS, "profile"]:
        digest.update((Path(folder) / f"{name}.txt").read_bytes())
    return digest.hexdigest()


SPLIT_STYLE = {"random_stratified_75_25": ("Acak 75/25", "#257de0"), "chronological_75_25": ("Kronologis 75/25", "#f47230"),
               "group_by_condition": ("Per kondisi eksperimen", "#00b894")}


def reliability_svg(report):
    """Diagram keandalan: satu panel per komponen, satu garis per pembagian data."""
    size, gap, top, left = 200, 60, 96, 62
    width, height = left + 4 * size + 3 * gap + 24, top + size + 84
    text = lambda x, y, s, extra="": f'<text x="{x:.1f}" y="{y:.1f}" {extra}>{s}</text>'
    out = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {height}" width="{width}" height="{height}" role="img" '
           'aria-label="Diagram keandalan skor degradasi per komponen" font-family="system-ui, sans-serif" font-size="12" fill="#666666">',
           f'<rect width="{width}" height="{height}" fill="#ffffff"/>',
           text(left, 26, "Skor degradasi dibanding kenyataan, dataset UCI", 'font-size="16" font-weight="600" fill="#191919"')]
    x = left
    for label, color in SPLIT_STYLE.values():
        out += [f'<path d="M{x} 50h18" stroke="{color}" stroke-width="2"/><circle cx="{x + 9}" cy="50" r="4" fill="{color}"/>', text(x + 26, 54, label)]
        x += 46 + 7 * len(label)
    out += [f'<path d="M{x} 50h18" stroke="#8a8a8a" stroke-dasharray="4 3"/>', text(x + 26, 54, "Kalibrasi sempurna"),
            f'<circle cx="{x + 170}" cy="50" r="4" fill="#ffffff" stroke="#666666" stroke-width="2"/>', text(x + 182, 54, "Kurang dari 20 siklus")]
    for i, (name, spec) in enumerate(COMPONENTS.items()):
        x0, y0 = left + i * (size + gap), top + size
        out.append(text(x0, top - 12, spec["name"], 'font-size="13" font-weight="600" fill="#191919"'))
        for t in (0, .5, 1):
            out += [f'<path d="M{x0} {y0 - t * size}h{size}" stroke="#e6e6e6"/>', text(x0 - 8, y0 - t * size + 4, f"{t:.0%}", 'text-anchor="end"'),
                    text(x0 + t * size, y0 + 18, f"{t:.0%}", 'text-anchor="middle"')]
        out.append(f'<path d="M{x0} {y0}L{x0 + size} {top}" stroke="#8a8a8a" stroke-dasharray="4 3"/>')
        empty = []
        for split, (label, color) in SPLIT_STYLE.items():
            cal = report["splits"][split]["components"][name]["calibration"]
            if "bins" not in cal:
                empty.append(label)
                continue
            points = [(x0 + b["mean_score"] * size, y0 - b["observed"] * size, b["n"]) for b in cal["bins"]]
            out.append(f'<path d="M{"L".join(f"{a:.1f} {b:.1f}" for a, b, _ in points)}" fill="none" stroke="{color}" stroke-width="2"/>')
            out += [f'<circle cx="{a:.1f}" cy="{b:.1f}" r="4" fill="{color if n >= 20 else "#ffffff"}" stroke="{color if n < 20 else "#ffffff"}" stroke-width="2"/>'
                    for a, b, n in points]
        out.append(text(x0 + size / 2, y0 + 38, "Skor rata-rata", 'text-anchor="middle"'))
        if empty:
            out.append(text(x0, y0 + 62, f"{', '.join(empty)}: NOT_EVALUABLE", 'font-size="11"'))
    out.append(text(0, 0, "Benar terdegradasi", f'text-anchor="middle" transform="translate(16 {top + size / 2}) rotate(-90)"'))
    return "\n".join([*out, "</svg>", ""])


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--data", required=True, type=Path)
    parser.add_argument("--out", type=Path)
    parser.add_argument("--svg", type=Path)
    args = parser.parse_args()
    X, Y = load_uci(args.data)
    result = {"source": dataset_source(args.data), "dataset_sha256": dataset_hash(args.data), **evaluate(X, Y), "anomaly": anomaly_report(X, Y)}
    text = json.dumps(result, indent=1, allow_nan=False)
    if args.svg:
        args.svg.write_text(reliability_svg(result), encoding="utf-8", newline="\n")
    if args.out:
        args.out.write_text(text + "\n", encoding="utf-8", newline="\n")
    else:
        print(text)
