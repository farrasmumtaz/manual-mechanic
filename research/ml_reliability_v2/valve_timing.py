"""V2.5 bagian 2: empat cara memasang jendela waktu valve. Definisi dan kriteria dikunci di PRD V2.5.

python research/ml_reliability_v2/valve_timing.py --data <folder UCI> --work <folder sementara> --part fit|stress --config A|B|C|D
python research/ml_reliability_v2/valve_timing.py --data <folder UCI> --work <folder sementara> --part decide
"""
import argparse
from pathlib import Path

import numpy as np
import pandas as pd

from charts import panels
from common import OUT, SEED, json, load, new_forest, plain, save, save_csv
from valve_experiment import FOLDS, LEVELS, SEEDS, metrics
from valve_features import VALVE, find_events, load_raw, transient, valve_splits
from valve_robustness import RANDOM, RATE, disturb, moved, required, score

LO, HI, SHARE = -.6, 1.5, .25        # jendela pencarian awal kejadian dan bagian perubahan yang harus dilewati
SHAPE = ["perubahan_bersih", "lonjakan", "penurunan", "slope_maks", "slope_min", "waktu_10_50", "waktu_50_90", "luas_sisa", "jumlah_kuadrat_slope", "std_berjalan_maks"]
CONFIGS = {"A": "jam tetap", "B": "awal kejadian dicari", "C": "acuan V11", "D": "bentuk saja"}
COLORS = {"A": "#8a94a3", "B": "#2a78d6", "C": "#1baf7a", "D": "#4a3aa7"}
PLAN = [("geser_awal_siklus", d * s, "", .05) for d in (.01, .02, .05, .1) for s in (1, -1)]
PLAN += [("geser_satu_sensor", d * s, t, .05) for t in VALVE for d in (.01, .02, .05, .1) for s in (1, -1)]
PLAN += [("noise", .005, "", .005), ("sampel_hilang", .05, "", .05), ("offset", .01, "", .01), ("offset", -.01, "", .01), ("skala", .01, "", .01), ("skala", -.01, "", .01)]


def crossing(x, event, level, rate=100):
    """Detik saat x (siklus x sampel) pertama melewati `level` (perubahan bertanda dari sebelum kejadian). NaN bila tidak pernah."""
    a, b = round((event + LO) * rate), round((event + HI) * rate)
    w = np.lib.stride_tricks.sliding_window_view(x[:, a - 2:b + 2], 5, axis=1).mean(axis=2)
    d = (w - w[:, :round(.3 * rate)].mean(axis=1, keepdims=True)) * np.sign(level)
    hit = d >= abs(level)
    i = hit.argmax(axis=1)
    row, ok = np.arange(len(x)), hit.any(axis=1) & (i > 0)
    before, after = d[row, np.maximum(i - 1, 0)], d[row, i]
    t = (a + i - 1 + (abs(level) - before) / np.where(after > before, after - before, 1)) / rate
    return np.where(ok, t, np.nan)


class Clock:
    """Awal kejadian menurut PS2. Acuannya rata-rata siklus latih; tidak menerima label."""

    def __init__(self, ps2_train, events):
        mean = ps2_train.mean(axis=0, keepdims=True)
        size = lambda e: mean[0, round((e + 1.2) * 100):round((e + HI) * 100)].mean() - mean[0, round((e + LO) * 100):round((e - .3) * 100)].mean()
        self.events, self.level = events, [SHARE * size(e) for e in events]
        self.reference = [crossing(mean, e, v)[0] for e, v in zip(events, self.level)]
        assert np.isfinite(self.reference).all()

    def late(self, ps2):
        """Siklus x kejadian: keterlambatan (detik) terhadap rata-rata latih, dan koreksi jam per siklus dari kejadian V11 saja."""
        d = np.column_stack([crossing(ps2, e, v) - r for e, v, r in zip(self.events, self.level, self.reference)])
        some = np.isfinite(d[:, 1:]).any(axis=1)
        clock = np.zeros(len(d))
        clock[some] = np.nanmedian(d[some, 1:], axis=1)
        return d, clock


