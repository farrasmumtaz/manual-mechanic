# Phase N.1 — SHAP Local Attribution & XAI Completion

**Date:** 2026-12-20
**Branch:** `phase-l-model-gateway` (follows N.1.0 CI run `50649133365` **5/5 PASS** on commit `38e6b3a`)
**Frontend constraint:** **0 files changed in `frontend/`** | **0 DB migrations** | **0 production changes**

---

## 1. Conditional SHAP Dependency Audit & Install (N.1.1)

Dry-run and installation verified in `ml/.venv` (`Python 3.12.10`):
- **Added to `ml/requirements.txt`:** `shap==0.54.1` (MIT License, https://github.com/shap/shap)
- **Transitive installs (only):** `slicer==0.0.8`, `tqdm==4.70.2`
- **Existing core packages preserved with ZERO upgrades/downgrades:**
  - `numpy==2.5.3`
  - `scikit-learn==1.9.1`
  - `scipy==1.18.1`
  - `pandas==3.0.6`
  - `joblib==1.6.0`
  - `cloudpickle==3.1.3`
  - `packaging==26.4`
- **Download size:** `~846 kB` total wheels (`shap` 751 kB, `tqdm` 80 kB, `slicer` 15 kB).

---

## 2. Implementation Summary

- **Reference Statistics Provenance (N.1.3):** Explicitly labeled `reference_population: "uci_healthy_simulator_profiles"` (derived from `ml/artifacts/profiles.json['healthy']`, **not** a real industrial plant baseline).
- **Local SHAP TreeExplainer (N.1.2):** `build_shap_explainers()` & `local_shap_attribution()` in `ml/explain.py` support all 4 Random Forest classifiers (`cooler`, `valve`, `pump`, `accumulator`) using existing artifacts (no retraining). Handles multiclass SHAP output shapes, returns probability-space `baseline_value`, `model_output`, `additivity_error`, `top_contributing_features`, `remaining_contribution`, and `provenance`.
- **Caching Optimization (N.1.4):** `_ensure_explain_cache(m)` in `ml/app.py` caches `ref_stats`, `global_feature_importance`, and `TreeExplainer` instances per loaded model object identity (`id(m)`). Zero Redis / external cache / unbounded input caches.
- **Authorized Backend API (N.1.6–N.1.7):** Added read-only `GET /api/cases/:id/explanation` in `backend/src/api/api.controller.ts` using existing `cases.get(id)` authorization and demo isolation. Returns `availability: "unavailable"` with `confidence: null` for `observation_based` cases (no ML calls, no fake sensor readings or attributions).

---

## 3. Correctness & Benchmark Results

- **ML `pytest -s tests/test_explain.py` (`Python 3.12.10`, `shap==0.54.1`):** **5/5 PASS** (`30.15s`)
  - All 4 classifiers (`cooler`, `valve`, `pump`, `accumulator`) verified `available` with `additivity_error < 1e-3`, exact `predicted_class` parity, and bit-identical `/predict` vs `/explain` outputs.
  - **Benchmark (`N=25` warm, single host, concurrent build):**
    - Cold `/explain` (init 4× `TreeExplainer` + ref stats + global importance): **`496.80 ms`**
    - Warm `/predict` median: **`353.93 ms`**
    - Warm `/explain` (cached + full 4-model SHAP) median: **`430.57 ms`**
    - **Warm median overhead:** **`+76.64 ms`** *(faster than uncached zero-dep Phase N `+114.42 ms`)*
  - *(Note: warm `/predict` ran concurrently with backend `npm ci`, so absolute latency reflects shared CPU; relative comparison holds as directional evidence only.)*
- **Backend `npm run build` + Jest (`phase-n-xai`, `phase-l`, `phase-m`, `phase-m1`):** **4/4 suites, 21/21 tests PASS**.

---

## 4. Known Limitations & Rollback

- SHAP attribution explains **model probability output**, **not** physical causation.
- Isolation Forest anomaly score remains non-probabilistic contextual evidence.
- `reference_population` comes from UCI simulator profiles, not a real plant baseline.
- **Rollback:** `git revert <phase-n1-commit-sha>`.
