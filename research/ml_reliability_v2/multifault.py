"""Bagian 1, 3, 7: reproduksi baseline, 396 siklus majemuk satu per satu, dan audit tingkat keparahan.

python research/ml_reliability_v2/multifault.py --data <folder UCI> --backend-modules <backend/node_modules>
"""
import argparse
import subprocess
from collections import Counter
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.metrics import average_precision_score, roc_auc_score

from common import COMPONENTS, EVALUATION, HEALTHY, condition_groups, heatmap, json, load, new_forest, p_degraded, plain, save, save_csv, splits
from evaluate_reliability import MULTI_THRESHOLD, anomaly_report, component_report, multiple_fault_report, not_evaluable
from data import severity
from train import fit_anomaly

NAMES = list(COMPONENTS)


def leaf_shares(rf, Xtrain, Xtest, groups):
    """Prediksi forest = rata-rata label siklus latih yang sedaun. Kembalikan bobot tiap kelompok siklus latih (baris = siklus uji).
    groups: larik bilangan bulat per siklus latih."""
    total = np.zeros((len(Xtest), groups.max() + 1))
    for tree, drawn in zip(rf.estimators_, rf.estimators_samples_):
        a, b = tree.apply(Xtrain.to_numpy()), tree.apply(Xtest.to_numpy())
        mass = np.zeros((tree.tree_.node_count, total.shape[1]))
        np.add.at(mass, (a[drawn], groups[drawn]), 1)
        total += mass[b] / mass[b].sum(axis=1, keepdims=True)
    return total / len(rf.estimators_)


def severity_audit(spec, truth, pred, p):
    """Tambahan untuk component_report: arah kesalahan, gangguan terparah, dan kemampuan mengurutkan."""
    levels, bad, called = spec["levels"], truth != spec["levels"][0], pred != spec["levels"][0]
    worst = truth == levels[-1]
    both = bad.any() and (~bad).any() and not np.isnan(p).any()
    one = not_evaluable("data uji hanya berisi satu hasil")
    return {
        "rusak_dianggap_sehat": int((bad & ~called).sum()), "sehat_dianggap_rusak": int((~bad & called).sum()),
        "salah_tingkat_keparahan": int((bad & called & (truth != pred)).sum()), "benar": int((truth == pred).sum()),
        "false_negative_rate": float((~called[bad]).mean()) if bad.any() else one,
        "false_positive_rate": float(called[~bad].mean()) if (~bad).any() else one,
        "severe_recall_exact": float((pred[worst] == levels[-1]).mean()) if worst.any() else one,
        "severe_detected_as_degraded": float(called[worst].mean()) if worst.any() else one,
        "auroc": float(roc_auc_score(bad, p)) if both else one, "auprc": float(average_precision_score(bad, p)) if both else one,
        "prevalence": float(bad.mean()),
    }


def predictions(X, Y, folds):
    """Prediksi dan skor tiap siklus uji, urut sesuai gabungan lipatan. models = model lipatan pertama."""
    pred, p, conf, proba, unseen, models = {}, {}, {}, {}, {}, {}
    for c in NAMES:
        y = Y[c].to_numpy()
        fitted = [(new_forest().fit(X.iloc[a], y[a]), b) for a, b in folds]
        models[c] = fitted[0][0]
        pred[c] = np.concatenate([rf.predict(X.iloc[b]) for rf, b in fitted])
        p[c] = np.clip(np.concatenate([p_degraded(rf, X.iloc[b], c) for rf, b in fitted]), 0, 1)
        proba[c] = [dict(zip(rf.classes_.tolist(), row)) for rf, b in fitted for row in rf.predict_proba(X.iloc[b])]
        conf[c] = np.array([max(row.values()) for row in proba[c]])
        unseen[c] = sorted({lv for rf, _ in fitted for lv in COMPONENTS[c]["levels"] if lv not in rf.classes_})
    return pred, p, conf, proba, unseen, models


