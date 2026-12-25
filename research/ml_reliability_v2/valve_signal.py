"""US-002: apa yang berubah di sinyal mentah saat valve memburuk, dan apakah itu bisa dijelaskan oleh hal lain.

python research/ml_reliability_v2/valve_signal.py --data <folder UCI>

Deskriptif: memakai seluruh siklus, tidak melatih model, dan bukan ukuran akurasi.
"""
import argparse

import numpy as np
import pandas as pd

from charts import SEVERITY, panels
from common import COMPONENTS, condition_runs, eta2, load, save, save_csv
from valve_features import BEFORE, STATS, VALVE, find_events, load_raw, transient

LEVELS = COMPONENTS["valve"]["levels"]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", required=True)
    folder = ap.parse_args().data
    _, Y = load(folder)
    sensors = [*VALVE, "EPS1"]
    raw = load_raw(folder, sensors)
    events = find_events(raw)
    F, names = transient(raw, events, sensors)
    F = pd.DataFrame(F, columns=names)
    y, cooler = Y["valve"].to_numpy(), Y["cooler"].to_numpy()
    first = events[0]

    rows = [{"sensor": s, "event_s": first, "valve": lv, "cooler": cv, "feature": k, "n": int(m.sum()), "min": v[m].min(), "median": v[m].median(), "max": v[m].max(), "std": v[m].std()}
            for s in sensors for k in STATS if (v := F[f"{s} @{first:.1f}s {k}"]) is not None
            for lv in LEVELS for cv in (3, 20, 100) if (m := (y == lv) & (cooler == cv)).any()]
    save_csv("v2_3/valve_response.csv", pd.DataFrame(rows))

    respons = {s: F[f"{s} @{first:.1f}s waktu_respons_50"].to_numpy() for s in sensors}
    span = lambda v, m: [v[m].min(), v[m].max()]
    healthy = y == 100
    separate = {s: {lv: span(v, y == lv) for lv in LEVELS} for s, v in respons.items()}
    # Bila ini jalan pintas, waktu respons ikut berubah saat faktor lain berubah pada tingkat valve yang sama.
    other = {s: {c: float(max(eta2(v[y == lv], Y[c].to_numpy()[y == lv])[0] * v[y == lv].std() for lv in LEVELS)) for c in ("cooler", "pump", "accumulator", "stable")} for s, v in respons.items()}
    runs = condition_runs(Y)
    block = pd.DataFrame({"run": runs, "y": y, "t": respons["PS2"]}).groupby("run").agg(y=("y", "first"), t=("t", "median"))
    resolution = {}
    for rate in (100, 50, 20, 10, 5, 2, 1):
        coarse = raw["PS2"][:, ::100 // rate]
        w = coarse[:, round((first - BEFORE) * rate):round((first + 3) * rate)]
        t = (w >= .5 * w.max(axis=1, keepdims=True)).argmax(axis=1) / rate
        spans = [span(t, y == lv) for lv in LEVELS]
        resolution[rate] = {"levels_separated": bool(all(a[1] < b[0] for a, b in zip(spans, spans[1:]))), "variance_explained": float(eta2(t, y)[0])}
    save("v2_3/valve_signal.json", {
        "events_s": events, "response_time_range_by_level_s": separate, "largest_std_attributable_to_other_factors_s": other,
        "response_time_variance_explained_by_valve": {s: float(eta2(v, y)[0]) for s, v in respons.items()},
        "response_time_variance_explained_at_each_event_PS2": {e: float(eta2(F[f"PS2 @{e:.1f}s waktu_respons_50"].to_numpy(), y)[0]) for e in events},
        "healthy_valve_stable_vs_not_PS2_s": {k: span(respons["PS2"], healthy & (Y["stable"].to_numpy() == v)) for k, v in (("stabil", 0), ("belum_tentu_stabil", 1))},
        "blocks_PS2": {lv: {"n_blocks": int((block.y == lv).sum()), "range_of_block_medians_s": [block.t[block.y == lv].min(), block.t[block.y == lv].max()]} for lv in LEVELS},
        "correlation_between_sensors": pd.DataFrame(respons).corr(method="spearman").round(3).to_dict(),
        "sampling_rate_needed_PS2": resolution})

    legend = [(f"valve {lv} ({COMPONENTS['valve']['meaning'][lv]})", c) for lv, c in SEVERITY.items()]
    items = []
    for s, unit, hi in (("PS2", "bar", 180), ("PS1", "bar", 200), ("FS1", "L/mnt", 24)):
        rate = raw[s].shape[1] // 60
        a, b = round(9.2 * rate), round(10.4 * rate) + 1
        for cv in (3, 20, 100):
            items.append(dict(title=f"{s}, cooler {cv}", x=(9.2, 10.4, [9.2, 9.6, 10.0, 10.4]), y=(0, hi, [0, hi / 2, hi]), xlabel="detik dalam siklus", ylabel=unit,
                              lines=[(SEVERITY[lv], list(zip(np.arange(a, b) / rate, np.median(raw[s][(y == lv) & (cooler == cv), a:b], axis=0)))) for lv in LEVELS]))
    panels("v2_3/valve-raw-signal.svg", "Makin rusak valve, makin telat tekanan dan debit berubah", "Median semua siklus pada kondisi itu. FS1 hanya direkam 10 kali per detik.", items, 3, legend=legend)
    items = [dict(title=f"{s}: waktu respons", x=(-.5, 2.5, [(0, "cooler 3"), (1, "cooler 20"), (2, "cooler 100")]), y=(0, .7, [0, .1, .2, .3, .4, .5, .6, .7]), ylabel=f"detik setelah {first:.1f}".replace(".", ","),
                  lines=[(SEVERITY[lv], [(i, float(e)) for e in span(respons[s], (y == lv) & (cooler == cv))]) for i, cv in enumerate((3, 20, 100)) for lv in LEVELS],
                  dots=[(SEVERITY[lv], i, float(np.median(respons[s][(y == lv) & (cooler == cv)]))) for i, cv in enumerate((3, 20, 100)) for lv in LEVELS]) for s in ("PS2", "PS1", "FS1")]
    panels("v2_3/valve-response-time.svg", "Waktu respons valve hampir tidak berubah antar-cooler", "Titik = median, garis = nilai terkecil sampai terbesar dari semua siklus.", items, 3, legend=legend)


if __name__ == "__main__":
    main()
