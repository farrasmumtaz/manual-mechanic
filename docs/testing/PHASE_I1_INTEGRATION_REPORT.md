# Phase I1 — Functional Integration Testing Report

**Baseline Feature-Freeze Commit:** `ac88e79` (branch `farras`)  
**Scope:** Functional integration & guardrail verification across H1.1–H3.1, V2 procurement, demo isolation, and RAG without modifying production database or sending external PO/Telegram transactions.

## 1. Test Inventory (Before vs After)

- **Before Phase I1:** 38 backend test suites (`backend/test/*.spec.ts`).
- **After Phase I1:** 39 backend test suites (+1 `backend/test/phase-i1-functional-integration.spec.ts`).
- **Unrelated local working tree items preserved untouched:** `backend/native/rag-engine/src/index.rs`, `AGENTS.md`, `.agents/`.

## 2. Functional Integration Matrix (12 Flows)

| # | Skenario Uji | Expected Result | Actual Result | Status |
| --- | --- | --- | --- | --- |
| 1 | Sensor normal | `sensor_based`, `tidak_ada_gangguan`, `next_action = CASE_CLOSED` (`advisory_only: true`) | Sesuai (`ml_confidence: 0.94`, `CASE_CLOSED`) | PASS |
| 2 | Sensor abnormal | `sensor_based`, ML fault terdeteksi, `evidence_summary` terisi, `next_action` advisory-only | Sesuai (`fault: 'pump'`, `ml_confidence: 0.89`) | PASS |
| 3 | Sensor invalid | `sensor_availability: 'invalid'`, `status: 'sensor_bermasalah'`, `next_action = INSPECT_SENSOR` | Sesuai (`SENSOR_INVALID` gap tercatat) | PASS |
| 4 | Sensor valid, ML offline | `sensor_availability: 'available'`, `ml_execution_status: 'failed_service_unavailable'`, `status: 'gagal'` | Sesuai (sensor tidak disamarkan `unavailable`) | PASS |
| 5 | Observation-based tanpa ML | `observation_based`, 0 panggilan ML, 0 tulis sensor, `confidence: null` | Sesuai (`mlCalls: []`, `sensorWrites: []`) | PASS |
| 6 | Laporan ambigu & klarifikasi | Laporan singkat -> `preliminary_hypotheses: []`; `continueCase()` memperbarui `evidence_summary` & menjaga mode | Sesuai (`observation_based` tetap terjaga) | PASS |
| 7 | Evidence conflict & stale approval | Konflik menahan eksekusi otomatis; approval lama ditolak & `is_stale: true` di `CaseReport` | Sesuai (`KEDALUWARSA` pada `CaseReport`) | PASS |
| 8 | Identitas komponen unverified | `COMPONENT_IDENTITY_UNVERIFIED` menahan `check_procurement_readiness` (`blocked`) | Sesuai (`status: 'blocked'`) | PASS |
| 9 | Procurement readiness (stok cukup) | Mengembalikan `stock_sufficient` tanpa blocker | Sesuai (`stock_sufficient`) | PASS |
| 10 | Procurement readiness (stok kurang + offer) | Mengembalikan `ready_for_draft_po` | Sesuai (`ready_for_draft_po`) | PASS |
| 11 | Drift stok/offer pasca-approval | Readiness live berubah ke `blocked` saat penawaran habis | Sesuai (`Penawaran supplier aktif belum tersedia.`) | PASS |
| 12 | Legacy compatibility & read-only | Kasus lama tetap terbaca (`legacy_without_evidence_summary: true`); `caseContext`/`caseReport` 0 DB writes | Sesuai (`CASE_CLOSED`, read-only guard lolos) | PASS |

## 3. Regression & Integration Execution Summary

Command: `npm.cmd test -- test/phase-i1-functional-integration.spec.ts test/agent-h3-lifecycle.spec.ts test/agent-h2-observation-mode.spec.ts test/agent-h1-3-case-report.spec.ts test/agent-h1-2-procurement-readiness.spec.ts test/agent-h1-evidence.spec.ts test/v2-procurement.spec.ts test/v2-procurement-hardening.spec.ts test/v2-demo-isolation.spec.ts test/rag-g3-cross-doc-eval.spec.ts test/rag-g2-knowledge-exploration.spec.ts test/rag-hab-pilot-eval.spec.ts test/rag-baseline-correctness.spec.ts`

- **Passed:** 13 suites, 88 tests.
- **Failed:** 0.
- **Skipped:** 0.
- **Blocked:** 0.

## 4. Bug Findings & Severity

- **P0 / P1:** Tidak ditemukan bug P0 maupun P1 pada codebase produksi selama pengujian integrasi Phase I1.
- **P2 / P3 (Backlog):**
  - Deteksi konflik berbasis kata kunci masih bersifat heuristik (`KEYWORDS`/`NEGATORS`) dan ditandai eksplisit `heuristic: true`.
  - Browser live E2E pada halaman `/cases` akan diuji pada Phase I2/environment dengan Chrome DevTools aktif.

## 5. Environment Limitations

- Pengujian integrasi fungsional menggunakan store in-memory terisolasi untuk mencegah akses database produksi maupun pengiriman transaksi/notifikasi eksternal nyata; suite database `v2-procurement`, `v2-procurement-hardening`, dan `v2-demo-isolation` tetap berjalan penuh terhadap fixture PostgreSQL/Prisma terisolasi.
