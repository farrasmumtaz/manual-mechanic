# Phase U — Intelligent Multi-Model Routing

- **Branch:** `phase-l-model-gateway`
- **Baseline Commit:** `4934e69` (Phase T, CI run `50664228482` 5/5 `success`)
- **Constraints:** Backend & ML only (`frontend/` untouched), zero new dependencies, zero DB migrations, disabled by default (`MODEL_ROUTING_ENABLED=true` required), no Production/shared Supabase writes, no paid API calls, do not activate experimental XRL, stop after Phase U (do not start Phase U.1).

---

## 1. Model Gateway Audit & Architecture (U.1–U.6, U.8–U.11)

- Reused existing `ModelGatewayService`, `ModelProvider` adapters (`gemini`, `ollama`, `openai-compatible`), and telemetry sink without duplicating providers.
- Added cohesive zero-dependency module: `backend/src/llm/model-router.ts`:
  - **`deriveTaskProfile`**: deterministic profiling using structured signals (0 extra LLM calls).
  - **`buildRegistryFromProviders`**: never invents capabilities, context capacity, pricing (`'unknown'`), or locality (never assumes OpenAI-compatible/arbitrary Ollama URLs are `'local'`).
  - **`selectEligibleModels`**: mandatory filtering (enabled, `permitted_providers`, `restricted_local_only`, `toolCalling`/`structuredOutput`/`images` where `'unknown'` fails closed, context capacity, token/cost budget) followed by deterministic explainable ranking.
  - **`executeRoutedGeneration`**: high-resolution `performance.now()` timing, retry coordination (`retries: 0` per attempt when fallback candidates exist), bounded `maxAttempts` (`2`) and `deadlineMs` (`15000`), fallback strictly across already-filtered eligible models, `'unknown'` cost when pricing or usage is absent.
- Extended `ModelGatewayService` (`backend/src/llm/model-gateway.service.ts`) with `isRoutingEnabled()`, `getRegistry()`, and `generateRouted()`.
- Updated `specialist-runner.ts` to call `generateRouted()` when available (backward-compatible with existing mocks). Learning Agent remains deterministic-first (0 LLM calls).

---

## 2. 18-Scenario Comparative Evaluation (U.13 — Mocked)

Evaluated in `backend/test/phase-u-model-routing.spec.ts` using configured mock providers (zero paid API calls):

- **Scenarios passed:** **18/18**
- **Capability violations:** **0**
- **Privacy violations (`restricted_local_only`):** **0**
- **Unknown capability rejections:** Verified (`openai-compatible` rejected when `structuredOutput` required).
- **Cloud fallback prohibition:** Verified (local-only + tool calling fails closed with `NO_ELIGIBLE_MODEL`).
- **Estimated cost:** `'unknown (no pricing configured)'` (never invented pricing).

> **Mock vs live caveat:** Mocked routing tests verify policy correctness, not real provider latency or reasoning quality. Live evaluation remains blocked pending explicit spend approval.

---

## 3. Configuration & Rollback (U.12)

- **Default (disabled):** Leave `MODEL_ROUTING_ENABLED` unset — exact existing `ModelGatewayService.generate()` behavior.
- **Enable:** Set `MODEL_ROUTING_ENABLED=true`.
- **Rollback:** Unset `MODEL_ROUTING_ENABLED` (instant rollback) or revert the Phase U commit on `phase-l-model-gateway`. Zero DB migrations or frontend changes required.

---

## 4. Verification & Phase U.1 Gate

- **Backend build:** `npm run build` — **PASS (exit 0)**.
- **`frontend/` guard:** `git status --porcelain -- frontend/` and `git diff 4934e69..HEAD -- frontend/` — **EMPTY**.
- **Phase U.1 Readiness:** Closed and ready for review. **Do not start Phase U.1 automatically.**
