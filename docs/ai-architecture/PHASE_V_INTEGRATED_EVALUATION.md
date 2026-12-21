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
