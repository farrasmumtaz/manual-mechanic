"""Tests and micro-benchmark for Phase N.1 Explainable AI (including local SHAP TreeExplainer)."""
from __future__ import annotations

import hashlib
import json
import math
import statistics
import sys
import time
from pathlib import Path

ML_DIR = Path(__file__).resolve().parents[1]
if str(ML_DIR) not in sys.path:
    sys.path.insert(0, str(ML_DIR))

import numpy as np  # noqa: E402
import pandas as pd  # noqa: E402
import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
import app as ml_app  # noqa: E402
from data import COMPONENTS  # noqa: E402
from explain import (  # noqa: E402
    ADDITIVITY_TOLERANCE, background_fingerprint, build_shap_explainers, compute_reference_stats, explain_degraded, global_feature_importance,
    load_background, load_explanation_card, local_shap_attribution, statistical_deviation,
)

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
    }
    res = statistical_deviation(
        {"PS1_mean": 165.0, "PS1_std": 2.0, "TS1_mean": 40.0},
        feats,
        ref,
    )
    assert res["availability"] == "available"
    assert res["reference_population"] == "uci_healthy_simulator_profiles"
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
    for info in res["classifiers"].values():
        assert info["availability"] == "available"
        assert len(info["top_features"]) == 5
        assert all(f["feature_name"] in m["features"] for f in info["top_features"])


def test_predict_and_explain_parity_and_local_shap_additivity():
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
    assert ej["explanations"]["isolation_forest_note"]["is_probability"] is False

    assert ej["explanations"]["local_shap_attribution"]["availability"] == "available"


LEVELS = {c: spec["levels"][0] for c, spec in COMPONENTS.items()}
BANKS = json.loads((ml_app.ART / "profiles.json").read_text(encoding="utf-8"))["banks"]


def _explain(row, components=None):
    m = ml_app.model()
    body = {"features": dict(zip(m["features"], row))}
    if components is not None:
        body["components"] = components
    r = client.post("/explain", json=body)
    assert r.status_code == 200
    return r.json()


@pytest.mark.parametrize("comp", list(COMPONENTS))
def test_every_contribution_adds_up_to_p_degraded(comp):
    """base + all 34 contributions = p_degraded, for real cycles of every damage level and for healthy ones."""
    m = ml_app.model()
    rows = [row for bank in BANKS[comp].values() for row in bank[:4]] + m["background"][:3]
    healthy = list(m["rfs"][comp].classes_).index(LEVELS[comp])
    for row in rows:
        body = _explain(row, [comp])
        info = body["explanations"]["local_shap_attribution"]["classifiers"][comp]
        assert info["availability"] == "available" and info["target"] == "p_degraded"
        assert len(info["contributions"]) == 34
        total = info["base_value"] + sum(c["contribution"] for c in info["contributions"])
        truth = 1 - m["rfs"][comp].predict_proba(pd.DataFrame([row], columns=m["features"]))[0][healthy]
        assert abs(total - truth) <= ADDITIVITY_TOLERANCE
        assert abs(info["model_output"] - truth) <= 1e-6
        assert abs(info["model_output"] - body["components"][comp]["p_degraded"]) <= 1e-4


@pytest.mark.parametrize("comp", list(COMPONENTS))
def test_base_value_is_the_mean_output_of_the_healthy_reference(comp):
    m = ml_app.model()
    healthy = list(m["rfs"][comp].classes_).index(LEVELS[comp])
    mean = 1 - m["rfs"][comp].predict_proba(pd.DataFrame(m["background"], columns=m["features"]))[:, healthy].mean()
    info = _explain(m["background"][0], [comp])["explanations"]["local_shap_attribution"]["classifiers"][comp]
    assert info["base_value"] == pytest.approx(mean, abs=1e-6)


def test_a_known_model_gets_the_exact_shapley_values():
    """Independent of shap: average over both feature orders and every reference row, worked out by brute force."""
    import shap
    from sklearn.ensemble import RandomForestClassifier

    rng = np.random.default_rng(0)
    X = pd.DataFrame(rng.random((200, 2)), columns=["A_mean", "A_std"])
    rf = RandomForestClassifier(20, random_state=0).fit(X, (X["A_mean"] * X["A_std"] > 0.25).astype(int))
    ref, x = X.iloc[:9], X.iloc[[50]]
    f = lambda a, s: 1 - rf.predict_proba(pd.DataFrame({"A_mean": a, "A_std": s}))[:, 0].mean()
    xa, xs = np.full(9, x.iloc[0, 0]), np.full(9, x.iloc[0, 1])
    none, both, only_a, only_s = f(ref["A_mean"], ref["A_std"]), f(xa, xs), f(xa, ref["A_std"]), f(ref["A_mean"], xs)
    expected = [((only_a - none) + (both - only_s)) / 2, ((only_s - none) + (both - only_a)) / 2]
    base, got = explain_degraded(shap.TreeExplainer(rf, data=ref.to_numpy(), feature_perturbation="interventional"), rf, x, 0, both)
    assert base == pytest.approx(none, abs=1e-6)
    assert got == pytest.approx(expected, abs=1e-6)