def category(wrong, missed, false):
    if not wrong:
        return "semua komponen benar"
    if missed and false:
        return "ada gangguan terlewat dan alarm palsu"
    if missed:
        return "ada gangguan terlewat"
    return "alarm palsu" if false else "hanya salah tingkat"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", required=True)
    ap.add_argument("--backend-modules", required=True, help="folder node_modules backend (untuk esbuild dan @nestjs/common)")
    args = ap.parse_args()
    X, Y = load(args.data)
    saved = json.loads(EVALUATION.read_text(encoding="utf-8"))
    baseline, audit, matrices = {}, {}, []
    for split, folds in splits(Y).items():
        test = np.concatenate([b for _, b in folds])
        pred, p, conf, proba, unseen, models = predictions(X, Y, folds)
        truth = {c: Y[c].to_numpy()[test] for c in NAMES}
        report = {c: component_report(COMPONENTS[c], truth[c], pred[c], p[c], unseen[c]) for c in NAMES}
        multi = multiple_fault_report(np.array([truth[c] != HEALTHY[c] for c in NAMES]), np.array([p[c] for c in NAMES]))
        old = saved["splits"][split]
        baseline[split] = {"identical_to_evaluation_json": report == old["components"] and multi == old["multiple_faults"],
                           "accuracy": {c: report[c]["accuracy"] for c in NAMES}, "multiple_faults": multi}
        audit[split] = {c: {**{k: v for k, v in report[c].items() if k != "calibration"},
                            "brier": report[c]["calibration"].get("brier", not_evaluable("satu hasil")),
                            "ece": report[c]["calibration"].get("ece", not_evaluable("satu hasil")),
                            **severity_audit(COMPONENTS[c], truth[c], pred[c], p[c])} for c in NAMES}
        if split == "chronological_75_25":
            chrono = (folds[0], pred, p, conf, proba, models, truth)
        for c in NAMES:
            cm = np.array(report[c]["confusion_matrix"], dtype=float)
            n = cm.sum(axis=1, keepdims=True)
            matrices.append((split, c, cm, np.divide(cm, n, out=np.zeros_like(cm), where=n > 0)))
    baseline["anomaly"] = {"identical_to_evaluation_json": anomaly_report(X, Y) == saved["anomaly"], **saved["anomaly"]}
    save("baseline.json", baseline)
    save("severity_audit.json", audit)
    for split, title in (("chronological_75_25", "Kronologis"), ("group_by_condition", "Per kondisi"), ("random_stratified_75_25", "Acak")):
        heatmap(f"confusion-{split}.svg", f"Confusion matrix, pembagian {title.lower()}",
                "Baris = kondisi sebenarnya, kolom = tebakan model, warna = bagian dari baris. Baris 0 semua = tingkat itu tidak ada di data uji.",
                [(COMPONENTS[c]["name"], COMPONENTS[c]["levels"], COMPONENTS[c]["levels"], share, cm.astype(int))
                 for s, c, cm, share in matrices if s == split], cell=(48, 30), left=70)

    multifault(X, Y, *chrono, modules=args.backend_modules)


def backend_decisions(payload, modules):
    """Jalankan toAnalysis, multipleFaults, assessRisk, dan nextStep milik backend apa adanya."""
    script = Path(__file__).with_name("backend_decision.mjs")
    done = subprocess.run(["node", str(script), modules], input=json.dumps(plain(payload)), capture_output=True, text=True, encoding="utf-8")
    if done.returncode:
        raise SystemExit(done.stderr[-2000:])
    return json.loads(done.stdout)


