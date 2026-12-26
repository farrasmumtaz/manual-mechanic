"""US-001: baseline valve harus sama dengan evaluation.json dan audit 25 Desember sebelum konfigurasi lain dilatih.

python research/ml_reliability_v2/valve_baseline.py --data <folder UCI>
"""
import argparse

import numpy as np
from sklearn.metrics import balanced_accuracy_score

from common import COMPONENTS, EVALUATION, SENSORS, condition_groups, dataset_hash, json, load, new_forest, save, splits
from evaluate_reliability import component_report
from valve_features import fold_hash, load_raw, per_second, valve_splits

# Balanced accuracy LOCO (cooler 100, 20, 3) dari audit 25 Desember 2026, seed 42, sebelum penelitian ini.
AUDIT = {"A": [.250, .321, .250], "B": [.744, .833, .250]}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", required=True)
    folder = ap.parse_args().data
    X, Y = load(folder)
    y, cooler, groups = Y["valve"].to_numpy(), Y["cooler"].to_numpy(), condition_groups(Y)
    saved = json.loads(EVALUATION.read_text(encoding="utf-8"))["splits"]
    plan, old = valve_splits(Y), splits(Y)
    checks = {}
    for name, key in (("GROUP", "group_by_condition"), ("CHRONO", "chronological_75_25")):
        assert all((a == c).all() and (b == d).all() for (a, b), (c, d) in zip(plan[name], old[key]))
        pred, p = [], []
        for a, b in plan[name]:
            rf = new_forest().fit(X.iloc[a], y[a])
            pred.append(rf.predict(X.iloc[b]))
            p.append(1 - rf.predict_proba(X.iloc[b])[:, list(rf.classes_).index(100)])
        test = np.concatenate([b for _, b in plan[name]])
        report = component_report(COMPONENTS["valve"], y[test], np.concatenate(pred), np.clip(np.concatenate(p), 0, 1), [])
        checks[f"{name}_identical_to_evaluation_json"] = report == saved[key]["components"]["valve"]
    assert all(not set(groups[a]) & set(groups[b]) for a, b in plan["GROUP"])
    assert all(not set(cooler[a]) & set(cooler[b]) for a, b in plan["LOCO"])
    # Audit itu menyimpan sinyal mentah sebagai float32; pembulatannya saja menggeser B di cooler 100 dari 0,748 ke 0,744.
    raw32 = {s: v.astype("float32").astype(float) for s, v in load_raw(folder, SENSORS).items()}
    for code, F in (("A", X.to_numpy()), ("B", per_second(raw32))):
        got = [balanced_accuracy_score(y[b], new_forest().fit(F[a], y[a]).predict(F[b])) for a, b in plan["LOCO"]]
        checks[f"LOCO_{code}"] = {"balanced_accuracy": got, "audit": AUDIT[code], "identical": np.round(got, 3).tolist() == AUDIT[code]}
    save("v2_3/baseline.json", {"dataset_sha256": dataset_hash(folder), "n": len(Y), "valve_counts": {lv: int((y == lv).sum()) for lv in COMPONENTS["valve"]["levels"]},
                                "folds": {k: [{"n_train": len(a), "n_test": len(b)} for a, b in v] for k, v in plan.items()}, "fold_sha256": {k: fold_hash(v) for k, v in plan.items()},
                                "forest": new_forest().get_params(), "checks": checks})
    print(json.dumps(checks, indent=1))
    assert checks["GROUP_identical_to_evaluation_json"] and checks["CHRONO_identical_to_evaluation_json"]
    assert checks["LOCO_A"]["identical"] and checks["LOCO_B"]["identical"]


if __name__ == "__main__":
    main()
