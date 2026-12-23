# Phase N.2 — XAI Verification Closure

- **Branch:** `phase-l-model-gateway`
- **Base Commit:** `2a69543` (`feat(xai): add SHAP 0.54.1 TreeExplainer, caching, and /cases/:id/explanation (Phase N.1)`)
- **Mandatory Constraints:** Backend & ML only (`frontend/` untouched), zero new dependencies, zero DB migrations, no Production changes, no merge to `main`/`farras`, stop after Phase N.2 (do not start Phase O).

---

## 1. Repository Health & Editor Error Root Cause

Read-only verification of `C:\manual-mechanic` confirmed the main repository is completely healthy:

| Check | Result |
|---|---|
| `git rev-parse --show-toplevel` | `C:/manual-mechanic` |
| `origin` | `https://github.com/farrasmumtaz/manual-mechanic` |
| `git worktree list` | `C:/manual-mechanic 1d9b782 [farras]` |
| `git ls-remote origin refs/heads/phase-l-model-gateway` | `2a695438444231a61274ef6b95a8a45083943d10` |

**Root cause of `"Git: Repository not initialized"` in editor:** Stale open editor tabs pointing to the previously removed temporary worktree `c:\manual-mechanic-n1\...`. The main `.git` directory and local user files in `C:\manual-mechanic` remain intact. No `git init`, `reset --hard`, or force push was performed.

---

## 2. Mandatory CI Gate (`2a69543`)

GitHub Actions run **`50650011553`** on `phase-l-model-gateway` (`2a69543`) completed with **5/5 `success`**:

- `Docker images` — `success`
- `Native NAPI-RS PoC` — `success`
- `ML tests` — `success`
- `backend test and build` — `success`
- `frontend test and build` — `success`

---

## 3. XAI Integration Audit & Minimal Additive Wiring

| Component | Status | Notes |
|---|---|---|
| `ApiController.caseExplanation` (`GET /api/cases/:id/explanation`) | **Integrated (Phase N.1)** | Authorized endpoint; returns `unavailable` with `confidence: null` for `observation_based` cases without calling ML or sensor queries; returns 404 for unknown/cross-case IDs. |
| `CaseReportBuilder` (`backend/src/agent/case-report.builder.ts`) | **Integrated (Phase N.2, additive)** | Reads **only** pre-bound `state.ml_explanation` persisted on a `sensor_based` case (`sensor_ts` + `explanations`). Never calls `/explain` with latest sensor readings for a historical prediction. Omits section for `observation_based` and legacy cases. Never alters ML confidence, `evidence_summary`, `procurement_readiness`, `technical_verification`, or human approvals. |
| `EvidenceAnalyzer` (`backend/src/agent/evidence.analyzer.ts`) | **Intentionally decoupled** | Deterministic evidence gap & conflict engine; XAI must not modify evidence status, gap severity, or conflict detection. |
| `AdaptivePlan` (`backend/src/agent/adaptive-planner.ts`) | **Intentionally decoupled** | Deterministic workflow state machine; XAI must not trigger autonomous tool changes or approval bypasses. |
| Agent decision summaries | **Intentionally decoupled** | Preserves existing grounded citation & approval behavior; no duplicate explanation pipeline created. |

---

## 4. Cache, Concurrency & Security Verification

1. **Thread-safety hardening (`ml/app.py`):** Added a minimal `threading.Lock()` (double-checked locking) around `_ensure_explain_cache(m)` so concurrent cold-start requests or reloads cannot cause torn reads across `_ref_stats`, `_global_imp`, `_explainers`, and `_cached_model_id`. The cache retains a single active entry keyed by `id(m)` (no unbounded growth).
2. **ML test suite (`ml/tests/test_explain.py` — 8/8 passed):**
   - `test_concurrent_explain_and_predict_requests`: 8 concurrent workers, 16 mixed `/explain` + `/predict` requests — all HTTP 200 with exact prediction parity and valid explanation payloads.
   - `test_explain_cache_invalidates_on_model_reload`: Replacing `ml_app._m` with a new dict instance updates `_cached_model_id` and rebuilds all 4 classifier explainers.
   - `test_shap_init_failure_degrades_gracefully_without_breaking_predict`: Monkeypatching `shap.TreeExplainer` to raise `RuntimeError` degrades `local_shap_attribution.availability` to `"unavailable"` while keeping statistical + global XAI available and `/predict` HTTP 200 with identical predictions.
3. **Backend test suite (`backend/test/phase-n-xai.spec.ts`):**
   - Added 404 test for unknown/cross-case ID in `GET /cases/:id/explanation`.
   - Added `CaseReportBuilder` tests verifying additive `ml_explanation` inclusion for `sensor_based` cases with persisted explanations, omission for `observation_based` cases (even if payload exists), and backward compatibility for legacy cases without `ml_explanation`.

---

## 5. Controlled Isolated Performance Benchmark (A vs B vs C vs D)

- **Script:** `ml/tests/bench_xai_n2.py`
- **Isolation:** Executed standalone with zero concurrent builds, tests, or background jobs.
- **Environment:** Python `3.12.10`, Windows x64, `source = uci_real`, 34 features.
- **Protocol:** 5 warm-up iterations per config, then `N = 30` timed iterations in alternating order (`A, B, C, D, ...`).
- **Prediction Parity:** **PASS** (exact match of `anomaly` and `components` across A, B, C, and D).
- **Cold Init Overhead:**
  - Statistical + Global cache (`C`): **`432.68 ms`**
  - SHAP `TreeExplainer` init (`D`, 4 RF classifiers): **`793.25 ms`** (total **`1225.93 ms`**)

| Config | Description | N | Mean (ms) | Median (ms) | p95 (ms) | Std (ms) | Payload (B) |
|---|---|---:|---:|---:|---:|---:|---:|
| **A** | Original `/predict` (no XAI) | 30 | 386.977 | 419.684 | 520.475 | 102.683 | 680 |
| **B** | Zero-dep XAI (uncached) | 30 | 688.891 | 736.178 | 947.795 | 176.513 | 8,846 |
| **C** | Cached statistical + global XAI | 30 | 380.422 | 402.811 | 519.209 | 90.549 | 8,846 |
| **D** | Cached XAI + local SHAP (`TreeExplainer`) | 30 | 431.515 | 467.209 | 570.080 | 113.040 | 16,230 |

**Takeaways:**
- Caching (`C` vs `B`) removes **~333 ms** median overhead per request (virtually matching baseline `/predict`).
- Adding local SHAP (`D` vs `A`) adds **~+47.5 ms** median (**~+44.5 ms** mean) once initialized, with payload size increasing from `680 B` to `16,230 B`.

---

## 6. Known Limitations & Phase O Readiness

- **Peak RSS measurement:** `peak_rss_mb` returned `-1.0` in `bench_xai_n2.py` because `GetProcessMemoryInfo` via `ctypes` needs explicit 64-bit `argtypes`/`restype` declarations on Windows. Latency, parity, cold init, and payload measurements are unaffected.
- **Cache key limitation:** `_ensure_explain_cache` uses `id(m)`. In theory, Python can reuse memory addresses after garbage collection of an old model object; a content/version hash key is recommended if hot-reloading models in-process is introduced later.
- **Historical prediction binding:** `GET /api/cases/:id/explanation` currently falls back to `this.sim.recent(c.pump_id, 1)` when invoked directly. `CaseReportBuilder` strictly avoids this by only reading pre-bound `state.ml_explanation`.
- **Phase O Readiness:** Phase N.2 closes XAI verification for Phase N. **Do not start Phase O** without explicit user approval. PR #3 and PR #4 remain open/unmerged.
