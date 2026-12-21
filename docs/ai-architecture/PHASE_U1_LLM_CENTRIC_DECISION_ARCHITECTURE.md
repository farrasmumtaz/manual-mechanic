# Phase U.1 — LLM-Centric Strategic Decision Architecture

- **Branch:** `phase-l-model-gateway`
- **Baseline Commit:** `5a029fb` (Phase U, CI run `50666400969` 5/5 `success`)
- **Constraints:** Backend & ML only (`frontend/` untouched), zero new dependencies, zero DB migrations, Mode D disabled by default (`LLM_CENTRIC_ENABLED=true` required), XRL disabled by default, zero Production/shared Supabase writes, zero paid/live API calls, zero exposure of `.env`/credentials, stop after Phase U.1 (do not start Phase V).

---

## 1. Decision Authority Matrix (U1.1–U1.2)

- **LLM Strategic Authority:** `investigation_goals`, `evidence_acquisition_strategy`, `authorized_tool_selection`, `specialist_delegation`, `investigation_order`, `clarification_requirements`, `hypothesis_generation`, `plan_revisions`, `proposed_maintenance_alternatives`, `proposed_procurement_alternatives`, `abstention_or_escalation`.
- **Deterministic Safety Authority:** `authentication_and_rbac`, `asset_and_case_authorization`, `demo_isolation`, `tool_argument_validation`, `tool_permissions`, `technical_verification`, `component_compatibility`, `evidence_eligibility`, `procurement_readiness`, `stale_approval_detection`, `human_approval_requirements`, `authorized_action_execution`, `resource_budgets`.

---

## 2. Strategic Decision Contract & Validator (U1.3, U1.5, U1.11–U1.13)

Added cohesive zero-dependency module: `backend/src/agent/multi-agent/strategic-decision.ts`.
- `discoverAuthorizedCapabilities()`: bounded, accurate capability list; never advertises Scientific RAG or operational XRL.
- `parseAndValidateStrategicProposal()`: treats LLM JSON output as untrusted; rejects malformed JSON (`MALFORMED_STRATEGIC_PROPOSAL`), strips/records `WRITE_TOOLS` (`WRITE_TOOL_DENIED`), unknown tools (`UNKNOWN_TOOL_DENIED`), invalid specialists (`INVALID_SPECIALIST`), cross-case refs (`CROSS_CASE_DENIED`), and unretrieved evidence refs (`UNSUPPORTED_EVIDENCE_REF`).
- Explicit termination statuses: `completed`, `needs_clarification`, `awaiting_verification`, `awaiting_approval`, `escalated`, `insufficient_evidence`, `provider_unavailable`, `budget_exhausted`, `blocked_by_guardrail`.

---

## 3. CBR, Routing Closure & Mode D (U1.4, U1.6–U1.10, U1.14)

- **U1.8 CBR closure:** `MultiAgentOrchestrator` now automatically converts verified `search_history` rows (preserving demo isolation) into `CbrCaseRecord[]` when explicit `cbr_candidates` are not provided, closing the persisted verified history → CBR loop.
- **U1.10 Routing closure:** Orchestrator LLM planner call now uses `gateway.generateRouted()` when available (backward-compatible fallback to `generate()`).
- **U1.14 Execution mode precedence (`AgentService.resolveExecutionMode`):** `llm_centric` (opt-in) > `multi_agent` (opt-in) > `llm` > `policy`.
- **API:** `GET /api/cases/:id/collaboration` returns additive `execution_mode`, `strategic_decisions`, and `termination_status`.

---

## 4. 24-Scenario Evaluation & Verification (U1.15)

Evaluated in `backend/test/phase-u1-llm-centric.spec.ts` using scripted mock providers (zero paid API calls):
- Verifies all 24 scenarios execute cleanly with valid `termination_status`, distinct adaptive delegation paths (`>= 2`), persisted verified history → CBR closure (`cbr_persisted_history_closed: true`), malformed JSON fallback, timeout fallback, and unsafe proposal rejection.
- **Mock vs live caveat:** Scripted mocks test architecture and safety boundaries, **not** live LLM reasoning quality. Live evaluation remains blocked until explicit approval and budget are granted (Phase V).

---

## 5. Rollback & Phase V Readiness

- **Rollback:** Unset `LLM_CENTRIC_ENABLED` (instant off switch) or revert the Phase U.1 commit on `phase-l-model-gateway`. Zero DB migrations or frontend changes required.
- **`frontend/` guard:** `git status --porcelain -- frontend/` and `git diff 5a029fb..HEAD -- frontend/` — **EMPTY**.
- **Phase V Readiness:** Phase U.1 is closed and ready for review. **Do not start Phase V automatically.**
