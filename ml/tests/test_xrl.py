"""Tests and reproducible evaluation for Phase T Explainable RL (synthetic simulation)."""
from __future__ import annotations

import json
import sys
from pathlib import Path

ML_DIR = Path(__file__).resolve().parents[1]
if str(ML_DIR) not in sys.path:
    sys.path.insert(0, str(ML_DIR))

from fastapi.testclient import TestClient  # noqa: E402
import app as ml_app  # noqa: E402
from xrl import (  # noqa: E402
    eligible_actions,
    evaluate_baselines,
    explain_advisory,
    run_sensitivity_check,
    train_q_learning,
)

client = TestClient(ml_app.app)


def test_action_masking_and_reproducible_eval():
    assert eligible_actions({"condition": 2, "inventory": 0, "order_pending": 0, "workload": 0}) == [0, 1, 3]
    assert eligible_actions({"condition": 2, "inventory": 0, "order_pending": 1, "workload": 0}) == [0, 1]
    assert eligible_actions({"condition": 0, "inventory": 2, "order_pending": 0, "workload": 0}) == [0, 1, 2]

    pol1 = train_q_learning(seed=42, episodes=400)
    pol2 = train_q_learning(seed=42, episodes=400)
    assert pol1["q_table"] == pol2["q_table"]

    ev = evaluate_baselines(pol1)
    assert ev["A_random"]["constraint_violations"] == 0
    assert ev["B_heuristic"]["constraint_violations"] == 0
    assert ev["C_tabular_q"]["constraint_violations"] == 0
    print("PHASE_T_EVAL:", json.dumps(ev))


def test_sensitivity_check():
    sens = run_sensitivity_check()
    for info in sens.values():
        assert info["constraint_violations"] == 0
    print("PHASE_T_SENSITIVITY:", json.dumps(sens))


def test_explain_advisory_and_abstention_codes():
    pol = train_q_learning(seed=42, episodes=150)

    assert explain_advisory(None, {"condition": 1, "inventory": 1, "order_pending": 0, "workload": 0})["reason_code"] == "POLICY_UNAVAILABLE"
    assert explain_advisory({"schema_version": "0.1", "env_version": "old"}, {"condition": 1, "inventory": 1, "order_pending": 0, "workload": 0})["reason_code"] == "INCOMPATIBLE_POLICY_VERSION"
    assert explain_advisory(pol, {"condition": 1})["reason_code"] == "MISSING_STATE_FIELDS"
    assert explain_advisory(pol, {"condition": 9, "inventory": 1, "order_pending": 0, "workload": 0})["reason_code"] == "UNSUPPORTED_STATE"

    ok = explain_advisory(pol, {"condition": 1, "inventory": 1, "order_pending": 0, "workload": 0})
    assert ok["abstained"] is False
    assert ok["recommended_action"] in ok["eligible_actions"]
    assert "NOT probabilities" in ok["disclaimer"]


def test_xrl_advisory_endpoint_disabled_by_default(monkeypatch):
    monkeypatch.delenv("XRL_ADVISORY_ENABLED", raising=False)
    r_off = client.post("/xrl/advisory", json={"state": {"condition": 1, "inventory": 1, "order_pending": 0, "workload": 0}})
    assert r_off.status_code == 404

    monkeypatch.setenv("XRL_ADVISORY_ENABLED", "true")
    r_on = client.post("/xrl/advisory", json={"state": {"condition": 1, "inventory": 1, "order_pending": 0, "workload": 0}})
    assert r_on.status_code == 200
    assert r_on.json()["abstained"] is True
    assert r_on.json()["reason_code"] == "POLICY_UNAVAILABLE"