@pytest.mark.parametrize("feature", [0, 33])
def test_one_wrong_contribution_is_refused(feature):
    m = ml_app.model()
    rf, x = m["rfs"]["pump"], pd.DataFrame([BANKS["pump"]["2"][0]], columns=m["features"])
    real = ml_app._ensure_explain_cache(m)[2]["pump"]

    class Tampered:
        expected_value = real.expected_value

        def shap_values(self, value):
            out = np.array(real.shap_values(value))
            out[0, feature, :] += 0.002
            return out

    out = 1 - rf.predict_proba(x)[0][0]
    explain_degraded(real, rf, x, 0, out)
    with pytest.raises(ValueError):
        explain_degraded(Tampered(), rf, x, 0, out)


def test_answer_names_the_exact_model_reference_and_explainer():
    m = ml_app.model()
    p = client.post("/predict", json={"features": _sample_features()}).json()
    block = _explain(m["background"][0], ["pump"])["explanations"]["local_shap_attribution"]
    assert p["model_fingerprint"] == hashlib.sha256((ml_app.ART / "model.joblib").read_bytes()).hexdigest()
    for key in ("model_fingerprint", "background_fingerprint", "explainer_version"):
        assert p[key] and block[key] == p[key]
    assert "interventional" in p["explainer_version"] and "p_degraded" in p["explainer_version"]
    assert list(block["classifiers"]) == ["pump"]
    assert client.post("/explain", json={"features": _sample_features(), "components": ["motor"]}).status_code == 422


def test_repeated_components_are_explained_once(monkeypatch):
    seen = []
    real = ml_app.local_shap_attribution
    monkeypatch.setattr(ml_app, "local_shap_attribution", lambda *args: seen.append(args[-1]) or real(*args))
    r = client.post("/explain", json={"features": _sample_features(), "components": ["pump", "valve"] * 50})
    assert r.status_code == 200
    assert seen == [["pump", "valve"]]


def test_reference_is_the_21_healthy_cycles_and_its_weak_points_are_recorded():
    m = ml_app.model()
    assert len(m["background"]) == 21
    changed = [list(row) for row in m["background"]]
    changed[20][33] += 0.0001
    assert background_fingerprint(changed, m["features"]) != m["provenance"]["background_fingerprint"]
    assert load_background(ml_app.ART / "profiles.json", m["features"][::-1]) is None
    card = _explain(m["background"][0], [])["explanations"]["local_shap_attribution"]["card"]
    assert (card["background"]["cycles"], card["background"]["unstable_cycles"], card["background"]["cycles_used_in_training"]) == (21, 11, 15)
    assert "heuristic" in card["background"]["note"]
    assert card["components"]["accumulator"]["baseline_sensitivity"]["same_top3"] < 0.9
    # The late part of the dataset holds one cooler class only, so its 100% must never be offered as a result.
    assert card["components"]["cooler"]["chronological_accuracy"] is None


def test_evaluation_figures_are_never_lent_to_another_model():
    path, own = ml_app.ART / "explanation_card.json", ml_app.model()["provenance"]
    assert load_explanation_card(path, own["model_fingerprint"], own["background_fingerprint"])
    assert load_explanation_card(path, "0" * 64, own["background_fingerprint"]) is None
    assert load_explanation_card(path, own["model_fingerprint"], None) is None


def test_missing_reference_makes_explanations_unavailable():
    m = ml_app.model()
    assert build_shap_explainers(m["rfs"], None) == {}
    block = local_shap_attribution({}, m["rfs"], m["background"][0], m["features"], LEVELS, None)
    assert block["availability"] == "unavailable"


def test_explain_global_endpoint():
    r = client.get("/explain/global")
    assert r.status_code == 200
    body = r.json()
    assert body["method"] == "global_feature_importance"
    assert body["feature_count"] == len(ml_app.model()["features"])


