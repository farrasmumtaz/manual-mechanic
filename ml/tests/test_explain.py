"""Tests and micro-benchmark for Phase N zero-dependency Explainable AI."""
from __future__ import annotations

import math
import statistics
import sys
import time
from pathlib import Path

ML_DIR = Path(__file__).resolve().parents[1]
if str(ML_DIR) not in sys.path:
    sys.path.insert(0, str(ML_DIR))

from fastapi.testclient import TestClient  # noqa: E402
import app as ml_app  # noqa: E402
from explain import compute_reference_stats, global_feature_importance, statistical_deviation  # noqa: E402

client = TestClient(ml_app.app)


def _sample_features() -> dict[str, float]:
    m = ml_app.model()
    ref = compute_reference_stats(ml_app.ART / "profiles.json", m["features"])
    return {f: ref[f]["mean"] if f in ref else 0.0 for f in m["features"]}


def test_statistical_deviation_handles_edge_cases():
    feats = ["PS1_mean", "PS1_std", "TS1_mean"]
    ref = {
        "PS1_mean": {"mean": 150.0, "std": 5.0, "count": 20.0},
        "PS1_std": {"mean": 1.0, "std": 0.0, "count": 20.0},
        # TS1_mean intentionally missing reference
    }
    res = statistical_deviation(
        {"PS1_mean": 165.0, "PS1_std": 2.0, "TS1_mean": 40.0},
        feats,
        ref,
    )
    assert res["availability"] == "available"
    assert res["items"][0]["feature_name"] == "PS1_mean"
    assert math.isclose(res["items"][0]["z_score"], 3.0, abs_tol=1e-3)
    assert res["unavailable_count"] == 2

    invalid = statistical_deviation(
        {"PS1_mean": float("nan"), "PS1_std": 1.0, "TS1_mean": 40.0},
        feats,
        ref,
    )
    assert invalid["availability"] == "unavailable"


def test_global_feature_importance_covers_all_four_classifiers():
    m = ml_app.model()
    res = global_feature_importance(m["rfs"], m["features"], top_k=5)
    assert res["availability"] == "available"
    assert set(res["classifiers"].keys()) == {"cooler", "valve", "pump", "accumulator"}
    for comp, info in res["classifiers"].items():
        assert info["availability"] == "available"
        assert len(info["top_features"]) == 5
        assert all(f["feature_name"] in m["features"] for f in info["top_features"])


def test_predict_and_explain_parity_and_shap_unavailable():
    feats = _sample_features()
    p = client.post("/predict", json={"features": feats})
    e = client.post("/explain", json={"features": feats})
    assert p.status_code == 200
    assert e.status_code == 200
    pj, ej = p.json(), e.json()
    assert ej["anomaly"] == pj["anomaly"]
    assert ej["components"] == pj["components"]
    assert ej["explanations"]["statistical_deviation"]["availability"] == "available"
    assert ej["explanations"]["global_feature_importance"]["availability"] == "available"
    assert ej["explanations"]["local_shap_attribution"]["availability"] == "unavailable"
    assert ej["explanations"]["isolation_forest_note"]["is_probability"] is False


def test_explain_global_endpoint():
    r = client.get("/explain/global")
    assert r.status_code == 200
    body = r.json()
    assert body["method"] == "global_feature_importance"
    assert body["feature_count"] == len(ml_app.model()["features"])


def test_benchmark_predict_vs_explain():
    feats = _sample_features()
    # Warm-up
    client.post("/predict", json={"features": feats})
    client.post("/explain", json={"features": feats})

    pred_ms, exp_ms = [], []
    for _ in range(30):
        t0 = time.perf_counter()
        client.post("/predict", json={"features": feats})
        pred_ms.append((time.perf_counter() - t0) * 1000)
        t1 = time.perf_counter()
        client.post("/explain", json={"features": feats})
        exp_ms.append((time.perf_counter() - t1) * 1000)

    print(
        "PHASE_N_BENCH:",
        {
            "n": 30,
            "predict_median_ms": round(statistics.median(pred_ms), 2),
            "explain_median_ms": round(statistics.median(exp_ms), 2),
            "overhead_median_ms": round(statistics.median(exp_ms) - statistics.median(pred_ms), 2),
        },
    )
    assert len(pred_ms) == 30
