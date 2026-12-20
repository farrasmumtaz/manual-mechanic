"""Tes mutu ML: detektor anomali, nilai mustahil, bank simulator, kalibrasi, dan artefak yang dikirim."""
import json
import sys
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
import pytest

ML = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ML))

import make_demo_data  # noqa: E402
import train  # noqa: E402
from data import COMPONENTS, SENSORS, SENSOR_LIMITS, load_uci  # noqa: E402


@pytest.fixture(scope="module")
def demo(tmp_path_factory):
    d = tmp_path_factory.mktemp("uci_quality")
    make_demo_data.make(d, n=600, seed=5)
    return d


@pytest.fixture(scope="module")
def data(demo):
    return load_uci(demo)


@pytest.fixture(scope="module")
def shipped():
    return joblib.load(ML / "artifacts" / "model.joblib")


@pytest.fixture(scope="module")
def shipped_profiles():
    return json.loads((ML / "artifacts" / "profiles.json").read_text(encoding="utf-8"))


def few_healthy(X, Y, keep=21):
    """Tiru dataset UCI asli yang hanya punya sedikit siklus sehat."""
    healthy = np.where(train.healthy_mask(Y))[0]
    drop = healthy[keep:]
    idx = np.setdiff1d(np.arange(len(X)), drop)
    return X.iloc[idx].reset_index(drop=True), Y.iloc[idx].reset_index(drop=True)


def test_anomaly_detector_is_fitted_on_healthy_cycles_only(data):
    X, Y = few_healthy(*data)
    _, _, metrics = train.fit_anomaly(X, Y)
    assert metrics["trained_on_healthy_cycles"] == 21 == int(train.healthy_mask(Y).sum())


def test_anomaly_training_refuses_dataset_without_enough_healthy_cycles(data):
    X, Y = few_healthy(*data, keep=4)
    with pytest.raises(ValueError, match="siklus sehat"):
        train.fit_anomaly(X, Y)


def test_anomaly_metrics_report_false_alarms_on_unseen_sessions(data):
    X, Y = few_healthy(*data)
    healthy = train.healthy_mask(Y)
    order = np.r_[np.where(healthy)[0][:10], np.where(~healthy)[0], np.where(healthy)[0][10:]]
    _, _, metrics = train.fit_anomaly(X.iloc[order].reset_index(drop=True), Y.iloc[order].reset_index(drop=True))
    assert metrics["n_healthy_sessions"] == 2
    assert 0 <= metrics["false_alarm_rate_unseen_session"] <= 1


def test_simulator_banks_contain_single_faults_when_dataset_has_them(data):
    X, Y = data
    test_split = np.arange(40)   # split uji kecil memaksa pengambilan dari seluruh data
    profiles = train.build_profiles(X.iloc[test_split], Y.iloc[test_split], "demo_synthetic", X, Y)
    rounded = {tuple(round(float(v), 4) for v in row): i for i, row in enumerate(X.to_numpy())}
    for component, levels in profiles["banks"].items():
        for level, rows in levels.items():
            for row in rows:
                labels = Y.iloc[rounded[tuple(row)]]
                degraded = [c for c, spec in COMPONENTS.items() if labels[c] != spec["levels"][0]]
                assert degraded == [component], f"{component}/{level} memuat {degraded}"


def test_calibration_report_covers_every_component_and_method(demo):
    from evaluate_calibration import evaluate

    report = evaluate(demo, n_estimators=20)
    assert set(report["components"]) == set(COMPONENTS)
    for result in report["components"].values():
        assert {"uncalibrated", "sigmoid", "isotonic"} <= set(result)
        assert np.isfinite(result["isotonic"]["brier_score"])


def test_metrics_put_sequential_accuracy_next_to_random_split():
    metrics = json.loads((ML / "artifacts" / "metrics.json").read_text(encoding="utf-8"))
    for component in COMPONENTS:
        assert 0 <= metrics["components"][component]["sequential_accuracy"] <= 1
        assert metrics["components"][component]["accuracy"] >= 0.95


def test_shipped_detector_claims_only_truly_healthy_cycles():
    anomaly = json.loads((ML / "artifacts" / "metrics.json").read_text(encoding="utf-8"))["anomaly"]
    assert anomaly["trained_on_healthy_cycles"] == anomaly["n_healthy_total"]
    assert anomaly["detection_rate_faulty"] >= 0.9
    assert "false_alarm_rate_unseen_session" in anomaly


def test_shipped_model_flags_impossible_readings(shipped, shipped_profiles, monkeypatch):
    import app as service
    from fastapi.testclient import TestClient

    monkeypatch.setattr(service, "_m", shipped)
    client = TestClient(service.app)
    healthy = dict(zip(shipped_profiles["features"], shipped_profiles["healthy"][0]))
    normal = client.post("/predict", json={"features": healthy}).json()
    assert normal["out_of_range"] == [] and not normal["anomaly"]["is_anomaly"]
    for feature, value in (("PS1_mean", 9999), ("TS1_mean", -50), ("VS1_mean", 0)):
        result = client.post("/predict", json={"features": {**healthy, feature: value}}).json()
        assert result["out_of_range"] == [feature]
        assert result["anomaly"]["is_anomaly"]


def test_shipped_banks_are_seen_as_single_faults(shipped, shipped_profiles):
    for component, levels in shipped_profiles["banks"].items():
        for level, rows in levels.items():
            x = pd.DataFrame(rows, columns=shipped_profiles["features"])
            degraded = sum(
                (1 - rf.predict_proba(x)[:, list(rf.classes_).index(COMPONENTS[c]["levels"][0])] >= 0.8).astype(int)
                for c, rf in shipped["rfs"].items()
            )
            assert (degraded >= 2).mean() <= 0.05, f"{component}/{level} terbaca sebagai gangguan majemuk"


def test_sensor_limits_accept_every_shipped_cycle(shipped_profiles):
    rows = [*shipped_profiles["healthy"], *(r for lv in shipped_profiles["banks"].values() for b in lv.values() for r in b)]
    x = pd.DataFrame(rows, columns=shipped_profiles["features"])
    for s in SENSORS:
        low, high = SENSOR_LIMITS[s]
        assert shipped_profiles["sensors"][s]["min"] == low and shipped_profiles["sensors"][s]["max"] == high
        assert x[f"{s}_mean"].between(low, high).all(), s


def test_backend_assets_match_trained_artifacts():
    backend = ML.parent / "backend" / "assets"
    if not backend.exists():
        pytest.skip("folder backend tidak tersedia")
    load = lambda p: json.loads(p.read_text(encoding="utf-8"))
    assert load(backend / "profiles.json") == load(ML / "artifacts" / "profiles.json")
    assert load(backend / "ml_metrics.json") == load(ML / "artifacts" / "metrics.json")


def test_no_known_healthy_cycle_is_reported_as_anomaly(shipped, shipped_profiles):
    x = pd.DataFrame(shipped_profiles["healthy"], columns=shipped_profiles["features"])
    assert (shipped["iso"].score_samples(x) >= shipped["threshold"]).all()
