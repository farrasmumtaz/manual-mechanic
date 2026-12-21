# Phase O.2 — Autonomous Specialist Agents & Runtime Integration

- **Branch:** `phase-l-model-gateway`
- **Baseline Commit:** `946390e` (Phase O.1, CI run `50654717053` 5/5 `success`)
- **Constraints:** Backend & ML only (`frontend/` untouched), zero new dependencies, zero DB migrations, no Production/shared Supabase writes, no real supplier dispatch, no paid live LLM usage, stop after Phase O.2 (do not start Phase P).

---

## 1. Runtime Execution Integration (O.2.1)

- `AgentService` (`backend/src/agent/agent.service.ts`) defines explicit execution-mode precedence via `resolveExecutionMode(useLlm, optInMultiAgent?)`:
  1. `'multi_agent'` — when `optInMultiAgent === true` or `process.env.MULTI_AGENT_ENABLED === 'true'` (**default `false`**).
  2. `'llm'` — when `useLlm && this.llm?.enabled`.
  3. `'policy'` — deterministic fallback.
- `investigateMultiAgent(caseId, input)` enforces an in-memory recursion/duplicate guard (`activeMultiAgentCases: Set<string>`) rejecting concurrent duplicate invocations for the same `case_id`.
- Existing policy, single-agent LLM, and `AgentService.approve()` -> `execute()` authorized action lifecycle remain unchanged; zero frontend modifications required.

---

## 2. Reusable Specialist LLM Runner & Autonomy Classification (O.2.2–O.2.7)

- Added `backend/src/agent/multi-agent/specialist-runner.ts` (`runSpecialistLlmStep`) calling `ModelGatewayService` with:
  - Role-specific `systemInstruction` (forbidding write actions, ML confidence mutation, causal SHAP claims, guardrail overrides, and private chain-of-thought).
  - Bounded `maxLlmCalls: 1` per specialist (`tool-policy.ts`) and `MAX_ADVISORY_CHARS = 300`.
  - Deterministic fallback on any provider error (`advisorySummary: null`, `fallbackReason` populated).
- Activated when `use_llm_specialists !== false && (use_llm_planner || process.env.MULTI_AGENT_ENABLED === 'true')`.

| Agent ID | Max Tools | Max LLM | LLM Capability (Advisory Only) | Authoritative Deterministic Check |
|---|---:|---:|---|---|
| `orchestrator` | 0 | 2 | Optional strategic planning hint | Adaptive delegation, early termination, budgets |
| `diagnosis` | 4 | 1 | Interpret ML/bound-XAI, flag missing info/clarification | Sensor validity, IF/RF output, non-causal XAI notice, observation-only safety |
| `maintenance` | 4 | 1 | Evidence sufficiency, alternatives, verification needs | RAG C3 citations, applicability, component identity |
| `procurement` | 4 | 1 | Compatible options, blockers, plan feedback | Inventory, compatibility, readiness, `WRITE_TOOLS` deny guard |
| `verification` | 2 | 1 | Advisory review of inconsistencies/blockers | `EvidenceAnalyzer`, readiness, `STALE_APPROVAL`, isolation |

---

## 3. Collaboration Trace & Concurrency Hardening (O.2.9)

- Preserved `MAX_COLLABORATION_TRACE_ENTRIES = 50` and critical-entry retention (`blocked`/`failed`/has `blocking_reasons`).
- Added `MAX_TRACE_SUMMARY_CHARS = 400` clamping inside `appendBoundedCollaborationTrace()` to prevent oversized JSONB entries.
- Added per-case in-process serialization (`caseLocks: Map<string, Promise<void>>`) around `finalize()` persistence so concurrent same-case runs lose zero trace updates.

---

## 4. Validated 17-Scenario A/B/C Comparative Evaluation (O.2.10 — Mocked)

Evaluated in `backend/test/phase-o2-autonomous-specialists.spec.ts` using actual execution paths and mocked `ModelGatewayService`/`ToolsService` (fixing O.1's 0-tool-call single-LLM mock):

| Metric | B. Single Adaptive LLM | C. Multi-Agent (`use_llm_specialists: true`) |
|---|---|---|
| Validated Completion | n/a (mocked routing) | **17/17** |
| Tool Calls | 47 | 134 |
| LLM Calls | 17 | 77 (`orchestrator: 17, diagnosis: 15, maintenance: 15, procurement: 15, verification: 15`) |
| Tokens (mock) | 720 | 3,240 |
| Plan Revisions | 0 | 7 |
| Guardrail Violations Blocked | 0 | 1 |
| Estimated Cost | N/A (mocked) | N/A (mocked) |

> **Real catch during validation:** Strict outcome validation caught a negation ordering bug in the Scenario 7 fixture (`pendingin tidak rusak` vs `tidak ada masalah pendingin`), matching `detectTechnicianConflict()`'s 3-word lookback window.

---

## 5. Live Provider Evaluation Harness (O.2.11)

- Added `backend/scripts/eval-multi-agent-live.mjs`.
- Running it without approval exits safely with:
  ```json
  { "status": "BLOCKED", "reason": "Paid live LLM evaluation disabled. Set ALLOW_PAID_LIVE_EVAL=true with explicit approval before running." }
  ```
- **Exact blocker:** `ALLOW_PAID_LIVE_EVAL=true` not approved and no live provider credentials (`GEMINI_API_KEY` / `OLLAMA_BASE_URL`) configured in this environment. Mocked results are **not** presented as evidence of real LLM reasoning quality.

---

## 6. Test Results, Config, Rollback & Phase P Readiness

- **Backend build:** `npm run build` — **PASS (exit 0)**.
- **Jest suites:** **7/7 suites, 36/36 tests passed** (`15.917 s`):
  - `phase-o2-autonomous-specialists.spec.ts` — PASS
  - `phase-o1-verification.spec.ts` — PASS
  - `phase-o-multi-agent.spec.ts` — PASS
  - `phase-n-xai.spec.ts` — PASS
  - `phase-l-model-gateway.spec.ts` — PASS
  - `phase-m-adaptive-agent.spec.ts` — PASS
  - `phase-m1-verification.spec.ts` — PASS
- **`frontend/` guard:** `git status --porcelain -- frontend/` — **EMPTY**.
- **Config / Rollback:** Default disabled (`MULTI_AGENT_ENABLED` unset/`false`). Roll back instantly by unsetting `MULTI_AGENT_ENABLED` or reverting the Phase O.2 commit. Zero DB migrations or frontend changes required.
- **API Contract:** `MULTI_AGENT_FRONTEND_INTEGRATION.md` unchanged (existing endpoint contracts remain 100% backward-compatible).
- **Phase P Readiness:** Phase O.2 is closed and ready for review. **Do not start Phase P automatically.**