def test_benchmark_predict_vs_explain_with_shap():
    feats = _sample_features()
    client.post("/predict", json={"features": feats})
    t_cold = time.perf_counter()
    client.post("/explain", json={"features": feats})
    cold_explain_ms = (time.perf_counter() - t_cold) * 1000

    pred_ms, exp_ms = [], []
    for _ in range(25):
        t0 = time.perf_counter()
        client.post("/predict", json={"features": feats})
        pred_ms.append((time.perf_counter() - t0) * 1000)
        t1 = time.perf_counter()
        client.post("/explain", json={"features": feats})
        exp_ms.append((time.perf_counter() - t1) * 1000)

    print(
        "PHASE_N1_BENCH:",
        {
            "n": 25,
            "cold_explain_ms": round(cold_explain_ms, 2),
            "predict_median_ms": round(statistics.median(pred_ms), 2),
            "explain_median_ms": round(statistics.median(exp_ms), 2),
            "overhead_median_ms": round(statistics.median(exp_ms) - statistics.median(pred_ms), 2),
        },
    )
    assert len(pred_ms) == 25


def test_concurrent_explain_and_predict_requests():
    from concurrent.futures import ThreadPoolExecutor

    feats = _sample_features()
    baseline = client.post("/predict", json={"features": feats}).json()

    def _call(idx: int):
        endpoint = "/explain" if idx % 2 == 0 else "/predict"
        r = client.post(endpoint, json={"features": feats})
        return endpoint, r.status_code, r.json()

    with ThreadPoolExecutor(max_workers=8) as pool:
        results = list(pool.map(_call, range(16)))

    assert len(results) == 16
    for endpoint, status, body in results:
        assert status == 200
        assert body["anomaly"] == baseline["anomaly"]
        assert body["components"] == baseline["components"]
        if endpoint == "/explain":
            assert body["explanations"]["statistical_deviation"]["availability"] == "available"
            assert body["explanations"]["global_feature_importance"]["availability"] == "available"


def test_explain_cache_invalidates_on_model_reload():
    orig_m = ml_app.model()
    orig_id = id(orig_m)
    ml_app._ensure_explain_cache(orig_m)
    assert ml_app._cached_model_id == orig_id

    # Shallow copy gives a new dict instance with a distinct id() while preserving artifacts.
    reloaded = dict(orig_m)
    assert id(reloaded) != orig_id
    try:
        ml_app._m = reloaded
        ref_st, gimp, explainers = ml_app._ensure_explain_cache(reloaded)
        assert ml_app._cached_model_id == id(reloaded)
        assert ref_st is not None and gimp is not None and explainers is not None
        assert set(explainers.keys()) == {"cooler", "valve", "pump", "accumulator"}
    finally:
        ml_app._m = orig_m
        ml_app._cached_model_id = None
        ml_app._ensure_explain_cache(orig_m)


def test_shap_init_failure_degrades_gracefully_without_breaking_predict(monkeypatch):
    import shap

    def _boom(*args, **kwargs):
        raise RuntimeError("simulated shap init failure")

    feats = _sample_features()
    baseline = client.post("/predict", json={"features": feats}).json()
    orig_cached_id = ml_app._cached_model_id
    orig_explainers = ml_app._explainers
    orig_ref = ml_app._ref_stats
    orig_imp = ml_app._global_imp

    monkeypatch.setattr(shap, "TreeExplainer", _boom)
    ml_app._cached_model_id = None
    try:
        p = client.post("/predict", json={"features": feats})
        e = client.post("/explain", json={"features": feats})
        assert p.status_code == 200
        assert p.json()["anomaly"] == baseline["anomaly"]
        assert p.json()["components"] == baseline["components"]
        assert e.status_code == 200
        ej = e.json()
        assert ej["anomaly"] == baseline["anomaly"]
        assert ej["components"] == baseline["components"]
        assert ej["explanations"]["statistical_deviation"]["availability"] == "available"
        assert ej["explanations"]["global_feature_importance"]["availability"] == "available"
        assert ej["explanations"]["local_shap_attribution"]["availability"] == "unavailable"
        for info in ej["explanations"]["local_shap_attribution"]["classifiers"].values():
            assert info["availability"] == "unavailable"
    finally:
        ml_app._cached_model_id = orig_cached_id
        ml_app._explainers = orig_explainers
        ml_app._ref_stats = orig_ref
        ml_app._global_imp = orig_imp
