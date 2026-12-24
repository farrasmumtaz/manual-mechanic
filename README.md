# ManualMechanic v2 — Maintenance-to-Procurement Agent

Agen pendamping maintenance dan pengadaan sparepart untuk tim maintenance pada pabrik menengah yang menggunakan unit tenaga hidrolik (*hydraulic power unit*) dan berkoordinasi dengan bagian pengadaan.

ManualMechanic v2 memperluas fondasi v1 (dashboard 3D, pemantauan sensor ML, RAG manual perawatan, work order, dan persetujuan supervisor) menjadi alur terpadu **deteksi indikasi gangguan → visualisasi komponen 3D interaktif → pemeriksaan & verifikasi teknisi → cek stok & reservasi gudang → perbandingan katalog supplier deterministik → draf & persetujuan PO → PDF PO/WO & notifikasi Telegram demo → penerimaan barang (Goods Receipt) → penutupan kasus & basis pengetahuan RAG terverifikasi**.

> **Status data & integrasi:** Sensor menggunakan simulator profil dataset UCI (`uci_real` / sintetis), katalog supplier menggunakan 3 supplier demo simulasi, dan seluruh transaksi pengadaan bersifat **nonkomersial (DEMO)**. Integrasi sensor pabrik (MQTT/OPC-UA), ERP/CMMS nyata, dan pembayaran nyata belum diimplementasikan.

---

## Fitur Utama (v1 & v2)

### Fitur v1 yang Digunakan Kembali
- **Dashboard 3D & peta fasilitas:** enam unit demo (`Pump-01`..`Pump-06`) memakai aset `hydraulic-unit.glb` hasil skrip Blender internal dengan pencahayaan, bayangan, zona, zoom/pan/rotasi 90°, dan daftar unit alternatif.
- **Monitoring & ML:** validasi sensor, deteksi anomali (`IsolationForest`), serta klasifikasi kondisi 4 komponen (`pump`, `valve`, `cooler`, `accumulator`) memakai 4 `RandomForestClassifier` atas 34 fitur UCI.
- **Agent maintenance & RAG bersitasi:** pencarian manual Markdown dan riwayat perbaikan (TF-IDF + cosine similarity), chat teks & gambar (Gemini opsional + fallback mode policy), antrean tugas supervisor, manajemen tim (`Owner`, `Supervisor`, `Teknisi`), dan konsumsi inventaris atomik saat penutupan Work Order.
- **Keamanan & autentikasi:** JWT HttpOnly + rotasi refresh token, RBAC backend, proteksi CSRF (`x-mm-client: web`), Helmet/CSP, dan rate limiter PostgreSQL.