def multifault(X, Y, fold, pred, p, conf, proba, models, truth, modules):
    train, test = fold
    T = np.array([truth[c] != HEALTHY[c] for c in NAMES])
    P = np.array([p[c] for c in NAMES])
    called = np.array([pred[c] != HEALTHY[c] for c in NAMES])
    over = np.round(P, 4) >= MULTI_THRESHOLD
    iso, cutoff, _ = fit_anomaly(X, Y)   # detektor produksi; siklus sehat yang melatihnya ikut ada di data uji kronologis
    score = iso.score_samples(X.iloc[test])
    groups = condition_groups(Y)
    seen, multi = set(groups[train]), T.sum(axis=0) >= 2
    lo, hi = X.iloc[train].min(), X.iloc[train].max()   # aturan out_of_range di ml/app.py, dengan rentang data latih fold ini
    outside = (X.iloc[test] < lo - (hi - lo)) | (X.iloc[test] > hi + (hi - lo))
    assert not outside.any(axis=None), "ada pembacaan di luar rentang: payload backend harus menyertakannya"
    payload = [{"anomaly": {"score": score[j], "threshold": cutoff, "is_anomaly": score[j] < cutoff}, "source": "research", "out_of_range": [],
                "components": {c: {"level": pred[c][j], "severity": severity(c, pred[c][j]), "confidence": conf[c][j],
                                   "probs": proba[c][j], "p_degraded": p[c][j]} for c in NAMES}} for j in range(len(test))]
    backend = backend_decisions(payload, modules)
    assert [len(b["multiple_faults"]) >= 2 for b in backend] == (over.sum(axis=0) >= 2).tolist(), "aturan Python dan backend berbeda"

    rows = []
    for j in np.flatnonzero(multi):
        missed = [c for k, c in enumerate(NAMES) if T[k, j] and not called[k, j]]
        false = [c for k, c in enumerate(NAMES) if not T[k, j] and called[k, j]]
        rows.append({
            "cycle_id": int(test[j]), **{f"truth_{c}": truth[c][j] for c in NAMES}, **{f"pred_{c}": pred[c][j] for c in NAMES},
            **{f"p_degraded_{c}": p[c][j] for c in NAMES}, **{f"confidence_{c}": conf[c][j] for c in NAMES},
            "anomaly_score": score[j], "is_anomaly": bool(score[j] < cutoff), "n_faults": int(T[:, j].sum()),
            "n_faults_recognised": int((T[:, j] & called[:, j]).sum()), "n_over_threshold": int(over[:, j].sum()),
            "over_threshold": "+".join(c for k, c in enumerate(NAMES) if over[k, j]), "missed_components": "+".join(missed),
            "false_alarm_components": "+".join(false), "condition_seen_in_training": groups[test[j]] in seen,
            **{f"backend_{k}": "+".join(v) if isinstance(v, list) else v for k, v in backend[j].items()},
            "error_category": category(any(pred[c][j] != truth[c][j] for c in NAMES), missed, false)})
    table = pd.DataFrame(rows)
    save_csv("multifault_396.csv", table)

    # Dari siklus latih mana jawaban model berasal. Blok 1464-1652: satu-satunya data latih dengan cooler 100.
    block = (Y["cooler"].to_numpy()[train] == 100).astype(int)
    origin = {}
    for c in NAMES:
        y, levels = Y[c].to_numpy()[train], COMPONENTS[c]["levels"]
        code = np.array([levels.index(v) for v in y]) + block * len(levels)
        share = leaf_shares(models[c], X.iloc[train], X.iloc[test], code)
        rebuilt = share[:, :len(levels)] + share[:, len(levels):]
        assert np.allclose(1 - rebuilt[:, 0], p[c], atol=1e-9), "bobot daun tidak menghasilkan ulang p_degraded"
        origin[c] = {"weight_from_cooler100_block": float(share[:, len(levels):].sum(axis=1).mean()),
                     "weight_from_block_when_degraded": float(share[T[NAMES.index(c)], len(levels):].sum(axis=1).mean()) if T[NAMES.index(c)].any() else None,
                     "share_of_training_rows": float(block.mean()), "levels_in_block": sorted({int(v) for v in y[block == 1]})}

    # Kelas pada blok cooler 100 dibanding jawaban model: seberapa sering model hanya mengulang blok itu.
    only = {c: int(Y[c].to_numpy()[train][block == 1][0]) for c in NAMES}
    second = np.sort(np.round(P, 4), axis=0)[-2]
    sweep = [{"threshold": t, "detected": int((second[multi] >= t).sum()), "false_alarms": int((second[~multi] >= t).sum())} for t in np.round(np.arange(.05, 1, .05), 2)]
    rank = {}
    for k, c in enumerate(NAMES):
        q = lambda mask: dict(zip(("min", "p25", "median", "p75", "max"), np.percentile(P[k, mask], (0, 25, 50, 75, 100)))) if mask.any() else None
        rank[c] = {"auroc": float(roc_auc_score(T[k], P[k])) if T[k].any() else not_evaluable("tidak ada siklus rusak di data uji"),
                   "p_degraded_when_degraded": q(T[k]), "p_degraded_when_healthy": q(~T[k])}
    vpa = Y[["valve", "pump", "accumulator"]].astype(str).agg("/".join, axis=1).to_numpy()
    save("multifault_summary.json", {
        "n": len(table), "n_faults": Counter(table.n_faults), "recognised_by_predicted_class": Counter(table.n_faults_recognised),
        "recognised_of_true": Counter(f"{a} dari {b}" for a, b in zip(table.n_faults_recognised, table.n_faults)),
        "over_threshold_count": Counter(table.n_over_threshold), "over_threshold_components": Counter(table.over_threshold),
        "missed_components": Counter(table.missed_components), "false_alarm_components": Counter(table.false_alarm_components),
        "error_category": Counter(table.error_category), "is_anomaly": int(table.is_anomaly.sum()),
        "component_missed_when_faulty": {c: f"{int((T[k] & ~called[k] & multi).sum())} dari {int((T[k] & multi).sum())}" for k, c in enumerate(NAMES)},
        "backend_next_step": Counter(table.backend_next_step), "backend_state": Counter(table.backend_state), "backend_label": Counter(table.backend_label),
        "backend_risk": Counter(table.backend_risk),
        "condition_never_in_training": int((~table.condition_seen_in_training).sum()),
        "valve_pump_accumulator_combination_never_in_training": int(sum(v not in set(vpa[train]) for v in vpa[test][multi])),
        "only_levels_with_cooler100_in_training": only,
        "test_predictions_equal_to_that_block": {c: float((pred[c] == only[c]).mean()) for c in NAMES},
        "leaf_weight_origin": origin, "ranking": rank,
        "second_highest_score_auroc": float(roc_auc_score(multi, second)), "second_highest_score_max": float(second[multi].max()),
        "threshold_sweep_DIAGNOSTIC_ONLY": sweep, "n_not_multiple": int((~multi).sum())})
    print(table.error_category.value_counts())


if __name__ == "__main__":
    main()
