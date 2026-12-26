"""V2.4 bagian C dan D: lima konfigurasi accumulator, hutan dan fold yang sama. Kriteria dari PRD V2.4.

python research/ml_reliability_v2/accumulator_experiment.py --data <folder UCI> --work <folder sementara>
"""
import argparse
from pathlib import Path

import numpy as np
import pandas as pd
from scipy.stats import spearmanr

from accumulator_features import CONFIGS, LEVELS, matrices, prepare
from charts import panels
from common import SEED, THERMAL, dataset_hash, heatmap, new_forest, save, save_csv
from evaluate_reliability import calibration
from valve_experiment import COLORS, FOLDS, SEEDS, metrics


def label(q):
    return np.array(LEVELS)[::-1][q[:, ::-1].argmax(axis=1)]   # urutan sama dengan rf.predict saat seri


def judge(table):
    num = table[["config", "seed", "split", "fold", "n_features"]].copy()
    for k in ("balanced_accuracy", "macro_f1", "severe_recall_90", "false_negative_rate", "false_positive_rate"):
        num[k] = pd.to_numeric(table[k], errors="coerce")
    get = lambda c, s, k, seed=SEED: num[(num.config == c) & (num.split == s) & (num.seed == seed)].sort_values("fold")[k].to_numpy()
    out = {}
    for c in [x for x in CONFIGS if x != "A"]:
        runs = np.array([get(c, "LOCO", "balanced_accuracy", s) for s in SEEDS])
        base = np.array([get("A", "LOCO", "balanced_accuracy", s) for s in SEEDS])
        checks = {"K1_lebih_baik_dari_A": all(get(c, s, k).mean() > get("A", s, k).mean() for s in ("GROUP", "LOCO") for k in ("balanced_accuracy", "macro_f1")),
                  "K2_bal_acc_setiap_cooler_ge_0.80": bool((get(c, "LOCO", "balanced_accuracy") >= .8).all()), "K3_recall_90_setiap_cooler_ge_0.90": bool((get(c, "LOCO", "severe_recall_90") >= .9).all()),
                  "K4_rusak_dianggap_sehat_le_0.10": bool((get(c, "LOCO", "false_negative_rate") <= .1).all()), "K5_rentang_antar_seed_le_0.05": bool((np.ptp(runs, axis=0) <= .05).all()),
                  "K6_sehat_dituduh_rusak_le_0.10": bool((get(c, "LOCO", "false_positive_rate") <= .1).all())}
        out[c] = {"P_peningkatan_konsisten": bool((runs - base >= .05).all()), **checks, "layak": all(checks.values()), "worst_loco_balanced_accuracy": float(get(c, "LOCO", "balanced_accuracy").min()),
                  "mean_loco_balanced_accuracy": float(get(c, "LOCO", "balanced_accuracy").mean()), "n_features": int(num[num.config == c].n_features.iloc[0])}
    best = min(out, key=lambda c: (-round(out[c]["worst_loco_balanced_accuracy"], 4), out[c]["n_features"]))
    return {"criteria": out, "best_for_part_E": best, "eligible": [c for c in out if out[c]["layak"]], "consistent_improvement": [c for c in out if out[c]["P_peningkatan_konsisten"]]}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", required=True)
    ap.add_argument("--work", required=True, type=Path)
    args = ap.parse_args()
    X, Y, _, plan, C, names, Z = prepare(args.data)
    y, cooler, stable, ts1 = Y["accumulator"].to_numpy(), Y["cooler"].to_numpy(), Y["stable"].to_numpy(), X["TS1_mean"].to_numpy()
    thermal = [list(X.columns).index(k) for k in THERMAL]
    rows, parts, scores, chosen, heat = [], [], {}, {}, []
    for code in CONFIGS:
        for split, folds in plan.items():
            for k, (a, b) in enumerate(folds):
                Fa, Fb, comp = matrices(code, X, C, Z, y, cooler, a, b)
                name = FOLDS[split][k]
                if comp:
                    chosen[f"{split} {name}"] = [{"feature": names[i], "consistency": float(comp.consistency[i]), "slope_per_degree_TS1": float(comp.slope[0, i]), "slope_per_lpm_FS1": float(comp.slope[1, i])} for i in comp.keep]
                for seed in SEEDS:
                    rf = new_forest().set_params(random_state=seed).fit(Fa, y[a])
                    assert rf.classes_.tolist() == LEVELS[::-1]
                    q = rf.predict_proba(Fb)[:, ::-1]
                    scores.setdefault(f"{code}|{seed}|{split}", np.full((len(y), 4), np.nan))[b] = q
                    p = np.clip(1 - q[:, 0], 0, 1)
                    cal = calibration(y[b] != LEVELS[0], p)
                    head = {"config": code, "seed": seed, "split": split, "fold": name, "n_features": Fa.shape[1]}
                    rows.append({**head, **metrics(y[b], label(q), p, q.max(axis=1), LEVELS), "brier": cal.get("brier", "NOT_EVALUABLE"), "ece": cal.get("ece", "NOT_EVALUABLE")})
                    if seed != SEED:
                        continue
                    for flag, state in ((0, "stabil"), (1, "belum stabil")):
                        m = stable[b] == flag
                        if m.any():
                            parts.append({**head, "cycles": state, **metrics(y[b][m], label(q)[m], p[m], q[m].max(axis=1), LEVELS)})
                    if split != "LOCO":
                        continue
                    rho = [abs(spearmanr(p[y[b] == lv], ts1[b][y[b] == lv]).statistic) if np.ptp(p[y[b] == lv]) else 0. for lv in LEVELS]
                    drops = []
                    for draw in range(5):
                        order = np.random.default_rng(draw).permutation(len(b))
                        G = Fb.copy()
                        if code in "AD":
                            G[:, thermal] = G[order][:, thermal]
                        elif code == "E":
                            z = Z[b].copy()
                            z[:, 0] = z[order, 0]
                            G = comp.transform(C[b], z)
                        got = label(rf.predict_proba(G)[:, ::-1])
                        drops.append(np.mean([(got[y[b] == lv] == lv).mean() for lv in LEVELS]))
                    heat.append({"config": code, "fold": name, "abs_spearman_score_vs_TS1_within_level": float(np.mean(rho)), "balanced_accuracy": rows[-1]["balanced_accuracy"],
                                 "balanced_accuracy_after_temperature_swap": float(np.mean(drops)), "increase_in_error": float(rows[-1]["balanced_accuracy"] - np.mean(drops))})
        print(code, "selesai", flush=True)
    table, thermal_use = pd.DataFrame(rows), pd.DataFrame(heat)
    save_csv("v2_4/accumulator_metrics_per_fold.csv", table)
    save_csv("v2_4/accumulator_stable_unstable.csv", pd.DataFrame(parts))
    save_csv("v2_4/accumulator_temperature_dependence.csv", thermal_use)
    args.work.mkdir(parents=True, exist_ok=True)
    np.savez_compressed(args.work / "accumulator_scores.npz", **scores)
    result = judge(table)
    result["temperature"] = thermal_use.groupby("config")[["abs_spearman_score_vs_TS1_within_level", "increase_in_error"]].mean().to_dict("index")
    a = result["temperature"]["A"]
    result["temperature_dependence_reduced"] = {c: all(v[k] < a[k] for k in a) for c, v in result["temperature"].items() if c != "A"}
    save("v2_4/accumulator_decision.json", {"dataset_sha256": dataset_hash(args.data), "seeds": SEEDS, "n_fits": len(table), "configs": CONFIGS, **result, "features_chosen_by_E": chosen})

    main_seed = table[table.seed == SEED]
    items = []
    for metric, title in (("balanced_accuracy", "Balanced accuracy"), ("false_negative_rate", "Rusak dianggap sehat"), ("false_positive_rate", "Sehat dituduh rusak")):
        for split in ("LOCO", "GROUP"):
            t, fold = main_seed[main_seed.split == split], FOLDS[split]
            items.append(dict(title=f"{title}, {'cooler disisihkan' if split == 'LOCO' else 'per kondisi'}", x=(-.5, len(fold) - .5, [(i, f.replace("lipatan ", "")) for i, f in enumerate(fold)]),
                              y=(0, 1, [(0, "0%"), (.5, "50%"), (1, "100%")]), xlabel="" if split == "LOCO" else "lipatan",
                              bars=[(COLORS[c], i + (j - 2) * (.16 if split == "LOCO" else .17), float(t[(t.config == c) & (t.fold == f)][metric].iloc[0]), 18 if split == "LOCO" else 11) for i, f in enumerate(fold) for j, c in enumerate(CONFIGS)]))
    panels("v2_4/accumulator-config-comparison.svg", "Lima konfigurasi accumulator, Random Forest sama, seed 42", "Menebak satu kelas terus menghasilkan balanced accuracy 25%. Empat panel terbawah: makin rendah makin baik.",
           items, 2, size=(400, 150), legend=[(f"{c}: {n}", COLORS[c]) for c, n in CONFIGS.items()])
    for split in FOLDS:
        t = main_seed[main_seed.split == split]
        cms = {c: np.array([[t[t.config == c][f"cm_{i}_{j}"].sum() for j in LEVELS] for i in LEVELS]) for c in CONFIGS}
        heatmap(f"v2_4/accumulator-confusion-{split}.svg", f"Confusion matrix accumulator, {split}, gabungan semua fold, seed 42", "Baris = kondisi sebenarnya (bar), kolom = tebakan, warna = bagian dari baris.",
                [(f"{c}: {CONFIGS[c]}", LEVELS, LEVELS, cm / cm.sum(axis=1, keepdims=True), cm) for c, cm in cms.items()], cell=(48, 30), left=70)
    print(main_seed[["config", "split", "fold", "balanced_accuracy", "macro_f1", "recall_130", "recall_115", "recall_100", "recall_90", "false_negative_rate", "false_positive_rate", "brier", "ece"]].to_string(index=False))
    print(pd.DataFrame(result["criteria"]).to_string(), result["best_for_part_E"], result["temperature"], result["temperature_dependence_reduced"])


if __name__ == "__main__":
    main()
