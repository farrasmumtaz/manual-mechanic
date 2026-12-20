# Phase O — Multi-Agent Architecture

- **Branch:** `phase-l-model-gateway`
- **Baseline Commit:** `7951bed` (Phase N.2, CI run `50651150829` 5/5 `success`)
- **Constraints:** Backend & ML only (`frontend/` untouched), modular monolith (no microservices, brokers, Redis, or external A2A), zero new dependencies, zero DB migrations, no Production/shared Supabase changes, no paid live LLM usage, stop after Phase O (do not start Phase P).

---

## 1. Architecture Before & After (O.1 Audit & O.2 Implementation)

**Before (Phase N.2):**
- Single `AgentService` + `LlmService` (via `ModelGatewayService`) + `AdaptivePlan` + `ToolsService` + `EvidenceAnalyzer` + `CaseReportBuilder`.
- All tool calls executed through one undifferentiated surface without per-role least-privilege tool allowlists.

**After (Phase O — Modular Monolith):**
- Added 3 focused files under `backend/src/agent/multi-agent/`:
  1. `types.ts` — typed `AgentId`, `AgentDefinition`, `AgentTask`, `AgentTaskResult`, `CollaborationTraceEntry`, `MultiAgentInput`, `MultiAgentRunResult`.
  2. `tool-policy.ts` — least-privilege `AGENT_TOOL_ALLOWLIST`, `WRITE_TOOLS` deny guard, `AGENT_DEFINITIONS` (with execution budgets & termination conditions), and server-side `ScopedToolExecutor`.
  3. `multi-agent.orchestrator.ts` — `@Injectable() MultiAgentOrchestrator` coordinating 5 logical agents and persisting observable `multi_agent_trace` + `adaptive_plan` inside existing `cases.state` JSONB (no DB migration).
- Wired `MultiAgentOrchestrator` in `backend/src/app.module.ts`.
- Added read-only, backward-compatible `GET /api/cases/:id/collaboration` in `backend/src/api/api.controller.ts`.
- Existing `AgentService`, `LlmService`, `ModelGatewayService`, `AdaptivePlan`, `RagService` (C3), `EvidenceAnalyzer`, `CaseReportBuilder`, and human approval gates remain intact and reusable.

---

## 2. Agent Responsibilities & Tool Permission Matrix (O.2–O.9)

| Agent ID | Responsibility | Server-Side Tool Allowlist | Max Tools | Max LLM | Write Access |
|---|---|---|---:|---:|---|
| `orchestrator` | Adaptive plan, delegation, evaluation, termination, budgets | *(none — delegates only)* | 0 | 2 | **Denied** |
| `diagnosis` | Sensor validation, ML anomaly/fault, bound non-causal XAI | `get_sensor_data`, `check_sensor_validity`, `detect_anomaly`, `classify_fault` | 4 | 0 | **Denied** |
| `maintenance` | RAG C3 manuals, verified history, component identity, maintenance proposal | `search_manual`, `search_history`, `list_asset_components`, `check_inventory` | 4 | 0 | **Denied** |
| `procurement` | Inventory, compatibility, supplier catalog, readiness, revision triggers | `check_inventory`, `search_supplier_catalog`, `compare_procurement_options`, `check_procurement_readiness` | 4 | 0 | **Denied** |
| `verification` | Deterministic `EvidenceAnalyzer`, readiness, approval freshness, isolation | `check_procurement_readiness` | 2 | 0 | **Denied** |

**Explicitly blocked write tools for all specialists (`WRITE_TOOLS`):**
`create_work_order`, `create_purchase_request`, `draft_purchase_order`, `dispatch_supplier_po`, `schedule_technician`, `send_notification`, `escalate_to_senior`, `save_case_history`.

---

## 3. Adaptive Delegation & Collaboration (O.3, O.8, O.10)