### Fitur Baru di v2
- **Exploded View 3D Komponen Interaktif:** klik mesin → **Lihat Komponen** memisahkan 4 kelompok komponen utama (`pump`, `valve`, `cooler`, `accumulator`) yang terhubung ke ID stabil backend (`Pump-03:valve`, dst.), lengkap dengan label ikon+teks, penyorotan pilihan, tombol **Kembalikan susunan**, opsi **Lewati animasi** / `prefers-reduced-motion`, label **Visualisasi representatif**, dan daftar komponen fallback yang membuka data identik.
- **Pemisahan Makna Status & Kebaruan Data:** memisahkan jenis gangguan, tingkat keparahan, keyakinan prediksi (*bukan persentase kerusakan*), status konfirmasi teknisi, sumber status (`model` / `rule` / `technician`), serta kualitas data (`fresh` / `stale` / `invalid` / `missing`). Data kedaluwarsa ditampilkan **abu-abu**, tidak pernah sebagai normal terbaru.
- **Pemetaan Mesin ke Sparepart & Gerbang Verifikasi Teknis:** matriks kompatibilitas kurasi (`component_part_compatibilities`) per model unit (`HPU-75`, `HPU-55`, `HPU-37`). Part tidak kompatibel atau belum diverifikasi diblokir dari verifikasi dan PO.
- **Procurement Agent & Perbandingan Deterministik:** 3 supplier demo dengan harga, ongkir, lead time, garansi, dan masa berlaku penawaran. Perhitungan total menggunakan aritmetika integer (`BigInt` IDR) secara deterministik tanpa biaya platform fiktif; biaya downtime opsional hanya dihitung jika tarif asumsi diberikan. Mendukung cabang **stok gudang cukup (reservasi tanpa PO)**.
- **Approval Snapshot, Idempotensi & Audit Trail:** siklus `DRAFT → PENDING_APPROVAL → APPROVED → DISPATCHED` (+ `REJECTED`, `CANCELLED`). Approval terikat pada `version` dan SHA-256 `snapshot_hash`; mengubah draf setelah disetujui otomatis membatalkan approval lama. Pengiriman PO idempoten dan **tidak** langsung menambah stok.
- **Penerimaan Barang (Goods Receipt) & RAG Terverifikasi:** stok baru bertambah saat Goods Receipt dicatat (idempoten, menolak penerimaan ganda/berlebih). Catatan penutupan WO yang belum diverifikasi tidak masuk ke RAG hingga diverifikasi secara eksplisit (`POST /api/case-history/:id/verify`), dan dibedakan tegas dari pelatihan ulang model ML.
- **PDF PO & Work Order + Ketahanan Telegram:** generator PDF 1.4 murni TypeScript (tanpa dependensi eksternal/font disk) dari snapshot tersimpan dengan label **DEMO**. Kegagalan Telegram tidak membatalkan PO/approval dan dapat dicoba ulang tanpa menggandakan PO.
- **Mode Demo Terisolasi ("Coba Demo"):** tombol **Coba Demo** pada layar login membuat sesi `DemoSession` terisolasi per pengunjung dengan 6 skenario (pengadaan normal, stok cukup, sensor tidak valid, part belum pasti, penawaran kedaluwarsa, simulasi gagal Telegram), pergantian peran sandbox (`Teknisi`/`Supervisor`/`Procurement`), pembatasan reset, dan isolasi penuh terhadap data operasional maupun sesi demo lain.

---

## Tech Stack

| Lapisan | Teknologi |
| --- | --- |
| Frontend | React 18, TypeScript 5.5, Vite 8, TanStack Query 5, React Three Fiber 8, Drei 9, Three.js 0.170 |
| Backend | NestJS 12, Prisma 7, PostgreSQL (`@prisma/adapter-pg`), pure-TS PDF 1.4 builder |
| Layanan ML | Python 3.12, FastAPI, scikit-learn 1.9.1 |
| Pengujian | Vitest + Testing Library (frontend), Jest + Supertest + PGlite PostgreSQL (backend), pytest (ML) |

---

## Prasyarat Sistem

- **Node.js 24** (teruji pada `v24.12.0`, `npm 11.6.2`)
- **Python 3.12** (untuk layanan ML dan evaluasi kalibrasi)
- **PostgreSQL 15+** (lokal, Docker, atau Supabase)

---

## Environment Variables

Lihat contoh lengkap pada [backend/.env.example](backend/.env.example).

