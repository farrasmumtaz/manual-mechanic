"""V2.5 bagian 1: apakah 240 siklus bertekanan ~188 bar cocok dengan batas tekanan rig? Tidak ada model yang dilatih.

python research/ml_reliability_v2/rig_state.py --data <folder UCI>

Letak sensor dan katup: Gambar 2, Schuetze dkk., J. Sens. Sens. Syst. 7, 359-371 (2018), hal. 363.
"""
import argparse

import numpy as np
import pandas as pd

from charts import panels
from common import condition_runs, load, save, save_csv
from valve_features import load_raw

LIMIT = 170   # bar, setelah detik 12; sama dengan V2.4


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", required=True)
    args = ap.parse_args()
    _, Y = load(args.data)
    raw = load_raw(args.data, ["PS1", "PS2", "PS3", "FS1", "EPS1", "TS1", "SE"])
    tenth = {s: x.reshape(len(x), 60, -1).mean(axis=2) if x.shape[1] == 60 else x.reshape(len(x), 600, -1).mean(axis=2) for s, x in raw.items()}
    ps1, over = tenth["PS1"], raw["PS1"][:, 1200:] > LIMIT
    state = over.any(axis=1)
    near = (Y.cooler == 3).to_numpy() & (Y.accumulator != 130).to_numpy() & ~state   # pembanding: pendingin dan accumulator serupa
    inside = np.zeros((len(Y), 600), dtype=bool)
    inside[:, 120:] = ps1[:, 120:] > LIMIT
    rows = []
    for s, x in tenth.items():
        k = x.shape[1] // 60
        m = inside if k == 10 else inside.reshape(len(Y), 60, 10).mean(axis=2) > .5
        mid = np.zeros_like(m)
        mid[:, 22 * k:48 * k] = True
        shut = slice(4 * k, 9 * k)
        rows.append({"sensor": s, "keadaan_tekanan_tinggi": np.median(x[m]), "pembanding_detik_22_48": np.median(x[near][mid[near]]),
                     "V10_tertutup_detik_4_9_siklus_itu": np.median(x[state][:, shut]), "V10_tertutup_detik_4_9_semua": np.median(x[:, shut])})
    table = pd.DataFrame(rows)
    save_csv("v2_5/rig_state_sensors.csv", table)
    first, last = over.argmax(axis=1)[state] / 100 + 12, 60 - over[state][:, ::-1].argmax(axis=1) / 100
    runs = condition_runs(Y)
    pump3 = [{"pump": int(p), "accumulator": int(a), "n": int(len(g)), "dalam_keadaan": int(state[g.index].sum())} for (p, a), g in Y[Y.cooler == 3].groupby(["pump", "accumulator"])]
    save_csv("v2_5/rig_state_conditions.csv", pd.DataFrame(pump3))
    gap = lambda m: float(np.median((raw["PS1"] - raw["PS2"]).reshape(len(Y), 600, -1).mean(axis=2)[m]))
    mid = np.zeros_like(inside)
    mid[near, 220:480] = True
    facts = {"n_state": int(state.sum()), "coolers": Y.cooler[state].value_counts().to_dict(), "pump": Y.pump[state].value_counts().to_dict(), "stable_flag_0": int((pd.read_csv(f"{args.data}/profile.txt", sep="\t", header=None)[4][state] == 0).sum()),
             "PS1_percentiles_all_samples": dict(zip(("p50", "p99", "p99.9", "max"), np.percentile(raw["PS1"], (50, 99, 99.9, 100)))),
             "PS1_shut_phase_by_cooler": {int(c): dict(zip(("p5", "median", "p95"), np.percentile(ps1[(Y.cooler == c).to_numpy(), 40:90], (5, 50, 95)))) for c in (3, 20, 100)},
             "PS1_in_state": dict(zip(("p5", "median", "p95"), np.percentile(ps1[inside], (5, 50, 95)))), "FS1_in_state": dict(zip(("p5", "median", "p95"), np.percentile(tenth["FS1"][inside], (5, 50, 95)))),
             "PS1_minus_PS2": {"in_state": gap(inside), "comparison": gap(mid)}, "start_s": dict(zip(("p5", "median", "p95"), np.percentile(first, (5, 50, 95)))), "end_s": dict(zip(("p5", "median", "p95"), np.percentile(last, (5, 50, 95)))),
             "condition_blocks_with_state": int(len(np.unique(runs[state]))), "condition_blocks_cooler_3": int(len(np.unique(runs[(Y.cooler == 3).to_numpy()]))),
             "blocks_partly_in_state": int(sum(0 < state[runs == r].mean() < 1 for r in np.unique(runs[state]))), "TS1_state_vs_comparison": [float(np.median(raw["TS1"][state])), float(np.median(raw["TS1"][near]))]}
    save("v2_5/rig_state.json", facts)
    items, t = [], np.arange(600) / 10
    for s, name, hi, ticks in (("PS1", "PS1, sebelum V10 (bar)", 210, [0, 100, 190]), ("PS2", "PS2, sesudah V10 (bar)", 210, [0, 100, 190]), ("FS1", "FS1, sesudah V11 (l/menit)", 24, [0, 12, 24]), ("EPS1", "EPS1, daya motor (W)", 3200, [0, 1600, 3200])):
        items.append(dict(title=name, x=(0, 60, [0, 10, 20, 30, 40, 50, 60]), y=(0, hi, ticks), xlabel="detik dalam siklus",
                          lines=[(c, list(zip(t[::2], np.clip(np.median(tenth[s][m], axis=0), 0, None)[::2]))) for c, m in (("#8a94a3", near), ("#2a78d6", state))]))
    panels("v2_5/rig-state.svg", "Saat keadaan tekanan tinggi, sinyalnya kembali seperti ketika V10 masih tertutup", "Median per 0,1 detik. Letak sensor dan katup: Schütze dkk. 2018, Gambar 2.", items, 2, size=(360, 130),
           legend=[(f"pembanding, cooler 3 dan accumulator bukan 130 ({near.sum()})", "#8a94a3"), (f"keadaan tekanan tinggi ({state.sum()})", "#2a78d6")])
    print(table.to_string(index=False)); print(facts); print(pd.DataFrame(pump3).to_string(index=False))


if __name__ == "__main__":
    main()
