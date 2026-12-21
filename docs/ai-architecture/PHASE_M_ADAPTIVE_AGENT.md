# Phase M — Adaptive Autonomous Agent

**Date:** 2026-12-20
**Branch:** `phase-l-model-gateway` (follows Phase L `89ca9db`)
**Dependencies added:** **0** | **Database migrations:** **0** (stored in existing `cases.state.adaptive_plan` JSONB)

---

## 1. Summary

Phase M adds a deterministic, persistent **`AdaptivePlan`** state machine (`backend/src/agent/adaptive-planner.ts`) integrated into `LlmService.loop()` so every multi-turn LLM run tracks:
- Structured initial plan steps (`llm`, `sensor_based`, `observation_based`).
- Adaptive plan revisions triggered by runtime observations:
  - `invalid_sensor` → skips diagnosis, inserts `verify_sensor`, sets `waiting_clarification`.
  - `evidence_conflict` → inserts `clarify_evidence`, sets `waiting_clarification`.
  - `requires_approval` → blocks action step, inserts `request_human_approval`, sets `waiting_approval`.
  - `escalated` → marks escalation and stops autonomous mutation.
  - `tool_error` → records bounded recovery step (`recover_<tool>`).
  - `low_confidence` (`< 50%`) / `ambiguous_confidence` (`50–80%`).
- Bounded loop termination via `max_revisions` (default `5`) to prevent infinite replanning.

---

## 2. Guardrail Preservation

- Existing backend guardrails (RBAC, SoD, read-only mode, unit/component ownership, technical verification, compatibility, conflict block, and human approval) remain strictly enforced in `ToolsService` and `LlmService`.
- `AdaptivePlan` is a transparent planning/audit artifact — it **cannot** bypass any authorization or approval rule.
- Default execution mode remains **Policy Mode**.

---

## 3. Verification & Limitations

- Verified with `backend/test/phase-m-adaptive-agent.spec.ts` (unit + `LlmService` multi-turn integration with mocked `ModelGatewayService`) plus existing H1–H3 agent suites and Phase L gateway tests.
- **Not run in Phase M:** Live LLM provider calls (mocked tests only).
- **Next roadmap phase:** **Phase N — Explainable AI** (including SHAP dependency audit & approval before installing any package).

---

## 4. Rollback Procedure

```bash
git revert <phase-m-commit-sha>
```
