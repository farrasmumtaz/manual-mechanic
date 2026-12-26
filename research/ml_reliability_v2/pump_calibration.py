"""V2.5 bagian 3: kalibrasi skor pump dengan validasi bersarang per kondisi. Protokol dan kriteria dikunci di PRD V2.5.

python research/ml_reliability_v2/pump_calibration.py --data <folder UCI> --work <folder sementara>
"""
import argparse
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.calibration import CalibratedClassifierCV
from sklearn.metrics import average_precision_score, confusion_matrix, roc_auc_score
from sklearn.model_selection import GroupKFold

from charts import panels
from common import SEED, condition_groups, json, load, new_forest, plain, save, save_csv
from evaluate_reliability import MULTI_THRESHOLD, calibration
from valve_experiment import FOLDS, SEEDS
from valve_features import valve_splits

LEVELS = [0, 1, 2]
METHODS = {"A": "Random Forest", "B": "sigmoid", "C": "isotonic"}
COLORS = {"A": "#8a94a3", "B": "#2a78d6", "C": "#1baf7a"}


def supported(y, groups):
    """Syarat isotonic di PRD: >= 1.000 siklus, tiap tingkat >= 100 siklus dan >= 10 kombinasi kondisi."""
    return len(y) >= 1000 and all((y == v).sum() >= 100 and len(np.unique(groups[y == v])) >= 10 for v in LEVELS)


def calibrated(X, y, groups, method, seed):
    """Kalibrator dilatih dari prediksi out-of-fold di dalam (X, y); forest akhir memakai seluruh (X, y)."""
    inner = list(GroupKFold(5).split(X, y, groups))
    return CalibratedClassifierCV(new_forest().set_params(random_state=seed), method=method, cv=inner, ensemble=False).fit(X, y)


def raw_scores(model, X):
    """Skor tiap tingkat sesudah kalibrasi, sebelum dinormalisasi."""
    one = model.calibrated_classifiers_[0]
    p = one.estimator.predict_proba(X)
    return np.column_stack([c.predict(p[:, i]) for i, c in enumerate(one.calibrators)])


