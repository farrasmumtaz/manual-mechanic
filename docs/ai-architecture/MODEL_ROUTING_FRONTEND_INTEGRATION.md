# Multi-Model Routing — Frontend Integration Guide (Phase U.14)

> **Scope note:** Backend & ML only. Zero changes were made to `frontend/` in Phase U. Routing is **disabled by default** (`MODEL_ROUTING_ENABLED=true` required).

---

## 1. Configuration & Backward Compatibility

- When `MODEL_ROUTING_ENABLED` is unset or `false`, `ModelGatewayService` preserves exact existing fixed-provider behavior (`reason_codes: ["ROUTING_DISABLED_DEFAULT"]`).
- Zero breaking changes to existing API contracts.

---

## 2. Routing Telemetry Fields (`RoutingDecisionTelemetry`)

- `enabled`: `boolean`
- `task_type`: `simple_qa | knowledge_qa | specialist_advisory | orchestrator_plan | single_agent_investigation`
- `agent_role`: `orchestrator | diagnosis | maintenance | procurement | verification | single_agent | knowledge | learning`
- `complexity`: `lightweight | balanced | advanced`
- `data_sensitivity`: `standard | restricted_local_only`
- `selected_provider` / `selected_model` (or `null` when `no_eligible_model`)
- `reason_codes`: `ROUTING_DISABLED_DEFAULT`, `MANDATORY_CAPABILITIES_MATCHED`, `LOCAL_ONLY_ENFORCED`, `EXPLICIT_OVERRIDE_APPLIED`, `COMPLEXITY_TIER_*`, `FALLBACK_SUCCEEDED`, `NO_ELIGIBLE_MODEL`
- `fallback_attempts`, `routing_overhead_ms`, `end_to_end_latency_ms`
- `reported_input_tokens`, `reported_output_tokens`, `reported_total_tokens` (`number | 'unknown'`)
- `estimated_cost_usd` (`number | 'unknown'` — **never** `0` when pricing is unconfigured)

No API keys, raw prompts, or private chain-of-thought are ever emitted in telemetry.
