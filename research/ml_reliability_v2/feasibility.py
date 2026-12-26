"""V2.4 bagian F: ukuran data dan biaya komputasi per siklus. Analisis saja, tidak ada integrasi.

python research/ml_reliability_v2/feasibility.py --data <folder UCI>
"""
import argparse
import json
import time

import numpy as np
import shap

from accumulator_features import prepare, start_features
from common import new_forest, save
from valve_features import VALVE, transient


def ms(f, n=20):
    t = []
    for _ in range(n):
        t0 = time.perf_counter()
        f()
        t.append(time.perf_counter() - t0)
    return float(np.median(t) * 1e3)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", required=True)
    X, Y, raw, plan, C, names, _ = prepare(ap.parse_args().data)
    a, b = plan["LOCO"][0]
    one = {s: x[b[:1]] for s, x in raw.items()}
    events = sorted({float(n.split("@")[1].split("s")[0]) for n in names} - {0.})
    size = lambda d: len(json.dumps(d, separators=(",", ":")).encode())
    sets = {"baseline 34 mean/std": (X.to_numpy(), list(X.columns), "valve"), "valve E": (C[:, :200], names[:200], "valve"), "accumulator D (tidak layak)": (np.hstack([X.to_numpy(), C]), list(X.columns) + names, "accumulator")}
    out = {"raw_values_per_cycle": {s: int(x.shape[1]) for s, x in one.items()}, "raw_float32_bytes_per_cycle": int(sum(x.shape[1] for x in one.values()) * 4),
           "raw_json_bytes_per_cycle": size({s: np.round(x[0], 2).tolist() for s, x in one.items()}), "transient_ms": ms(lambda: transient(one, events, VALVE)), "start_features_ms": ms(lambda: start_features(one["PS1"])), "models": {}}
    for name, (F, cols, target) in sets.items():
        rf = new_forest().fit(F[a], Y[target].to_numpy()[a])
        ex, row = shap.TreeExplainer(rf), F[b[:1]]
        out["models"][name] = {"n_features": F.shape[1], "features_json_bytes": size(dict(zip(cols, np.round(row[0], 4)))), "features_float32_bytes": F.shape[1] * 4, "predict_ms": ms(lambda: rf.predict_proba(row)),
                               "shap_ms": ms(lambda: ex.shap_values(row), 5), "tree_nodes": int(sum(t.tree_.node_count for t in rf.estimators_))}
    day = 1440   # siklus 60 detik per hari, mesin jalan terus
    out["per_machine_per_day_MB"] = {"raw_float32": out["raw_float32_bytes_per_cycle"] * day / 1e6, **{k: v["features_float32_bytes"] * day / 1e6 for k, v in out["models"].items()}}
    save("v2_4/feasibility.json", out)
    print(json.dumps(out, indent=1))


if __name__ == "__main__":
    main()
