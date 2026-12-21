# Supervised Self-Learning — Frontend Integration Guide (Phase S.14)

> **Scope note:** Backend & ML only. Zero changes were made to `frontend/` in Phase S.
> **Explicit distinction:** Knowledge retention (saving verified maintenance experiences for CBR/RAG reuse) is **NOT** automatic model retraining, weight modification, or threshold adjustment.

---

## 1. Endpoint & Auth

- `GET /api/cases/:id/learning` — read-only, uses existing session/JWT + RBAC + demo isolation (`404` if case missing).
- Existing `GET /api/cases/:id/cbr` and `GET /api/cases/:id/report` remain 100% backward-compatible.

---

## 2. Example Response

```json
{
  "schema_version": "1.0",
  "feedback_id": "FB-H-01",
  "case_id": "C-0042",
  "lifecycle_state": "available_for_reuse",
  "learning_eligibility": "eligible",
  "exclusion_reasons": [],
  "is_technician_correction": true,
  "outcome_classification": "negative_experience",
  "data_completeness": 0.75,
  "completeness_provisional": true,
  "available_for_experience_reuse": true,
  "candidate_dataset_ready": false,
  "evidence_refs": ["CASE:C-0042"],
  "governance_notice": "Retensi pengalaman terverifikasi bersifat advisory; tidak melatih ulang model, mengubah ambang diagnosis, atau melewati otorisasi manusia."
}
```

---

## 3. Lifecycle States & Exclusion Codes

- **Lifecycle states:** `observed`, `pending_verification`, `verified`, `eligible`, `excluded`, `available_for_reuse`, `candidate_dataset_ready`.
- **Exclusion reasons:** `UNVERIFIED_FEEDBACK`, `DEMO_ISOLATION_EXCLUDED`, `UNAUTHORIZED_ASSET`, `UNKNOWN_OUTCOME`, `MISSING_VERIFIED_LABEL`, `INVALID_NUMERIC_FEATURES`, `INCOMPATIBLE_FEATURE_SCHEMA`.
- Always display `data_completeness` separately from ML confidence and CBR similarity.
- Always surface `governance_notice` so users know verified retention does not retrain models or approve actions.
