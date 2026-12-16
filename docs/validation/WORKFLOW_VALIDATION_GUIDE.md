# Workflow Validation Guide

**Baseline Commit:** `d5181eb`

## 1. Alur End-to-End Existing

1. **Deteksi / Pelaporan:**
   - **`sensor_based`:** Monitor / user memicu `diagnose` → validasi sensor (`check_sensor_validity`) → ML (`detect_anomaly`, `classify_fault`) → `applyEvidence` → `search_history` + `search_manual`.
   - **`observation_based`:** Operator/teknisi mengisi laporan observasi tanpa sensor → ML dilewati (`ml_execution_status: skipped_observation_mode`, `confidence: null`) → `search_history` + `search_manual` → hipotesis awal kualitatif (`unconfirmed`, `heuristic: true`).
2. **Evidence & Decision Gate (H1.1):** Jika sensor invalid → WO inspeksi sensor. Jika konflik signifikan / keyakinan rendah → `menunggu_klarifikasi` (`continueCase`). Jika risiko tinggi / pasca-klarifikasi → `menunggu_persetujuan` supervisor.
3. **Technical Verification & Procurement (H1.2 & V2):** Teknisi mencatat `TechnicalVerification` (`confirmed_part`) → `check_procurement_readiness` mengecek 6 gate → jika stok kurang, `compare_procurement_options` → draf PO (`DRAFT`) → approval supervisor (SHA-256) → dispatch PO → Goods Receipt.
4. **Penyelesaian & Feedback (H3.1):** `completeWorkOrder` menutup WO, memotong stok, dan mencatat `CaseHistory` (`verified_for_rag`). `CaseDetail` & `CaseReport` menampilkan timeline terpadu, `next_action` (`advisory_only`), dan status RAG eligibility.

## 2. Asumsi Organisasi yang Perlu Divalidasi

- **Role:** Sistem memakai `teknisi`, `supervisor`, dan `owner` (belum ada role terpisah `purchasing_officer` atau `operator` khusus di DB).
- **Approval:** Supervisor menyetujui tindakan risiko tinggi, draf PO, dan review kompatibilitas part.
- **Inventory & Procurement:** Dianggap ada gudang internal + daftar penawaran supplier terstruktur dengan `valid_until`.

## 3. Pertanyaan Wawancara per Role Existing

- **Operator / Pelapor Lapangan:** Bagaimana Anda melaporkan gejala mesin saat ini (lisan, WA, form kertas), dan informasi apa yang paling sering terlewat saat diserahkan ke teknisi?
- **Teknisi:** Langkah pemeriksaan apa yang wajib Anda lakukan sebelum berani menentukan nomor sparepart? Apakah pemisahan `Mode Observasi` vs `Mode Sensor` membantu atau membingungkan?
- **Supervisor:** Dokumen atau bukti apa yang harus Anda lihat sebelum menyetujui perbaikan risiko tinggi atau pembelian sparepart? Apakah laporan cetak A4/Markdown berguna untuk arsip/audit?
- **Bagian Pengadaan (menggunakan alur Procurement):** Bagaimana proses membandingkan harga vs *lead time* vs biaya *downtime* saat ini, dan apakah format draf PO + bukti verifikasi teknis sesuai dengan alur ERP/pembelian Anda?