- **Early termination:** Normal sensor (Scenario 1) and invalid sensor (Scenario 3) stop after `orchestrator -> diagnosis` without invoking `maintenance`, `procurement`, or `verification`.
- **Observation-based mode (Scenario 4):** `diagnosis` skips sensor tools, ML, and SHAP entirely — never fabricates readings, confidence, or attributions.
- **Procurement-driven plan revision (Scenario 17):** When `procurement` flags stockout, incompatible part, or supplier availability change, `orchestrator` revises `AdaptivePlan` and re-delegates to `maintenance` for an interim safe action proposal.
- **Provider failure resilience (Scenario 14):** When `ModelGatewayService` fails, `orchestrator` records a plan revision and continues deterministically.
- **Observable trace:** Records `task_id`, `agent_id`, `objective`, `status`, `tools_invoked`, `evidence_refs`, `summary`, `blocking_reasons`, `plan_revision`, `provider`, `model`, `latency_ms`, `tokens`, and `timestamp`. **Never** records private chain-of-thought or secrets.

---

## 4. XAI Integration & Security Boundaries (O.4, O.7, O.9)

- `diagnosis` uses XAI **only** when pre-bound (`bound_xai.explanations`) and matching `expected_sensor_ts`. Never recomputes explanations with newer/unrelated readings, and attaches `xai_non_causal_notice` stating SHAP is not causal evidence.
- `ScopedToolExecutor` enforces server-side (independent of LLM prompts):
  - `UNAUTHORIZED_TOOL`
  - `WRITE_FORBIDDEN`
  - `BUDGET_EXCEEDED`
  - `CROSS_CASE_VIOLATION` (`case_id` / `pump_id` mismatch)
- Deterministic validation (`EvidenceAnalyzer`, readiness, approval freshness) and human authorization always remain the final authority.

---

## 5. Comparative Evaluation — 17 Scenarios (O.11, Mocked)

Evaluated in `backend/test/phase-o-multi-agent.spec.ts` using mocked `ToolsService` and mocked `ModelGatewayService` (zero paid API calls):

| Approach | Task Completion | LLM Calls | Tokens | Tool Calls | Plan Revisions | Unauthorized Blocked | Human Approval Compliance | Latency (total) | Est. Cost |
|---|---|---:|---:|---:|---:|---:|---|---:|---|
| **A. Policy Baseline** | deterministic baseline | 0 | 0 | n/a | n/a | n/a | 100% | n/a | N/A (mocked) |
| **B. Single Adaptive LLM** | mocked reference | variable | variable | n/a | n/a | n/a | guardrail-enforced | n/a | N/A (mocked) |
| **C. Multi-Agent (`MultiAgentOrchestrator`)** | **17/17** | **1** | **0** | **134** | **6** | **1** | **17/17** | **4 ms** | N/A (mocked) |

> **Important note:** This is a **mocked orchestration evaluation**, not a live LLM benchmark. Do not claim multi-agent quality superiority over single-agent or policy baselines without live blinded evaluation (requires user approval for API spend).

---

## 6. Test Results & Verification

- **Backend build:** `npm run build` (`prisma generate && bundle-performance-artifacts && nest build`) — **PASS (exit 0)**.
- **Backend Jest suites:** **5/5 suites, 27/27 tests passed** in `4.932 s`:
  - `test/phase-o-multi-agent.spec.ts` — PASS
  - `test/phase-n-xai.spec.ts` — PASS
  - `test/phase-l-model-gateway.spec.ts` — PASS
  - `test/phase-m-adaptive-agent.spec.ts` — PASS
  - `test/phase-m1-verification.spec.ts` — PASS
- **`frontend/` guard:** `git status --porcelain -- frontend/` — **EMPTY (0 changes)**.

---

## 7. Known Limitations, Technical Debt & Rollback

- **Live LLM evaluation pending:** Scenarios were run with mocked `ModelGatewayService` to avoid paid API spend.
- **No external A2A / Learning Agent:** Intentionally deferred to later phases.
- **Single-process persistence:** `multi_agent_trace` is persisted in `cases.state` JSONB (no new table/migration). Large traces should be capped/truncated in a future phase.
- **Rollback procedure:** Revert the Phase O commit on `phase-l-model-gateway`. No database migrations or frontend changes need rollback; existing `AgentService` endpoints remain untouched.
- **Phase P readiness:** Phase O is complete and ready for review. **Do not start Phase P automatically.**
