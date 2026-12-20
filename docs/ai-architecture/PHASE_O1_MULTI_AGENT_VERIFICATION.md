# Phase O.1 — Multi-Agent Verification Closure

- **Branch:** `phase-l-model-gateway`
- **Baseline Commit:** `64912e1` (Phase O, CI run `50652676545` 5/5 `success`)
- **Constraints:** Backend & ML only (`frontend/` untouched), zero new dependencies, zero DB migrations, no Production/shared Supabase writes, no real supplier dispatch, no paid live LLM usage, stop after Phase O.1 (do not start Phase P).

---

## 1. Actual Runtime Execution Path (O.1.1)

**Finding before Phase O.1:** `MultiAgentOrchestrator` was registered in `AppModule` and exposed via `GET /api/cases/:id/collaboration`, but `AgentService` did not yet have a runtime invocation path — meaning it was reachable only through direct tests.

**Minimal opt-in integration added in Phase O.1 (`backend/src/agent/agent.service.ts`):**
- Injected `@Optional() private readonly multiAgent?: MultiAgentOrchestrator` (backward-compatible with existing constructors/tests).
- Added `isMultiAgentEnabled(optIn?: boolean)`: returns `true` only when `optIn === true` or `process.env.MULTI_AGENT_ENABLED === 'true'` (**default `false`**).
- Added `investigateMultiAgent(caseId, input)`: delegates directly to `MultiAgentOrchestrator.run({ ...input, case_id: caseId })`, persisting `multi_agent_trace`, `multi_agent_trace_truncated_count`, and `adaptive_plan` into `cases.state` JSONB and readable via `GET /api/cases/:id/collaboration`.
- Existing policy mode, single-agent LLM mode, and `AgentService.approve()` -> `execute()` authorized action lifecycle remain unchanged. **No second procurement or work-order execution pipeline was created.**

---

## 2. Agent Autonomy Classification (O.1.2)

**Why Phase O reported `total_llm_calls: 1`:** In the 17-scenario evaluation, only Scenario 14 (`provider_failure`) passed `use_llm_planner: true`. All other 16 scenarios executed deterministically with `use_llm_planner` unset.

Honest classification of each logical agent:

| Agent ID | Calls LLM? | Autonomy Type | Objective & Deterministic Responsibilities |
|---|---|---|---|
| `orchestrator` | Optional (`use_llm_planner: true` via `ModelGatewayService`) | **Hybrid** (optional LLM hint + deterministic router) | Adaptive delegation, early termination (`normal`/`invalid` sensor), procurement-driven plan revision, execution budget enforcement. |
| `diagnosis` | **No** (0 LLM calls) | Deterministic read-only specialist | Sensor validation, ML anomaly/fault classification, bound non-causal XAI check, skips ML/XAI on `observation_based`. |
| `maintenance` | **No** (0 LLM calls) | Deterministic read-only specialist | RAG C3 manual retrieval, verified history lookup, component identity check, verification requests. |
| `procurement` | **No** (0 LLM calls) | Deterministic read-only specialist | Inventory, compatibility, supplier catalog, readiness checks, maintenance plan revision triggers. |
| `verification` | **No** (0 LLM calls) | Deterministic read-only guardrail reviewer | `EvidenceAnalyzer`, readiness, approval freshness (`STALE_APPROVAL`), conflict detection. |

> **Accuracy note:** The four specialists are deterministic least-privilege modules, **not** autonomous LLM agents. No unnecessary LLM calls were added just to inflate call counts.

---

## 3. Authorized Action Lifecycle & Tool Matrix (O.1.3)

- `WRITE_TOOLS` remain strictly forbidden for all 5 agents inside `ScopedToolExecutor` (`create_work_order`, `create_purchase_request`, `draft_purchase_order`, `dispatch_supplier_po`, `schedule_technician`, `send_notification`, `escalate_to_senior`, `save_case_history`).
- Valid action proposals continue to execute **solely** through existing `AgentService.approve()` -> `execute()` preserving RBAC, technical verification, compatibility, procurement readiness, approval freshness, case/demo isolation, and duplicate action protection.
- Confirmed in `phase-o1-verification.spec.ts`: specialist write attempts return `WRITE_FORBIDDEN`, stale approvals return `blocked` with `STALE_APPROVAL`.

---

## 4. Bounded Collaboration Trace Retention (O.1.4)

Added `MAX_COLLABORATION_TRACE_ENTRIES = 50` and `appendBoundedCollaborationTrace(existing, incoming, maxEntries)` in `backend/src/agent/multi-agent/multi-agent.orchestrator.ts`:
- Prevents unbounded `cases.state.multi_agent_trace` JSONB growth.
- Preserves critical entries (`status === 'blocked' || status === 'failed' || blocking_reasons.length > 0`) first, then keeps the newest remaining entries up to `50`.
- Persists cumulative `multi_agent_trace_truncated_count` in `cases.state` so truncation is never silent.
- Concurrent runs across `C-A` and `C-B` verified strict case isolation (zero cross-case trace bleed).

---

## 5. Actual A/B/C Comparative Evaluation (O.1.5 — Mocked Paths)

Measured in `backend/test/phase-o1-verification.spec.ts` on identical scenario `abnormal_cooler_with_stockout` (zero hardcoded result strings, zero paid API calls):

| Approach | Task Completion | Agent Calls | Tool Calls | LLM Calls | Tokens | Latency (ms) | Plan Revisions | Guardrail Violations | Est. Cost |
|---|---|---:|---:|---:|---:|---:|---:|---:|---|
| **A. Policy Baseline** | `true` | 1 | 5 | 0 | 0 | 0 | 0 | 0 | N/A (mocked) |
| **B. Single Adaptive LLM** | `true` | 1 | 0 | 1 | 65 | 3 | 0 | 0 | N/A (mocked) |
| **C. Multi-Agent (`MultiAgentOrchestrator`)** | `true` | 5 | 9 | 1 | 65 | 1 | 1 | 0 | N/A (mocked) |

> **Mock vs Live limitation:** Live LLM evaluation requires paid API usage approval and was **not** executed. Do not claim live LLM quality superiority over policy or single-agent baselines until approved blinded live evaluation is run.

---

## 6. Test Results, Config, Rollback & Phase P Readiness

- **Backend build:** `npm run build` — **PASS (exit 0)**.
- **Jest suites:** **6/6 suites, 32/32 tests passed** (`19.14 s`):
  - `phase-o1-verification.spec.ts` — PASS
  - `phase-o-multi-agent.spec.ts` — PASS (`17/17` scenarios)
  - `phase-n-xai.spec.ts` — PASS
  - `phase-l-model-gateway.spec.ts` — PASS
  - `phase-m-adaptive-agent.spec.ts` — PASS
  - `phase-m1-verification.spec.ts` — PASS
- **`frontend/` guard:** `git status --porcelain -- frontend/` — **EMPTY**.
- **Configuration:** Set `MULTI_AGENT_ENABLED=true` to opt in (default `false`).
- **Rollback:** Unset `MULTI_AGENT_ENABLED` (instant runtime rollback) or revert the Phase O.1 commit on `phase-l-model-gateway`. Zero DB migrations or frontend changes required.
- **API Contract:** `MULTI_AGENT_FRONTEND_INTEGRATION.md` unchanged (existing endpoint contracts remain 100% backward-compatible).
- **Phase P Readiness:** Phase O.1 is closed and ready for review. **Do not start Phase P automatically.**
