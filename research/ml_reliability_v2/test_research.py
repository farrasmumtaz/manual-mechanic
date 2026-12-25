"""Pemeriksaan kecil untuk hitungan yang dibuat sendiri: python -m pytest research/ml_reliability_v2/test_research.py"""
import numpy as np
import pandas as pd
import pytest
from sklearn.ensemble import RandomForestClassifier

from common import condition_runs, eta2
from dataset_limits import icc
from multifault import category, leaf_shares, severity_audit
from shift import psi


def test_eta2_and_icc_know_perfect_and_absent_grouping():
    g = np.repeat([0, 1], 50)
    assert eta2(g.astype(float), g)[0] == pytest.approx(1)
    assert eta2(np.tile([0., 1.], 50), g)[0] == pytest.approx(0)
    assert icc((g + np.tile([0, .001], 50))[:, None], g)[0] == pytest.approx(1, abs=1e-3)


def test_psi_is_zero_for_the_same_data_and_large_for_disjoint_data():
    x = np.arange(1000.)
    assert psi(x, x) == pytest.approx(0) and psi(x, x + 5000) > 5
    assert np.isfinite(psi(np.zeros(100), np.ones(100)))


def test_condition_runs_split_where_a_repeated_condition_returns():
    Y = pd.DataFrame({"cooler": [3, 3, 20, 3], "valve": 100, "pump": 0, "accumulator": 130})
    assert condition_runs(Y).tolist() == [0, 0, 1, 2]


def test_leaf_shares_rebuild_the_forest_probabilities():
    rng = np.random.default_rng(0)
    X = pd.DataFrame(rng.normal(size=(80, 3)))
    y = (X[0] + rng.normal(size=80) > 0).astype(int).to_numpy()
    rf = RandomForestClassifier(20, class_weight="balanced", random_state=0).fit(X, y)
    assert np.allclose(leaf_shares(rf, X, X, y), rf.predict_proba(X))


def test_error_direction_counts():
    spec = {"levels": [100, 90, 80]}
    r = severity_audit(spec, np.array([100, 100, 90, 90, 80]), np.array([100, 90, 100, 80, 80]), np.array([0, .6, .2, .9, 1]))
    assert (r["rusak_dianggap_sehat"], r["sehat_dianggap_rusak"], r["salah_tingkat_keparahan"], r["benar"]) == (1, 1, 1, 2)
    assert category(True, ["valve"], ["pump"]) == "ada gangguan terlewat dan alarm palsu" and category(False, [], []) == "semua komponen benar"
