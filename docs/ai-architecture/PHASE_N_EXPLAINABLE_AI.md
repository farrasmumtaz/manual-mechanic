# Phase N — Explainable AI (Zero-Dependency Stage)

**Date:** 2026-12-20
**Branch:** `phase-l-model-gateway` (follows N0-verified commit `56e72b6`, CI run `50648487254` **5/5 PASS**)
**Frontend constraint:** **0 files changed in `frontend/`** | **0 new dependencies** | **0 DB migrations**

---

## 1. Executive Summary

Phase N delivers **zero-dependency Explainable AI** across ML (`ml/explain.py`, `ml/app.py`) and Backend (`backend/src/ml/xai.contract.ts`, `backend/src/ml/ml.service.ts`), preserving 100% prediction parity and backward compatibility. **SHAP is NOT installed** pending explicit dependency approval (see Section 4).

## 2. Implemented Capabilities

- **Statistical Deviation (N2):** Computes `z = (x - reference_mean) / reference_std` against healthy UCI reference cycles in `ml/artifacts/profiles.json` using the exact training feature order. Explicitly handles `zero_variance`, `missing_feature`, `missing_reference`, and `invalid_input` (`NaN`/`Infinity`). Includes explicit non-causality disclaimer.
- **Global Model Explainability (N3):** Extracts impurity-based `feature_importances_` from all 4 Random Forest classifiers (`cooler`, `valve`, `pump`, `accumulator`) with explicit Gini-bias disclaimer.
- **Isolation Forest Note (N6):** Explicitly documents that Isolation Forest anomaly score is **not** a fault probability and points to statistical deviation as contextual evidence.
- **Explanation Contract & Backend Integration (N7–N9):** Versioned `xai.contract.ts` + additive `MlService.explain()` / `globalImportance()` with graceful degradation to `availability: "unavailable"` (never breaks predictions or bypasses guardrails; never fabricates attribution for observation-only cases).

## 3. Prediction Parity & Backward Compatibility

- `/health`, `/meta`, and `/predict` remain unchanged.
- `/explain` calls the exact `predict(req)` function and appends `explanations`, guaranteeing bit-identical `anomaly` and `components` outputs.

## 4. SHAP Dependency Supply-Chain Audit (N4 — **Awaiting Approval, NOT Installed**)

| Field | Verified Value (PyPI Official Registry) |
| --- | --- |
| Package name | `shap` |
| Official repository | `https://github.com/shap/shap` |
| Proposed version | `0.54.1` (latest on PyPI) |
| License | MIT License |
| Python requirement | **`>= 3.12`** (check CI / Docker Python version compatibility!) |
| Core dependencies | `numpy>=2`, `scipy`, `scikit-learn`, `pandas`, `tqdm>=4.27.0`, `packaging>20.9`, `slicer==0.0.8`, `cloudpickle` |
| Compatibility note | `shap 0.54.1` requires **`Python >= 3.12` and `numpy >= 2`**. Verify compatibility against `ml/requirements.txt` and `ml/Dockerfile` before approving; otherwise pin an older `shap` compatible with the runtime Python/NumPy. |
| Security / risk | Native C/C++ extensions via NumPy/SciPy/SHAP; increases Docker image size and RAM usage during `TreeExplainer` evaluation. |
| Decision | **NOT INSTALLED** — awaiting explicit user approval. Local SHAP endpoint field currently returns `availability: "unavailable"`. |

## 5. Verification & Frontend Handoff

- **ML tests:** `ml/tests/test_explain.py` (edge cases, 4-classifier global importance, `/predict` vs `/explain` parity, `/explain/global`, micro-benchmark).
- **Backend tests:** `backend/test/phase-n-xai.spec.ts` (contract validation, no fake attribution, graceful `503` degradation).
- **Frontend handoff:** See [XAI_FRONTEND_INTEGRATION.md](XAI_FRONTEND_INTEGRATION.md).

## 6. Known Limitations & Rollback

- Local SHAP attribution is `unavailable` until SHAP dependency is approved and installed.
- Statistical z-score is contextual evidence only, not causal proof or model attribution.
- Global Gini importance describes training-set averages, not individual predictions.
- **Rollback:** `git revert <phase-n-commit-sha>`.
