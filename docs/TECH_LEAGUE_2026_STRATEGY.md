# Strategi & Rencana Pengembangan — Tech League 2026 (GDGoC IPB)

> **Tersinkronisasi dengan `origin/main` (`19be826`, 11 Des 2026) pada repo `farrasmumtaz/manual-mechanic`.**

Dokumen ini memetakan kondisi aktual **ManualMechanic v2 (Maintenance-to-Procurement Agent)** terhadap ketentuan dan rubrik **Tech League 2026 — Cabang Software Development** (GDGoC IPB University) dengan tema:

> **"Agentic Era: Human-AI Collaboration in the Digital Economy"**

---

## 1. Kondisi Codebase Terkini (`origin/main` & `origin/yafi`)

### A. Fondasi v1 (GTNIC 2026 — Sudah Dipakai Ulang)
- Dashboard 3D fasilitas (`Pump-01`..`Pump-06`), ML FastAPI (`IsolationForest` + 4 `RandomForestClassifier` pada dataset **UCI Hydraulic Systems**), RAG manual Markdown (TF-IDF + cosine similarity), chat teks & gambar (Gemini function calling + fallback Policy), manajemen kasus/WO/inventaris/tim (`Owner`/`Supervisor`/`Teknisi`), serta keamanan (HttpOnly JWT + rotasi refresh token, CSRF, Helmet/CSP, rate limiter PostgreSQL).

### B. Modul Baru v2 yang **Sudah Dibangun** di `origin/main` (8–11 Des 2026)
1. **Exploded View 3D & Pemetaan 17 Sensor ML (`frontend/src/scene/`, `docs/ML_3D_SENSOR_MAPPING.md`):**
   - Model detail `hydraulic-unit-detailed.glb` (kompresi Draco + worker lokal), *auto-explode state machine*, 2-kolom *callout* anti-tumpang-tindih, serta panel detail komponen & 17 sensor (34 fitur ML terpetakan 100%).
2. **Maintenance-to-Procurement Engine (`backend/src/procurement/`, `frontend/src/components/Procurement.tsx`):**
   - **16 AI Agent Tools** (`TOOL_SPECS` kini mencakup 4 tool procurement baru: `search_supplier_catalog`, `compare_procurement_options`, `draft_purchase_order`, `dispatch_supplier_po`).
   - Matriks kompatibilitas part-komponen (`component_part_compatibilities`) & gerbang verifikasi teknis (`VerificationService`).
   - Perbandingan 3 supplier demo secara deterministik memakai aritmetika integer (`BigInt` IDR), ongkir, *lead time*, dan opsi biaya downtime/jam + cabang **reservasi stok gudang (tanpa PO)**.
   - Siklus PO penuh (`DRAFT → PENDING_APPROVAL → APPROVED → DISPATCHED` / `REJECTED` / `CANCELLED`) dengan `version` & SHA-256 `snapshot_hash`, idempotensi dispatch, **Goods Receipt** (stok bertambah saat barang diterima), dan audit trail (`GET /api/audit-events`).
   - Generator **PDF PO & Work Order** (PDF 1.4 murni TypeScript) + ketahanan *retry* notifikasi Telegram.
   - Gerbang **RAG Terverifikasi** (`POST /api/case-history/:id/verify`) & skrip audit kalibrasi ML (`ml/evaluate_calibration.py`, `docs/ML_RELIABILITY.md`).
3. **Mode Demo Terisolasi ("Coba Demo") (`demo-session.service.ts`):**
   - Sesi sandbox `DemoSession` tanpa login dengan 6 skenario uji + pengalih peran (`Teknisi`/`Supervisor`/`Procurement`) — **sangat ideal untuk syarat smoke test juri & QR Poster tanpa login!**
4. **Perbaikan Bug & Tes:**
   - Bug kritis fase awal sudah diperbaiki (`bugfixes.spec.ts`, `bugfixes.test.tsx`, `vercel.json` rute `/team` & `/procurement` + CSP Draco, `nginx.conf`, regex `Pump-10`, format angka ribuan).
   - 116 tes backend + 85 tes frontend lulus pada checkout `farras`.
5. **Pengembangan Paralel di Branch `origin/yafi` (Belum Di-merge ke `main`):**
   - Redesain UI **"Jalur"** (rail nav, command palette `Ctrl/Cmd+K`, control room ranked unit board, komponen stepper `Route.tsx` untuk `caseJourney` & `poJourney`).
   - Hardening procurement: **blokir self-approval PO** (*separation of duties*), isolasi write pada sesi demo di `AuthGuard`, dan endpoint release + auto-expiry reservasi stok.

> **Catatan Legacy:** Folder `app/`, `data/`, `models/`, `scripts/train.py`, root `Dockerfile`, root `requirements.txt`, dan `supabase/schema.sql` masih merupakan prototipe v1 Python terpisah yang sudah tidak dipakai stack v2.

---

## 2. Syarat Wajib & Kepatuhan Aturan Lomba

Mengacu pada Guidebook Software Development Tech League 2026 (hal. 7, 12, 20, 23–24, 28):

