"""US-003 sampai US-005: lima representasi fitur, Random Forest dan fold yang sama.

python research/ml_reliability_v2/valve_experiment.py --data <folder UCI> --work <folder sementara>

--work menyimpan skor per siklus untuk valve_multifault.py. Tidak ada model yang ditulis ke disk.
"""
import argparse
import time
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.metrics import confusion_matrix

from charts import panels
from common import COMPONENTS, SENSORS, dataset_hash, heatmap, load, new_forest, save, save_csv
from valve_features import FAST, VALVE, find_events, fold_hash, load_raw, per_second, transient, valve_splits

LEVELS = COMPONENTS["valve"]["levels"]
SEEDS = [42, 1, 2, 3]
CONFIGS = {"A": "34 fitur mean/std", "B": "per detik", "C": "transien 9 sensor", "D": "A + C", "E": "transien PS1-3, FS1"}
COLORS = {"A": "#8a94a3", "B": "#2a78d6", "C": "#1baf7a", "D": "#eda100", "E": "#4a3aa7"}
FOLDS = {"GROUP": [f"lipatan {i}" for i in range(1, 6)], "LOCO": ["cooler 100", "cooler 20", "cooler 3"], "CHRONO": ["25% terakhir"]}
NE = "NOT_EVALUABLE"


