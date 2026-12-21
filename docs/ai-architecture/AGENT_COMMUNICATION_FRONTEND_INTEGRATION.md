# Internal Agent Communication — Frontend Integration Guide (Phase P.12)

> **Scope note:** Backend & ML only. Zero changes were made to `frontend/` in Phase P.

---

## 1. Additive API Contract (`GET /api/cases/:id/collaboration`)

Existing fields remain **100% backward-compatible**. Two additive fields are now returned when persisted on `cases.state`:

- `investigation_id`: `string | null` — stable identifier preserved across clarification and resumption.
- `communication_summary`: `CommunicationSummary | null` — compact aggregate metrics (no raw internal message payloads, chain-of-thought, or credentials).

```json
{
  "case_id": "C-0042",
  "investigation_id": "C-0042-INV-1734700000000",
  "pump_id": "Pump-01",
  "investigation_mode": "sensor_based",
  "availability": "available",
  "communication_summary": {
    "investigation_id": "C-0042-INV-1734700000000",
    "delivered_count": 10,
    "rejected_count": 0,
    "rejection_codes": [],
    "task_count": 4,
    "transition_count": 12,
    "message_types": {
      "TASK_REQUEST": 4,
      "TASK_RESULT": 4,
      "PLAN_REVISION_REQUEST": 1,
      "CONFLICT_DETECTED": 1
    },
    "task_states": {
      "C-0042-T01-diagnosis": "completed",
      "C-0042-T02-maintenance": "completed",
      "C-0042-T03-procurement": "blocked",
      "C-0042-T04-verification": "completed"
    }
  },
  "adaptive_plan": { "version": 1, "revisions": [] },
  "collaboration_trace": [],
  "authority_notice": "Validasi deterministik dan otorisasi manusia selalu menjadi otoritas akhir; keluaran multi-agent tidak dapat melewati guardrail."
}
```

---

## 2. Message Types & Task Lifecycle

- **Message types:** `TASK_REQUEST`, `TASK_RESULT`, `EVIDENCE_UPDATE`, `CLARIFICATION_REQUEST`, `CLARIFICATION_RESPONSE`, `PLAN_REVISION_REQUEST`, `CONFLICT_DETECTED`, `ESCALATION`, `TASK_CANCELLED`, `TASK_FAILED`.
- **Task states:** `pending` → `running` → `completed | blocked | failed | cancelled`.
- **Trace retention:** `collaboration_trace` remains capped at `50` entries (`MAX_TRACE_SUMMARY_CHARS = 400`), preserving critical blocking/error entries first.
- **Security & errors:** `404` on unknown/cross-case ID. Internal rejection codes (`SPOOFED_SENDER`, `UNAUTHORIZED_ROUTE`, `CROSS_CASE_VIOLATION`, `CROSS_INVESTIGATION_VIOLATION`, `PRIVILEGE_ESCALATION_BLOCKED`, `DUPLICATE_MESSAGE`, `OVERSIZED_PAYLOAD`, `BUDGET_EXCEEDED`, `INVALID_TRANSITION`, `DUPLICATE_COMPLETION`, `TASK_CANCELLED`) never bypass RBAC or human approval.
