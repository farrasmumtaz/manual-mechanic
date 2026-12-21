# Explainable RL (XRL) — Frontend Integration Guide (Phase T.14)

> **Status:** Experimental simulation-based research prototype. **Disabled by default** (`XRL_ADVISORY_ENABLED=true` required; returns `404` otherwise). Zero changes made to `frontend/`.

---

## 1. Endpoint & Auth

- `POST /xrl/advisory` (on FastAPI ML service, protected by existing `x-api-key` auth when `ML_API_KEY` is configured).
- Request body: `{ "state": { "condition": 1, "inventory": 1, "order_pending": 0, "workload": 0 } }`.
- Never trains on request.

---

## 2. Example Response

```json
{
  "abstained": false,
  "reason_code": null,
  "state": { "condition": 1, "inventory": 1, "order_pending": 0, "workload": 0 },
  "eligible_actions": ["monitor_only", "schedule_inspection", "plan_maintenance", "request_restock_plan"],
  "q_values": { "monitor_only": -12.4, "schedule_inspection": -11.1, "plan_maintenance": -8.7, "request_restock_plan": -9.5 },
  "recommended_action": "plan_maintenance",
  "alternatives": { "monitor_only": -12.4, "schedule_inspection": -11.1, "request_restock_plan": -9.5 },
  "reward_components": ["healthy_bonus", "downtime_penalty", "degraded_penalty", "shortage_penalty", "procurement_cost", "inspection_cost", "maintenance_cost", "workload_cost"],
  "policy_version": "qtable-42-ep400",
  "training_provenance": { "training_seed": 42, "episodes": 400, "simulation_only": true },
  "disclaimer": "Q-values are estimated long-term action values in a synthetic simulation — NOT probabilities, diagnostic confidence, causal explanations, or authorization."
}
```

---

## 3. Abstention Reason Codes & UI Governance

- `POLICY_UNAVAILABLE`, `INCOMPATIBLE_POLICY_VERSION`, `MISSING_STATE_FIELDS`, `INVALID_STATE`, `UNSUPPORTED_STATE`, `NO_ELIGIBLE_ACTIONS`.
- **Mandatory UI notice:** Q-values are **NOT** probabilities, diagnostic confidence, CBR similarity, or causal proof. All recommendations are advisory only under human governance.
