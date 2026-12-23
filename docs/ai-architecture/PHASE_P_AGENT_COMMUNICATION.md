# Phase P — Internal Agent Communication Protocol

- **Branch:** `phase-l-model-gateway`
- **Baseline Commit:** `0281712` (Phase O.2, CI run `50656265767` 5/5 `success`)
- **Constraints:** Backend & ML only (`frontend/` untouched), zero new dependencies, zero DB migrations, no Redis/Kafka/RabbitMQ/microservices/external A2A, no Production/shared Supabase writes, no real supplier dispatch, no paid live API calls, stop after Phase P (do not start Phase Q).

---

## 1. Architecture Before & After

**Before (Phase O.2):**
- `MultiAgentOrchestrator` invoked specialists directly and persisted only `multi_agent_trace` and `adaptive_plan` without typed message envelopes, route enforcement, or validated task lifecycle transitions.

**After (Phase P):**
- Added `backend/src/agent/multi-agent/message-bus.ts` (`InternalMessageDispatcher`), enforcing:
  - Typed `InternalAgentMessage` envelope (`schema_version: '1.0'`, `message_id`, `case_id`, `investigation_id`, `correlation_id`, `causation_id`, `task_id`, `sender_agent`, `recipient_agent`, `message_type`, `payload`, `evidence_refs`, `created_at`, `status`).
  - Hub-and-spoke route enforcement (`orchestrator <-> specialist` only; unrestricted peer-to-peer denied).
  - Runtime schema validation treating all payloads as untrusted.
  - Task lifecycle state machine (`pending -> running | cancelled`, `running -> completed | blocked | failed | cancelled`; terminal states reject transitions/duplicate completion).
  - Privilege-escalation key guard (`grant_tools`, `grant_permissions`, `bypass_approval`, `override_verification`, `approve_po`, `authorize_dispatch`).
- Integrated `InternalMessageDispatcher` into `MultiAgentOrchestrator` and exposed additive `investigation_id` and `communication_summary` on `GET /api/cases/:id/collaboration`.

---

## 2. Communication Route Matrix & Execution Budgets

| Route | Allowed Message Types | Denied |
|---|---|---|
| `orchestrator -> specialist` | `TASK_REQUEST`, `CLARIFICATION_RESPONSE`, `TASK_CANCELLED` | All other types |
| `specialist -> orchestrator` | `TASK_RESULT`, `EVIDENCE_UPDATE`, `CLARIFICATION_REQUEST`, `PLAN_REVISION_REQUEST`, `CONFLICT_DETECTED`, `ESCALATION`, `TASK_FAILED` | All other types |
| `specialist -> specialist` | *(none — denied)* | `UNAUTHORIZED_ROUTE` |

| Limit | Default | Rationale |
|---|---:|---|
| `MAX_MESSAGES_PER_INVESTIGATION` | 40 | Prevents runaway message loops |
| `MAX_TASKS_PER_INVESTIGATION` | 12 | Bounds specialist delegation fan-out |
| `MAX_DELEGATION_DEPTH` | 3 | Prevents recursive delegation cycles |
| `MAX_MESSAGE_PAYLOAD_BYTES` | 4,096 B | Prevents oversized JSONB payloads |
| `MAX_COLLABORATION_TRACE_ENTRIES` | 50 | Bounds `cases.state.multi_agent_trace` growth |
| `MAX_TRACE_SUMMARY_CHARS` | 400 chars | Bounds individual trace entry size |

---

## 3. Concurrency Guarantees & Limitations (P.7)

- **Same-process concurrency:** Protected by `activeMultiAgentCases` (duplicate-run rejection per `case_id`) and `caseLocks` (serialized `finalize()` persistence per `case_id`). No DB transactions are held open during external LLM calls.
- **Cross-process / distributed concurrency:** **Not guaranteed** by in-process `Map`/`Set` locks. If deployed across multiple Node.js instances later, atomic database versioning / optimistic concurrency control on `cases.state` is recommended. No distributed locks or brokers were introduced in Phase P.

---

## 4. Security Tests & Evaluation (P.4, P.9, P.10)

All tests executed in `backend/test/phase-p-agent-communication.spec.ts` (mocked, zero paid API calls):

- **P.9 security rejections verified (11/11):** `SPOOFED_SENDER`, `UNAUTHORIZED_ROUTE`, `INVALID_MESSAGE_TYPE`, `MALFORMED_PAYLOAD`, `CROSS_CASE_VIOLATION`, `CROSS_INVESTIGATION_VIOLATION`, `PRIVILEGE_ESCALATION_BLOCKED` (`grant_tools`, `bypass_approval`, `override_verification`), `OVERSIZED_PAYLOAD`, `DUPLICATE_MESSAGE`.
- **P.5 & P.6 lifecycle/budget tests verified:** illegal initial transition, `DUPLICATE_COMPLETION`, `TASK_CANCELLED`, depth/task/message budgets.
- **P.4 & P.10 10-scenario communication evaluation:**
  - `messages_delivered`: **80**
  - `messages_rejected`: **0**
  - `task_transitions`: **111**
  - `plan_revisions`: **6** (`PLAN_REVISION_REQUEST` emitted on stockout, incompatible part, and supplier change)
  - `tool_calls`: **71**
  - `llm_calls`: **5** (provider outage scenario with graceful fallback)
  - `human_approval_compliance`: **10/10**
  - `investigation_id` preserved on resumption (`INV-PERSIST-1`).
- **Mock vs live caveat:** Mocked metrics are integration evidence only; live LLM evaluation remains deferred (requires explicit spend approval / Phase V).

---

## 5. A2A Readiness Mapping (P.11 — Design Only, Not Implemented)

| Internal Phase P Concept | Future Phase Q External A2A Mapping |
|---|---|
| `AgentId` (`AGENT_DEFINITIONS`) | Agent Card identity & metadata |
| `allowedTools` + `roleInstruction` | Agent Card capabilities / skills |
| `task_id` + `investigation_id` | A2A Task ID + Context/Session ID |
| `TaskLifecycleState` | A2A Task state (`submitted`, `working`, `completed`, `failed`, `canceled`, `input-required`) |
| `InternalAgentMessage` | A2A JSON-RPC Message / Part |
| `AgentTaskResult` | A2A Artifact / structured output |
| `DispatchErrorCode` | A2A structured error codes |
| `ScopedToolExecutor` + RBAC | External authentication & authorization gateway |

> **Not claimed:** External A2A endpoints, Agent Cards, discovery, and transport are **not** implemented in Phase P.

---

## 6. Test Results, Rollback & Phase Q Readiness

- **Backend build:** `npm run build` — **PASS (exit 0)**.
- **Jest suites:** **8/8 suites, 39/39 tests passed** (`19.312 s`).
- **`frontend/` guard:** `git status --porcelain -- frontend/` — **EMPTY**.
- **Rollback:** Unset `MULTI_AGENT_ENABLED` (runtime off) or revert the Phase P commit on `phase-l-model-gateway`. Zero DB migrations or frontend changes required.
- **Phase Q Readiness:** Phase P is closed and ready for review. **Do not start Phase Q automatically.**
