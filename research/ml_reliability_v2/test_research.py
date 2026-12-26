"""Pemeriksaan kecil untuk hitungan yang dibuat sendiri: python -m pytest research/ml_reliability_v2/test_research.py"""
import numpy as np
import pandas as pd
import pytest
from sklearn.calibration import _SigmoidCalibration
from sklearn.ensemble import RandomForestClassifier
from sklearn.model_selection import GroupKFold

from common import condition_runs, eta2, new_forest
from pump_calibration import calibrated, raw_scores
from dataset_limits import icc
from multifault import category, leaf_shares, severity_audit
from shift import psi
from valve_decision import judge
from valve_experiment import metrics
from valve_multifault import tally
from accumulator_multifault import summary
from accumulator_features import Compensated, start_features
from valve_robustness import clock_shift, filled, moved, required
from valve_timing import Clock, features, shapes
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


def test_fold_metrics_and_not_evaluable():
    truth, pred = np.array([100, 100, 90, 80, 73, 73]), np.array([100, 90, 100, 80, 73, 80])
    m = metrics(truth, pred, np.array([0, .6, .3, .9, .95, .7]), np.full(6, .9))
    assert m["false_negative_rate"] == .25 and m["false_positive_rate"] == .5 and m["severe_recall_73"] == .5
    assert m["false_negatives"] == 1 and m["false_negatives_over_0.8"] == 2 and m["balanced_accuracy"] == pytest.approx(.5)
    assert metrics(truth[:2], pred[:2], np.zeros(2), np.ones(2))["balanced_accuracy"] == "NOT_EVALUABLE"


def test_tally_keeps_recognised_apart_from_over_threshold():
    truth = np.array([[100, 3], [90, 100], [1, 0], [130, 130]])   # siklus 1: valve+pump rusak, siklus 2: cooler saja
    pred = np.array([[100, 3], [90, 100], [1, 0], [130, 130]])
    r = tally(truth, pred, np.array([[0, 1], [.6, 0], [.9, 0], [0, .85]]))
    assert r["n_multiple"] == 1 and r["mean_faults_recognised"] == 2 and r["mean_true_faults_over_threshold"] == 1
    assert r["multiple_detected"] == 0 and r["multiple_false_alarms"] == 1 and r["valve_faulty_below_threshold"] == 1


def test_one_bad_cooler_fails_the_candidate():
    row = lambda c, split, fold, bal, seed=42: {"config": c, "seed": seed, "split": split, "fold": fold, "n_features": 10, "balanced_accuracy": bal, "macro_f1": bal, "severe_recall_73": 1., "false_negative_rate": 0. if c != "A" else .5}
    folds = [("LOCO", f) for f in ("cooler 100", "cooler 20", "cooler 3")] + [("GROUP", "lipatan 1")]
    table = pd.DataFrame([row(c, s, f, .3 if c == "A" else .25 if c == "B" and f == "cooler 3" else .9) for c in "ABCDE" for s, f in folds])
    r = judge(table)
    assert not r["criteria"]["B"]["layak_V2.4"] and not r["criteria"]["B"]["K2_bal_acc_setiap_cooler_ge_0.80"] and r["passed"] == ["C", "D", "E"]


def test_disturbances_do_what_they_say():
    t = np.arange(6000) / 100
    x = np.repeat((t >= 20).astype(float)[None], 3, axis=0)
    assert (moved(x, .05, 100).argmax(axis=1) == 2005).all() and (moved(x, [0, .1, -.1], 100).argmax(axis=1) == [2000, 2010, 1990]).all()
    line, lost = np.arange(10.)[None], np.zeros((1, 10), dtype=bool)
    lost[0, 3:6] = True
    assert np.allclose(filled(line, lost), line)
    assert required("noise", .001, .005) and not required("noise", .01, .005) and required("sampling_PS_uji_saja", 50, 50) and not required("sampling_PS_uji_saja", 20, 50)


def test_clock_shift_is_recovered():
    rng, t = np.random.default_rng(0), np.arange(6000) / 100
    base = {s: np.sin(t + k) + 5 * (t > 28.9) for k, s in enumerate(("PS1", "PS2", "PS3"))}
    x = {s: moved(np.repeat(v[None], 3, axis=0), [0, .3, -.5], 100) + rng.normal(0, .001, (3, 6000)) for s, v in base.items()}
    assert np.allclose(clock_shift(x, base), [0, .3, -.5], atol=.011)


def test_start_features_measure_a_known_ramp():
    t = np.arange(6000) / 100
    f = start_features(np.minimum(150 + 40 * t, 190)[None])[0]   # 150 ke 190 bar dalam satu detik
    assert f[:3] == pytest.approx([40, .5, .9], abs=.011) and f[3:5] == pytest.approx([40, 40], rel=.02) and f[6] == 0


