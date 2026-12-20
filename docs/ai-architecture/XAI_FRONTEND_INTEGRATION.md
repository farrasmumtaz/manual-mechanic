# XAI Frontend Integration Handoff (Backend & ML Contract)

> **Scope:** Documentation only. **Zero files in `frontend/` were modified** in Phase N.

## 1. Endpoints (ML Service — FastAPI, Additive & Backward-Compatible)

Existing `/health`, `/meta`, and `/predict` endpoints are **unchanged**.

| Endpoint | Method | Auth | Purpose |
| --- | --- | --- | --- |
| `/api/cases/:id/explanation` | `GET` | Session cookie (RBAC + demo isolation) | Authorized backend endpoint returning ML explanation bundle (`unavailable` with `confidence: null` for `observation_based` cases) |
| `/explain/global` | `GET` | `x-api-key` (internal ML only) | Global Random Forest Gini impurity feature importance for all 4 classifiers |
| `/explain` | `POST` | `x-api-key` (internal ML only) | Identical `/predict` payload + additive `explanations` including `local_shap_attribution` (`shap==0.54.1` `TreeExplainer`) |

### Request (`POST /explain`)
```json
{ "features": { "PS1_mean": 160.2, "PS1_std": 1.1, "...": 0.0 } }
```

### Response (`POST /explain`, abridged)
```json
{
  "anomaly": { "score": -0.45, "threshold": -0.55, "is_anomaly": false },
  "out_of_range": [],
  "components": { "cooler": { "level": 100, "severity": 0.0, "confidence": 0.99, "probs": {}, "p_degraded": 0.01 } },
  "source": "uci_real",
  "explanations": {
    "schema_version": "1.0",
    "statistical_deviation": {
      "schema_version": "1.0",
      "method": "statistical_deviation",
      "availability": "available",
      "reference_population": "uci_healthy_cycles",
      "items": [
        {
          "feature_name": "CE_mean",
          "sensor_id": "CE",
          "sensor_label": "Efisiensi pendingin",
          "feature_type": "mean",
          "unit": "%",
          "observed_value": 20.1,
          "reference_mean": 46.5,
          "reference_std": 2.4,
          "z_score": -11.0,
          "availability_status": "available"
        }
      ],
      "disclaimer": "Deviasi statistik bukan atribusi langsung model maupun bukti penyebab fisik gangguan."
    },
    "global_feature_importance": {
      "schema_version": "1.0",
      "method": "global_feature_importance",
      "availability": "available",
      "importance_basis": "random_forest_gini_impurity",
      "classifiers": { "cooler": { "availability": "available", "classes": [3, 20, 100], "top_features": [] } },
      "disclaimer": "Global feature importance bukan penjelasan prediksi individual."
    },
    "local_shap_attribution": {
      "schema_version": "1.0",
      "method": "local_shap_attribution",
      "availability": "unavailable",
      "reason": "SHAP belum diinstal; menunggu persetujuan dependency.",
      "contributions": []
    },
    "isolation_forest_note": {
      "method": "anomaly_score_context",
      "availability": "available",
      "is_probability": false,
      "note": "Anomaly score Isolation Forest bukan probabilitas gangguan; gunakan statistical_deviation sebagai konteks pendukung."
    }
  }
}
```

## 2. Backend TypeScript Contract
See `backend/src/ml/xai.contract.ts` and `MlService.explain()` / `MlService.globalImportance()`.

## 3. UI Visualization & Interpretation Rules
- **Statistical deviation:** Render horizontal diverging bar chart centered at `z = 0`, showing sensor label, unit, observed vs reference mean, and disclaimer text.
- **Global importance:** Render horizontal bar chart per classifier (`cooler`, `valve`, `pump`, `accumulator`); label clearly as *"Global (model-level)"*.
- **Unavailable states:** Always show `reason` calmly when `availability === "unavailable"` (e.g., SHAP awaiting approval, or observation-only cases where no ML readings exist). **Never** render synthetic bars or `0` placeholders as attribution.
- **Error codes:** `401` (invalid `x-api-key`), `422` (missing/non-finite feature), `503` (model artifact missing).
