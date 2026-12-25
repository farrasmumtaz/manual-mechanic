"""US-007: menilai K1-K5 dari PRD dan merinci false negative.

python research/ml_reliability_v2/valve_decision.py --data <folder UCI> --work <folder dari valve_experiment.py>
"""
import argparse
from pathlib import Path

import numpy as np
import pandas as pd

from common import OUT, load, new_forest, save, save_csv
from valve_experiment import CONFIGS, FOLDS, LEVELS
from valve_features import VALVE, find_events, load_raw, transient, valve_splits


def judge(table):
    """Kriteria dikunci di tasks/prd-ml-reliability-v2-3-valve.md sebelum hasil keluar."""
    main = table[table.seed == 42]
    pick = lambda c, split, k: main[(main.config == c) & (main.split == split)].sort_values("fold")[k].astype(float).to_numpy()
    out = {}
    for c in [x for x in CONFIGS if x != "A"]:
        seeds = table[(table.config == c) & (table.split == "LOCO")].assign(balanced_accuracy=lambda t: t.balanced_accuracy.astype(float)).groupby("fold").balanced_accuracy
        better = {f"{s}_{k}": [float(pick("A", s, k).mean()), float(pick(c, s, k).mean())] for s in ("GROUP", "LOCO") for k in ("balanced_accuracy", "macro_f1")}
        fnr, fnr_a = pick(c, "LOCO", "false_negative_rate"), pick("A", "LOCO", "false_negative_rate")
        fnr_g, fnr_ga = pick(c, "GROUP", "false_negative_rate"), pick("A", "GROUP", "false_negative_rate")
        checks = {"K1_lebih_baik_dari_A": all(b > a for a, b in better.values()), "K2_bal_acc_setiap_cooler_ge_0.80": bool((pick(c, "LOCO", "balanced_accuracy") >= .8).all()),
                  "K3_recall_73_setiap_cooler_ge_0.90": bool((pick(c, "LOCO", "severe_recall_73") >= .9).all()),
                  "K4_fnr_le_0.10_dan_tidak_di_atas_A": bool((fnr <= .1).all() and (fnr <= fnr_a).all() and (fnr_g <= fnr_ga).all()),
                  "K5_rentang_antar_seed_le_0.05": bool((seeds.max() - seeds.min() <= .05).all())}
        out[c] = {**checks, "layak_V2.4": all(checks.values()), "mean_A_vs_config": better, "worst_loco_balanced_accuracy": float(pick(c, "LOCO", "balanced_accuracy").min()),
                  "worst_loco_balanced_accuracy_all_seeds": float(seeds.min().min()), "seed_range_by_cooler": (seeds.max() - seeds.min()).to_dict(), "n_features": int(main[main.config == c].n_features.iloc[0])}
    passed = [c for c in out if out[c]["layak_V2.4"]]
    best = min(passed, key=lambda c: (-round(out[c]["worst_loco_balanced_accuracy"], 4), out[c]["n_features"])) if passed else None
    return {"criteria": out, "passed": passed, "selected": best, "conclusive_across_coolers": bool(best)}


def why_missed(raw, y, scores, fold):
    """Konfigurasi E, cooler 3 disisihkan: nilai fitur terpenting pada valve 90 yang terlewat dibanding data latih."""
    a, b = fold
    F, names = transient(raw, find_events({s: x[a] for s, x in raw.items()}), VALVE)
    rf = new_forest().fit(F[a], y[a])
    q = rf.predict_proba(F[b])[:, ::-1]
    assert np.allclose(q, scores[b])   # hutan yang sama dengan eksperimen
    pred = rf.classes_[q[:, ::-1].argmax(axis=1)]
    groups = {"latih_valve_100": a[y[a] == 100], "latih_valve_90": a[y[a] == 90], "cooler3_valve_100": b[y[b] == 100], "cooler3_valve_90_terdeteksi": b[(y[b] == 90) & (pred == 90)], "cooler3_valve_90_terlewat": b[(y[b] == 90) & (pred == 100)]}
    top = np.argsort(-rf.feature_importances_)[:5]
    return {"n": {g: len(i) for g, i in groups.items()}, "importance_of_first_event": float(sum(v for n, v in zip(names, rf.feature_importances_) if "@9.3s" in n)),
            "min_median_max": {names[k]: {"importance": float(rf.feature_importances_[k]), **{g: np.percentile(F[i, k], [0, 50, 100]).tolist() for g, i in groups.items()}} for k in top}}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", required=True)
    ap.add_argument("--work", required=True, type=Path)
    args = ap.parse_args()
    _, Y = load(args.data)
    table, scores, y = pd.read_csv(OUT / "v2_3/metrics_per_fold.csv"), np.load(args.work / "valve_scores.npz"), Y["valve"].to_numpy()
    rows = []
    for split, folds in valve_splits(Y).items():
        for name, (_, b) in zip(FOLDS[split], folds):
            for c in CONFIGS:
                s = scores[f"{c}|42|{split}"][b]
                pred = np.array(LEVELS)[::-1][s[:, ::-1].argmax(axis=1)]
                for t in np.flatnonzero((y[b] != 100) & (pred == 100)):
                    rows.append({"config": c, "split": split, "fold": name, "cycle_id": int(b[t]), **Y.iloc[b[t]].astype(int).to_dict(), "p_healthy": s[t, 0], "p_degraded": 1 - s[t, 0]})
    missed = pd.DataFrame(rows, columns=["config", "split", "fold", "cycle_id", "cooler", "valve", "pump", "accumulator", "stable", "p_healthy", "p_degraded"])
    save_csv("v2_3/false_negatives.csv", missed)
    result = judge(table)
    result["false_negatives_by_level"] = {c: {s: {lv: int(((missed.config == c) & (missed.split == s) & (missed.valve == lv)).sum()) for lv in LEVELS[1:]} for s in FOLDS} for c in CONFIGS}
    result["n_faulty_valve"] = {s: int(sum((y[b] != 100).sum() for _, b in f)) for s, f in valve_splits(Y).items()}
    result["why_missed_E_cooler_3"] = why_missed(load_raw(args.data, VALVE), y, scores["E|42|LOCO"], valve_splits(Y)["LOCO"][2])
    save("v2_3/decision.json", result)
    print(pd.DataFrame(result["criteria"]).loc[lambda t: [i for i in t.index if i != "mean_A_vs_config"]].to_string())
    print("terpilih:", result["selected"], result["false_negatives_by_level"])


if __name__ == "__main__":
    main()
