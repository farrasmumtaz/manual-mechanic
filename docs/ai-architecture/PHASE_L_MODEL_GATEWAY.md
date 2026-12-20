# Phase L — Model Gateway & Provider Abstraction

**Date:** 2026-12-20
**Branch:** `phase-l-model-gateway` (isolated from PR #3 / `farras` `bf3a231`)
**Dependencies added:** **0** (uses Node.js built-in `fetch`, NestJS DI, and TypeScript only)

---

## 1. Executive Summary

Phase L introduces a provider-agnostic **Model Gateway** (`ModelGatewayService`) supporting **Gemini**, **Ollama**, and **OpenAI-compatible** Chat Completions APIs without adding external SDKs or changing runtime business logic. Both `LlmService` and `KnowledgeService` now route LLM calls through `ModelGatewayService`, eliminating the duplicated Gemini client and fixing the `GEMINI_API_KEY` URL query-string leak in `KnowledgeService`.

---

## 2. Baseline Architecture (Pre-Phase L)

- `backend/src/agent/llm.service.ts` called Gemini REST directly with hardcoded `contents/parts` and `function_declarations` schema, with no `usageMetadata` telemetry.
- `backend/src/api/knowledge.service.ts:110` duplicated a direct Gemini `fetch()` and passed `?key=${GEMINI_API_KEY}` in the URL query string.
- Default execution mode was (and remains) **Policy Mode**.

## 3. Updated Architecture

- `backend/src/llm/model-provider.interface.ts`: Shared `ModelProvider` contract, message/tool/response types, capability flags, `ModelProviderError`, `ModelTelemetryEvent`, and `redactSecret`.
- `backend/src/llm/gemini.provider.ts`: Header-only `x-goog-api-key`, retry 2× on `429/500/502/503/504`, preserves `rawParts` for multi-turn tool calls, extracts `usageMetadata`.
- `backend/src/llm/ollama.provider.ts`: Local `/api/chat` (`stream: false`), enforces `OLLAMA_SUPPORTS_TOOLS` capability flag before sending tools.
- `backend/src/llm/openai-compatible.provider.ts`: `/chat/completions`, server-side Bearer key, multi-tool calls with `tool_call_id` correlation, strict JSON argument parsing.
- `backend/src/llm/model-gateway.service.ts`: NestJS DI provider selection, capability validation, normalized error handling, metadata-only telemetry.
- `backend/src/agent/llm.service.ts` & `backend/src/api/knowledge.service.ts`: Migrated callers (backward-compatible `@Optional()` constructor injection).

---

## 4. Provider Capability Matrix

| Capability | Gemini | Ollama | OpenAI-Compatible |
| --- | :---: | :---: | :---: |
| Text generation | Yes | Yes | Yes |
| Multi-turn | Yes | Yes | Yes |
| Tool calling | Yes | Opt-in (`OLLAMA_SUPPORTS_TOOLS=true`) | Yes |
| Images | Yes | No (enforced) | No (enforced) |
| Usage metadata | Yes (`usageMetadata`) | Yes (`prompt_eval_count`/`eval_count`) | Yes (`usage`) |
| Live validation in Phase L | **Not run** (mocked) | **Not run** (mocked) | **Not run** (mocked) |

---

## 5. Configuration Reference (`backend/.env.example`)

| Env Var | Default | Purpose |
| --- | --- | --- |
| `LLM_PROVIDER` | `gemini` | Active provider: `gemini` \| `ollama` \| `openai-compatible` |
| `GEMINI_API_KEY` | `""` | Server-side key (sent via `x-goog-api-key` header only) |
| `GEMINI_MODEL` | `gemini-2.5-flash` | Gemini model ID |
| `OLLAMA_BASE_URL` | `http://127.0.0.1:11434` | Local Ollama endpoint (never expose publicly) |
| `OLLAMA_MODEL` | `llama3.1` | Local Ollama model |
| `OLLAMA_SUPPORTS_TOOLS` | `false` | Explicit opt-in for tool-capable Ollama models |
| `OPENAI_COMPAT_BASE_URL` | `""` | Base URL for OpenAI-compatible server |
| `OPENAI_COMPAT_API_KEY` | `""` | Server-side Bearer token |
| `OPENAI_COMPAT_MODEL` | `""` | Model ID |

No arbitrary provider URL or API key is accepted from user requests.

---

## 6. Security Improvements

- **Fixed URL API key leak:** `KnowledgeService` no longer sends `GEMINI_API_KEY` in `?key=...` query parameters.
- **Secret redaction:** `redactSecret()` strips known keys and `AIza...` patterns from error messages.
- **Metadata-only telemetry:** Logs only `provider`, `model`, `durationMs`, `status`, `httpStatus`, `inputTokens`, `outputTokens`, `totalTokens`, `toolCallCount`, `finishReason`, and `errorCategory` — never prompts, private reasoning, or credentials.
- **Preserved guardrails:** RBAC, SoD, demo isolation, human approval, conflict guardrail, applicability gate, and RAG C3 are completely unchanged.

---

## 7. Validation & Limitations

- **Mocked automated validation:** See `backend/test/phase-l-model-gateway.spec.ts` (covers Gemini text/multi-turn/header, Ollama text/tool/unsupported capability, OpenAI-compatible multi-tool & `callId` correlation, malformed JSON, timeout, cancellation, secret redaction, telemetry, and `KnowledgeService` parity/fallback).
- **Live provider validation:** **NOT RUN** in Phase L (no paid API calls or local Ollama installation performed). Do not claim live parity for Ollama/OpenAI-compatible until tested against real instances.
- **Automatic cross-provider fallback:** Intentionally **not** enabled in Phase L (deferred to Phase U: Multi-Model Routing).

---

## 8. Roadmap Preserved (Phase M–W)

- **Phase M:** Adaptive Autonomous Agent
- **Phase N:** Explainable AI (incl. SHAP dependency audit & approval)
- **Phase O:** Multi-Agent Architecture
- **Phase P:** Agent Communication
- **Phase Q:** A2A Protocol
- **Phase R:** Case-Based Reasoning
- **Phase S:** Supervised Self-Learning
- **Phase T:** Explainable Reinforcement Learning (offline experiments)
- **Phase U:** Multi-Model Routing
- **Phase V:** Integrated Evaluation
- **Phase W:** Release & Documentation

---

## 9. Rollback Procedure

```bash
git revert <phase-l-commit-sha>
```

---

## 10. Phase M Readiness

Phase M (Adaptive Autonomous Agent) can now build directly on `ModelGatewayService` without provider lock-in, with token/latency telemetry in place for controlled evaluation.

---

## 11. Phase L.1 — Gateway Audit & Resource Check

- **Resource / Timer Leak Audit (`backend/src/llm/*.ts`):**
  - Zero `setInterval`, zero global event listeners, zero unbounded in-memory response caches.
  - `AbortSignal.timeout()` is used for per-request timeouts; `GeminiProvider` retry uses a single bounded `await setTimeout(1500)` only when `attempt < retries`.
  - `ModelGatewayService` emits metadata-only JSON logs and does not retain telemetry history in memory.
- **Draft PR Status:** `gh` CLI is not installed on this Windows host; Draft PR link from `phase-l-model-gateway` → `farras`:
  `https://github.com/farrasmumtaz/manual-mechanic/compare/farras...phase-l-model-gateway?expand=1`
- **Live Provider Validation:** **NOT RUN** (no paid API calls or local Ollama installation executed). Mocked adapter validation remains `PASS`.
