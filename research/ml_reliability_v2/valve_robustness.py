"""V2.4 bagian A: audit kebocoran, stress test, dan ablation kandidat valve E. Besaran gangguan dikunci di PRD V2.4.

python research/ml_reliability_v2/valve_robustness.py --data <folder UCI> --part audit|stress|ablation|chart
"""
import argparse
from itertools import product

import numpy as np
import pandas as pd

from charts import panels
from common import OUT, SEED, load, new_forest, save, save_csv
from valve_experiment import FOLDS, LEVELS, SEEDS, metrics
from valve_features import VALVE, find_events, load_raw, transient, valve_splits

RATE = {"PS1": 100, "PS2": 100, "PS3": 100, "FS1": 10}
KEEP = ["balanced_accuracy", "macro_f1", "recall_100", "recall_90", "recall_80", "recall_73", "false_negative_rate", "false_positive_rate", "mean_confidence_when_wrong", "share_wrong_with_confidence_ge_0.8"]


def moved(x, seconds, rate):
    """Sinyal terlambat `seconds` (satu angka atau satu per siklus); tepi ditahan, posisi antar-sampel diinterpolasi."""
    at = np.clip(np.arange(x.shape[1]) - np.broadcast_to(np.asarray(seconds, dtype=float).reshape(-1, 1), (len(x), 1)) * rate, 0, x.shape[1] - 1)
    lo = np.floor(at).astype(int)
    f = at - lo
    row = np.arange(len(x))[:, None]
    return x[row, lo] * (1 - f) + x[row, np.minimum(lo + 1, x.shape[1] - 1)] * f


def filled(x, lost):
    """Isi sampel yang hilang dengan interpolasi linear per siklus."""
    out, t = x.copy(), np.arange(x.shape[1])
    for i in np.flatnonzero(lost.any(axis=1)):
        ok = ~lost[i]
        out[i, lost[i]] = np.interp(t[lost[i]], t[ok], x[i, ok])
    return out


