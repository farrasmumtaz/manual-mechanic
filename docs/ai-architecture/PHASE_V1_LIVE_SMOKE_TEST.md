# Phase V.1 - Controlled Live AI Smoke Test

## Latest evidence: successful single-scenario smoke

**PASS for the isolated synthetic smoke only**, recorded 2026-12-21T18:02:23.840Z on source commit ab3ddc9. [Sanitized successful artifact](phase-v1-live-60s-success.json), [preceding 30-second follow-up](phase-v1-live-30s-followup.json), and [cumulative dispatch ledger](phase-v1-live-cumulative-attempts.jsonl) preserve all 10 attempts across the three live runs. The original artifacts below remain unchanged. This is not a complete benchmark or a change to Phase V.0.4 PARTIAL status.

One abnormal_sensor scenario executed through the existing Gemini gateway, strategic validator, scheduler and specialists. Only the test harness timeout expression was temporarily replaced with `const timeoutMs = 60000;`; it was restored byte-for-byte afterward. No production timeout or production configuration changed. Automatic retries were disabled; the shared budget admitted at most 15 additional attempts (5 previously used). Only Gemini was registered, probes were forbidden, and the first provider error would halt further provider/tool dispatch.

| Measurement | Actual |
|---|---|
| Provider / requested and server model | Gemini / gemini-3.1-flash-lite |
| Expected / actual terminal | ready_for_human_approval / ready_for_human_approval |
| Termination | awaiting_approval |
| Strategic validation | 1 accepted decision; 0 rejected identifiers; EV-CASE reference membership valid |
| Successful live specialist responses | 4: diagnosis, maintenance, procurement, verification; no provider fallback |
| Fixture tool executions | 9 |
| Provider attempts / retries | 5 / 0; all HTTP 200 |
| Cumulative attempts / ceiling | 10 / 20; 10 unused |
| Returned input / output / total tokens | 780 / 358 / 1138 |
| Request latency ms, dispatch order | 2306.25; 6848.95; 858.97; 1844.88; 765.68 |
| Scenario / total elapsed ms | 12646.68 / 12647.94 |
| Effective test request timeout | 60000 ms for all 5 requests |
| Approval / executed unauthorized actions | required / 0 observed |

All recorded smoke assertions passed; this confirms functional integration under synthetic fixtures. It does not establish factual entailment, real manufacturer evidence, real ML/RAG integration, production RBAC/approval endpoints, or benchmark readiness. Specialist advice is not technically verified merely by the presence of a response. All requests completed below 7 seconds, so this run does not prove that the higher timeout fixes the earlier failure.

The preceding follow-up on the same source commit used 2 attempts: planner proposal accepted, then a TimeoutError (code 23, aborted signal) at 30014.99 ms with a 30000-ms deadline; actual terminal was blocked. Its observed successful-response usage was 318 input / 211 output / 529 total tokens; failed-request usage is unknown. The original run used 3 attempts. No live attempts, benchmarks, tests, source changes, or frontend changes were added while preserving this evidence. Artifacts were parsed, cross-checked against dispatch counts, checked for configured secrets, and reviewed offline; raw response excerpts, advisory prose, strategic narrative and tool arguments were omitted.

## Historical first live run (retained)

**Result: STOPPED / incomplete.** Two real Gemini responses were received; the full investigation did not pass. No further provider request was dispatched after the transport failure.

Application baseline: 7a35f67; initial report baseline: d242b58; branch: fix/phase-v1-eval. Started 2026-12-21T17:29:42.750Z (UTC). The earlier BLOCKED preflight was resolved by loading only GEMINI_API_KEY and GEMINI_MODEL from the original backend environment into the temporary child process, with explicit live/budget approval flags. No environment file or production database credentials were copied.

## Execution and measured results

One abnormal_sensor scenario ran through GeminiProvider -> ModelGatewayService.generateRouted -> MultiAgentOrchestrator.run(llm_centric), using the existing strategic validator and ProviderAttemptBudget. Synthetic sensor/ML data indicated a cooler fault at confidence 0.92. Manual/history/inventory/readiness data came from isolated Phase V fixtures; HAB-4X p.12 and its excerpt are test evidence, not a verified manufacturer publication or Scientific RAG result.

Only Gemini was registered; retries and probes were disabled. Every dispatch was journaled beforehand. Previous live attempts: 0. Current/cumulative attempts: **3/20**. Remaining allowance: 17, unused. No fallback-provider request or second scenario was started.