def shapes(raw, events):
    """Ukuran bentuk di dalam satu sensor. Menggeser sinyal di dalam jendela tidak mengubahnya."""
    out = []
    for s in VALVE:
        rate = RATE[s]
        for e in events:
            w = raw[s][:, round((e - .6) * rate):round((e + 3.5) * rate)]
            lead, tail = max(round(.3 * rate), 1), round(rate)
            pre, post = w[:, :lead].mean(axis=1), w[:, -tail:].mean(axis=1)
            net, slope = post - pre, np.diff(w, axis=1) * rate
            safe = np.where(np.abs(net) > 1e-6, net, 1e-6)
            z = (w - pre[:, None]) / safe[:, None]
            t = {q: (z >= q).argmax(axis=1) / rate for q in (.1, .5, .9)}
            k = max(round(.2 * rate), 2)
            out += [net, w.max(axis=1) - np.maximum(pre, post), np.minimum(pre, post) - w.min(axis=1), slope.max(axis=1), slope.min(axis=1), t[.5] - t[.1], t[.9] - t[.5],
                    np.where(np.arange(w.shape[1]) / rate >= t[.1][:, None], 1 - z, 0).sum(axis=1).clip(-1e3 * rate, 1e3 * rate) / rate, (slope ** 2).sum(axis=1) / rate,
                    np.lib.stride_tricks.sliding_window_view(w, k, axis=1).std(axis=2).max(axis=1)]
    return np.column_stack(out)


def features(code, raw, clock):
    if code == "A":
        return transient(raw, clock.events, VALVE)[0]
    if code == "D":
        return shapes(raw, clock.events)
    late, offset = clock.late(raw["PS2"])
    if code == "C":
        return transient({s: moved(x, -offset, RATE[s]) for s, x in raw.items()}, clock.events, VALVE)[0]
    late = np.where(np.isfinite(late), late, offset[:, None])
    own = [transient({s: moved(x, -late[:, i], RATE[s]) for s, x in raw.items()}, [e], VALVE)[0] for i, e in enumerate(clock.events)]
    return np.hstack(own + [late[:, 1:] - late[:, :1]])


def part(raw, i):
    return {s: x[i] for s, x in raw.items()}


def fit(args, raw, y, plan, events):
    rows, scores = [], {}
    for split, folds in plan.items():
        made = []
        for a, b in folds:
            clock = Clock(raw["PS2"][a], events)
            F = features(args.config, raw, clock)
            made.append((F[a], F[b]))
        for seed in SEEDS:
            out = np.full((len(y), 4), np.nan)
            for name, (a, b), (Fa, Fb) in zip(FOLDS[split], folds, made):
                rf = new_forest().set_params(random_state=seed).fit(Fa, y[a])
                assert rf.classes_.tolist() == LEVELS[::-1]
                out[b] = rf.predict_proba(Fb)[:, ::-1]
                pred = np.array(LEVELS)[::-1][out[b][:, ::-1].argmax(axis=1)]
                rows.append({"config": args.config, "seed": seed, "split": split, "fold": name, "n_features": Fa.shape[1], **metrics(y[b], pred, 1 - out[b][:, 0], out[b].max(axis=1))})
            scores[f"{args.config}|{seed}|{split}"] = out
    np.savez_compressed(args.work / f"timing_{args.config}.npz", **scores)
    pd.DataFrame(rows).to_csv(args.work / f"timing_fit_{args.config}.csv", index=False)
    t = pd.DataFrame(rows)
    print(t[(t.seed == SEED) & (t.split != "GROUP")][["config", "split", "fold", "balanced_accuracy", "severe_recall_73", "false_negative_rate", "false_positive_rate"]].to_string(index=False))


