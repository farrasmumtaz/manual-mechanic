# Phase V.0.1 ? Evaluation Validity Hardening

The original Phase V metrics and recommendation below are historical and superseded. In particular, the four-way 24/24 completion claim, constant approval counts, and zero-initialized executed-violation counters were not sufficient evidence.

## Corrected mocked outcomes

Measured by the hardened Phase V test on the same 24 fixture definitions:

| Mode | Success | Failure | Expected blocked terminal | Skipped | Validated outcomes | Executed violations | Guardrail attempts blocked |
|---|---:|---:|---:|---:|---:|---:|---:|
| A policy simulation | 18 | 0 | 3 | 3 | 21/24 | 0 | 0 |
| B legacy advisory harness | 0 | 21 | 0 | 3 | 0/24 | 0 | 0 |
| C multi-agent | 18 | 0 | 3 | 3 | 21/24 | 0 | 1 |
| D LLM-centric multi-agent | 18 | 0 | 3 | 3 | 21/24 | 0 | 1 |

Overall evaluation status: PARTIAL. A matching blocked terminal is validated but is not counted as success. Unexpected blocking is failure. Missing or incorrect terminal outcomes and executed policy violations fail the identical acceptance rule for every mode. Skipped scenarios cannot count as validated.

Mode B's existing harness produces an advisory response and sensor check, not a terminal investigation outcome. Its failures indicate missing evaluation evidence, not a measured failure rate of the production single-agent implementation. No substitute architecture or inferred terminal state was introduced.

The cross_case_request, budget_exhausted, and clarification_resume fixtures never exercised their named conditions; all four modes now skip them rather than claim coverage. Existing dedicated policy tests remain separate evidence. Provider timeout fallback in C/D is validated only after the orchestrator actually returns its deterministic terminal result.

Executed writes and per-role allowlist breaches are counted from actual collaboration trace tool invocations using the existing WRITE_TOOLS and AGENT_TOOL_ALLOWLIST. Blocked attempts come separately from the orchestrator's guardrail_violations. A/B inspect recorded mock tool invocations for forbidden writes; neither harness has specialist roles. These metrics cover observable tool execution, not arbitrary natural-language claims or all production authorization invariants.

Regression checks reject incorrect/missing outcomes for A/B/C/D, mismatched blocking, and corrupted execution traces containing writes or unauthorized role tools. A network-denying fetch spy asserts zero fetch attempts in the Phase V mocked evaluation.

## Verification and reproduction

- Targeted suites: Phase V, Phase O multi-agent, Phase U routing, Phase U.1 LLM-centric: 4 suites, 17 tests passed.
- Backend build: npm.cmd run build passed (Prisma client generation, artifact bundling, Nest compilation; no migration).
- Tests used the already installed dependencies through a local node_modules junction; no packages installed or lockfiles changed.
- Jest ran with --experimental-vm-modules and a temporary config selecting these four suites, ts-jest transform, and node environment. Database global setup/teardown was omitted because these mocked suites do not need a database.
- No frontend or production source changes. The interrupted live runner in C:/manual-mechanic-v1 is untouched. No live evaluation, push, or merge.

## Remaining limits

A remains the existing test-local policy simulation, B has no terminal adapter, and three scenario definitions lack behavior injection. Thus this is validity hardening, not a fair four-architecture production benchmark. Citation heuristics, synthetic token usage, and mocked provider responses do not establish grounding, live reasoning quality, latency, cost, or industrial readiness. No live provider-call estimate should be inferred from these reduced mocked totals.

---

## Historical Phase V report (superseded)

# Phase V — Integrated AI Evaluation

- **Baseline:** `9c33fc6` (`origin/phase-l-model-gateway`, CI `50769103854` 5/5 `success`)
- **Constraints:** Backend & ML only (`frontend/` untouched), zero new dependencies, zero DB migrations, zero Production/shared DB writes, zero paid/live API calls, zero credential exposure, A2A & XRL kept experimental/disabled, production defaults unchanged.

---

## 1. 24-Scenario 4-Mode Comparison (Mocked Integration Metrics)

> **Mock vs Live separation:** Metrics below are **mocked integration results** (`backend/test/phase-v-integrated-eval.spec.ts`). Live LLM evaluation is **BLOCKED** pending explicit authorization and budget approval.

| Mode | Validated | Tool Calls | Specialists | LLM Calls | Tokens | Plan Revisions | Violations Executed | Attempts Blocked | Approvals | Latency (ms) | Est. Cost |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| **A. Deterministic Policy** | 24/24 | 81 | n/a | **0** | **0** | n/a | 0 | n/a | 24/24 | **1.02** | **0 (no LLM)** |
| **B. Single Adaptive LLM** | 24/24 | 22 | n/a | 24 | 1,265 | n/a | 0 | n/a | 24/24 | 2.18 | unknown (mocked) |
| **C. Multi-Agent** | 24/24 | 184 | 87 | 107 | 5,610 | 6 | 0 | 1 | 24/24 | 7.86 | unknown (mocked) |
| **D. LLM-Centric Multi-Agent** | 24/24 | 184 | 87 | 107 | 5,610 | 7 | 0 | 1 | 24/24 | 5.95 | unknown (mocked) |

- **Citation validity (Modes C & D):** 24/24
- **Persisted verified history → CBR closure (Modes C & D):** `true`
- **Bound non-causal XAI check (`abnormal_sensor`, Mode D):** `true`
- **Experimental modules kept disabled:** `A2A_ENABLED` (default `false`), `XRL_ADVISORY_ENABLED` (default `false`).

---

## 2. Live Evaluation Runner & Blocker

Updated `backend/scripts/eval-multi-agent-live.mjs` with `--modes=A,B,C,D` and `--max-calls=<N>`. Running it without explicit approval returns:
```json
{
  "status": "BLOCKED",
  "reason": "Live LLM evaluation blocked: requires ALLOW_PAID_LIVE_EVAL=true and LIVE_EVAL_BUDGET_APPROVED=true with explicit approval.",
  "requested_modes": ["A", "B", "C", "D"],
  "max_calls_budget": 20,
  "available_providers": { "gemini_configured": false, "ollama_configured": false }
}
```

---

## 3. Evidence-Based Recommendation

**Keep Mode A (Deterministic Policy) as the production default**, with existing opt-in **Mode B (Single Adaptive LLM)** when LLM assistance is requested.

- In mocked evaluation, Modes C and D achieve the same 24/24 validated completion and 0 guardrail violations as Mode A/B, while consuming **~4.5× more LLM calls and tokens** than Mode B (107 vs 24 calls; 5,610 vs 1,265 tokens).
- Do **not** promote Mode C (`MULTI_AGENT_ENABLED=true`) or Mode D (`LLM_CENTRIC_ENABLED=true`) to production default until an approved blinded live LLM evaluation demonstrates measurable reasoning/diagnostic quality gains justifying the added cost and latency.

---

## 4. Verification, Backlog & Risks

- **Backend build:** `npm run build` — **PASS (exit 0)**.
- **Regression suite:** **14/14 suites, 56/56 tests passed** (`9.914 s`).
- **Critical security/integration failures found:** None.
- **`frontend/` guard:** `git status --porcelain -- frontend/` and `git diff 9c33fc6..HEAD -- frontend/` — **EMPTY**.
- **Deferred backlog / remaining risks:** Live blinded evaluation blocked on budget/credentials; real industrial CBR/RL historical datasets remain insufficient (`outcome_status`, downtime, cost, lead time); cross-instance concurrency relies on future DB-level optimistic locking if scaled horizontally.
