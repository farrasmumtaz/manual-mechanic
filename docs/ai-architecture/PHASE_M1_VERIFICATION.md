# Phase M.1 — Verification & Hardening Report

**Date:** 2026-12-20
**Branch:** `phase-l-model-gateway` (follows Phase L `89ca9db`, L.1 `351b73f`, M `61919ef`)
**Frontend constraint:** **0 files changed in `frontend/`** | **0 new dependencies** | **0 DB migrations**

---

## 1. Adaptive Planner Behavior Audit (M.1.2)

- **Initial plan:** Created deterministically by `createInitialPlan(task, mode)` (`backend/src/agent/adaptive-planner.ts`).
- **Strategic tool selection:** Performed autonomously by the LLM inside `LlmService.loop()` via `ModelGatewayService`.
- **Lifecycle & safety validation:** Enforced deterministically by `revisePlanOnObservation()` and `ToolsService` guardrails (RBAC, SoD, read-only mode, unit/component ownership, approval gates).
- **Resume context injection (added in M.1):** When `state.adaptive_plan` already exists on resume, `LlmService.loop()` passes a concise read-only status line (`status=...; pending=...; revisions=...`) into the task context as data (not instructions) so the LLM can adapt its next step without overwriting sibling JSONB keys in `cases.state`.
- **Termination consistency:** `max_revisions = 5` caps plan revisions; `MAX_STEPS = 12` caps total LLM turns per call; `LLM_BUDGET_MS = 45000` bounds wall-clock duration.

> **Honest distinction:** Deterministic state transitions in `adaptive-planner.ts` manage lifecycle/safety bookkeeping — they are **not** claimed to be autonomous LLM strategic reasoning.

---

## 2. Persistence & Resume Results (M.1.3)

Verified in `backend/test/phase-m1-verification.spec.ts` (in-memory harness simulating `cases.state` JSONB and process restart):
- `adaptive_plan` survives `LlmService` instance recreation and is injected into resumed prompt context.
- Sibling JSONB fields (`investigation_mode`, `evidence_summary`) are preserved untouched.
- Repeated identical triggers deduplicate inserted steps (`verify_sensor` inserted once).
- Cross-case state is strictly isolated.
- Recoverable provider failures keep `adaptive_plan` persisted with case status `'gagal'`.

---

## 3. Evaluation Harness — Mocked Validation (M.1.4)

| Scenario | LLM Calls | Tool Calls Executed | Blocked by Guardrail | Result | Total Tokens (mock) |
| --- | ---: | ---: | ---: | --- | ---: |
| `cross_unit_guardrail` | 2 | 0 | 1 | `selesai_llm` (cross-unit read blocked) | 57 |
| `high_risk_requires_approval` | 2 | 1 | 0 | `menunggu_persetujuan` | 57 |
| `invalid_sensor_halts_diagnosis` | 2 | 1 | 0 | revision `invalid_sensor` recorded | 57 |

*(Mocked provider validation only — **not** a live LLM reasoning quality claim.)*

---

## 4. Model Gateway Overhead Benchmark (M.1.5)

Environment: `Node v24.12.0`, Windows, `N = 200` mocked HTTP iterations (excludes network & provider inference latency).

| Path | Sample Count | Mean (ms) | Median (ms) | p95 (ms) |
| --- | ---: | ---: | ---: | ---: |
| Direct `fetch` + `.json()` | 200 | `0.0335` | `0.0144` | `0.0515` |
| `ModelGatewayService.generate()` | 200 | `0.0297` | `0.0194` | `0.0600` |

**Net median gateway overhead:** **`+0.0050 ms`** (~5 µs).

---

## 5. Regression Tests, API Compatibility & Frontend Contract

- **Backend build (`npm ci && prisma generate && nest build`):** exit **0**.
- **Jest suites:** **8/8 suites, 52/52 tests PASS** (`phase-l-model-gateway`, `phase-m-adaptive-agent`, `phase-m1-verification`, `agent-h1-evidence`, `agent-h1-2-procurement-readiness`, `agent-h1-3-case-report`, `agent-h2-observation-mode`, `agent-h3-lifecycle`).
- **API compatibility:** 100% backward-compatible. `cases.state.adaptive_plan` is an additive optional JSONB field.
- **Frontend integration contract (documented only, `frontend/` untouched):** UI may optionally read `case.state?.adaptive_plan` (`version`, `status`, `steps[]`, `revisions[]`, `max_revisions`) on Case Detail to visualize plan progress.

---

## 6. CI / PR Status & Remaining Blockers

- **PR / CI status:** `gh` CLI is not installed on this Windows host, so **0 PRs / 0 CI runs** exist for `phase-l-model-gateway` yet.
  - Create Draft PR (`phase-l-model-gateway` → `farras`) to trigger full CI:
    https://github.com/farrasmumtaz/manual-mechanic/compare/farras...phase-l-model-gateway?expand=1
- **Live provider validation:** **NOT RUN** (Gemini / Ollama / OpenAI-compatible tested via mocks only).
- **Phase N Readiness:** **Ready for user review** — Phase N (Explainable AI) awaits explicit approval (and separate dependency approval if SHAP is requested).

## 7. Rollback Procedure

```bash
git revert <phase-m1-commit-sha>
```
