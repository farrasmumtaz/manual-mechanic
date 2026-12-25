"""Evaluasi keandalan: ambang dan pembagian data tidak boleh melihat kelompok uji, dan metrik yang tidak sah dinyatakan terbuka."""
import re
import sys
from pathlib import Path

import numpy as np
import pandas as pd
import pytest
from sklearn.ensemble import IsolationForest, RandomForestClassifier

ML = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ML))

import evaluate_reliability as er  # noqa: E402
import train  # noqa: E402

COMPONENTS = train.COMPONENTS


@pytest.fixture(autouse=True)
def small_models(monkeypatch):
    monkeypatch.setattr(train, "IsolationForest", lambda **_: IsolationForest(n_estimators=5, random_state=42))
    monkeypatch.setattr(er, "new_forest", lambda: RandomForestClassifier(n_estimators=5, random_state=42))


def not_evaluable(value):
    return isinstance(value, dict) and value["status"] == "NOT_EVALUABLE" and bool(value["reason"])


def labels(n=240, seed=1):
    rng = np.random.default_rng(seed)
    return pd.DataFrame({c: rng.choice(spec["levels"], n) for c, spec in COMPONENTS.items()})


def test_calibration_values():
    report = er.calibration([0, 1, 0, 1], [0, 1, .25, .75])
    assert (report["brier"], report["ece"]) == (.0312, .125)
    assert sum(b["n"] for b in report["bins"]) == 4


@pytest.mark.parametrize("bad", [float("nan"), -.1, 1.1])
def test_calibration_rejects_invalid_scores(bad):
    with pytest.raises(ValueError):
        er.calibration([0, 1], [.5, bad])


def test_calibration_with_one_outcome_is_not_evaluable():
    assert not_evaluable(er.calibration([1, 1], [.9, .8]))


def test_alarm_threshold_never_sees_the_test_group(monkeypatch):
    data, healthy = pd.DataFrame({"x": np.arange(60.)}), np.r_[0:10, 50:60]
    seen, original = [], train._fit_healthy
    monkeypatch.setattr(train, "_fit_healthy", lambda X, ids: seen.append(ids.tolist()) or original(X, ids))
    before = train.evaluate_alarm_groups(data, healthy)
    data.iloc[:10] = -999
    after = train.evaluate_alarm_groups(data, healthy)
    assert seen[:2] == [list(range(50, 60)), list(range(10))]
    assert before["n_healthy_evaluated"] == 20
    assert before["healthy_group_folds"][0]["threshold"] == after["healthy_group_folds"][0]["threshold"]


def test_single_healthy_group_is_not_evaluable():
    Y = pd.DataFrame({c: [spec["levels"][0]] * 12 + [spec["levels"][1]] * 4 for c, spec in COMPONENTS.items()})
    report = er.anomaly_report(pd.DataFrame({"x": np.arange(16.)}), Y)
    assert report["n_healthy_evaluated"] == 0 and "skipped" in report["healthy_group_folds"][0]
    assert not_evaluable(report["false_alarm_rate_unseen_session"])


def test_splits_keep_test_cycles_out_of_training():
    Y = labels()
    plan, groups = er.splits(Y), er.condition_groups(Y)
    assert all(not set(a) & set(b) for folds in plan.values() for a, b in folds)
    (early, late), = plan["chronological_75_25"]
    assert early.max() < late.min()
    folds = plan["group_by_condition"]
    assert sorted(np.concatenate([b for _, b in folds])) == list(range(len(Y)))
    assert all(not set(groups[a]) & set(groups[b]) for a, b in folds)


def test_missing_levels_are_explicit():
    Y = pd.DataFrame({c: [spec["levels"][0]] * 16 for c, spec in COMPONENTS.items()})
    report = er.evaluate_split(pd.DataFrame({"x": np.arange(16.)}), Y, [(np.arange(12), np.arange(12, 16))])
    assert not_evaluable(report["multiple_faults"])
    for row in report["components"].values():
        assert row["accuracy"] == 1 and row["false_alarm_rate"] == 0
        assert all(not_evaluable(row[k]) for k in ("balanced_accuracy", "macro_f1", "fault_detection_rate", "calibration"))
        assert not_evaluable(row["recall"][1]) and not_evaluable(row["precision"][1])


def test_multiple_fault_rule_matches_backend_threshold():
    truth = np.array([[1, 1, 1], [1, 1, 0], [0, 0, 0], [0, 0, 0]], dtype=bool)
    score = np.array([[.8, .8, .9], [.79996, .7999, .1], [0, 0, 0], [0, 0, 0]])
    report = er.multiple_fault_report(truth, score)
    assert (report["detected"], report["missed"], report["false_alarms"]) == (1, 1, 0)
    policy = (ML.parent / "backend/src/agent/decision.policy.ts").read_text(encoding="utf-8")
    assert re.search(r"p_degraded \?\? 0\) >= 0\.8\b", policy) and er.MULTI_THRESHOLD == .8


def test_report_covers_every_split_and_draws_the_diagram():
    Y = labels()
    report = er.evaluate(pd.DataFrame({c: Y[c] for c in COMPONENTS}).astype(float), Y)
    assert set(report["splits"]) == set(er.SPLIT_STYLE)
    assert sum(report["splits"]["group_by_condition"]["group_sizes"].values()) == len(Y)
    assert er.reliability_svg(report).count("<path") > 12
