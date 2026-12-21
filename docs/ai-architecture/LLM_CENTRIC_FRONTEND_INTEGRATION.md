# LLM-Centric Strategic Decision Architecture — Frontend Integration Guide (Phase U.16)

> **Scope note:** Backend & ML only. Zero changes were made to `frontend/` in Phase U.1. Mode D (`llm_centric`) is **disabled by default** (`LLM_CENTRIC_ENABLED=true` required).

---

## 1. Execution Modes

| Mode | Trigger | Default |
|---|---|---|
| A. `policy` | Deterministic fallback | Active when LLM disabled |
| B. `llm` | `useLlm && llm.enabled` | Existing |
| C. `multi_agent` | `MULTI_AGENT_ENABLED=true` | Disabled by default |
| D. `llm_centric` | `LLM_CENTRIC_ENABLED=true` | **Disabled by default** |

---

## 2. Additive Fields on `GET /api/cases/:id/collaboration`

Existing fields remain **100% backward-compatible**. Three additive fields are now returned:

- `execution_mode`: `'multi_agent' | 'llm_centric' | null`
- `strategic_decisions`: bounded array (max 10) of `StrategicDecision` objects (no private chain-of-thought or secrets).
- `termination_status`: `'completed' | 'needs_clarification' | 'awaiting_verification' | 'awaiting_approval' | 'escalated' | 'insufficient_evidence' | 'provider_unavailable' | 'budget_exhausted' | 'blocked_by_guardrail' | null`

---

## 3. UI Guidance

- Show `rejected_proposals` as deterministic safety blocks so users can verify unsafe LLM suggestions were stopped.
- Distinguish `retrieved_evidence_refs` from `used_evidence_refs`.
- Always show `authority_notice` near approval actions: strategic decisions are untrusted proposals under deterministic verification and human authorization.
