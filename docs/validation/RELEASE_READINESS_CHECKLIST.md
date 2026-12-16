# Release Readiness Checklist & Backlog

**Baseline Commit:** `d5181eb` (feature freeze aktif)

| # | Item | Klasifikasi | Status Saat Ini | Dampak Aktual & Catatan |
| --- | --- | --- | --- | --- |
| 1 | **Browser E2E aktual** (login multi-role, sensor-based & observation-based journey) | **Blocker** (untuk klaim produksi) | **BLOCKED** | Terblokir oleh sandbox `DevToolsActivePort` / `chrome.exe` pada host; wajib diverifikasi manual oleh pengguna sebelum rilis |
| 2 | **Responsive visual testing** (`1920x1080`, `1366x768`, `768x1024`, `390x844`) | **Required Verification** | **BLOCKED** | Belum ada screenshot browser nyata pada 4 viewport |
| 3 | **Print A4 aktual** (`CaseReport` hitam putih tanpa tombol navigasi) | **Required Verification** | **BLOCKED** | CSS `@media print` tersedia di `styles.css`, namun PDF/Print Preview browser belum diverifikasi |
| 4 | **Full lifecycle hingga verified history & pembaruan indeks RAG** di DB nyata | **Required Verification** | Teruji parsial | Teruji di unit/integration; perlu smoke test penuh pada PostgreSQL + backend + frontend hidup |
| 5 | **Performance Lab Group C3 visualization** | **Required Verification** | Teruji di RTL | Snapshot & komponen teruji di `performance-lab.test.tsx`; perlu verifikasi visual di `/developer/performance` |
| 6 | **Domain & business validation** (ahli hidrolik + wawancara pabrik) | **Blocker** (untuk klaim bisnis/komersial) | **Not Validated** | Paket validasi disiapkan di `docs/validation/`; menunggu wawancara & review ahli |
| 7 | **Extractive abstention** (`Q37`, `Q38`, `Q40` lolos ambang `0.08`) | **Documented Limitation** (Backlog P2) | Diketahui di I2 | Tidak mengubah threshold selama feature freeze |
| 8 | **Observation over-specificity** (`OBS19`, `OBS20` kata kunci tunggal) | **Documented Limitation** (Backlog P2) | Diketahui di I2 | Tertahan oleh status `unconfirmed` & kewajiban `TechnicalVerification` |
| 9 | **Precision@3 denominator** (`0.3441` karena 1 target/query pada Top-3) | **Documented Limitation** | Diketahui di I2 | Karakteristik metrik 1-target; `Recall@3 = 0.9677` |
| 10 | **Semantic groundedness review** (`extractive_grounded` & `llm_grounded`) | **Required Verification** | **Provisional** | Menunggu tinjauan manusia/ahli domain |
| 11 | **PGH source completeness** (salinan HYQUIP `RE 10227-B` 34 dari 36 halaman) | **Documented Limitation** | Diketahui di G3 | Halaman 35–36 tidak ada pada PDF sumber; tercatat di metadata/laporan |
