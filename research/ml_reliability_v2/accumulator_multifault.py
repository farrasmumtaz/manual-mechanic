"""V2.4 bagian E: tiga susunan model pada fold yang identik. Ambang 0,8, pump, cooler, dan kode backend tetap.

python research/ml_reliability_v2/accumulator_multifault.py --data <folder UCI> --work <folder skor> --backend-modules <backend/node_modules>
"""
import argparse
from pathlib import Path

import numpy as np
import pandas as pd

from common import COMPONENTS, HEALTHY, OUT, SEED, json, load, new_forest, save, save_csv
from data import severity
from evaluate_reliability import MULTI_THRESHOLD
from multifault import NAMES, backend_decisions
from train import fit_anomaly
from valve_experiment import FOLDS, SEEDS
from valve_features import valve_splits


def summary(truth, pred, p):
    """Baris = komponen. Melewati ambang dipisah dari dikenali lewat kelas tebakan."""
    healthy = np.array([HEALTHY[c] for c in NAMES])[:, None]
    bad, called, over = truth != healthy, pred != healthy, np.round(p, 4) >= MULTI_THRESHOLD
    multi, flagged = bad.sum(axis=0) >= 2, over.sum(axis=0) >= 2
    hit, false = int((multi & flagged).sum()), int((~multi & flagged).sum())
    return {"n": len(multi), "n_multiple": int(multi.sum()), "detected": hit, "recall": hit / multi.sum(), "precision": hit / (hit + false) if hit + false else "NOT_EVALUABLE",
            "false_alarms": false, "n_not_multiple": int((~multi).sum()), "exact_match_all_components": int((truth == pred).all(axis=0).sum()), "faulty_components": int(bad.sum()),
            "faulty_components_called_healthy": int((bad & ~called).sum()), "faulty_components_below_threshold": int((bad & ~over).sum()),
            "accumulator_faulty_called_healthy": int((bad & ~called)[NAMES.index("accumulator")].sum()), "accumulator_healthy_over_threshold": int((~bad & over)[NAMES.index("accumulator")].sum())}, multi, flagged


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", required=True)
    ap.add_argument("--work", required=True, type=Path)
    ap.add_argument("--backend-modules", required=True)
    args = ap.parse_args()
    best = json.loads((OUT / "v2_4/accumulator_decision.json").read_text(encoding="utf-8"))["best_for_part_E"]
    X, Y = load(args.data)
    saved = {"valve": np.load(args.work / "valve_scores.npz"), "accumulator": np.load(args.work / "accumulator_scores.npz")}
    setups = {"1 semua baseline": ("A", "A"), "2 valve E, accumulator A": ("E", "A"), f"3 valve E, accumulator {best}": ("E", best)}
    truth = np.array([Y[c].to_numpy() for c in NAMES])
    iso, cutoff, _ = fit_anomaly(X, Y)
    anomaly = iso.score_samples(X)
    rows, flagged_by, payload, owner = [], {}, [], []
    for split, folds in valve_splits(Y).items():
        fixed = {}
        for c in ("cooler", "pump"):
            y, q = Y[c].to_numpy(), np.zeros((len(Y), len(COMPONENTS[c]["levels"])))
            known = np.zeros(len(Y), dtype=bool)
            for a, b in folds:
                rf = new_forest().fit(X.iloc[a], y[a])
                for i, v in enumerate(rf.classes_):
                    q[b, COMPONENTS[c]["levels"].index(v)] = rf.predict_proba(X.iloc[b])[:, i]
                known[b] = HEALTHY[c] in rf.classes_
            fixed[c] = (q, known)
        parts = {split: np.concatenate([b for _, b in folds])} if split != "LOCO" else {f"LOCO {f}": b for f, (_, b) in zip(FOLDS["LOCO"], folds)}
        for part, idx in parts.items():
            if not all(known[idx].all() for _, known in fixed.values()):
                rows += [{"setup": s, "seed": SEED, "split": part, "status": "NOT_EVALUABLE: cooler sehat tidak ada di data latih"} for s in setups]
                continue
            for name, (v, acc) in setups.items():
                for seed in SEEDS:
                    prob = {"cooler": fixed["cooler"][0], "pump": fixed["pump"][0], "valve": saved["valve"][f"{v}|{seed}|{split}"], "accumulator": saved["accumulator"][f"{acc}|{seed}|{split}"]}
                    pred = np.array([np.array(COMPONENTS[c]["levels"])[::1 if c == "pump" else -1][(prob[c] if c == "pump" else prob[c][:, ::-1])[idx].argmax(axis=1)] for c in NAMES])
                    p = np.array([np.clip(1 - prob[c][idx, 0], 0, 1) for c in NAMES])
                    r, multi, flagged = summary(truth[:, idx], pred, p)
                    rows.append({"setup": name, "seed": seed, "split": part, "status": "ok", **r})
                    if seed != SEED:
                        continue
                    flagged_by[part, name] = (idx, multi, flagged)
                    for j, t in enumerate(idx):
                        payload.append({"anomaly": {"score": anomaly[t], "threshold": cutoff, "is_anomaly": anomaly[t] < cutoff}, "source": "research", "out_of_range": [],
                                        "components": {c: {"level": int(pred[i, j]), "severity": severity(c, int(pred[i, j])), "confidence": prob[c][t].max(), "probs": dict(zip(COMPONENTS[c]["levels"], prob[c][t])), "p_degraded": p[i, j]} for i, c in enumerate(NAMES)}})
                        owner.append((part, name, bool(multi[j]), bool(flagged[j])))
    decided = pd.DataFrame(owner, columns=["split", "setup", "multi", "flagged"])
    result = backend_decisions(payload, args.backend_modules)
    assert [len(r["multiple_faults"]) >= 2 for r in result] == decided.flagged.tolist(), "aturan Python dan backend berbeda"
    decided["escalate"] = [r["next_step"] == "escalate" for r in result]
    table = pd.DataFrame(rows)
    save_csv("v2_4/multifault_three_setups.csv", table)
    changes = {}
    for part in dict.fromkeys(k for k, _ in flagged_by):
        sets = {}
        for name in setups:
            idx, multi, flagged = flagged_by[part, name]
            sets[name] = {"false": set(idx[flagged & ~multi].tolist()), "hit": set(idx[flagged & multi].tolist())}
        one, two, three = sets.values()
        changes[part] = {"false_alarms": [len(s["false"]) for s in sets.values()], "false_alarms_of_setup_2_gone_in_3": len(two["false"] - three["false"]), "new_false_alarms_in_3": len(three["false"] - two["false"]),
                         "detected": [len(s["hit"]) for s in sets.values()], "detections_of_setup_2_lost_in_3": len(two["hit"] - three["hit"]), "new_detections_in_3": len(three["hit"] - two["hit"]),
                         "backend_escalations_multiple": decided[(decided.split == part) & decided.multi].groupby("setup").escalate.sum().to_dict(), "backend_escalations_not_multiple": decided[(decided.split == part) & ~decided.multi].groupby("setup").escalate.sum().to_dict()}
    save("v2_4/multifault_three_setups.json", {"accumulator_candidate": best, "changes": changes})
    print(table[table.seed == SEED].drop(columns=["seed"]).to_string(index=False))
    print(json.dumps(changes, indent=1, default=int))


if __name__ == "__main__":
    main()
