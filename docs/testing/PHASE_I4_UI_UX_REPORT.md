# Phase I4 — Browser UI/UX, E2E, Responsive & Print Testing Report

**Baseline Commit:** `2aee5f0` (branch `farras`, feature freeze aktif)  
**Frontend Test Runner:** Vitest `v5.0.5` + `@testing-library/react` (`jsdom`)  
**Live Browser / Headless Chrome:** **BLOCKED** pada lingkungan sandbox host (`DevToolsActivePort` tidak tersedia dan `chrome.exe --headless=new` tidak menghasilkan output PDF/PNG).

---

## 1. Environment & Testing Scope

- **Automated UI Component & Integration Suite (Vitest RTL):** **41/41 test files PASS (118/118 tests)** — mencakup 40 suite existing + 1 suite baru [phase-i4-cases-ui.test.tsx](file:///c:/manual-mechanic/frontend/test/phase-i4-cases-ui.test.tsx).
- **Production Bundle (`tsc --noEmit && vite build`):** **PASS** (bukan bukti fungsi visual UI, hanya verifikasi tipe & bundling).
- **Live Authenticated Browser E2E, Responsive Screenshots (1920x1080, 1366x768, 768x1024, 390x844), & A4 Print Preview:** **BLOCKED** karena pembatasan proses Chrome pada lingkungan ini.

---

## 2. Functional UI Matrix (17 Items)

| # | Area Fungsional | Metode Uji | Hasil | Status |
| --- | --- | --- | --- | --- |
| 1 | Login, logout, redirect, role restrictions | Vitest (`logout.test.tsx`, `token-refresh.test.tsx`, `profile.test.tsx`) | Logout, ganti akun, refresh token, dan pemisahan role terverifikasi | **PASS (RTL)** |
| 2 | Dashboard & Facility Map 3D | Vitest (`dashboard-ux.test.tsx`, `facility-map.test.tsx`) | Peta unit, status, dan navigasi unit terverifikasi | **PASS (RTL)** |
| 3 | Asset detail & 3D component identity | Vitest (`v2-components-3d.test.tsx`, `hydraulic-mapping.test.tsx`) | Auto-explode 3D, 17 sensor, dan penutupan `Esc` terverifikasi | **PASS (RTL)** |
| 4 | Case list & Case detail | Vitest (`cases-ux.test.tsx`, `phase-i4-cases-ui.test.tsx`) | Daftar kasus, filter, ringkasan aman XSS, dan detail kasus terverifikasi | **PASS (RTL)** |
| 5 | Observation-based investigation form | Vitest (`phase-i4-cases-ui.test.tsx`) | Form `Lapor Gangguan (Tanpa Sensor)` mengirim `investigation_mode: 'observation_based'` | **PASS (RTL)** |
| 6 | Evidence assessment, gaps, & conflicts | Vitest (`phase-i4-cases-ui.test.tsx`) | Panel `Penilaian bukti` menampilkan gaps, konflik heuristik, dan tersembunyi pada kasus lama | **PASS (RTL)** |
| 7 | Procurement readiness checklist | Vitest (`phase-i4-cases-ui.test.tsx`) | Checklist `Kesiapan pengadaan` dan `blockers[]` tampil sesuai data | **PASS (RTL)** |
| 8 | Workflow next action & target navigation | Vitest (`phase-i4-cases-ui.test.tsx`) | Banner `Langkah berikutnya` menampilkan `advisory_only` & tautan rute | **PASS (RTL)** |
| 9 | Unified case lifecycle timeline | Vitest (`phase-i4-cases-ui.test.tsx`) | `Timeline siklus kasus` menampilkan event kronologis | **PASS (RTL)** |
| 10 | Maintenance outcome feedback | Vitest (`phase-i4-cases-ui.test.tsx`) | `Hasil perbaikan & riwayat` menampilkan status RAG eligibility | **PASS (RTL)** |
| 11 | Knowledge Base library, filters, Q&A, abstention | Live Browser & RTL | API/backend teruji penuh di G2/G3/I2; UI browser `/knowledge` **BLOCKED** | **BLOCKED (Browser)** |
| 12 | Work orders & assignment | Vitest (`work-order-assignment.test.tsx`) | Daftar WO & penugasan teknisi terverifikasi | **PASS (RTL)** |
| 13 | Supplier comparison & procurement workflow | Vitest (`v2-procurement-ui.test.tsx`) | Perbandingan opsi supplier & alur PO terverifikasi | **PASS (RTL)** |
| 14 | Approval restrictions | Vitest (`cases-ux.test.tsx`, `supervisor-tasks.test.tsx`) | Pembatasan supervisor pada UI approval/reject terverifikasi | **PASS (RTL)** |
| 15 | Performance Lab (Group A, B, C3) | Vitest (`performance-lab.test.tsx`) | Seluruh 13 bagian & metrik negatif 100k Rust tampil jujur; **catatan:** artefak Group C3 tersedia di snapshot JSON | **PASS (RTL)** |
| 16 | Case report preview & Markdown download | Vitest (`phase-i4-cases-ui.test.tsx`) | Klik `Lihat Laporan` merender Markdown & tombol `Cetak A4` | **PASS (RTL)** |
| 17 | Print A4 hitam putih & responsive 4 viewport | Headless Chrome | `chrome.exe --headless=new` diblokir sandbox (0 output PDF/PNG) | **BLOCKED (Browser)** |

---

## 3. Summary Counts & Bug Findings

- **Passed (Vitest RTL):** 41 files, 118 tests (`0 failed`, `0 skipped`).
- **Blocked (Live Browser / Headless Chrome):** Live authenticated E2E, screenshot 4 viewport (`1920x1080`, `1366x768`, `768x1024`, `390x844`), dan preview cetak PDF A4.
- **Bugs P0 / P1:** Tidak ditemukan bug P0/P1 pada pengujian RTL yang dijalankan.

---

## 4. Checklist Verifikasi Manual untuk Pengguna (Live Browser)

1. Jalankan backend & frontend lokal (`npm run start:dev` & `npm run dev`), lalu login di browser sebagai `teknisi` dan `supervisor`.
2. **Observation-based Journey:** Buka `/cases` → klik **Lapor Gangguan (Tanpa Sensor)** → isi gejala → pastikan badge `Mode Observasi` dan **Hipotesis awal kualitatif (belum terkonfirmasi)** tampil tanpa angka confidence palsu.
3. **Case Detail & Print A4:** Buka satu kasus lengkap → periksa panel **Penilaian bukti**, **Kesiapan pengadaan**, **Langkah berikutnya**, **Hasil perbaikan & riwayat**, **Timeline siklus kasus** → klik **Lihat Laporan** → klik **Cetak A4** dan pastikan pada Print Preview A4 hitam putih tombol navigasi/header tidak ikut tercetak.
4. **Responsive Check:** Uji lebar `1920x1080`, `1366x768`, `768x1024`, dan `390x844` di DevTools browser untuk memastikan tidak ada teks terpotong atau overflow horizontal.
5. **Knowledge Base & Performance Lab:** Buka `/knowledge` (coba filter PGH/ABUKG & pertanyaan tak didukung untuk cek abstention) dan `/developer/performance` (cek 13 bagian & metrik negatif 100k).
