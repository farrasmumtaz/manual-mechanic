"""Pemeriksaan kecil untuk hitungan yang dibuat sendiri: python -m pytest research/ml_reliability_v2/test_research.py"""
import numpy as np
import pandas as pd
import pytest
from sklearn.ensemble import RandomForestClassifier

from common import condition_runs, eta2
from dataset_limits import icc
from multifault import category, leaf_shares, severity_audit
from shift import psi
from valve_features import STATS, find_events, transient, valve_splits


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


def step_signal(delay, n=6, rate=100, level=100.):
    """Sinyal datar yang naik `delay` detik setelah detik 20, plus langkah kedua di detik 40."""
    t = np.arange(60 * rate) / rate
    return np.tile(level * (t >= 20 + delay) + level * (t >= 40), (n, 1))


def test_events_come_from_training_cycles_only():
    raw = {"PS1": np.vstack([step_signal(0), step_signal(7)]) + np.random.default_rng(0).normal(0, 1, (12, 6000))}
    train = np.arange(6)
    before = find_events({s: x[train] for s, x in raw.items()})
    raw["PS1"][6:] = 999
    assert before == find_events({s: x[train] for s, x in raw.items()})
    assert len(before) == 2 and abs(before[0] - 20) <= .2 and abs(before[1] - 40) <= .2


def test_transient_features_measure_known_steps():
    raw = {"PS1": np.vstack([step_signal(.1, 1), step_signal(.3, 1), step_signal(.1, 1, level=50)])}
    F, names = transient(raw, [20.0], ["PS1"])
    assert len(names) == len(STATS) == F.shape[1] and np.isfinite(F).all()
    respons, naik = F[:, STATS.index("waktu_respons_50")], F[:, STATS.index("perubahan_level")]
    assert np.allclose(respons, [.1, .3, .1]) and np.allclose(naik, [100, 100, 50])
    shifted, _ = transient({"PS1": raw["PS1"] + 500}, [20.0], ["PS1"])
    assert np.allclose(shifted, F)   # relatif terhadap level sebelum kejadian


def test_valve_splits_keep_groups_apart():
    rng = np.random.default_rng(0)
    Y = pd.DataFrame({"cooler": np.repeat([3, 20, 100], 80), "valve": rng.choice([100, 90, 80, 73], 240), "pump": rng.choice([0, 1, 2], 240), "accumulator": 130})
    cooler = Y["cooler"].to_numpy()
    assert [set(cooler[b]) for _, b in valve_splits(Y)["LOCO"]] == [{100}, {20}, {3}]
    assert all(not set(cooler[a]) & set(cooler[b]) for a, b in valve_splits(Y)["LOCO"])
