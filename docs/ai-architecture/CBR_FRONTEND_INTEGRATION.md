# Case-Based Reasoning (CBR) — Frontend Integration Guide (Phase R.13)

> **Scope note:** Backend & ML only. Zero changes were made to `frontend/` in Phase R.

---

## 1. Endpoint & Auth

- `GET /api/cases/:id/cbr` — read-only, uses existing session/JWT + RBAC + demo isolation (`404` when case missing).
- Never stores unbounded historical case copies inside `cases.state`.
- Existing `GET /api/cases/:id/report` includes optional additive `cbr_evidence` when supplied.

---

## 2. Example Response

```json
{
  "case_id": "C-0042",
  "pump_id": "Pump-01",
  "investigation_mode": "sensor_based",
  "schema_version": "1.0",
  "abstained": false,
  "abstention_reason": null,
  "eligible_count": 5,
  "excluded_count": 4,
  "weights_provisional": true,
  "matches": [
    {
      "case_id": "FX-01",
      "pump_id": "Pump-01",
      "overall_similarity": 0.96,
      "feature_coverage": 1.0,
      "breakdown": {
        "sensor": 1.0,
        "symptom": 0.86,
        "failure_mode": 1.0,
        "component": 1.0,
        "operating_condition": 1.0
      },
      "matched_features": ["sensor=1.00", "symptom=0.86", "failure_mode=1.00"],
      "important_differences": [],
      "verified_outcome": "successful",
      "experience_type": "positive_experience",
      "applicability_limitations": [],
      "evidence_refs": ["HIST:FX-01"]
    }
  ],
  "disclaimer": "Skor kesamaan CBR bukan probabilitas atau confidence diagnosis dan tidak menggantikan verifikasi teknis maupun persetujuan manusia."
}
```

---

## 3. UI Guidance & Safety Notice

- **Explicit disclaimer:** **Similarity score is NOT diagnostic confidence or probability.**
- Always display `feature_coverage` alongside `overall_similarity` so low-coverage matches are visually clear.
- Clearly badge `experience_type: "negative_experience"` (verified unsuccessful historical interventions) so technicians do not repeat failed actions.
- When `abstained: true`, render `abstention_reason` plainly instead of hiding the empty state.
