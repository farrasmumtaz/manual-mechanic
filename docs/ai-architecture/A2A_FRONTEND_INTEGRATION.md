# A2A v1.0 Protocol Adapter — Frontend Integration Guide (Phase Q.12)

> **Scope note:** Backend & ML only. Zero changes were made to `frontend/` in Phase Q. The A2A adapter is **disabled by default** (`A2A_ENABLED=true` required).

---

## 1. Endpoints & Configuration

| Method | Path | Default | Purpose |
|---|---|---|---|
| `GET` | `/api/a2a/.well-known/agent-card.json` | **404 (disabled)** | Publishes A2A v1.0 Agent Card when `A2A_ENABLED=true`. |
| `POST` | `/api/a2a/v1` | **404 (disabled)** | JSON-RPC 2.0 endpoint (`SendMessage`/`message/send`, `GetTask`/`tasks/get`, `CancelTask`/`tasks/cancel`). |

- **Environment variables:**
  - `A2A_ENABLED`: `'true'` to enable (default: disabled).
  - `A2A_EXTERNAL_TOKENS`: JSON array of `{ token, callerId, scopes, allowedCaseIds?, expiresAt? }`.
- **Auth:** `Authorization: Bearer <token>` (compared via `crypto.timingSafeEqual`) + optional `x-a2a-caller-id` header (must match token's `callerId`).

---

## 2. Supported Capabilities (Read-Only Subset)

1. `hydraulic-knowledge-search` — RAG C3 manual search returning up to 3 sanitized citation hits.
2. `case-diagnosis-summary` — Sanitized diagnosis summary for an explicitly authorized `caseId` (never exposes `cases.state`, credentials, or private chain-of-thought).

---

## 3. Task Statuses & Error Codes

- **A2A Task states:** `submitted`, `working`, `completed`, `failed`, `canceled`, `input-required` (mapped to internal `TaskLifecycleState`).
- **JSON-RPC error codes:**
  - `-32600`: Invalid JSON-RPC 2.0 request
  - `-32601`: Unsupported method
  - `-32602`: Invalid params / unsupported `protocolVersion` / oversized payload (> 4,096 B)
  - `-32000`: Internal execution failure (no stack trace leaked)
  - `-32001`: Missing, invalid, or expired Bearer token
  - `-32002`: Task or case not found
  - `-32003`: Spoofed caller, unauthorized skill/scope, cross-case denial, or privilege-escalation key
  - `-32004`: Duplicate/replayed `messageId`
  - `-32005`: Cancel rejected (terminal state)

Existing `/api/cases/:id/collaboration` remains unchanged and 100% backward-compatible.
