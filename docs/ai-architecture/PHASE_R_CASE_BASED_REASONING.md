# Phase R — Case-Based Reasoning (CBR)

- **Branch:** `phase-l-model-gateway`
- **Baseline Commit:** `871af88` (Phase Q, CI run `50658547672` 5/5 `success`)
- **Constraints:** Backend & ML only (`frontend/` untouched), zero new dependencies, zero DB migrations, no RL/online learning/automatic retraining, no Production/shared Supabase writes, no paid API calls, stop after Phase R (do not start Phase S).

---

## 1. Existing Case History Audit (R.1)

Existing `case_history` records provide `id`/`case_id`, `pump_id`, `symptoms`, `fault`, `root_cause`, `action`, `part_used`, `verified_by`, `verified_at`, and `demo_session_id`. Historical sensor snapshots and operating conditions are **not** uniformly populated on older records — therefore CBR handles missing dimensions explicitly by normalizing weights over available dimensions and reporting `feature_coverage` separately (never fabricating missing values).

---

## 2. CBR Architecture, Eligibility & Similarity (R.2–R.6, R.8–R.9)

Added cohesive zero-dependency engine: `backend/src/agent/cbr/cbr.engine.ts`.

- **Eligibility gate (`filterEligibleCbrCases`):** Runs strictly before ranking. Excludes unverified (`!verified`), incomplete/proposed (`outcome_status === 'unknown'`), current self-case, cross-demo (`is_demo` / `demo_session_id`), and unauthorized pumps (`allowed_pump_ids`). Allows verified unsuccessful interventions labeled explicitly as `experience_type: 'negative_experience'`.
- **Provisional weights (`CBR_PROVISIONAL_WEIGHTS`, not domain-expert validated):**
  - `sensor: 0.30` (bounded L1 similarity on shared finite numeric features; ignores `NaN`/`Infinity`)
  - `symptom: 0.25` (Jaccard token similarity, Indonesian/English stopwords removed)
  - `failure_mode: 0.20` (exact normalized match)
  - `component: 0.15` (manufacturer + model or component_id)
  - `operating_condition: 0.10` (exact normalized match)
- **Missing data & abstention:** Weights normalize across available dimensions; `feature_coverage` is reported separately with low-coverage warnings (`< 50%`). Explicit abstention when no eligible record reaches `minSimilarity = 0.35` and `minCoverage = 0.20`.
- **Observation-based mode:** Ignores sensor values even if provided/invalid; never fabricates sensor data, ML confidence, or SHAP attribution.
- **4R Lifecycle:**
  1. **Retrieve:** Deterministic Top-K sorted by `overall_similarity` desc → `feature_coverage` desc → `case_id` asc.
  2. **Reuse:** Advisory evidence only — never authorized instructions.
  3. **Revise:** Surfaces `important_differences` and `applicability_limitations`.
  4. **Retain:** Reuses existing verified `CaseHistory` pathway only (no second pipeline, no automatic retention of unverified LLM outputs).
- **Security & API:**
  - Added read-only `GET /api/cases/:id/cbr` in `backend/src/api/api.controller.ts` (`404` on missing case, demo isolation, never stores unbounded copies in `cases.state`).
  - Added optional additive `cbr_evidence` summary in `backend/src/agent/case-report.builder.ts` without modifying ML confidence, verification, readiness, or approvals.

---

## 3. Comparative Evaluation — Synthetic Fixtures (R.10–R.11)

Clearly labeled **synthetic fixtures** (`backend/test/phase-r-cbr.spec.ts`, NOT real industrial cases):

| Mode | Top-1 Accuracy | MRR | Abstention Accuracy | Avg Coverage | Latency (ms) |
|---|---:|---:|---:|---:|---:|
| **A. Text-Only (`text_only`)** | 2/2 | 1.000 | 1/1 | 1.000 | 1 |
| **B. Structured-Only (`structured_only`)** | 2/2 | 1.000 | 1/1 | 1.000 | 1 |
| **C. Hybrid CBR (`hybrid`)** | 2/2 | 1.000 | 1/1 | 1.000 | 1 |

> **Limitations:** Small synthetic fixture dataset and provisional weights (`weights_provisional: true`). Do **not** claim improved real-world diagnosis accuracy based solely on fixture retrieval metrics.

---

## 4. Phase S Readiness (R.14 — Design Only, Not Implemented)

Verified `CaseHistory` retention (`successful`, `unsuccessful`, `partial`) plus `evidence_summary`, `feature_coverage`, technician corrections, and model/policy provenance provide clean supervised feedback signals for future offline evaluation and Phase S design. No online learning, automatic threshold updates, retraining, or RL was implemented.

---

## 5. Verification, Rollback & Phase S Gate

- **Backend build:** `npm run build` — **PASS (exit 0)**.
- **`frontend/` guard:** `git status --porcelain -- frontend/` — **EMPTY**.
- **Rollback:** Revert the Phase R commit on `phase-l-model-gateway`. Zero DB migrations or frontend changes required.
- **Phase S Readiness:** Ready for review. **Do not start Phase S automatically.**
