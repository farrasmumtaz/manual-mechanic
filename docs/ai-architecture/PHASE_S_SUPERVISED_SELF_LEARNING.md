# Phase S — Supervised Self-Learning

- **Branch:** `phase-l-model-gateway`
- **Baseline Commit:** `f1f0e69` (Phase R, CI run `50660865968` 5/5 `success`)
- **Constraints:** Backend & ML only (`frontend/` untouched), zero new dependencies, zero DB migrations, no online RL, no automatic retraining/model promotion, no Production/shared Supabase writes, no paid API calls, stop after Phase S (do not start Phase T).

---

## 1. Phase R Integration Closure (S.1)

- Closed the gap where `retrieveSimilarCases()` was exposed only via `GET /api/cases/:id/cbr`.
- Added optional `cbr_candidates?: CbrCaseRecord[]` on `MultiAgentInput` and optional `cbr_evidence?: CbrResult | null` on `MultiAgentRunResult` in `MultiAgentOrchestrator`.
- When pre-authorized candidates are passed, the orchestrator retrieves advisory CBR evidence with **0 extra LLM calls** without modifying ML confidence or overriding deterministic guardrails.

---

## 2. Learning Agent, Feedback Representation & Governance (S.2–S.11)

Added cohesive zero-dependency module: `backend/src/agent/learning/learning.agent.ts`.

- **Deterministic Assessment (`assessLearningFeedback`):**
  - Enforces verification status (`verified` + `verified_by`), demo isolation, asset authorization (`allowedAssetIds`), known outcome (`post_maintenance_outcome !== 'unknown'`), verified label (`verified_failure_mode`), finite numeric sensor values (`NaN`/`Infinity` rejected), and optional feature schema compatibility.
  - Detects verified technician corrections (`original_ml_prediction !== verified_failure_mode`).
  - Preserves verified unsuccessful interventions as `negative_experience`.
  - Reports provisional `data_completeness` (`0..1`) separately from ML confidence and CBR similarity.
- **Experience Reuse (`toCbrCaseRecord`):** Bridges eligible verified feedback directly into `retrieveSimilarCases(...)` for subsequent authorized investigations.
- **Candidate Supervised Dataset Builder (`buildCandidateSupervisedDataset`):**
  - Read-only; deduplicates by `feedback_id` and `case_id`.
  - Separates `sensor_based` ML rows (ordered to `expectedFeatures`) from `observation_based` rows.
  - **Target leakage prevention:** excludes `post_maintenance_outcome`, `performed_action`, `verified_at`, and `verified_by` from predictive input features.
  - Documents temporal + asset-level (`asset_id`) grouping for future offline train/test splits.
  - Never trains, promotes, or alters model weights/thresholds.
- **API:** Added read-only `GET /api/cases/:id/learning` (`404` when missing, demo-isolated, sanitized).

---

## 3. Evaluation — Synthetic Fixtures (S.12)

Evaluated in `backend/test/phase-s-learning.spec.ts` (clearly labeled **synthetic fixtures**, NOT real industrial data):

- `sensor_based_candidates`: **2** (`FB-01`, `FB-02-NEG`)
- `observation_based_candidates`: **1** (`FB-05-OBS`)
- `excluded_invalid`: **6** (unverified, unknown outcome, invalid numeric, demo, unauthorized asset, incompatible schema)
- `duplicates_rejected`: **1**
- `demo_leakage`: **0**
- `unauthorized_leakage`: **0**
- `extra_llm_calls`: **0**

---

## 4. Phase T Readiness Audit (S.13 — Design Only, Not Implemented)

| RL Data Requirement | Status in Repository |
|---|---|
| State representation | Partially available (sensor snapshots & case state; not uniformly stored on historical rows) |
| Actions & outcomes | Partially available (`case_history` verified records) |
| Downtime, repair duration, lead time, cost | **Insufficient** for real-world offline RL trajectories |
| Safety constraints | Available deterministically (`EvidenceAnalyzer`, `WRITE_TOOLS`, readiness) |

**Recommendation for Phase T:** Use a **clearly labeled synthetic simulation environment** for offline RL research. Do not claim sufficient real-world industrial trajectories or invent reward values.

---

## 5. Verification, Rollback & Phase T Gate

- **Backend build:** `npm run build` — **PASS (exit 0)**.
- **`frontend/` guard:** `git status --porcelain -- frontend/` and `git diff f1f0e69..HEAD -- frontend/` — **EMPTY**.
- **Rollback:** Revert the Phase S commit on `phase-l-model-gateway`. Zero DB migrations or frontend changes required.
- **Phase T Readiness:** Closed and ready for review. **Do not start Phase T automatically.**