def report(y, q):
    bad, p = y != 0, np.clip(1 - q[:, 0], 0, 1)
    pred, over = q.argmax(axis=1), np.round(p, 4) >= MULTI_THRESHOLD
    cm = confusion_matrix(y, pred, labels=LEVELS)
    recall = cm.diagonal() / cm.sum(axis=1)
    cal = calibration(bad, p)
    pct = lambda m, k: dict(zip([f"{k}_{n}" for n in ("min", "p25", "p50", "p75", "max")], np.percentile(p[m], (0, 25, 50, 75, 100))))
    return {"n": len(y), "auroc": roc_auc_score(bad, p), "auprc": average_precision_score(bad, p), "prevalence": bad.mean(), "brier": cal["brier"], "ece": cal["ece"], "accuracy": (pred == y).mean(), "balanced_accuracy": recall.mean(),
            **{f"recall_{v}": r for v, r in zip(LEVELS, recall)}, "FP_kelas": int(((pred != 0) & ~bad).sum()), "FN_kelas": int(((pred == 0) & bad).sum()), "n_sehat": int((~bad).sum()), "n_rusak": int(bad.sum()),
            "FP_ambang_0.8": int((over & ~bad).sum()), "rusak_lewat_ambang_0.8": int((over & bad).sum()), "FN_ambang_0.8": int((~over & bad).sum()), **pct(bad, "p_rusak"), **pct(~bad, "p_sehat")}, cal["bins"]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", required=True)
    ap.add_argument("--work", required=True, type=Path)
    args = ap.parse_args()
    X, Y = load(args.data)
    X, y, groups = X.to_numpy(), Y["pump"].to_numpy(), condition_groups(Y)
    rows, scores, bins, support = [], {}, {}, {}
    for split, folds in valve_splits(Y).items():
        for code, method in METHODS.items():
            for seed in SEEDS:
                q, before = np.full((len(y), 3), np.nan), np.full((len(y), 3), np.nan)
                for name, (a, b) in zip(FOLDS[split], folds):
                    support[f"{split} {name}"] = ok = supported(y[a], groups[a])
                    if code == "C" and not ok:
                        rows.append({"config": code, "seed": seed, "split": split, "fold": name, "status": "NOT_EVALUABLE"})
                        continue
                    if code == "A":
                        rf = new_forest().set_params(random_state=seed).fit(X[a], y[a])
                        assert rf.classes_.tolist() == LEVELS
                        q[b] = before[b] = rf.predict_proba(X[b])
                    else:
                        m = calibrated(X[a], y[a], groups[a], method, seed)
                        assert m.classes_.tolist() == LEVELS
                        q[b], before[b] = m.predict_proba(X[b]), raw_scores(m, X[b])
                    r, _ = report(y[b], q[b])
                    moved = np.abs(before[b][:, 0] - q[b][:, 0])
                    r |= {"jumlah_skor_sebelum_normalisasi_min": before[b].sum(axis=1).min(), "jumlah_skor_sebelum_normalisasi_maks": before[b].sum(axis=1).max(), "p_degraded_berubah_rata2": moved.mean(), "p_degraded_berubah_maks": moved.max(),
                          "rusak_lewat_ambang_sebelum_normalisasi": int(((np.round(1 - before[b][:, 0], 4) >= MULTI_THRESHOLD) & (y[b] != 0)).sum())}
                    rows.append({"config": code, "seed": seed, "split": split, "fold": name, "status": "ok", **r})
                scores[f"{code}|{seed}|{split}"] = q
                done = ~np.isnan(q[:, 0])
                if split == "GROUP" and done.all():
                    r, bins[f"{code}|{seed}|GROUP"] = report(y, q)
                    rows.append({"config": code, "seed": seed, "split": split, "fold": "gabungan", "status": "ok", **r})
                for name, (_, b) in zip(FOLDS[split], folds):
                    if split != "GROUP" and done[b].all():
                        bins[f"{code}|{seed}|{split} {name}"] = report(y[b], q[b])[1]
            print(split, code, flush=True)
    table = pd.DataFrame(rows)
    np.savez_compressed(args.work / "pump_scores.npz", **scores)
    save_csv("v2_5/pump_calibration_metrics.csv", table)

    main_seed = table[(table.seed == SEED) & (table.status == "ok")].set_index(["config", "split", "fold"])
    parts = [("GROUP", "gabungan")] + [("LOCO", f) for f in FOLDS["LOCO"]]
    judged = {}
    for code in "BC":
        checks = {}
        for part in parts:
            if (code, *part) not in main_seed.index:
                checks[" ".join(part)] = {"status": "NOT_EVALUABLE"}
                continue
            n, o = main_seed.loc[(code, *part)], main_seed.loc[("A", *part)]
            checks[" ".join(part)] = {"C1": bool(n.ece <= o.ece + .01 and n.brier <= o.brier + .01 and n.ece <= .1), "C2": bool(n.auroc >= .95 and n.auroc >= o.auroc - .01), "C3": bool(n.balanced_accuracy >= o.balanced_accuracy - .02),
                                      "C4": bool(n["FP_ambang_0.8"] / n.n_sehat <= .05), "C5": bool(n["rusak_lewat_ambang_0.8"] >= o["rusak_lewat_ambang_0.8"])}
        flat = [v for c in checks.values() for k, v in c.items() if k != "status"]
        complete = all("status" not in c for c in checks.values())
        judged[code] = {"checks": checks, "passed": int(sum(flat)), "of": len(flat), "eligible": complete and all(flat), "worst_LOCO_ece": float(max(main_seed.loc[(code, *p)].ece for p in parts[1:] if (code, *p) in main_seed.index))}
    rank = [c for c in "BC" if all("status" not in v for v in judged[c]["checks"].values())]
    chosen = min(rank, key=lambda c: (-judged[c]["passed"], judged[c]["worst_LOCO_ece"]))
    save("v2_5/pump_calibration.json", plain({"isotonic_supported": support, "judged": judged, "selected_for_multifault": chosen, "reliability_bins": {k: v for k, v in bins.items() if f"|{SEED}|" in k}}))
    items = []
    for part in ["GROUP", *(f"LOCO {f}" for f in FOLDS["LOCO"]), "CHRONO 25% terakhir"]:
        got = {c: bins.get(f"{c}|{SEED}|{part}") for c in METHODS}
        items.append(dict(title=part.replace("GROUP", "GROUP, gabungan"), x=(0, 1, [0, .5, 1]), y=(0, 1, [0, .5, 1]), xlabel="p_degraded rata-rata", ylabel="benar rusak",
                          lines=[("#d5d9de", [(0, 0), (1, 1)])] + [(COLORS[c], [(b["mean_score"], b["observed"]) for b in g]) for c, g in got.items() if g], dots=[(COLORS[c], b["mean_score"], b["observed"]) for c, g in got.items() if g for b in g]))
    panels("v2_5/pump-reliability.svg", "Reliability diagram pump, seed 42", "Garis abu-abu muda = kalibrasi sempurna. Titik = satu desil p_degraded; jumlah siklus per titik ada di pump_calibration.json.", items, 3, size=(230, 170), legend=[(f"{c}: {n}", COLORS[c]) for c, n in METHODS.items()])
    show = table[(table.seed == SEED) & (table.fold.isin(["gabungan", *FOLDS["LOCO"], *FOLDS["CHRONO"]]))]
    print(show[["config", "split", "fold", "status", "auroc", "auprc", "brier", "ece", "balanced_accuracy", "recall_0", "recall_1", "recall_2", "FP_ambang_0.8", "n_sehat", "rusak_lewat_ambang_0.8", "n_rusak", "p_rusak_max", "p_sehat_max", "p_degraded_berubah_rata2", "p_degraded_berubah_maks"]].round(3).to_string(index=False))
    print(json.dumps(plain(judged), indent=1), chosen, support)


if __name__ == "__main__":
    main()