def disturb(raw, kind, size, target, rng, span):
    """Salinan data uji yang diganggu. span = rentang tiap sensor di data latih."""
    if kind == "geser_awal_siklus":
        return {s: moved(x, size, RATE[s]) for s, x in raw.items()}
    if kind == "geser_satu_sensor":
        return {s: moved(x, size, RATE[s]) if s == target else x for s, x in raw.items()}
    if kind == "noise":
        return {s: x + rng.normal(0, size * span[s], x.shape) for s, x in raw.items()}
    if kind == "sampel_hilang":
        return {s: filled(x, rng.random(x.shape) < size) for s, x in raw.items()}
    if kind == "celah_mulai_9.3":
        def gap(s, x):
            lost = np.zeros(x.shape, dtype=bool)
            lost[:, round(9.3 * RATE[s]):round((9.3 + size) * RATE[s])] = True
            return filled(x, lost)
        return {s: gap(s, x) for s, x in raw.items()}
    if kind.startswith("sampling_PS"):
        return {s: x[:, ::int(RATE[s] // size)] if RATE[s] == 100 else x for s, x in raw.items()}
    if kind == "offset":
        return {s: x + size * span[s] for s, x in raw.items()}
    if kind == "skala":
        return {s: x * (1 + size) for s, x in raw.items()}
    raise ValueError(kind)


PLAN = [("geser_awal_siklus", d * s, "", .05) for d in (.01, .02, .05, .1, .5) for s in (1, -1)]
PLAN += [("geser_satu_sensor", d * s, t, .05) for t in VALVE for d in (.01, .05, .1) for s in (1, -1)]
PLAN += [("noise", d, "", .005) for d in (.001, .005, .01, .02)] + [("sampel_hilang", d, "", .05) for d in (.01, .05, .2)]
PLAN += [("celah_mulai_9.3", d, "", .1) for d in (.1, .3, .5)] + [(k, r, "", 50) for k in ("sampling_PS_uji_saja", "sampling_PS_dilatih_ulang") for r in (50, 20, 10)]
PLAN += [("offset", d * s, "", .01) for d in (.005, .01, .02) for s in (1, -1)] + [("skala", d * s, "", .01) for d in (.01, .02, .05) for s in (1, -1)]
RANDOM = ("noise", "sampel_hilang")


def required(kind, size, minimum):
    """Termasuk syarat minimum: sebesar syarat itu atau lebih ringan."""
    return size >= minimum if kind.startswith("sampling") else abs(size) <= minimum + 1e-12


def predict(rf, F):
    q = rf.predict_proba(F)[:, ::-1]
    return np.array(LEVELS)[::-1][q[:, ::-1].argmax(axis=1)], q


def score(rf, F, truth):
    pred, q = predict(rf, F)
    m = metrics(truth, pred, 1 - q[:, 0], q.max(axis=1))
    return {k: m[k] for k in KEEP} | {"severe_called_healthy": int((np.isin(truth, (80, 73)) & (pred == 100)).sum())}


def clock_shift(raw, template, limit=1.0):
    """Pergeseran jam tiap siklus (detik) dari bentuk detik 17,5-50, saat valve tidak berpindah. template: rata-rata siklus latih."""
    total = 0
    n, k = 3250, round(limit * 100)
    for s in ("PS1", "PS2", "PS3"):
        d = lambda x: np.diff(x[:, 1750 - k:5000 + k + 1], axis=1)
        a, b = d(raw[s]), d(template[s][None])[0]
        a = a / (a.std(axis=1, keepdims=True) + 1e-9)
        ref = (b / b.std())[k:k + n]
        size = 8192
        total = total + np.fft.irfft(np.fft.rfft(a, size) * np.conj(np.fft.rfft(ref, size)), size)[:, :2 * k + 1]
    return (total.argmax(axis=1) - k) / 100


def prepare(args):
    _, Y = load(args.data)
    raw, y, plan = load_raw(args.data, VALVE), Y["valve"].to_numpy(), valve_splits(Y)
    events = find_events({s: x[plan["LOCO"][0][0]] for s, x in raw.items()})
    for a, _ in plan["LOCO"] + plan["GROUP"]:
        assert find_events({s: x[a] for s, x in raw.items()}) == events   # sama di semua fold, jadi fitur cukup dihitung sekali
    F, names = transient(raw, events, VALVE)
    return Y, raw, y, plan, events, F, names


def audit(args):
    Y, raw, y, plan, events, F, names = prepare(args)
    rng, first = np.random.default_rng(0), np.array([f"@{events[0]:.1f}s" in n for n in names])
    some = rng.choice(len(y), 25, replace=False)
    alone = np.vstack([transient({s: x[i:i + 1] for s, x in raw.items()}, events, VALVE)[0] for i in some])
    out = {"features_of_one_cycle_do_not_depend_on_others": bool(np.allclose(alone, F[some], atol=1e-9)), "feature_names_only_sensors": sorted({n.split(" ")[0] for n in names}),
           "duplicate_feature_rows": int(len(F) - len(np.unique(F, axis=0))), "events_s": events, "checks": {}}
    for k, (a, b) in enumerate(plan["LOCO"]):
        a_changed = {s: x.copy() for s, x in raw.items()}
        for x in a_changed.values():
            x[b] = rng.permuted(x[b], axis=1)
        rows = {"clean": score(new_forest().fit(F[a], y[a]), F[b], y[b])}
        rows["events_unchanged_when_test_data_is_scrambled"] = find_events({s: x[a] for s, x in a_changed.items()}) == events
        rows["shuffled_training_labels"] = [score(new_forest().fit(F[a], rng.permutation(y[a])), F[b], y[b])["balanced_accuracy"] for _ in range(3)]
        rows["only_other_four_load_changes"] = score(new_forest().fit(F[a][:, ~first], y[a]), F[b][:, ~first], y[b])["balanced_accuracy"]
        rows["only_first_load_change"] = score(new_forest().fit(F[a][:, first], y[a]), F[b][:, first], y[b])["balanced_accuracy"]
        out["checks"][FOLDS["LOCO"][k]] = rows
    save("v2_4/valve_leakage_audit.json", out)
    print(out)


def stress(args):
    Y, raw, y, plan, events, F, names = prepare(args)
    rows, clock = [], []
    models = []
    for name, (a, b) in zip(FOLDS["LOCO"], plan["LOCO"]):
        span = {s: float(np.subtract(*np.percentile(x[a], (99.9, .1)))) for s, x in raw.items()}
        models.append((name, a, b, new_forest().fit(F[a], y[a]), span, {s: x[a].mean(axis=0) for s, x in raw.items()}, {s: x[b] for s, x in raw.items()}))
        rows.append({"kind": "tanpa_gangguan", "size": 0, "target": "", "minimum": 0, "required": True, "draw": 0, "fold": name, **score(models[-1][3], F[b], y[b])})
    for kind, size, target, minimum in PLAN:
        if kind == "sampling_PS_dilatih_ulang":
            low = transient(disturb(raw, kind, size, "", None, None), events, VALVE)[0]
        for name, a, b, rf, span, _, test in models:
            for draw in range(3 if kind in RANDOM else 1):
                if kind == "sampling_PS_dilatih_ulang":
                    s = score(new_forest().fit(low[a], y[a]), low[b], y[b])
                else:
                    s = score(rf, transient(disturb(test, kind, size, target, np.random.default_rng(draw), span), events, VALVE)[0], y[b])
                rows.append({"kind": kind, "size": size, "target": target, "minimum": minimum, "required": required(kind, size, minimum), "draw": draw, "fold": name, **s})
        print(kind, size, target, flush=True)
    for shift, (name, a, b, rf, span, template, test) in product((0, .05, -.05, .1, -.1, .5, -.5), models):
        x = {s: moved(v, shift, RATE[s]) for s, v in test.items()}
        found = clock_shift(x, template)
        fixed = {s: moved(v, -found, RATE[s]) for s, v in x.items()}
        clock.append({"shift": shift, "fold": name, "clock_error_p50": float(np.median(np.abs(found - shift))), "clock_error_p99": float(np.percentile(np.abs(found - shift), 99)),
                      **score(rf, transient(fixed, events, VALVE)[0], y[b])})
    table = pd.DataFrame(rows)
    table["lulus"] = (table.balanced_accuracy >= .8) & (table.false_negative_rate <= .1)
    save_csv("v2_4/valve_stress.csv", table)
    save_csv("v2_4/valve_clock_correction.csv", pd.DataFrame(clock))
    worst = table.groupby(["kind", "size", "target"]).agg(required=("required", "first"), balanced_accuracy=("balanced_accuracy", "min"), macro_f1=("macro_f1", "min"), fnr=("false_negative_rate", "max"),
                                                          fpr=("false_positive_rate", "max"), severe=("severe_called_healthy", "max"), lulus=("lulus", "all")).reset_index()
    need = worst[worst.required & (worst.kind != "tanpa_gangguan")]
    save("v2_4/valve_stress_summary.json", {"robust": bool(need.lulus.all()), "required_passed": {k: bool(g.lulus.all()) for k, g in need.groupby("kind")}, "failed_required": need[~need.lulus].astype(object).to_dict("records")})
    print(worst.to_string(index=False))
    print(pd.DataFrame(clock)[["shift", "fold", "clock_error_p50", "clock_error_p99", "balanced_accuracy", "false_negative_rate", "false_positive_rate"]].to_string(index=False))


def ablation(args):
    Y, raw, y, plan, events, F, names = prepare(args)
    owner = np.array([n.split(" ")[0] for n in names])
    sets = {"E lengkap": VALVE, **{f"tanpa {s}": [v for v in VALVE if v != s] for s in VALVE}, **{f"hanya {s}": [s] for s in VALVE}}
    rows, shuffled = [], []
    for (label, sensors), seed in product(sets.items(), SEEDS):
        use = np.isin(owner, sensors)
        for split in ("LOCO", "GROUP"):
            for fold, (a, b) in zip(FOLDS[split], plan[split]):
                rf = new_forest().set_params(random_state=seed).fit(F[a][:, use], y[a])
                rows.append({"set": label, "n_features": int(use.sum()), "seed": seed, "split": split, "fold": fold, **score(rf, F[b][:, use], y[b])})
                if label == "E lengkap" and seed == SEED and split == "LOCO":
                    for s in VALVE:   # sensor diacak antar-siklus uji: seberapa besar model penuh bergantung padanya
                        got = []
                        for draw in range(5):
                            G = F[b].copy()
                            G[:, owner == s] = G[np.random.default_rng(draw).permutation(len(b))][:, owner == s]
                            got.append(score(rf, G, y[b]))
                        shuffled.append({"sensor": s, "fold": fold, "importance": float(rf.feature_importances_[owner == s].sum()), "balanced_accuracy": float(np.mean([g["balanced_accuracy"] for g in got])),
                                         "false_negative_rate": float(np.mean([g["false_negative_rate"] for g in got]))})
        print(label, seed, flush=True)
    table = pd.DataFrame(rows)
    save_csv("v2_4/valve_ablation.csv", table)
    save_csv("v2_4/valve_sensor_shuffled.csv", pd.DataFrame(shuffled))
    print(table[table.split == "LOCO"].groupby(["set", "fold"])[["balanced_accuracy", "false_negative_rate"]].agg(["min", "max"]).to_string())
    print(pd.DataFrame(shuffled).to_string(index=False))


def chart(_):
    t = pd.read_csv(OUT / "v2_4/valve_stress.csv")
    colors = {"cooler 100": "#2a78d6", "cooler 20": "#1baf7a", "cooler 3": "#4a3aa7"}
    clean = t[t.kind == "tanpa_gangguan"].set_index("fold")
    items = []
    for kind, title, unit, scale, limit in (("geser_awal_siklus", "Jam siklus bergeser", "detik (minus = lebih awal)", 1, .11), ("noise", "Noise sensor", "% rentang", 100, 3), ("skala", "Skala amplitudo", "%", 100, 6)):
        g = t[(t.kind == kind) & (t["size"].abs() * scale <= limit)]
        ends = sorted({0., *(g["size"] * scale).round(3)})
        for metric, name in (("balanced_accuracy", "balanced accuracy"), ("false_negative_rate", "valve rusak dianggap sehat")):
            worst = g.groupby(["fold", "size"])[metric].agg("min" if metric == "balanced_accuracy" else "max")
            lines = [(c, sorted([(k * scale, v) for k, v in worst[f].items()] + [(0., clean.loc[f, metric])])) for f, c in colors.items()]
            items.append(dict(title=f"{title}: {name}", x=(ends[0], ends[-1], [ends[0], 0, ends[-1]] if ends[0] else [0, ends[-1]]), y=(0, 1, [(0, "0%"), (.5, "50%"), (1, "100%")]), xlabel=unit, lines=lines))
    panels("v2_4/valve-stress.svg", "Valve E tahan terhadap noise dan skala, tetapi rapuh terhadap jam siklus", "Model dilatih dengan data asli; hanya data uji yang diganggu. Simulasi sensitivitas, bukan bukti untuk mesin lain.",
           items, 2, size=(330, 130), legend=[(f"{f} disisihkan", c) for f, c in colors.items()])


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", required=True)
    ap.add_argument("--part", required=True, choices=["audit", "stress", "ablation", "chart"])
    args = ap.parse_args()
    {"audit": audit, "stress": stress, "ablation": ablation, "chart": chart}[args.part](args)
