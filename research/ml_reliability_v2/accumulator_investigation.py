"""V2.4 bagian B: asal akurasi 27,72%, 11 alarm palsu, ketergantungan suhu, dan bentuk kenaikan PS1.

python research/ml_reliability_v2/accumulator_investigation.py --data <folder UCI> --work <folder dari valve_experiment.py>
"""
import argparse
from collections import Counter
from pathlib import Path

import numpy as np
import pandas as pd
import shap

from accumulator_features import LEVELS, START, prepare
from charts import panels
from common import HEALTHY, THERMAL, eta2, new_forest, save, save_csv
from evaluate_reliability import MULTI_THRESHOLD
from multifault import leaf_shares

COLOR = dict(zip(LEVELS, ("#7fb0e6", "#3f86d3", "#1d5cab", "#0b2f66")))


def degraded_shap(rf, X):
    """Kontribusi tiap fitur pada p_degraded = -kontribusi pada kelas sehat."""
    v = shap.TreeExplainer(rf).shap_values(X.to_numpy())
    v = np.stack(v, axis=2) if isinstance(v, list) else v
    return -v[:, :, list(rf.classes_).index(LEVELS[0])]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", required=True)
    ap.add_argument("--work", required=True, type=Path)
    args = ap.parse_args()
    X, Y, raw, plan, C, names, _ = prepare(args.data)
    y, cooler, stable = Y["accumulator"].to_numpy(), Y["cooler"].to_numpy(), Y["stable"].to_numpy()
    a, b = plan["CHRONO"][0]
    rf = new_forest().fit(X.iloc[a], y[a])
    pred, p = rf.predict(X.iloc[b]), 1 - rf.predict_proba(X.iloc[b])[:, list(rf.classes_).index(LEVELS[0])]
    out = {"chronological": {"accuracy": float((pred == y[b]).mean()), "predicted": Counter(pred), "truth": Counter(y[b]), "training_levels_with_cooler_100": Counter(y[a][cooler[a] == 100]),
                             "share_of_test_cycles_with_level_90": float((y[b] == 90).mean())}}

    # Sebelas alarm palsu: valve rusak yang benar + accumulator sehat yang skornya >= 0,8.
    over = np.array([np.round(p, 4), np.round(1 - np.load(args.work / "valve_scores.npz")["E|42|CHRONO"][b, 0], 4)])
    for c in ("cooler", "pump"):
        m = new_forest().fit(X.iloc[a], Y[c].iloc[a])
        over = np.vstack([over, np.round(1 - m.predict_proba(X.iloc[b])[:, list(m.classes_).index(HEALTHY[c])], 4)])
    truth = np.array([Y[c].to_numpy()[b] != HEALTHY[c] for c in ("accumulator", "valve", "cooler", "pump")])
    false = np.flatnonzero(((over >= MULTI_THRESHOLD).sum(axis=0) >= 2) & (truth.sum(axis=0) < 2))
    origin = (cooler[a] == 100).astype(int) * 4 + np.array([LEVELS.index(v) for v in y[a]])
    share = leaf_shares(rf, X.iloc[a], X.iloc[b[false]], origin).mean(axis=0)
    contribution = pd.Series(degraded_shap(rf, X.iloc[b[false]]).mean(axis=0), X.columns).sort_values(key=np.abs, ascending=False)
    healthy = y[b] == LEVELS[0]
    out["false_alarms"] = {"n": len(false), "cycle_id": b[false], "truth": Counter(map(tuple, Y.iloc[b[false]][["cooler", "valve", "pump", "accumulator"]].astype(int).to_numpy().tolist())).most_common(),
                           "accumulator_score_min_max": [float(p[false].min()), float(p[false].max())], "all_60_healthy_accumulator_cycles_or_more": {"n": int(healthy.sum()), "score_ge_0.8": int((np.round(p[healthy], 4) >= .8).sum()), "called_healthy": int((pred[healthy] == 130).sum())},
                           "vote_share_by_training_origin": {f"cooler {'100' if i > 3 else '3/20'}, accumulator {LEVELS[i % 4]}": float(v) for i, v in enumerate(share) if v > .005},
                           "top_shap_on_p_degraded": contribution.head(8).to_dict(), "thermal_share_of_abs_shap": float(contribution[THERMAL].abs().sum() / contribution.abs().sum())}

    # Prediksi salah pada LOCO: fitur mana yang mendorongnya.
    wrong = {}
    for v, (tr, te) in zip((100, 20, 3), plan["LOCO"]):
        m = new_forest().fit(X.iloc[tr], y[tr])
        q = m.predict(X.iloc[te])
        for name, mask in (("rusak_dianggap_sehat", (y[te] != 130) & (q == 130)), ("sehat_dituduh_rusak", (y[te] == 130) & (q != 130)), ("benar", y[te] == q)):
            pick = np.flatnonzero(mask)
            pick = np.random.default_rng(0).choice(pick, min(40, len(pick)), replace=False)
            if len(pick):
                s = pd.Series(np.abs(degraded_shap(m, X.iloc[te[pick]])).mean(axis=0), X.columns)
                wrong[f"cooler {v}: {name}"] = {"n": int(mask.sum()), "thermal_share": float(s[THERMAL].sum() / s.sum()), "top": s.sort_values(ascending=False).head(5).index.tolist()}
    out["baseline_A_errors_LOCO"] = wrong

    # Keadaan "tekanan tinggi, debit hampir berhenti" setelah fase tekan awal: PS1 > 170 bar sesudah detik 12.
    high = raw["PS1"][:, 1200:] > 170
    held = high.any(axis=1)
    out["high_pressure_low_flow_state"] = {
        "n": int(held.sum()), "cycles_by_cooler_accumulator": {f"cooler {c}, accumulator {lv}": f"{int((held & m).sum())} dari {int(m.sum())}" for c in (3, 20, 100) for lv in LEVELS if (m := (cooler == c) & (y == lv)).any()},
        "by_pump": Counter(Y["pump"][held]), "seconds_above_170_bar_min_median_max": np.percentile(high[held].sum(axis=1) / 100, (0, 50, 100)),
        "seconds_FS1_below_2_lpm_median": {"in_state": float(np.median((raw["FS1"][held, 120:] < 2).sum(axis=1)) / 10), "other_cycles": float(np.median((raw["FS1"][~held, 120:] < 2).sum(axis=1)) / 10)}}

    # Bentuk kenaikan PS1 per cooler, dan apa yang menjelaskannya.
    S = pd.DataFrame(C[:, -len(START):], columns=START)
    steady = stable == 0
    table = pd.concat([S, X[["TS1_mean", "FS1_mean"]], Y], axis=1)[steady].groupby(["cooler", "accumulator"])[START + ["TS1_mean", "FS1_mean"]].quantile([.05, .5, .95]).rename_axis(["cooler", "accumulator", "quantile"]).reset_index()
    save_csv("v2_4/accumulator_ps1_rise.csv", table)
    F = pd.DataFrame(C, columns=names)
    cols = {**{k: X[k].to_numpy() for k in ("TS1_mean", "PS1_mean", "PS1_std", "PS5_mean")}, **{f"PS1 awal: {k}": S[k].to_numpy() for k in START}, **{k: F[k].to_numpy() for k in ("PS1 @18.9s waktu_respons_50", "PS1 @18.9s luas")}}
    rows = []
    for k, x in cols.items():
        levels = {c: [float(np.median(x[steady & (cooler == c) & (y == lv)])) for lv in LEVELS] for c in (3, 20, 100)}
        rows.append({"feature": k, "eta2_accumulator_all": eta2(x[steady], y[steady])[0], "eta2_cooler_all": eta2(x[steady], cooler[steady])[0],
                     **{f"eta2_accumulator_cooler_{c}": eta2(x[steady & (cooler == c)], y[steady & (cooler == c)])[0] for c in levels},
                     "same_direction_130_to_90_in_all_coolers": len({np.sign(v[-1] - v[0]) for v in levels.values()}) == 1, "monotonic_in_all_coolers": all(len(set(np.sign(np.diff(v)))) == 1 for v in levels.values()),
                     "corr_TS1_within_level": float(np.mean([abs(np.corrcoef(x[steady & (y == lv)], X.TS1_mean[steady & (y == lv)])[0, 1]) for lv in LEVELS])) if k != "TS1_mean" else 1.})
    save_csv("v2_4/accumulator_feature_consistency.csv", pd.DataFrame(rows))
    save("v2_4/accumulator_investigation.json", out)
    items = []
    for s, t0, t1, lo, hi, unit in (("PS1", 0, 1.2, 130, 200, "bar"), ("PS1", 18.6, 22.6, 130, 200, "bar"), ("FS1", 18.6, 22.6, 0, 12, "L/mnt")):
        r = raw[s].shape[1] // 60
        for c in (3, 20, 100):
            lines = [(COLOR[lv], [(t0 + i / r, v) for i, v in enumerate(np.median(raw[s][steady & (cooler == c) & (y == lv)], axis=0)[round(t0 * r):round(t1 * r) + 1])]) for lv in LEVELS]
            items.append(dict(title=f"{s}, cooler {c}", x=(t0, t1, [t0, round((t0 + t1) / 2, 1), t1]), y=(lo, hi, [lo, (lo + hi) / 2, hi]), lines=lines, xlabel="detik dalam siklus", ylabel=unit))
    panels("v2_4/accumulator-raw-signal.svg", "Tekanan accumulator mengubah kecepatan PS1 naik, tetapi cooler juga mengubahnya", "Median siklus stabil. Baris atas: awal siklus. Baris tengah dan bawah: perubahan beban di detik 18,9.",
           items, 3, legend=[("130 bar (optimal)", COLOR[130]), ("115 bar", COLOR[115]), ("100 bar", COLOR[100]), ("90 bar (hampir gagal total)", COLOR[90])])
    print(out)
    print(pd.DataFrame(rows).round(3).to_string(index=False))
    print(table[table["quantile"] == .5].round(3).to_string(index=False))


if __name__ == "__main__":
    main()
