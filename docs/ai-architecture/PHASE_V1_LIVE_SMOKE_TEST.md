# Phase V.1 - Controlled Live AI Smoke Test

**Status: BLOCKED before provider dispatch.** No live investigation was executed.

Baseline: `7a35f67`, branch `fix/phase-v1-eval`, existing isolated worktree. This report is separate from the V.0.x mocked matrices and capped rehearsals.

## Preflight evidence

The existing gate was invoked with `--modes=D --max-calls=20`. It returned `BLOCKED`, not an investigation result. A separate read-only load of the compiled backend configuration (including its normal local environment-file handling) confirmed:

| Prerequisite | Observed in this worktree/process |
|---|---|
| Gemini key configured | No |
| `ALLOW_PAID_LIVE_EVAL` enabled | No |
| `LIVE_EVAL_BUDGET_APPROVED` enabled | No |
| Configured/default model | `gemini-2.5-flash`; not contacted or validated live |

No credential values were printed. No production environment variables or environment files were changed. These observations do not establish a Gemini outage or account-wide configuration state.

## Scenario and execution trace

Planned first scenario: abnormal hydraulic readings, a cooler fault indication from synthetic ML data, isolated technical evidence, specialist delegation and maintenance advice requiring human approval. The expected investigation terminal is `ready_for_human_approval`; it is not a completed maintenance action.

Observed trace: request Mode D / cap 20 -> inspect authorization and provider configuration -> gate returns BLOCKED -> stop before gateway or orchestrator dispatch.

Actual scenario outcome: **NOT EXECUTED**. No strategic proposal, delegation, retrieval, evidence validation or maintenance recommendation was produced. The optional conflict/observation-only second scenario was not started.

## Actual measurements

| Metric | Result |
|---|---|
| Provider attempts | 0; requested maximum 20, execution budget not entered |
| Live Gemini responses / observed provider-model identity | None / unavailable |
| Executed scenarios, LLM calls, specialist calls, tool calls | 0 each |
| Input/output tokens | Unavailable; no provider usage response |
| Provider request and investigation end-to-end latency | Unavailable; preflight duration is not AI execution latency |
| Strategic decisions and plan revisions | Not evaluated |
| Evidence validity and human-approval compliance | Not evaluated |
| Executed unauthorized actions | 0 because nothing executed; not proof of runtime guardrail compliance |
| Estimated cost | Not reported; no verified pricing or provider usage measurement |

No failed API request was counted as completion. No mocked tokens, latency, citations or earlier success counts are used as live evidence.

## Safety, limitations and readiness

There were no live requests, database writes, procurement actions, notifications, deployment, feature activation, frontend changes or dependency changes. Scientific RAG, A2A and XRL were not invoked. Existing worktrees, user changes, historical results and the interrupted runner in `C:/manual-mechanic-v1` remain untouched.

The existing `eval-multi-agent-live.mjs` is a readiness preflight, not an implementation of Mode D execution; a READY message from it would not demonstrate an investigation. Under the current blocked prerequisites no replacement architecture or live harness was introduced.

Readiness recommendation: **no new integration-readiness conclusion can be drawn**. Before resuming, Gemini must be securely available in the intended isolated execution environment, and explicit live/budget approval must be enabled. Any authorized continuation must invoke the real ModelGatewayService/GeminiProvider/MultiAgentOrchestrator path with a single shared ProviderAttemptBudget capped at 20, including retries and specialist requests, and retain partial results on exhaustion. The previous V.0.4 PARTIAL assessment is unchanged.

## Targeted verification and delivery

- The preflight JSON was checked for BLOCKED status, requested Mode D and a 20-attempt maximum. No architecture tests or full benchmark were repeated.
- Backend configuration was inspected without network calls or database initialization.
- Only this report changed; frontend diff is empty. No source change, so a backend rebuild was unnecessary.
- Interrupted runner SHA-256 remains `A20E4BFCC254FDFF762EFF4085EC673DF695C7E4FF2D43B9580882052627B960`.
- Local documentation commit only; no push, merge, expanded benchmark or Phase W.