| Variabel Backend | Wajib | Fungsi |
| --- | --- | --- |
| `DATABASE_URL`, `DIRECT_URL` | Ya | Koneksi PostgreSQL runtime dan migrasi |
| `JWT_SECRET`, `AUTH_ENABLED` | Ya (prod) | Autentikasi sesi HttpOnly (secret ≥ 32 karakter) |
| `FRONTEND_ORIGIN` | Ya | Origin frontend eksplisit (tanpa wildcard) |
| `ML_URL`, `ML_API_KEY` | Opsional | Endpoint dan kunci layanan FastAPI ML |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Opsional | Mode LLM function calling (tanpa ini mode policy tetap jalan) |
| `LLM_FALLBACK_PROVIDER` | Opsional | Penyedia LLM cadangan saat yang utama limit atau gangguan, misalnya `openai-compatible` dengan `OPENAI_COMPAT_BASE_URL`, `OPENAI_COMPAT_API_KEY`, `OPENAI_COMPAT_MODEL` |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` | Opsional | Tujuan demo Telegram (tanpa ini notifikasi dicatat dalam mode simulasi) |
| `TELEGRAM_DEMO_LABEL` | Opsional | Label tujuan channel demo pada riwayat pengiriman |
| `DATA_STALE_SECONDS` | Opsional | Batas umur data sensor sebelum ditandai kedaluwarsa dan diagnosis ditunda (default `600` dtk) |
| `VERIFICATION_VALID_HOURS` | Opsional | Masa berlaku verifikasi "alarm palsu" pada status komponen (default `24` jam) |
| `SIMULATE_RECOVERY` | Opsional | `true` hanya untuk demo: menutup work order menulis pembacaan sehat buatan (default `false`; selalu aktif saat simulator hidup) |
| `PLANT_TIMEZONE` | Opsional | Zona waktu jadwal teknisi (default `Asia/Jakarta`) |
| `RAG_ENGINE` | Opsional | Engine RAG: default `typescript-c3` (rollback: `typescript`; eksperimental: `rust`) |
| `PROCUREMENT_TAX_RATE_BPS` | Opsional | Tarif pajak default dalam basis points (default `0`, mis. `1100` = 11%) |
| `SEED_DEMO_DATA` | Opsional | Set `true` saat inisialisasi pertama agar unit, komponen, kompatibilitas, dan 3 supplier demo ter-seed secara idempoten |

Frontend hanya menggunakan `VITE_API_URL` (default `/api`). Rahasia tidak pernah diletakkan di variabel frontend.

---

## Getting Started (Windows / PowerShell)

### 1. Layanan ML — port 8100
```powershell
Set-Location .\ml
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn app:app --port 8100
```

### 2. Backend — port 8000
```powershell
Set-Location .\backend
npm.cmd ci
if (!(Test-Path .env)) { Copy-Item .env.example .env }
# Isi DATABASE_URL di backend/.env
npm.cmd run db:migrate
npm.cmd run auth:setup
# Set SEED_DEMO_DATA=true pada startup pertama untuk seed katalog v1 + v2, lalu kembalikan ke false
npm.cmd run start:dev
```

### 3. Frontend — port 5173
```powershell
Set-Location .\frontend
npm.cmd ci
npm.cmd run dev
```
Buka `http://localhost:5173`.

---

## Contoh Alur Penggunaan (Skenario Demo `Pump-03`)

1. Klik **Coba Demo** di layar login dan pilih skenario **Pengadaan Normal (SP-002 stok 0)**.
2. Pada Dashboard 3D, klik **`Pump-03`**, lalu klik **Lihat Komponen** untuk membuka *exploded view* 4 komponen utama.
3. Pilih **`Katup Proporsional 4/3` (`Pump-03:valve`)** dari objek 3D maupun dari **Daftar Komponen** di panel. Tinjau status terpisah, bukti sensor, referensi manual RAG, dan stok `SP-002` (`available: 0`).
4. Klik **Verifikasi Teknis & Pengadaan** → catat temuan lapangan dan konfirmasi sparepart kompatibel **`SP-002` (`COIL-PR24-55`)**.
5. Klik **Bandingkan Opsi Supplier Demo** (opsional: isi tarif biaya downtime/jam berlabel asumsi untuk melihat perubahan peringkat secara deterministik).
6. Klik **Buat Draf PO** → **Ajukan Approval**.
7. Ganti peran sandbox ke **Supervisor** pada banner demo → klik **Setujui PO** → **Kirim PO (Dispatch Demo)** → unduh **PDF PO** (berlabel **DEMO**) dan pantau status Telegram.
8. Catat **Penerimaan Barang (Goods Receipt)** → stok bertambah setelah barang diterima.
9. Untuk skenario tanpa pembelian, ulangi dengan skenario **Stok Gudang Cukup** pada `Pump-03:pump` (`SP-001`) dan klik **Reservasi Stok Gudang (Tanpa PO)**.