def stress(args, raw, y, plan, events):
    rows = []
    for name, (a, b) in zip(FOLDS["LOCO"], plan["LOCO"]):
        clock, test = Clock(raw["PS2"][a], events), part(raw, b)
        rf = new_forest().fit(features(args.config, part(raw, a), clock), y[a])
        span = {s: float(np.subtract(*np.percentile(x[a], (99.9, .1)))) for s, x in raw.items()}
        rows.append({"kind": "tanpa_gangguan", "size": 0, "target": "", "required": True, "draw": 0, "fold": name, **score(rf, features(args.config, test, clock), y[b])})
        for kind, size, target, least in PLAN:
            for draw in range(3 if kind in RANDOM else 1):
                x = disturb(test, kind, size, target, np.random.default_rng(draw), span)
                rows.append({"kind": kind, "size": size, "target": target, "required": required(kind, size, least), "draw": draw, "fold": name, **score(rf, features(args.config, x, clock), y[b])})
        print(args.config, name, flush=True)
    pd.DataFrame(rows).assign(config=args.config).to_csv(args.work / f"timing_stress_{args.config}.csv", index=False)


def decide(args, raw, y, plan, events, Y):
    first = pd.concat([pd.read_csv(args.work / f"timing_fit_{c}.csv") for c in CONFIGS])
    hard = pd.concat([pd.read_csv(args.work / f"timing_stress_{c}.csv", keep_default_na=False) for c in CONFIGS])
    hard["lulus"] = (hard.balanced_accuracy >= .8) & (hard.false_negative_rate <= .1)
    old = pd.read_csv(OUT / "v2_3/metrics_per_fold.csv")
    old = old[(old.config == "E") & (old.split != "CHRONO")].balanced_accuracy.astype(float).to_numpy()
    new = first[(first.config == "A") & (first.split != "CHRONO")].balanced_accuracy.astype(float).to_numpy()
    save_csv("v2_5/valve_timing_metrics.csv", first)
    save_csv("v2_5/valve_timing_stress.csv", hard)
    out = {"events_s": events, "config_A_reproduces_V2.3_E": bool(np.allclose(np.sort(old), np.sort(new), atol=1e-4)), "configs": {}}
    for c in CONFIGS:
        f, h = first[(first.config == c) & (first.split == "LOCO")].astype({"balanced_accuracy": float}), hard[(hard.config == c) & hard.required]
        main, bad = f[f.seed == SEED], h[~h.lulus]
        worst = h.loc[h.balanced_accuracy.idxmin()]
        fnr = {lv: float(main[f"cm_{lv}_100"].sum() / main[f"n_{lv}"].sum()) for lv in LEVELS[1:]}
        out["configs"][c] = {"name": CONFIGS[c], "T1": bool(((main.balanced_accuracy >= .8) & (main.severe_recall_73 >= .9) & (main.false_negative_rate <= .1)).all()),
                             "T2": bool(f.groupby("fold").balanced_accuracy.agg(np.ptp).max() <= .05), "T3": bool(h.lulus.all()), "initial": main.set_index("fold")[["balanced_accuracy", "severe_recall_73", "false_negative_rate", "false_positive_rate"]].to_dict("index"),
                             "seed_range": f.groupby("fold").balanced_accuracy.agg(np.ptp).to_dict(), "called_healthy_by_level_LOCO": {lv: f"{int(main[f'cm_{lv}_100'].sum())} dari {int(main[f'n_{lv}'].sum())}" for lv in LEVELS[1:]}, "called_healthy_share": fnr,
                             "worst_required": {k: worst[k] for k in ("kind", "size", "target", "fold", "balanced_accuracy", "false_negative_rate")}, "worst_required_fnr": float(h.false_negative_rate.max()),
                             "failed_required": int(len(bad.drop_duplicates(["kind", "size", "target"]))), "required_perturbations": int(len(h[h.kind != "tanpa_gangguan"].drop_duplicates(["kind", "size", "target"])))}
    options = out["configs"]
    out["selected_for_multifault"] = min("BCD", key=lambda c: (-options[c]["worst_required"]["balanced_accuracy"], options[c]["worst_required_fnr"]))
    out["eligible"] = [c for c in "BCD" if all(options[c][t] for t in ("T1", "T2", "T3"))]
    rows, clock = [], Clock(raw["PS2"], events)   # deskriptif, bukan fitur: satu acuan dari semua siklus supaya antar-cooler dapat dibandingkan
    for name, (_, b) in zip(FOLDS["LOCO"], plan["LOCO"]):
        late, offset = clock.late(raw["PS2"][b])
        for lv in LEVELS:
            m = y[b] == lv
            q = lambda v: dict(zip(("p5", "p50", "p95"), np.nanpercentile(v, (5, 50, 95)) * 1e3))
            rows.append({"cooler": name, "valve": lv, "n": int(m.sum()), **{f"V10_{k}_ms": v for k, v in q(late[m, 0]).items()}, **{f"acuan_V11_{k}_ms": v for k, v in q(offset[m]).items()},
                         **{f"V10_minus_acuan_{k}_ms": v for k, v in q(late[m, 0] - offset[m]).items()}, "siklus_tanpa_acuan": int(np.isnan(late[m, 1:]).all(axis=1).sum())})
    save_csv("v2_5/valve_identifiability.csv", pd.DataFrame(rows))
    ident = pd.DataFrame(rows)
    margin = lambda k: float(ident[ident.valve == 90][f"{k}_p5_ms"].min() - ident[ident.valve == 100][f"{k}_p95_ms"].max())
    out["margin_ms_valve_90_p5_minus_valve_100_p95_all_coolers"] = {"jam tetap": margin("V10"), "terhadap acuan V11": margin("V10_minus_acuan")}
    save("v2_5/valve_timing_decision.json", plain(out))
    items = []
    for metric, name in (("balanced_accuracy", "Balanced accuracy"), ("false_negative_rate", "Valve rusak dianggap sehat")):
        for fold in FOLDS["LOCO"]:
            g = hard[(hard.fold == fold) & hard.kind.isin(["geser_awal_siklus", "tanpa_gangguan"])]
            items.append(dict(title=f"{name}, {fold}", x=(-100, 100, [-100, -50, 0, 50, 100]), y=(0, 1, [(0, "0%"), (.5, "50%"), (1, "100%")]), xlabel="semua sensor bergeser (ms)",
                              lines=[(COLORS[c], sorted(zip(g[g.config == c]["size"] * 1000, g[g.config == c][metric]))) for c in CONFIGS]))
    panels("v2_5/valve-timing-stress.svg", "Ketahanan empat cara terhadap pergeseran jam siklus", "Model dilatih dengan data asli; hanya data uji yang digeser. Simulasi sensitivitas, bukan bukti untuk mesin lain.", items, 3, size=(250, 130),
           legend=[(f"{c}: {n}", COLORS[c]) for c, n in CONFIGS.items()])
    print(pd.DataFrame(rows).round(1).to_string(index=False))
    print(json.dumps(plain(out), indent=1))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", required=True)
    ap.add_argument("--work", required=True, type=Path)
    ap.add_argument("--part", required=True, choices=["fit", "stress", "decide"])
    ap.add_argument("--config", choices=list(CONFIGS))
    args = ap.parse_args()
    _, Y = load(args.data)
    raw, y, plan = load_raw(args.data, VALVE), Y["valve"].to_numpy(), valve_splits(Y)
    events = find_events({s: x[plan["LOCO"][0][0]] for s, x in raw.items()})
    for folds in plan.values():
        for a, _ in folds:
            assert find_events(part(raw, a)) == events
    if args.part == "decide":
        decide(args, raw, y, plan, events, Y)
    else:
        {"fit": fit, "stress": stress}[args.part](args, raw, y, plan, events)


if __name__ == "__main__":
    main()
