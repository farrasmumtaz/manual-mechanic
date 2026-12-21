# Phase V.1 - Controlled Live AI Smoke Test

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