- [ ] **Verifikasi Orisinalitas Proyek Lama:** Pastikan **ManualMechanic (GTNIC 2026)** **belum pernah memenangkan kompetisi di tingkat mana pun**.
- [ ] **Pengembangan Signifikan Selama Periode Lomba (7 Des 2026 – 6 Jan 2027):** Terpenuhi kuat melalui seluruh modul v2 (*Procurement Agent*, *Exploded 3D*, *Dual HITL*, *Demo Sandbox*) plus fitur lanjutan di bawah.
- [ ] **Deklarasi Transparan (Wajib di Proposal Teknis & Surat Orisinalitas):**
  - Cantumkan batas tegas antara **kode dasar GTNIC (v1)** dan **modul baru Tech League (v2)** yang dibangun mulai 8 Desember 2026, serta deklarasi penggunaan alat bantu AI.
- [ ] **Lisensi Repositori & README 9 Bagian Wajib (Hal. 17):**
  - `README.md` sudah mendekati format 9 bagian, namun **file `LICENSE` (mis. MIT) belum ada** di root repo dan bagian `License & Acknowledgments` masih mencatat *"belum ditetapkan lisensi OSI eksplisit"*.

---

## 3. Pemetaan Rubrik vs Gap Tersisa (Fokus Kontribusi Berikutnya)

Sebagian besar fondasi *Maintenance-to-Procurement* sudah sangat kuat. Berikut **gap tersisa yang paling menentukan untuk memaksimalkan nilai 100% di Preliminary & Final**:

| Kriteria Rubrik | Bobot (Prelim / Final) | Status Saat Ini | Gap / Peluang Nilai Tambah Tinggi |
| --- | --- | --- | --- |
| **Agen AI & Kolaborasi Manusia (HITL)** | **25% / 30%** | 16 tools + HITL approval kasus & PO + separation of duties (di `yafi`) | **1) Task Decomposition eksplisit & orkestrasi agentic end-to-end di Chat** (saat ini alur procurement masih dominan klik manual per tombol di UI, belum terlihat jelas agen memecah tugas & menjalankan rantai *Diagnosa → Compare TCO → Draft PO → Pause HITL* secara otomatis dari 1 instruksi).<br>**2) Webhook eksternal pihak ketiga nyata + UI Log Payload/HTTP Status** (selain Telegram). |
| **Identifikasi Masalah & Nilai Solusi (Digital Economy)** | **20% / —** | Narasi & alur B2B MRO Procurement sudah sangat relevan dengan ekonomi digital | Belum ada **Executive Economic Impact & Procurement Analytics Dashboard** (total penghematan TCO/downtime, total PO disetujui vs reservasi gudang, efisiensi lead time) untuk membuktikan nilai ekonomi secara visual & terukur. |
| **Fungsionalitas, Stabilitas & Kualitas Repo** | **20% / 20%** | 200+ tes, Mode Coba Demo 6 skenario, PDF PO/WO | Perlu sinkronisasi/merge branch (`yafi` ↔ `main` ↔ `rafi`), tes end-to-end penuh (`e2e.spec.ts` + `ml/pytest` + live Gemini/Telegram), tambah `LICENSE`, dan rapikan/dokumentasikan folder legacy `app/`. |
| **Arsitektur Sistem & Penguasaan Teknis** | **15% / 25%** | Arsitektur sangat matang & teruji | Pastikan seluruh anggota tim menguasai arsitektur v2 (`procurement.math.ts`, `snapshot_hash`, `DemoSession`, ML 17-sensor mapping, dan LLM guardrails) untuk Q&A Final. |
| **UI/UX, Poster & Dampak Berkelanjutan** | **20% / 25%** | Exploded 3D keren + redesain "Jalur" (di `yafi`) | Lengkapi dengan visualisasi KPI Ekonomi Digital + pastikan QR Poster langsung membuka mode **Coba Demo** tanpa login. |

---

## 4. Rencana Fitur & Tugas Prioritas (Fokus Pengembangan Berikutnya)

### Prioritas 1 — Explicit Task Decomposition & End-to-End Agentic Procurement Flow
*Target Rubrik: Implementasi Agen AI & Kolaborasi Manusia (25% Prelim / 30% Final)*

- Menambahkan **Structured Execution Plan (`AgentSubTask[]`)** pada respons agen (`diagnose` / `chat`) yang memecah instruksi tingkat tinggi menjadi tahapan eksplisit:
  1. `Diagnosa Sensor & ML` (`get_sensor_data`, `check_sensor_validity`, `detect_anomaly`, `classify_fault`)
  2. `Verifikasi Kompatibilitas & Cek Stok` (`check_inventory`, `search_manual`)
  3. `Sourcing & Optimasi TCO Supplier B2B` (`search_supplier_catalog`, `compare_procurement_options`)
  4. `Penyusunan Draf PO + Gerbang Persetujuan Manusia` (`draft_purchase_order` → status *Waiting Human Approval*)
  5. `Eksekusi Pasca-Approval` (`dispatch_supplier_po` → PDF + Webhook + Goods Receipt)
