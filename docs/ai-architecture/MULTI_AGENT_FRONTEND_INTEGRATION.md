# Multi-Agent Architecture — Frontend Integration Guide (Phase O.12)

> **Scope note:** Backend & ML only. No changes were made to `frontend/` in Phase O. This document defines the API contract and integration guidance for the frontend team.

---

## 1. Available Endpoints

| Method | Path | Auth | Purpose |
|---|---|---|---|
| `GET` | `/api/cases/:id/collaboration` | Existing session/JWT + RBAC | Read-only collaboration trace and `adaptive_plan` persisted for a case (`404` if missing/out of scope). |
| `GET` | `/api/cases/:id/report` | Existing session/JWT + RBAC | Unchanged; includes additive `ml_explanation` (Phase N.2) when bound to a `sensor_based` case. |
| `GET` | `/api/cases/:id/explanation` | Existing session/JWT + RBAC | Unchanged (Phase N.1); returns `unavailable` with `confidence: null` for `observation_based` cases. |
| `GET` | `/api/cases/:id` | Existing session/JWT + RBAC | Unchanged (backward-compatible). |

All existing `/api/agent/*`, `/api/cases/*`, and `/api/procurement/*` endpoints remain 100% backward-compatible.

---

## 2. Agent Identifiers (`AgentId`)

| ID | Role | Tools | Authority |
|---|---|---|---|
| `orchestrator` | Coordinates adaptive plan, delegates tasks, enforces termination & budgets. | None (delegates only) | Cannot execute tools or mutate records. |
| `diagnosis` | Sensor validation, ML anomaly/fault classification, bound non-causal XAI. | Read-only sensor/ML | Cannot authorize procurement or dispatch. |
| `maintenance` | RAG C3 manuals, verified history, component identity, maintenance proposals. | Read-only manual/history/component | Cannot create WOs or override applicability. |
| `procurement` | Inventory, compatibility, supplier catalog, readiness checks. | Read-only procurement | Cannot draft/dispatch POs or bypass verification. |
| `verification` | Deterministic `EvidenceAnalyzer`, readiness, approval freshness, isolation review. | Read-only readiness | Cannot override guardrails or grant human approval. |

---

## 3. Task Statuses (`AgentTaskStatus`)

- `completed`: Agent task finished within budget and policy.
- `blocked`: Deterministic policy or missing prerequisite blocked progression (see `blocking_reasons`).
- `needs_clarification`: Ambiguity or conflicting evidence requires technician/supervisor input.
- `failed`: Unexpected execution error (fallback/termination triggered).

---

## 4. Example Response (`GET /api/cases/:id/collaboration`)

```json
{
  "case_id": "C-0042",
  "pump_id": "Pump-01",
  "investigation_mode": "sensor_based",
  "availability": "available",
  "adaptive_plan": {
    "version": 1,
    "goal": "Investigate cooler anomaly",
    "mode": "sensor_based",
    "status": "waiting_approval",
    "steps": [
      { "id": "read_sensors", "action": "get_sensor_data", "status": "completed" },
      { "id": "validate_sensors", "action": "check_sensor_validity", "status": "completed" }
    ],
    "revisions": [
      { "at": 1734700000000, "trigger": "error", "detail": "Procurement trigger: STOCK_INSUFFICIENT" }
    ],
    "max_revisions": 5
  },
  "collaboration_trace": [
    {
      "task_id": "C-0042-T01-diagnosis",
      "agent_id": "diagnosis",
      "objective": "Validate evidence source and assess fault condition",
      "status": "completed",
      "tools_invoked": ["check_sensor_validity", "detect_anomaly", "classify_fault"],
      "evidence_refs": ["EV-SENSOR", "EV-ML", "EV-XAI"],
      "summary": "Prediksi ML: Pendingin oli tidak efisien (confidence model 92%, anomali=ya, XAI=available_bound_non_causal).",
      "blocking_reasons": [],
      "plan_revision": 0,
      "provider": null,
      "model": null,
      "latency_ms": 14,
      "tokens": null,
      "timestamp": 1734700001
    }
  ],
  "authority_notice": "Validasi deterministik dan otorisasi manusia selalu menjadi otoritas akhir; keluaran multi-agent tidak dapat melewati guardrail."
}
```

When a case has no persisted multi-agent run yet, `availability` is `"unavailable"`, `collaboration_trace` is `[]`, and `adaptive_plan` is `null` (never fabricated).

---

## 5. Error & Blocking States

- `404 Not Found`: Case does not exist or is outside the caller's isolation scope.
- `blocking_reasons` codes include: `SENSOR_INVALID`, `COMPONENT_IDENTITY_UNVERIFIED`, `NO_APPLICABLE_MANUAL`, `PART_INCOMPATIBLE`, `STOCK_INSUFFICIENT`, `STALE_APPROVAL`, `EVIDENCE_CONFLICT`, `PROCUREMENT_NOT_READY`, `UNAUTHORIZED_TOOL`, `WRITE_FORBIDDEN`, `BUDGET_EXCEEDED`, `CROSS_CASE_VIOLATION`.

---

## 6. Recommended Visualization & Human Approval Boundaries

- Render `collaboration_trace` as a chronological vertical timeline or compact step list grouped by `agent_id`, with clear badges for `status` and `blocking_reasons`.
- Display `plan_revision` markers when the Orchestrator revises the maintenance plan after procurement feedback.
- Show `authority_notice` prominently near any approval action: **do not** imply that `verification` agent completion substitutes for supervisor approval, technical verification, or procurement authorization.
- Never display private chain-of-thought (not collected or returned by the backend).
