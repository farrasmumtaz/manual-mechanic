"""V2.5 bagian 4: empat susunan pada fold yang identik. Ambang 0,8, cooler, accumulator, dan kode backend tetap.

python research/ml_reliability_v2/timing_multifault.py --data <folder UCI> --old <folder skor V2.3-V2.4> --work <folder skor V2.5> --backend-modules <backend/node_modules>
"""
import argparse
from pathlib import Path

import numpy as np
import pandas as pd

from accumulator_multifault import summary
from common import COMPONENTS, HEALTHY, OUT, SEED, json, load, new_forest, plain, save, save_csv
from data import severity
from evaluate_reliability import MULTI_THRESHOLD
from multifault import NAMES, backend_decisions
from train import fit_anomaly
from valve_experiment import FOLDS, SEEDS
from valve_features import valve_splits


def severe(truth, p):
    """Komponen pada tingkat terparah: berapa yang p_degraded-nya melewati ambang; dan siklus majemuk yang memuatnya."""
    worst = truth == np.array([COMPONENTS[c]["levels"][-1] for c in NAMES])[:, None]
    over = np.round(p, 4) >= MULTI_THRESHOLD
    multi = (truth != np.array([HEALTHY[c] for c in NAMES])[:, None]).sum(axis=0) >= 2
    cycles = multi & worst.any(axis=0)
    return {"severe_components": int(worst.sum()), "severe_components_over_threshold": int((worst & over).sum()), "severe_fault_recall": (worst & over).sum() / worst.sum() if worst.any() else "NOT_EVALUABLE",
            "severe_multiple_cycles": int(cycles.sum()), "severe_multiple_detected": int((cycles & (over.sum(axis=0) >= 2)).sum())}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", required=True)
    ap.add_argument("--old", required=True, type=Path)
    ap.add_argument("--work", required=True, type=Path)
    ap.add_argument("--backend-modules", required=True)
    args = ap.parse_args()
    read = lambda f: json.loads((OUT / f).read_text(encoding="utf-8"))["selected_for_multifault"]
    v, c = read("v2_5/valve_timing_decision.json"), read("v2_5/pump_calibration.json")
    X, Y = load(args.data)
    base, acc, pump = np.load(args.old / "valve_scores.npz"), np.load(args.old / "accumulator_scores.npz"), np.load(args.work / "pump_scores.npz")
    timing = {k: np.load(args.work / f"timing_{k}.npz") for k in {"A", v}}
    setups = {"1 semua baseline": (base, "A", "A"), "2 valve E asli": (timing["A"], "A", "A"), f"3 valve {v}": (timing[v], v, "A"), f"4 valve {v} + pump {c}": (timing[v], v, c)}
    truth, levels = np.array([Y[n].to_numpy() for n in NAMES]), {n: np.array(COMPONENTS[n]["levels"]) for n in NAMES}
    iso, cutoff, _ = fit_anomaly(X, Y)
    anomaly = iso.score_samples(X)
    rows, payload, owner = [], [], []
    for split, folds in valve_splits(Y).items():
        y, cooler, known = Y["cooler"].to_numpy(), np.zeros((len(Y), 3)), np.zeros(len(Y), dtype=bool)
        for a, b in folds:
            rf = new_forest().fit(X.iloc[a], y[a])
            for i, value in enumerate(rf.classes_):
                cooler[b, COMPONENTS["cooler"]["levels"].index(value)] = rf.predict_proba(X.iloc[b])[:, i]
            known[b] = 100 in rf.classes_
        parts = {f"{split} {f}": b for f, (_, b) in zip(FOLDS[split], folds)}
        if split == "GROUP":
            parts["GROUP gabungan"] = np.concatenate([b for _, b in folds])
        for part, idx in parts.items():
            if not known[idx].all():
                rows += [{"setup": s, "seed": SEED, "part": part, "status": "NOT_EVALUABLE: cooler sehat tidak ada di data latih"} for s in setups]
                continue
            for name, (source, code, method) in setups.items():
                for seed in SEEDS:
                    prob = {"cooler": cooler, "pump": pump[f"{method}|{seed}|{split}"], "valve": source[f"{code}|{seed}|{split}"], "accumulator": acc[f"A|{seed}|{split}"]}
                    pred = np.array([levels[n][prob[n][idx].argmax(axis=1)] if n == "pump" else levels[n][::-1][prob[n][idx][:, ::-1].argmax(axis=1)] for n in NAMES])
                    p = np.array([np.clip(1 - prob[n][idx, 0], 0, 1) for n in NAMES])
                    r, multi, flagged = summary(truth[:, idx], pred, p)
                    rows.append({"setup": name, "seed": seed, "part": part, "status": "ok", **r, "false_alarm_rate": r["false_alarms"] / r["n_not_multiple"] if r["n_not_multiple"] else np.nan, "exact_match_rate": r["exact_match_all_components"] / r["n"], **severe(truth[:, idx], p)})
                    if seed != SEED or part == "GROUP gabungan":
                        continue
                    for j, t in enumerate(idx):
                        payload.append({"anomaly": {"score": anomaly[t], "threshold": cutoff, "is_anomaly": anomaly[t] < cutoff}, "source": "research", "out_of_range": [],
                                        "components": {n: {"level": int(pred[i, j]), "severity": severity(n, int(pred[i, j])), "confidence": prob[n][t].max(), "probs": dict(zip(COMPONENTS[n]["levels"], prob[n][t])), "p_degraded": p[i, j]} for i, n in enumerate(NAMES)}})
                        owner.append((part, name, bool(multi[j]), bool(flagged[j])))
    decided, result = pd.DataFrame(owner, columns=["part", "setup", "multi", "flagged"]), backend_decisions(payload, args.backend_modules)
    assert [len(r["multiple_faults"]) >= 2 for r in result] == decided.flagged.tolist(), "aturan Python dan backend berbeda"
    decided["escalate"] = [r["next_step"] == "escalate" for r in result]
    table = pd.DataFrame(rows).drop(columns=["accumulator_faulty_called_healthy", "accumulator_healthy_over_threshold"])
    save_csv("v2_5/multifault_four_setups.csv", table)
    ok = table[(table.status == "ok") & (table.seed == SEED)].set_index(["setup", "part"])
    judged_parts = [p for p in dict.fromkeys(ok.index.get_level_values(1)) if p != "GROUP gabungan" and not p.startswith("CHRONO")]
    first, verdict = next(iter(setups)), {}
    for name in list(setups)[1:]:
        checks = {p: {"recall_not_lower": bool(ok.loc[(name, p)].recall >= ok.loc[(first, p)].recall), "false_alarm_not_worse_1pp": bool(ok.loc[(name, p)].false_alarm_rate <= ok.loc[(first, p)].false_alarm_rate + .01)} for p in judged_parts}
        worst = min(judged_parts, key=lambda p: ok.loc[(name, p)].recall)
        verdict[name] = {"better_than_baseline": all(all(k.values()) for k in checks.values()), "checks": checks, "worst_part_recall": {worst: float(ok.loc[(name, worst)].recall)}}
    save("v2_5/multifault_four_setups.json", plain({"valve_candidate": v, "pump_method": c, "verdict": verdict, "backend_matches_python_cycles": len(result),
                                                   "backend_escalations": {f"{p} | {s} | {'majemuk' if m else 'tidak majemuk'}": f"{int(g.escalate.sum())} dari {len(g)}" for (p, s, m), g in decided.groupby(["part", "setup", "multi"])}}))
    show = table[(table.seed == SEED) & (table.status == "ok")]
    print(show[["part", "setup", "n_multiple", "detected", "recall", "precision", "false_alarms", "n_not_multiple", "exact_match_rate", "severe_fault_recall", "severe_multiple_cycles", "severe_multiple_detected"]].round(3).to_string(index=False))
    print(json.dumps(plain(verdict), indent=1))


if __name__ == "__main__":
    main()
