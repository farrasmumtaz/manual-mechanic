# W.11 — Manual Scientific RAG Evaluation Toolkit

Lightweight, zero-dependency offline evaluation toolkit for the persisted **W.10** scientific RAG index (`199,934` total chunks: `199,885` scientific chunks from `2,511` papers + `49` manual chunks).

- **No external LLM calls**
- **No corpus rebuilding**
- **No retrieval algorithm changes**
- **No new npm dependencies**

## 1. Files

- Query template (30 pilot queries): [pilot-queries.v1.json](file:///C:/manual-mechanic/.worktrees/integration-w10/docs/ai-architecture/w11-eval/pilot-queries.v1.json)
  - `diagnosis`: 8
  - `maintenance`: 5
  - `procurement`: 4
  - `safety`: 4
  - `manufacturer_manual_priority`: 3
  - `cross_role_contamination`: 3
  - `abstention`: 3
- Shared CSV & metrics helper: `backend/scripts/w11-eval-lib.mjs`
- Offline exporter CLI: `backend/scripts/w11-eval-export.mjs`
- Metric calculator CLI: `backend/scripts/w11-eval-metrics.mjs`

## 2. PowerShell Commands

Run from the repository root (`C:\manual-mechanic\.worktrees\integration-w10`).

### A. Export Top-5 Retrieval Results (Resumable)

```powershell
node backend/scripts/w11-eval-export.mjs `
  --index "C:\ManualMechanic-Datasets\processed\scientific-index-w102-full" `
  --queries "docs/ai-architecture/w11-eval/pilot-queries.v1.json" `
  --out "docs/ai-architecture/w11-eval/w11-retrieval-results.csv" `
  --top-k 5
```

If `--out` already exists, re-running the exporter **preserves** any non-empty human judgment columns (`human_relevance`, `human_citation_validity`, `human_applicability`, `human_notes`) matched by `(query_id, rank, chunk_id)`.

### B. Optional Quick Smoke Test (First 2 Queries Only)

```powershell
node backend/scripts/w11-eval-export.mjs `
  --index "C:\ManualMechanic-Datasets\processed\scientific-index-w102-full" `
  --queries "docs/ai-architecture/w11-eval/pilot-queries.v1.json" `
  --out "$env:TEMP\w11-smoke.csv" `
  --top-k 5 `
  --limit 2
```

### C. Calculate Deterministic Metrics

```powershell
node backend/scripts/w11-eval-metrics.mjs `
  --csv "docs/ai-architecture/w11-eval/w11-retrieval-results.csv" `
  --out "docs/ai-architecture/w11-eval/w11-metrics.json"
```

## 3. Manual Grading Scale

Fill in the last four columns in Excel / LibreOffice / VS Code:

- **`human_relevance`**:
  - `0`: Irrelevant
  - `1`: Marginally relevant
  - `2`: Relevant
  - `3`: Highly relevant
- **`human_citation_validity`**: `1`/`true`/`valid` or `0`/`false`/`invalid` (leave blank if not reviewed).
- **`human_applicability`**: `1`/`true`/`applicable` or `0`/`false`/`not_applicable` (leave blank if not reviewed).
- **`human_notes`**: Free-text reviewer notes.

## 4. Methodological Guardrails

1. **Incomplete Pooled Judgments**: Only Top-5 retrieved results are judged. Do **not** claim corpus-wide recall from this file.
2. **Pooled `nDCG@5`**: Normalized by the ideal DCG of the judged Top-5 pool only.
3. **Abstention Distinction**: `abstention_retrieval_check` only records whether retrieval returned candidate chunks; it does **not** prove end-to-end agent abstention accuracy.