- Menampilkan **Live Agent Task Stepper** langsung di antarmuka Asisten/Kasus sehingga juri melihat jelas *reasoning*, urutan sub-task, tool yang dieksekusi, dan titik berhenti *human-in-the-loop* (tanpa harus menggali raw log).

### Prioritas 2 — Real External Webhook Integration & Delivery Log UI
*Target Rubrik: Tool Calling / Action Execution (Kriteria #2 Hal. 7)*

- Menambahkan dukungan **Outbound Procurement Webhook** (`PROCUREMENT_WEBHOOK_URL` + opsional `PROCUREMENT_WEBHOOK_SECRET` HMAC-SHA256) saat PO di-dispatch (dapat diarahkan ke Discord / Webhook.site / simulasi ERP/Vendor B2B, melengkapi Telegram).
- Menampilkan **Webhook & Notification Delivery Log** di halaman Procurement (HTTP status, timestamp, target, ringkasan payload JSON, tombol *retry* idempoten) sebagai bukti autentik saat *one-take video demo* & *live demo*.

### Prioritas 3 — Economic Impact & MRO Analytics Dashboard
*Target Rubrik: Identifikasi Masalah Ekonomi Digital (20%) & Potensi Dampak (10%)*

- Endpoint `GET /api/procurement/analytics` (terisolasi per `demoSessionId` agar aman di Mode Demo) yang mengagregasi data riil PostgreSQL:
  - Total nilai PO (`APPROVED` / `DISPATCHED` / `RECEIVED`) dalam IDR (`BigInt` → terformat ribuan).
  - Estimasi penghematan biaya/downtime dari pemilihan opsi TCO optimal & jalur **Reservasi Stok Tanpa PO**.
  - Rasio tindakan otomatis agen vs gerbang persetujuan manusia (*HITL Governance Rate*).
  - Rata-rata *lead time* supplier terpilih & tingkat pemenuhan Goods Receipt.
- Kartu & ringkasan metrik ringkas di UI Procurement / Control Room.

### Prioritas 4 — Integrasi Tim, Hygiene Repo & Verifikasi Menyeluruh
*Target Rubrik: Fungsionalitas & Kualitas Teknis Produk (20%)*

- Koordinasi merge fitur hardening & UI "Jalur" dari branch `yafi` ke `main`/`dev` (hindari duplikasi kerja pada stepper `Route.tsx` dan `Procurement.tsx`).
- Tambahkan file `LICENSE` (MIT) dan perbarui bagian Lisensi di `README.md` agar lolos checklist 9 bagian wajib.
- Dokumentasikan dengan jelas (atau pindahkan ke `legacy/`) folder v1 `app/`, `data/`, `models/` agar juri tidak salah menilai struktur repo.
- Jalankan verifikasi penuh: `backend` (termasuk `e2e.spec.ts` dengan ML aktif), `frontend`, `ml` (`pytest`), serta smoke test live production (Gemini + Telegram/Webhook + Coba Demo).

---

## 5. Timeline Menuju Deadline (11 Des 2026 – 6 Jan 2027)

| Fase | Target Tanggal | Fokus Utama |
| --- | --- | --- |
| **Fase 1: Sinkronisasi Branch & Kontrak Tim** | 11–13 Des 2026 | Review & merge `yafi` (`Jalur` UI + procurement hardening) ke `dev`/`main`, bagi tugas jelas antar anggota (Farras, Yafi, Rafi) |
| **Fase 2: Fitur Agentic Baru (Prioritas 1–3)** | 14–23 Des 2026 | *Task Decomposition Planner & UI Stepper*, *External Webhook + Delivery Log*, *Economic Impact Analytics* |
| **Fase 3: Stabilisasi, Testing & Deploy** | 24–30 Des 2026 | Tambah unit/integration test fitur baru, jalankan `e2e.spec.ts` & `ml/pytest`, tambah `LICENSE`, deploy stabil + uji *smoke test* mandiri |
| **Fase 4: Deliverables Lomba** | 31 Des – 4 Jan 2027 | Rekam **Video Demo one-take** (90 dtk–3 mnt, ≥720p), susun **Proposal Teknis** (maks 10 hal isi + deklarasi v1 vs v2), **Poster 4:5** (1080×1350 + QR ke Coba Demo), **Surat Orisinalitas** |
| **Final Check & Submit** | **5–6 Jan 2027 (< 23.59 WIB)** | Verifikasi semua tautan aktif tanpa login (minimal s.d. 19 Jan 2027) & unggah ke `league.gdgocipb.com` |

---

## 6. Checklist Koordinasi Tim Sebelum Coding

1. **Konfirmasi Aturan Lomba:** Pastikan karya GTNIC 2026 sebelumnya **belum pernah menang** di kompetisi mana pun.
2. **Alur Git Tim:** Sepakati apakah fitur baru dari `rafi` di-PR ke `dev` terlebih dahulu (bersama `yafi`), lalu digabung ke `main` setelah lolos tes & review.
3. **Konfigurasi Integrasi Live:** Pastikan `GEMINI_API_KEY`, `TELEGRAM_BOT_TOKEN`/`CHAT_ID`, dan endpoint webhook demo siap untuk environment production.