---

## Akun Demo & Reset Sandbox

### Mode Demo Terisolasi (Direkomendasikan)
Klik **Coba Demo** langsung dari halaman login. Sistem membuat sesi sandbox terisolasi (`mm_demo_session`) yang tidak menyentuh data operasional maupun sesi pengunjung lain. Gunakan tombol **Reset Demo** pada banner atas (kuota maks. 10 reset/sesi) atau **Keluar Demo** untuk membersihkan seluruh data sesi.

### Akun Login (Deployment GTNIC)
Kata sandi tidak disimpan di repositori. Juri cukup memakai **Coba Demo**, yang dapat berganti peran Teknisi, Supervisor, dan Procurement tanpa akun. Bila login sungguhan diperlukan, tim memberikan akun khusus juri berperan **Teknisi** secara pribadi. Lihat [Akun dan penugasan tim](docs/TEAM_ACCOUNTS.md#akun-untuk-juri).

---

## Aset 3D, Batas ML & Hasil Pengujian Terverifikasi

- **Sumber & lisensi aset 3D:** `frontend/public/models/hydraulic-unit.glb` dibuat secara prosedural oleh skrip internal proyek [build_hydraulic_model.py](frontend/scripts/build_hydraulic_model.py) (tanpa aset pihak ketiga eksternal, tanpa tekstur gambar/blob). Sub-modul *exploded view* (`pump`, `valve`, `cooler`, `accumulator`) dirender secara prosedural dengan Three.js sebagai **visualisasi representatif**, bukan model CAD internal detail.
- **Batas kemampuan ML:** lihat [docs/ML_RELIABILITY.md](docs/ML_RELIABILITY.md) dan skrip evaluasi kalibrasi [ml/evaluate_calibration.py](ml/evaluate_calibration.py). Split kronologis dataset UCI menunjukkan penurunan akurasi tajam pada `valve` (34,78%) dan `accumulator` (27,72%); model belum divalidasi pada mesin pabrik nyata.
- **Referensi API v1 & v2:** lihat [docs/API.md](docs/API.md).
- **Hasil pengujian terverifikasi (branch `farras`, 8 Desember 2026):**
  - **Backend (`npm.cmd test -- --testPathIgnorePatterns=e2e.spec.ts` pada PGlite):** **19/19 suite, 116/116 tes lulus** (mencakup 109 tes regresi v1 + `v2-procurement.spec.ts` dan `v2-demo-isolation.spec.ts`).
  - **Backend build:** `npm.cmd run build` (`nest build`) dan `npm.cmd run build:vercel` (bundle esbuild serverless) **berhasil tanpa error**.
  - **Frontend (`npm.cmd test`):** **32/32 file tes, 85/85 tes lulus** (mencakup 82 tes regresi v1 + `v2-components-3d.test.tsx`, `v2-procurement-ui.test.tsx`, `v2-demo-mode.test.tsx`, serta `scene-asset-security.test.tsx`).
  - **Frontend build:** `npm.cmd run build` (`tsc --noEmit && vite build`) **berhasil tanpa error**.
  - **Belum dijalankan pada lingkungan ini:** `backend/test/e2e.spec.ts` (membutuhkan proses layanan ML aktif di port 8100), `pytest` pada `ml/` (venv Python belum dibuat di checkout lokal ini), dan pengiriman live Telegram/Gemini (diuji dengan mock).

---

## License & Acknowledgments

- Dataset acuan ML: Helwig, N., Pignanelli, E., & Schütze, A. (2015), *Condition monitoring of hydraulic systems*, UCI Machine Learning Repository, DOI [10.24432/C5CW21](https://doi.org/10.24432/C5CW21).
- Lisensi kode proyek mengikuti ketentuan repositori ManualMechanic (belum ditetapkan lisensi OSI eksplisit di root repositori).

Panduan kontribusi, CI/CD, proteksi branch, dan Docker tim tersedia di [Workflow tim](docs/TEAM_WORKFLOW.md).