def metrics(truth, pred, p, conf, levels=LEVELS):
    """Semua metrik US-005 untuk satu fold. Metrik tanpa penyebut = NOT_EVALUABLE. levels: sehat dulu, paling parah terakhir."""
    cm = confusion_matrix(truth, pred, labels=levels)
    n, called = cm.sum(axis=1), cm.sum(axis=0)
    bad, flagged, wrong = truth != levels[0], pred != levels[0], truth != pred
    ratio = lambda a, b: float(a / b) if b else NE
    recall = [ratio(cm[i, i], n[i]) for i in range(4)]
    precision = [ratio(cm[i, i], called[i]) for i in range(4)]
    f1 = [2 * cm[i, i] / (n[i] + called[i]) if n[i] + called[i] else 0. for i in range(4)]
    complete = bool((n > 0).all())
    return {"n": len(truth), "accuracy": float((~wrong).mean()), "balanced_accuracy": float(np.mean(recall)) if complete else NE, "macro_f1": float(np.mean(f1)) if complete else NE,
            "fault_recall": ratio((flagged & bad).sum(), bad.sum()), f"severe_recall_{levels[-1]}": recall[3], "false_negative_rate": ratio((~flagged & bad).sum(), bad.sum()),
            "false_positive_rate": ratio((flagged & ~bad).sum(), (~bad).sum()), "mean_confidence_when_wrong": float(conf[wrong].mean()) if wrong.any() else NE,
            "share_wrong_with_confidence_ge_0.8": float((conf[wrong] >= .8).mean()) if wrong.any() else NE,
            "false_negatives": int((~flagged & bad).sum()), "false_negatives_over_0.8": int((bad & (np.round(p, 4) < .8)).sum()),
            **{f"n_{lv}": int(k) for lv, k in zip(levels, n)}, **{f"precision_{lv}": v for lv, v in zip(levels, precision)}, **{f"recall_{lv}": v for lv, v in zip(levels, recall)},
            **{f"cm_{a}_{b}": int(cm[i, j]) for i, a in enumerate(levels) for j, b in enumerate(levels)}}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", required=True)
    ap.add_argument("--work", required=True, type=Path)
    args = ap.parse_args()
    X, Y = load(args.data)
    raw, y, plan = load_raw(args.data, SENSORS), Y["valve"].to_numpy(), valve_splits(Y)
    fixed = {"A": X.to_numpy(), "B": per_second(raw)}
    fast = {s: raw[s] for s in FAST}
    events = {split: [find_events({s: x[a] for s, x in fast.items()}) for a, _ in folds] for split, folds in plan.items()}
    cache = {}

    def features(code, ev):
        """Kejadian tiap fold dicari dari siklus latihnya; fold dengan kejadian yang sama memakai hitungan yang sama."""
        if code in fixed:
            return fixed[code]
        key = (code, tuple(ev))
        if key not in cache:
            cache[key] = np.hstack([fixed["A"], features("C", ev)]) if code == "D" else transient(raw, ev, FAST if code == "C" else VALVE)[0]
        return cache[key]

    rows, scores, importance, cost = [], {}, {}, {}
    for code in CONFIGS:
        for seed in SEEDS:
            for split, folds in plan.items():
                out = np.full((len(y), 4), np.nan)
                for k, (a, b) in enumerate(folds):
                    F = features(code, events[split][k])
                    rf = new_forest().set_params(random_state=seed).fit(F[a], y[a])
                    assert rf.classes_.tolist() == LEVELS[::-1]
                    out[b] = rf.predict_proba(F[b])[:, ::-1]
                    pred = np.array(LEVELS)[::-1][out[b][:, ::-1].argmax(axis=1)]   # urutan sama dengan rf.predict saat seri
                    rows.append({"config": code, "seed": seed, "split": split, "fold": FOLDS[split][k], "n_features": F.shape[1], "n_train": len(a), **metrics(y[b], pred, 1 - out[b][:, 0], out[b].max(axis=1))})
                    if seed == 42 and split == "LOCO" and code in "CDE":
                        names = (list(X.columns) if code == "D" else []) + transient({s: x[:1] for s, x in raw.items()}, events[split][k], VALVE if code == "E" else FAST)[1]
                        top = np.argsort(-rf.feature_importances_)[:8]
                        importance[f"{code}, {FOLDS[split][k]} disisihkan"] = {names[i]: float(rf.feature_importances_[i]) for i in top}
                    if seed == 42 and split == "LOCO" and k == 0:
                        one, t = F[b[:1]], []
                        for _ in range(20):
                            t0 = time.perf_counter()
                            rf.predict_proba(one)
                            t.append(time.perf_counter() - t0)
                        single = {s: x[:1] for s, x in raw.items()}
                        t0 = time.perf_counter()
                        for _ in range(20):
                            if code == "B":
                                per_second(single)
                            elif code != "A":
                                transient(single, events[split][k], VALVE if code == "E" else FAST)
                        cost[code] = {"n_features": F.shape[1], "forest_ms_per_cycle": float(np.median(t) * 1e3), "feature_ms_per_cycle": (time.perf_counter() - t0) / 20 * 1e3 if code != "A" else None,
                                      "raw_values_needed_per_cycle": {"A": 0, "B": 60 * 17}.get(code, sum(raw[s].shape[1] for s in (VALVE if code == "E" else FAST)))}
                scores[f"{code}|{seed}|{split}"] = out
        print(code, "selesai", flush=True)

    table = pd.DataFrame(rows)
    save_csv("v2_3/metrics_per_fold.csv", table)
    args.work.mkdir(parents=True, exist_ok=True)
    np.savez_compressed(args.work / "valve_scores.npz", **scores)
    params = [{**new_forest().set_params(random_state=s).get_params()} for s in SEEDS]
    assert all({k: v for k, v in p.items() if k != "random_state"} == {k: v for k, v in params[0].items() if k != "random_state"} for p in params)
    save("v2_3/experiment.json", {"dataset_sha256": dataset_hash(args.data), "configs": CONFIGS, "seeds": SEEDS, "forest": params[0], "events_per_fold_s": events,
                                  "fold_sha256": {k: fold_hash(v) for k, v in plan.items()}, "n_fits": len(table), "cost": cost, "top_features": importance})

    main_seed = table[table.seed == 42]
    items = []
    for metric, label in (("balanced_accuracy", "Balanced accuracy"), ("severe_recall_73", "Recall valve 73"), ("false_negative_rate", "Rusak dianggap sehat")):
        for split in ("LOCO", "GROUP"):
            t = main_seed[main_seed.split == split]
            names = FOLDS[split]
            items.append(dict(title=f"{label}, {'cooler disisihkan' if split == 'LOCO' else 'per kondisi'}", x=(-.5, len(names) - .5, [(i, f.replace("lipatan ", "")) for i, f in enumerate(names)]),
                              y=(0, 1, [(0, "0%"), (.5, "50%"), (1, "100%")]), xlabel="" if split == "LOCO" else "lipatan",
                              bars=[(COLORS[c], i + (j - 2) * (.16 if split == "LOCO" else .17), float(t[(t.config == c) & (t.fold == f)][metric].iloc[0]), 18 if split == "LOCO" else 11) for i, f in enumerate(names) for j, c in enumerate(CONFIGS)]))
    panels("v2_3/config-comparison.svg", "Perbandingan lima representasi fitur valve, Random Forest sama, seed 42", "Angka tepatnya ada di metrics_per_fold.csv. Dua panel terbawah: makin rendah makin baik.",
           items, 2, size=(400, 150), legend=[(f"{c}: {n}", COLORS[c]) for c, n in CONFIGS.items()])
    for split in ("LOCO", "GROUP", "CHRONO"):
        t = main_seed[main_seed.split == split]
        cms = {c: np.array([[t[t.config == c][f"cm_{a}_{b}"].sum() for b in LEVELS] for a in LEVELS]) for c in CONFIGS}
        heatmap(f"v2_3/confusion-{split}.svg", f"Confusion matrix valve, {split}, gabungan semua fold, seed 42", "Baris = kondisi sebenarnya, kolom = tebakan, warna = bagian dari baris.",
                [(f"{c}: {CONFIGS[c]}", LEVELS, LEVELS, cm / cm.sum(axis=1, keepdims=True), cm) for c, cm in cms.items()], cell=(46, 30), left=56)
    show = main_seed[main_seed.split != "GROUP"][["config", "split", "fold", "balanced_accuracy", "macro_f1", "severe_recall_73", "false_negative_rate", "false_positive_rate"]]
    print(show.to_string(index=False))


if __name__ == "__main__":
    main()
