# Phase Q — Agent2Agent (A2A) Protocol Integration

- **Branch:** `phase-l-model-gateway`
- **Baseline Commit:** `ca13673` (Phase P, CI run `50657422969` 5/5 `success`)
- **Pinned Specification:** **A2A Specification v1.0** (`https://a2a-protocol.org`, `https://github.com/a2aproject/A2A`)
- **Label:** **A2A v1.0 compatible synchronous subset / experimental adapter** (does **not** claim full A2A conformance)
- **Constraints:** Backend & ML only (`frontend/` untouched), zero new dependencies, zero DB migrations, disabled by default (`A2A_ENABLED=true` required), no Production/shared Supabase writes, no real supplier dispatch, stop after Phase Q (do not start Phase R).

---

## 1. Architecture Before & After

**Before (Phase P):** Internal hub-and-spoke communication (`InternalMessageDispatcher`) inside `MultiAgentOrchestrator` only; no external interoperability endpoints.

**After (Phase Q):**
- Added `backend/src/a2a/a2a.adapter.ts` (`A2aAdapterService`) — zero-dependency JSON-RPC 2.0 adapter with v1.0 Agent Card, Bearer token auth (`crypto.timingSafeEqual`), scope & `allowedCaseIds` authorization, payload limit (`4,096 B`), replay protection (`seenMessageIds`), privilege-escalation key blocking, and in-process task cache (`MAX_A2A_TASKS_IN_MEMORY = 100`).
- Added `backend/src/a2a/a2a.controller.ts` (`A2aController`) exposing `GET /api/a2a/.well-known/agent-card.json` and `POST /api/a2a/v1` — both return `404 Not Found` unless `A2A_ENABLED=true`.
- Wired in `backend/src/app.module.ts`. Existing internal message bus, `AgentService`, RAG C3, ML, XAI, and human approval gates remain completely untouched.

---

## 2. Internal-to-A2A Mapping

| Internal Phase P Concept | A2A v1.0 Adapter Mapping |
|---|---|
| `AgentId` (`ManualMechanic`) | Agent Card (`name`, `version`, `supportedInterfaces[]`) |
| Allowlisted read-only operations | `skills[]` (`hydraulic-knowledge-search`, `case-diagnosis-summary`) |
| `task_id` / `investigation_id` | `task.id` / `task.contextId` |
| `TaskLifecycleState` | `submitted`, `working`, `completed`, `failed`, `canceled`, `input-required` |
| `InternalAgentMessage` | JSON-RPC `SendMessage` (`message/send`) |
| `AgentTaskResult` | `task.artifacts[]` (sanitized JSON data part) |
| `DispatchErrorCode` | Standard JSON-RPC error object (`-32600`..`-32005`) |

---

## 3. Protocol Conformance Matrix (Q.10)

| Feature | Status | Notes |
|---|---|---|
| Agent Card (`/.well-known/agent-card.json`) | **Implemented & Tested** | v1.0 `supportedInterfaces[]` schema |
| JSON-RPC 2.0 `SendMessage` / `message/send` | **Implemented & Tested** | Synchronous read-only subset |
| JSON-RPC 2.0 `GetTask` / `tasks/get` | **Implemented & Tested** | Scoped to owning `callerId` |
| JSON-RPC 2.0 `CancelTask` / `tasks/cancel` | **Implemented & Tested** | Rejects terminal states (`-32005`) |
| Bearer authentication & caller scopes | **Implemented & Tested** | Timing-safe hash compare + expiry + `allowedCaseIds` |
| SSE Streaming (`streaming: true`) | **Unsupported** | Explicitly advertised as `false` |
| Push Notifications / Webhooks | **Unsupported** | Explicitly advertised as `false` |
| Durable / distributed async task store | **Unsupported** | In-process `Map` only (no DB migration approved) |
| Outbound remote agent discovery / calls | **Unsupported** | Avoids SSRF surface in Phase Q |
| Third-party live interoperability | **Not yet tested** | Local fixture demo only (Q.9) |

---

## 4. Security Boundaries & Interoperability Verification (Q.6–Q.9, Q.11)

Verified in `backend/test/phase-q-a2a-protocol.spec.ts`:
- Disabled-by-default (`404` on both endpoints when `A2A_ENABLED` unset).
- Rejects missing, invalid, and expired Bearer tokens (`-32001`).
- Rejects spoofed `x-a2a-caller-id` header (`-32003`).
- Rejects unauthorized skills/scopes, cross-case `caseId` access, and privilege-escalation keys (`bypass_approval`, `grant_tools`, `draft_purchase_order`, etc.) (`-32003`).
- Rejects malformed/oversized payloads (> 4,096 B) and unsupported `protocolVersion` (`-32602`).
- Rejects duplicate/replayed `messageId` (`-32004`).
- Sanitizes `case-diagnosis-summary` output (never exposes `cases.state` or secrets).
- Never exposes `ToolsService`, DB access, PO creation/approval, or real dispatch to external callers.
- **Same-process vs cross-instance:** Task cache and replay protection are **in-process only**. Multi-instance deployments require shared persistent storage (not added in Phase Q).

---

## 5. Configuration, Rollback & Phase R Readiness

- **Enable:** Set `A2A_ENABLED=true` and configure `A2A_EXTERNAL_TOKENS` (never commit real tokens).
- **Rollback:** Unset `A2A_ENABLED` (instant 404 off switch) or revert the Phase Q commit on `phase-l-model-gateway`. Zero DB migrations or frontend changes required.
- **Phase R Readiness:** Phase Q is closed and ready for review. **Do not start Phase R automatically.**
