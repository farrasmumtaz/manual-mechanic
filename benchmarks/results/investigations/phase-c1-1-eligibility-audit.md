# Phase C1.1 — Eligibility Filtering Bottleneck Audit

- Generated: 2026-12-16T08:50:40.898Z
- Purpose: Memisahkan biaya eligibility filtering di `RagService` vs pencarian di internal engine sebelum C2+.

| Dataset | Chunks | C1 Elig Total (ms) | `manualMatches` (ms) | Metadata Check (ms) | Alloc `ids`/`Set` (ms) | C1 Engine Search (ms) | Citation Build (ms) | Engine Mask (ms) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| actual | 33 | 0.014 | 0.0018 | 0.0055 | 0.0066 | 0.0126 | 0.0023 | 0.0017 |
| synthetic_100 | 100 | 0.0481 | 0.006 | 0.0167 | 0.0254 | 0.045 | 0.0027 | 0.0069 |
| synthetic_1000 | 1000 | 0.2642 | 0.0439 | 0.1165 | 0.1038 | 0.3032 | 0.0069 | 0.036 |
| synthetic_5000 | 5000 | 1.04 | 0.1866 | 0.429 | 0.4244 | 1.8378 | 0.0107 | 0.1433 |
| synthetic_10000 | 10000 | 2.1436 | 0.367 | 0.8739 | 0.9027 | 4.4232 | 0.0151 | 0.2509 |
| synthetic_50000 | 50000 | 11.3396 | 1.6519 | 4.0407 | 5.6469 | 23.5491 | 0.0189 | 1.9526 |
| synthetic_100000 | 100000 | 23.8688 | 3.1748 | 8.0545 | 12.6396 | 51.1622 | 0.0212 | 4.1182 |

## Evaluasi Konseptual (Belum Diimplementasikan)

1. **Metadata Eligibility Index**: Pre-index `kind` (`manual` vs `history`), `scope`, dan `component_id` saat `build()` sehingga subset `eligibleIds` dapat diambil dalam $O(|E|)$ atau langsung sebagai bitmask tanpa iterasi string/object semua `N` chunk setiap query.
2. **Candidate-First Eligibility Validation**: Pada inverted index, skor hanya dihitung untuk $|C|$ kandidat, lalu validasi `manualMatches` + `identity_status === "verified"` + demo isolation dijalankan pada kandidat (atau via bitmask yang di-cache per `(kind, component.id, identity_status)`).
3. **Kepatuhan Kebijakan**: Seluruh aturan `manualMatches` (manufacturer, model, series, document_number, revision, url, `identity_status === "verified"`, `verified_by`, `demo_session_id IS NULL`, `pump.is_demo IS DISTINCT FROM true`) harus tetap 100% identik.