def test_compensation_removes_temperature_and_never_needs_test_labels():
    rng = np.random.default_rng(0)
    cooler, y = np.repeat([3, 20], 200), np.tile([130, 115, 100, 90], 100)
    Z = np.column_stack([cooler * 1. + rng.normal(0, 1, 400), rng.normal(6, .1, 400)])
    F = np.column_stack([y + 5 * Z[:, 0], rng.normal(0, 1, (400, 30))])
    e = Compensated().fit(F, Z, y, cooler)
    assert e.slope[0, 0] == pytest.approx(5, rel=.02) and e.keep[0] == 0 and len(e.keep) == 20
    hot = np.array([[60., 6.]])
    assert e.correct(np.r_[100 + 5 * 60, np.zeros(30)][None], hot)[0, 0] - e.correct(np.r_[90 + 5 * 60, np.zeros(30)][None], hot)[0, 0] == pytest.approx(10)


def test_multifault_summary_separates_recognised_from_over_threshold():
    truth = np.array([[20, 100], [100, 100], [1, 0], [130, 130]])   # urutan NAMES: cooler, valve, pump, accumulator
    pred = np.array([[20, 100], [100, 100], [1, 0], [130, 90]])
    r, multi, flagged = summary(truth, pred, np.array([[.9, .1], [.1, .1], [.6, .1], [.1, .9]]))
    assert r["n_multiple"] == 1 and r["detected"] == 0 and r["faulty_components_called_healthy"] == 0 and r["faulty_components_below_threshold"] == 1
    assert r["accumulator_healthy_over_threshold"] == 1 and r["exact_match_all_components"] == 1 and not flagged.any()


def valve_cycles(delays, clock=0.):
    """V10 membuka `delay` detik setelah 9,3; V11 mengubah beban pada 18,9-48,9 detik tanpa ikut terlambat."""
    t = np.arange(6000) / 100
    ramp = lambda at, size: size * np.clip((t - at - clock) / .2, 0, 1)
    ps = np.stack([ramp(9.3 + d, 120) + ramp(18.9, 10) + ramp(28.9, 10) - ramp(38.9, 10) - ramp(48.9, 5) for d in delays])
    return {"PS1": 190 - ps, "PS2": ps, "PS3": ps / 60, "FS1": ps[:, ::10] / 15}


def test_v11_reference_removes_a_clock_shift_but_keeps_the_valve_delay():
    events, train = [9.3, 18.9, 28.9, 38.9, 48.9], valve_cycles([0, .1])
    clock = Clock(train["PS2"], events)
    late, offset = clock.late(valve_cycles([0, .1], clock=.05)["PS2"])
    assert offset == pytest.approx([.05, .05], abs=.002) and late[1, 0] - late[0, 0] == pytest.approx(.1, abs=.005)
    for code in "BC":
        a, b = features(code, train, clock), features(code, valve_cycles([0, .1], clock=.05), clock)
        assert np.abs(a[0] - a[1]).max() > .05                      # keterlambatan valve tetap terlihat
    assert np.ptp(features("B", train, clock)[:, -4:].mean(axis=1)) == pytest.approx(.1, abs=.005)


def test_a_cycle_without_load_steps_gets_no_clock_correction():
    events = [9.3, 18.9, 28.9, 38.9, 48.9]
    clock = Clock(valve_cycles([0, .1])["PS2"], events)
    assert clock.late(np.full((2, 6000), 100.))[1].tolist() == [0, 0]


def test_shape_features_ignore_shifts_and_differences_between_sensors():
    events, x = [9.3, 18.9], valve_cycles([0, .1])
    late = {s: moved(v, .05, len(v[0]) // 60) if s == "PS1" else v for s, v in x.items()}
    assert np.allclose(shapes(x, events), shapes(late, events), atol=1e-6, rtol=1e-6)


def test_pump_calibrator_uses_only_out_of_fold_scores_of_its_training_cycles():
    rng = np.random.default_rng(0)
    y, groups = np.repeat([0, 1, 2], 60), np.tile(np.repeat(np.arange(10), 6), 3) + 100 * np.repeat([0, 1, 2], 60)
    X = y[:, None] + rng.normal(0, .8, (180, 2))
    m = calibrated(X, y, groups, "sigmoid", 0)
    oof = np.zeros((180, 3))
    for a, b in GroupKFold(5).split(X, y, groups):
        oof[b] = new_forest().set_params(random_state=0).fit(X[a], y[a]).predict_proba(X[b])
    want = _SigmoidCalibration().fit(oof[:, 0], y == 0)
    assert m.calibrated_classifiers_[0].calibrators[0].a_ == pytest.approx(want.a_, rel=1e-3)
    raw = raw_scores(m, X)
    assert np.allclose(raw / raw.sum(axis=1, keepdims=True), m.predict_proba(X))


def test_audit_detects_a_changed_value(tmp_path, monkeypatch):
    import audit_reports as audit

    saved, rerun = tmp_path / "saved", tmp_path / "rerun"
    for folder, value in ((saved, "0.500"), (rerun, "0.510")):
        folder.mkdir()
        (folder / "a.csv").write_text(f"x,y\n1,{value}\n", encoding="utf-8")
    (saved / "b.json").write_text("{}", encoding="utf-8")
    monkeypatch.setattr(audit, "OUT", saved)
    result = audit.check_rerun(rerun)
    assert result["a.csv"][0] == 1
    assert result["b.json"][0] == "TIDAK DIHASILKAN"
