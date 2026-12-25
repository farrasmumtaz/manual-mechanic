"""US-006: hanya skor valve yang diganti; model cooler, pump, accumulator, ambang 0,8, dan kode backend tetap.

python research/ml_reliability_v2/valve_multifault.py --data <folder UCI> --work <folder dari valve_experiment.py> --backend-modules <backend/node_modules>
"""
import argparse
from collections import Counter
from pathlib import Path

import numpy as np
import pandas as pd

from common import COMPONENTS, HEALTHY, load, new_forest, save, save_csv
from data import severity
from evaluate_reliability import MULTI_THRESHOLD
from multifault import backend_decisions
from train import fit_anomaly
from valve_experiment import CONFIGS, FOLDS, LEVELS, SEEDS
from valve_features import valve_splits

NAMES = list(COMPONENTS)


def tally(truth, pred, p):
    """truth/pred: tingkat per komponen, p: p_degraded; baris = komponen. 'Dikenali' (kelas tebakan rusak) dipisah dari 'melewati ambang'."""
    bad = np.array([truth[i] != HEALTHY[c] for i, c in enumerate(NAMES)])
    called = np.array([pred[i] != HEALTHY[c] for i, c in enumerate(NAMES)])
    over = np.round(p, 4) >= MULTI_THRESHOLD
    multi, flagged, v = bad.sum(axis=0) >= 2, over.sum(axis=0) >= 2, NAMES.index("valve")
    count = lambda x: {str(k): int(n) for k, n in sorted(Counter(x.tolist()).items())}
    return {"n": len(multi), "n_multiple": int(multi.sum()), "n_not_multiple": int((~multi).sum()),
            "multiple_detected": int((flagged & multi).sum()), "multiple_false_alarms": int((flagged & ~multi).sum()),
            "flagged_with_two_true_faults_over_threshold": int(((over & bad).sum(axis=0) >= 2)[multi].sum()),
            "valve_faulty": int(bad[v].sum()), "valve_faulty_called_healthy": int((bad[v] & ~called[v]).sum()), "valve_faulty_below_threshold": int((bad[v] & ~over[v]).sum()),
            "valve_healthy_over_threshold": int((~bad[v] & over[v]).sum()),
            "faults_recognised_per_multiple_cycle": count((bad & called).sum(axis=0)[multi]), "exact_levels_per_multiple_cycle": count((truth == pred).sum(axis=0)[multi]),
            "true_faults_over_threshold_per_multiple_cycle": count((bad & over).sum(axis=0)[multi]),
            "mean_faults_recognised": float((bad & called).sum(axis=0)[multi].mean()), "mean_true_faults_over_threshold": float((bad & over).sum(axis=0)[multi].mean())}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", required=True)
    ap.add_argument("--work", required=True, type=Path)
    ap.add_argument("--backend-modules", required=True)
    args = ap.parse_args()
    X, Y = load(args.data)
    scores, plan, n = np.load(args.work / "valve_scores.npz"), valve_splits(Y), len(Y)
    iso, cutoff, _ = fit_anomaly(X, Y)   # sama untuk semua konfigurasi; siklus sehat yang melatihnya ikut diuji
    anomaly = iso.score_samples(X)
    rows, summary, payload, owner = [], {}, [], []
    for split, folds in plan.items():
        level, p, conf = (np.full((4, n), np.nan) for _ in range(3))
        proba = {}
        for c in ("cooler", "pump", "accumulator"):
            i, y = NAMES.index(c), Y[c].to_numpy()
            for a, b in folds:
                rf = new_forest().fit(X.iloc[a], y[a])
                q = rf.predict_proba(X.iloc[b])
                level[i, b], conf[i, b] = rf.classes_[q.argmax(axis=1)], q.max(axis=1)
                if HEALTHY[c] in rf.classes_:
                    p[i, b] = np.clip(1 - q[:, list(rf.classes_).index(HEALTHY[c])], 0, 1)
                proba.update({(c, int(t)): dict(zip(rf.classes_.tolist(), r)) for t, r in zip(b, q)})
        truth = np.array([Y[c].to_numpy() for c in NAMES])
        tested = np.concatenate([b for _, b in folds])
        usable = np.array([t for t in tested if not np.isnan(p[[0, 2, 3], t]).any()])
        parts = {split: usable} if split != "LOCO" else {f"LOCO {f}": b for f, (_, b) in zip(FOLDS["LOCO"], folds)}
        for part, idx in parts.items():
            if np.isnan(p[[0, 2, 3]][:, idx]).any():
                summary[part] = {"status": "NOT_EVALUABLE", "reason": "tingkat cooler sehat tidak ada di data latih, jadi p_degraded cooler tidak terdefinisi"}
                continue
            for code in CONFIGS:
                for seed in SEEDS:
                    s = scores[f"{code}|{seed}|{split}"]
                    v = NAMES.index("valve")
                    level[v], conf[v], p[v] = np.array(LEVELS)[::-1][s[:, ::-1].argmax(axis=1)], s.max(axis=1), np.clip(1 - s[:, 0], 0, 1)
                    r = tally(truth[:, idx], level[:, idx], p[:, idx])
                    rows.append({"config": code, "seed": seed, "split": part, **{k: x for k, x in r.items() if not isinstance(x, dict)}})
                    if seed != 42:
                        continue
                    summary.setdefault(part, {})[code] = r
                    multi = np.array([truth[i, idx] != HEALTHY[c] for i, c in enumerate(NAMES)]).sum(axis=0) >= 2
                    for t, m in zip(idx, multi):
                        prob = lambda c: dict(zip(LEVELS, s[t])) if c == "valve" else proba[c, int(t)]
                        payload.append({"anomaly": {"score": anomaly[t], "threshold": cutoff, "is_anomaly": anomaly[t] < cutoff}, "source": "research", "out_of_range": [],
                                        "components": {c: {"level": int(level[i, t]), "severity": severity(c, int(level[i, t])), "confidence": conf[i, t], "probs": prob(c), "p_degraded": p[i, t]} for i, c in enumerate(NAMES)}})
                        owner.append((part, code, bool(m)))
    result = backend_decisions(payload, args.backend_modules)
    decided = pd.DataFrame(owner, columns=["split", "config", "multi"])
    decided["next"], decided["rule"], decided["state"] = [r["next_step"] for r in result], [len(r["multiple_faults"]) >= 2 for r in result], [r["state"] for r in result]
    for (part, code), g in decided.groupby(["split", "config"]):
        r = summary[part][code]
        assert int(g.rule[g.multi].sum()) == r["multiple_detected"] and int(g.rule[~g.multi].sum()) == r["multiple_false_alarms"], "aturan Python dan backend berbeda"
        r["backend_next_step_multiple"] = g.next[g.multi].value_counts().to_dict()
        r["backend_next_step_not_multiple"] = g.next[~g.multi].value_counts().to_dict()
        r["backend_state_multiple"] = g.state[g.multi].value_counts().to_dict()
    table = pd.DataFrame(rows)
    save_csv("v2_3/multifault_by_config.csv", table)
    save("v2_3/multifault_by_config.json", summary)
    print(table[table.seed == 42].drop(columns=["seed", "n"]).to_string(index=False))


if __name__ == "__main__":
    main()