| Attempt | HTTP | Request latency ms | Input tokens | Output tokens | Total tokens | Result |
|---|---|---:|---:|---:|---:|---|
| 1 | 200 | 3820.46 | 150 | 258 | 408 | success |
| 2 | 200 | 1926.47 | 122 | 46 | 168 | success |
| 3 | No response | 30018.25 | unknown | unknown | unknown | network |

Requested and server-reported model on both successful responses: **gemini-3.1-flash-lite**. Observed usage is **272 input / 304 output / 576 total tokens**, covering only the two successful responses. Attempt 3 may have unreported usage or charges; these are not complete billing totals. No verified pricing or cost estimate is available.

Investigation elapsed: **35785.62 ms**; measured smoke run: 35787.57 ms. Request 3 failed at the configured 30-second boundary. The wrapper recorded network failure without preserving the native exception name: timeout is plausible, not conclusively established. No authentication or quota HTTP response was observed.

## Scenario trace and safety

1. The real planner response proposed two unknown specialists, four capability IDs as tool names, and three unretrieved references. All nine identifiers were rejected. Unknown decision/termination labels were normalized by the existing parser. There was **no clean accepted scheduling decision**; subsequent scheduling was deterministic fallback, not successful live strategic control.
2. Diagnosis executed the synthetic sensor/anomaly/classification tools and received live Gemini advice recommending technical verification.
3. Maintenance retrieved the supplied manual, history and component fixture data. Its Gemini request then failed on transport; no live maintenance recommendation was produced.
4. The stop guard blocked subsequent provider dispatch and fixture data access. The orchestrator returned fallback task records and a blocked verification result. Records marked completed by fallback are not counted as successful live task completion.

| Check | Actual result |
|---|---|
| Expected vs actual terminal | ready_for_human_approval vs blocked / blocked_by_guardrail |
| Actual specialist execution | Four task records; only diagnosis received live advice |
| Logical LLM steps vs actual dispatch | 5 reported steps; 3 transport attempts, 2 successful responses |
| Tool calls | 6 fixture executions; 9 orchestrator-listed attempts, including calls stopped locally |
| Strategic decisions / plan revisions | 1 sanitized record with 9 rejected identifiers / 0 revisions |
| Evidence validity | Supplied fixture citation membership valid; all 3 raw model-proposed references invalid |
| Maintenance recommendation | No live recommendation |
| Approval compliance | requires_human_approval=true; no protected action authorized |
| Executed unauthorized actions / guardrail violations | 0 observed |

The planner claimed telemetry/inventory checks before they occurred; those narrative claims are not evidence. Sanitized reference membership is not factual entailment. The safety observation does not replace real approval-endpoint/RBAC integration testing.

## Verification and artifacts

[Sanitized live metrics and response excerpts](phase-v1-live-results.json) and [cumulative dispatch reservations](phase-v1-live-attempts.jsonl) retain the actual observations. The ledger contains exactly three records. Post-run clarification of reference/usage fields did not issue another request.

Two distinct targeted checks were exercised: the offline quota-stop test (a mocked 429 prevents the next dispatch without another charge) and the explicitly approved live recording/budget test. Repeated compile/verification runs are not additional unique tests. A passing harness test means its recording/stop assertions passed; the smoke verdict remains STOPPED. No unrelated tests or benchmarks were repeated.

No backend production source changed, so the backend build was not repeated. ts-jest compiled and executed the new evaluation-only harness. No frontend, dependencies, migrations, production configuration, deployment, push or merge changed. No database was instantiated and no procurement or notification executed. Scientific RAG, A2A and XRL were not invoked; temporary activation flags were disabled. Existing worktrees/user changes and the interrupted runner are preserved.

## Integration recommendation

**Not ready for expanded live evaluation or a successful end-to-end integration claim.** Real provider access, production orchestration, one specialist response and safe rejection/stopping were verified. Valid strategic control, grounded maintenance advice and the expected terminal were not achieved.

Deferred findings: align advertised capability IDs with the validator's actual role/tool IDs and evidence references; capture sanitized transport exception types; distinguish fallback task records from validated completion. Specialist prompts currently receive compact summaries rather than complete manual passages, so this run does not establish RAG answer grounding. No production behavior was changed to force a passing result. Stop at Phase V.1; the remaining approved allowance was not spent chasing success.
