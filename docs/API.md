# Referensi API — ManualMechanic

Tanggal acuan: 8 November 2026. Referensi berdasarkan controller dan DTO backend, termasuk lampiran gambar pada chat. Kode controller/DTO menjadi kontrak utama.

## Konvensi

Base URL pengembangan: `http://localhost:8000/api`. Frontend mengakses `/api` melalui proxy pada origin web yang sama.

- Body mutasi berupa JSON dengan `Content-Type: application/json`.
- Pada mode autentikasi, kirim cookie sesi dan header `x-mm-client: web` untuk mutasi, termasuk login.
- `Origin`, bila dikirim, harus termasuk daftar `FRONTEND_ORIGIN`.
- `credentials: 'include'` diperlukan pada pemanggilan browser dengan cookie.
- Role berasal dari akun backend. Header `x-role` hanya untuk simulasi peran pada mode demo tanpa login; tidak dapat menaikkan izin akun yang login.
- Timestamp sensor/kasus umumnya epoch detik, sedangkan waktu status layanan memakai epoch milidetik. Ikuti tipe respons masing-masing.
- Endpoint POST umumnya memakai default NestJS HTTP 201, kecuali perilaku handler mengubahnya. Klien sebaiknya menerima seluruh status sukses 2xx.
- Field ekstra ditolak pada DTO yang memakai whitelist ketat. Jangan mengirim `approved` dari klien ke `/diagnose`.

## Sesi dan profil

| Metode | Path | Body / fungsi | Akses |
| --- | --- | --- | --- |
| GET | `/auth/session` | `{enabled, user, expiresAt?, absoluteExpiresAt?}` | Publik; user dapat null; deadline epoch milidetik |
| POST | `/auth/login` | `{username, password}`; menetapkan cookie | Publik dengan proteksi mutasi |
| POST | `/auth/refresh` | Refresh lewat cookie; rotasi token | Publik dengan proteksi mutasi |
| POST | `/auth/logout` | Mencabut sesi, menghapus cookie | Publik dengan proteksi mutasi |
| POST | `/auth/activity` | Memperbarui deadline idle; mengembalikan `{expiresAt, absoluteExpiresAt}` | JWT dan sesi aktif; proteksi mutasi; limiter refresh |
| GET | `/profile` | Profil akun | Akun login |
| POST | `/profile` | `{name, email, username}` | Akun login |
| POST | `/profile/password` | `{currentPassword, newPassword}` | Akun login; password baru 12–256 karakter |
| POST | `/profile/delete` | `{currentPassword}` | Akun login; supervisor terakhir dilindungi |
| GET | `/inbox` | Notifikasi, unread, approvalCount, approvals | Akun login |
| POST | `/inbox/read` | `{through: number}` | Akun login; penanda dibaca per akun |

Nama profil 1–100 karakter, email valid maksimal 254 karakter, username 3–100 karakter dengan huruf/angka/`_`/`.`/`-`. Endpoint profil/inbox tetap membutuhkan identitas akun meskipun instalasi menggunakan mode demo tanpa login.

Sesi idle maksimal 30 menit dan absolut maksimal delapan jam dari login. `GET /auth/session` serta `POST /auth/refresh` tidak memperpanjang deadline. Aktivitas hanya diterima untuk sesi yang belum kedaluwarsa dan tidak pernah melewati batas absolut; sesi idle/absolut yang sudah lewat menghasilkan 401 dan tidak dapat dipulihkan oleh heartbeat atau refresh. Cookie login dan hasil refresh adalah cookie sesi browser tanpa Max-Age/Expires. Deploy kebijakan baru memerlukan login ulang untuk sesi lama yang masih memakai deadline tujuh hari.

## Monitoring dan diagnosis

| Metode | Path | Fungsi | Akses normal |
| --- | --- | --- | --- |
| GET | `/health` | `{ok, db, time}` | Publik |
| GET | `/overview` | Unit, status, jumlah WO, kasus, metadata ML/konfigurasi | Teknisi/supervisor |
| GET | `/ml/meta` | Metadata melalui backend ke ML | Teknisi/supervisor |
| GET | `/pumps/:id/readings?limit=60` | Pembacaan, metadata sensor, nominal, status, komponen | Teknisi/supervisor |
| GET | `/services` | Status database, ML, dan hasil uji LLM | Teknisi/supervisor |
| GET | `/membership` | Paket aktif, pemakaian, dan daftar paket; belum membatasi apa pun, lihat [membership](MEMBERSHIP.md) | Owner/supervisor, bukan sesi demo |
| POST | `/services/llm/check` | Mengirim probe Gemini; memakai kuota | Teknisi/supervisor |
| POST | `/diagnose` | Diagnosis satu unit. `danger_now` wajib: `ada`, `tidak_ada`, atau `belum_yakin`; tanpa itu ditolak 400. Selain `tidak_ada`, laporan bahaya dicatat dan AI tidak dipanggil | Teknisi/supervisor |
| POST | `/review-requests` | `{pump_id, question?}`: meminta tinjauan supervisor untuk satu unit | Teknisi/supervisor |
| POST | `/chat` | Percakapan dan tool calling | Teknisi/supervisor |
| POST | `/triage` | Ranking dan pemrosesan unit prioritas | Teknisi/supervisor |

`/health` bukan pemeriksaan lengkap inferensi dan sesi. `readings.limit` dibatasi 2–240. Overview tidak membatasi jumlah unit menjadi enam.

Contoh bentuk satu unit pada overview, **data ilustratif**:

```json
{
  "id": "Pump-05",
  "name": "HPU Press Line 3",
  "location": "Produksi, Line 3",
  "model": "HPU-75",
  "criticality": "tinggi",
  "status": { "state": "tidak ada data" },
  "open_work_orders": 0,
  "open_case": null
}
```

Status yang didukung: `normal`, `waspada`, `kritis`, `sensor`, `ml_error`, `tidak ada data`. Field status opsional antara lain `label`, `confidence`, `components`, `flags`, `probs`, dan `error`.

Contoh request diagnosis:

```json
{
  "pump_id": "Pump-05",
  "complaint": "Tekanan sulit naik dan waktu siklus memanjang.",
  "use_llm": false
}
```

`pump_id` 1–80 karakter, `complaint` maksimal 4000, `use_llm` boolean. Respons berupa kasus yang dibuat/dilanjutkan oleh agent; jangan mengasumsikan hasil selalu work order otomatis.

Contoh request chat:

```json
{
  "message": "Periksa kondisi Pump-05.",
  "case_id": null,
  "use_llm": false,
  "history": []
}
```

Pesan 1–8000 karakter. Maksimal delapan entri history, masing-masing `{from: 'user' | 'agent', text}` dengan teks 1–1500 karakter. Respons chat memuat jawaban/kasus dan dapat menyertakan error LLM; tinjau isi respons, bukan hanya status HTTP.

Lampiran opsional memakai field `image` dengan `{mimeType, data}`. `mimeType` harus `image/jpeg`, `image/png`, atau `image/webp`; `data` adalah base64 murni tanpa awalan data URL. Ukuran setelah decoding maksimal 2 MiB, encoding harus kanonik, dan signature file harus sesuai MIME. `use_llm` harus `true` serta Gemini harus dikonfigurasi. Validasi signature tidak merupakan validasi menyeluruh terhadap seluruh struktur file gambar.

Body JSON `/api/chat` dibatasi 3 MiB; endpoint lain tetap 128 KiB. Jika hanya gambar yang dipilih, frontend mengisi pesan permintaan penjelasan secara otomatis. Gambar ada pada pesan saat ini; history API memuat teks saja. Isi gambar tidak disimpan dalam state kasus oleh alur ini. Gagal membaca gambar lewat LLM menghasilkan error dan tidak dialihkan diam-diam ke diagnosis teks.

`case_id` diteruskan ke LLM dan mempertahankan unit serta jejak percakapan. ID unit lain yang disebut eksplisit memindahkan konteks; permintaan beberapa unit sekaligus meminta pengguna memilih satu. Kasus pending atau pekerjaan aktif dipakai kembali. Rencana persetujuan LLM berasal dari analisis/manual backend dan disimpan sesuai kontrak approve. Pertanyaan informasi dan foto lanjutan pada kasus yang dikunci dijawab lewat tool baca saja; keputusan, rencana, dan status kasus tidak ditimpa. Pertanyaan stok juga tidak dianggap sebagai jawaban klarifikasi. Lihat [validasi agent](AGENT_VALIDATION_2026-11-08.md).

## Kasus dan work order

| Metode | Path | Body / fungsi |
| --- | --- | --- |
| GET | `/cases` | Maksimal 40 kasus terbaru |
| GET | `/cases/:id` | Detail kasus, jejak, dan state terkait |
| GET | `/cases/:id/context` | Maksimal 10 kasus terkait, 50 work order aktif, 10 pekerjaan selesai/dibatalkan, dan pratinjau berbasis stok saat diminta; bukan reservasi stok atau teknisi |
| GET | `/cases/:id/explanation` | Alasan model (SHAP) untuk satu penilaian; `?version=` memilih penilaian, tanpa itu yang terakhir. Hanya dibaca. `availability`: `available`, `normal`, atau `unavailable` dengan kode `reason`. Lihat [EXPLAINABLE_AI.md](EXPLAINABLE_AI.md) |
| POST | `/cases/:id/answer` | `{text}`; 1–4000 karakter |
| POST | `/cases/:id/approve` | `{version, danger_now}`: nomor penilaian yang tampil (`approval.version` dari `GET /cases/:id`) dan jawaban atas "Ada bahaya sekarang?"; supervisor saja. `version` tanpa `danger_now` ditolak 400. Jawaban `ada` atau `belum_yakin` mencatat laporan bahaya dan tidak menyetujui apa pun. Kondisi mesin dinilai ulang sebelum apa pun dijalankan. Tanpa versi, dengan versi lain, atau bila kondisi berubah, kasus tetap menunggu dan jawabannya memuat `hold`, `message`, serta `approval` terbaru |
| POST | `/cases/:id/reject` | `{note}` maksimal 2000 karakter; supervisor saja; alasan tidak boleh kosong bila kasus pernah berisiko tinggi |
| GET | `/work-orders` | Maksimal 60 pekerjaan terbaru |
| POST | `/work-orders/:id/complete` | `{root_cause, action, duration_min?, post_check_result?}`. Untuk tiket inspeksi laporan bahaya, `post_check_result` wajib. Jawaban `pending_review: true` berarti hasilnya tercatat dan masih menunggu supervisor atau owner lain |
| GET | `/work-orders/:id/assignment` | Supervisor: kebutuhan keahlian/senior, penugasan saat ini, kandidat dan alasan tidak memenuhi syarat |
| POST | `/work-orders/:id/assign` | Supervisor: `{technician_id: string atau null, expected_technician_id: string atau null}`; `null` memilih otomatis atau mempertahankan penugasan saat ini |
| GET | `/records/cases` | Daftar berpaginasi, keputusan tertunda diutamakan, dengan hitungan filter berdasarkan pencarian saat ini |
| GET | `/records/work-orders` | Daftar berpaginasi + pilihan teknisi/unit |
| GET | `/technicians` | Daftar teknisi |
| GET | `/purchase-requests` | Maksimal 40 pengajuan pembelian terbaru |

`expected_technician_id` wajib dikirim sesuai snapshot form, termasuk `null` untuk pekerjaan tanpa penanggung jawab. Penugasan yang sudah berubah, pekerjaan ditutup, atau teknisi tidak memenuhi syarat menghasilkan HTTP 409 dengan `detail` yang dapat ditampilkan. Backend memeriksa ulang ketersediaan dan pekerjaan aktif dalam transaksi; kegagalan penggantian tidak melepas teknisi sebelumnya. `/records/work-orders` menyertakan `assignment_reason` untuk pekerjaan aktif yang belum ditugaskan. Penugasan manual dicatat pada `agent_logs` dengan langkah `manual_assignment`, termasuk akun supervisor dan ID pekerjaan.

`GET /records/work-orders?technician=unassigned&status=group:active` menyaring pekerjaan tanpa penanggung jawab dengan status selain selesai/dibatalkan. Halaman Tugas saya menggabungkan query ini dengan kasus `group:keputusan` dan `group:eskalasi`, masing-masing lima entri. Endpoint daftar tetap mengikuti izin baca tim yang sudah ada; mutasi penugasan dan keputusan memerlukan supervisor.

Respons `POST /chat` dapat menambah `action_summary` ketika jawaban memiliki kasus terkait: `{case_id, status, checked_at, order_count, orders}`. Data dibaca dari database berdasarkan ID kasus tepat; setiap order menyertakan status, nama teknisi, jadwal, dan maksimal sepuluh pengajuan part. Maksimal sepuluh order terbaru dikirim, total tersedia pada `order_count`. Ini snapshot hasil tersimpan, bukan daftar tindakan baru per pesan. Tanpa kasus tidak ada ringkasan. Jika query ringkasan gagal setelah chat berhasil, `action_summary_error` dikirim bersama jawaban sukses agar klien tidak mencoba ulang tindakan yang sudah terjadi.

Penyelesaian WO memerlukan `root_cause` dan `action` yang tidak kosong, masing-masing maksimal 2000 karakter; durasi opsional 0–100000 menit, default backend 60. Tidak ada endpoint umum untuk membuat WO manual melalui controller ini; pembuatan terjadi melalui alur tool agent.

Query `/records/*`: `page` default 1, `pageSize` default 20 (rentang API 5–50), `q`, `status`, `unit`; work order juga menggunakan `priority` dan `technician` (`unassigned` untuk belum ditugaskan).

```text
GET /api/records/work-orders?page=1&pageSize=20&unit=Pump-05&status=terjadwal
```

Respons dasar: `{items, total, page, pageSize}`. Respons WO menambah `technicians` dan `units`. UI memberi pilihan ukuran 10/20/50. Endpoint daftar lama yang terbatas tetap dipakai di beberapa panel ringkas; gunakan `/records/*` untuk menjelajah data lama.

## Inventaris dan notifikasi

| Metode | Path | Body / fungsi | Akses |
| --- | --- | --- | --- |
| GET | `/inventory` | Daftar part | Teknisi/supervisor |
| POST | `/inventory` | `{part_id, name, location, stock, min_stock}` | Supervisor |
| POST | `/inventory/:id/stock` | `{operationId, delta, expectedStock, reason}` | Supervisor |
| GET | `/inventory/:id/movements` | Riwayat mutasi part | Teknisi/supervisor |
| GET | `/notifications` | Maksimal 40 notifikasi terbaru | Teknisi/supervisor |

`operationId` berupa UUID. `delta` bilangan bulat, `expectedStock` bilangan bulat nonnegatif, dan alasan 5–500 karakter. Backend memeriksa saldo, duplikasi operasi, dan konflik. Notifikasi dapat memuat catatan simulasi atau pengiriman, bukan jaminan pesan diterima pihak luar.

## Agent otomatis dan simulator

Semua endpoint berikut memerlukan supervisor. Endpoint `/scenario/*` juga memerlukan `SCENARIO_CONTROLS_ENABLED=true`.

| Metode | Path | Body / fungsi |
| --- | --- | --- |
| POST | `/auto` | `{enabled: boolean}` |
| POST | `/scenario/start` | Memulai skenario Pump-02/03 |
| POST | `/scenario/fault` | `{pump_id, fault, rate?, severity?}` |
| POST | `/scenario/dropout` | `{pump_id, sensor}`; null menghapus dropout |
| POST | `/scenario/reset` | Reset state simulasi; tidak menghapus kasus/WO |
| POST | `/scenario/tick` | Menjalankan satu tick monitor |

`fault`: `pump`, `valve`, `cooler`, atau `accumulator`. `rate` dan `severity` 0–1. Kontrol ini memodifikasi data demo; bukan perintah ke perangkat fisik.

Pendaftaran `Pump-05`/`Pump-06` dilakukan melalui `npm.cmd run demo:add-pumps`, bukan endpoint HTTP. Tidak ada CRUD mesin publik saat ini.

## API ML terpisah

Base URL lokal `http://localhost:8100`, tanpa prefix `/api`.

| Metode | Path | Fungsi |
| --- | --- | --- |
| GET | `/health` | Memuat/menguji model, menghasilkan ok dan source |
| GET | `/meta` | Source, trained_at, seluruh nama fitur, dan metrik |
| POST | `/predict` | `{features: Record<string, number>}` |

Jika `ML_API_KEY` diisi, `/meta` dan `/predict` memerlukan `x-api-key`. Jangan meletakkan key ini di frontend. Sumber fitur dan urutannya ditentukan model; gunakan seluruh daftar dari `/meta`.

Respons inferensi memuat `anomaly: {score, threshold, is_anomaly}`, `components` per komponen, serta `source`. Setiap komponen memuat `level`, `severity`, `confidence`, `probs`, dan `p_degraded`. Backend mengubahnya menjadi ranking hipotesis serta status monitoring.

## Error dan batas akses

| Status | Makna umum |
| --- | --- |
| 400 | Input/alur tidak valid, field ekstra, status kasus tidak cocok |
| 401 | Tidak login/sesi berakhir; API key ML tidak cocok |
| 403 | Role/origin/header klien/izin simulator tidak sesuai |
| 404 | Resource tidak ditemukan |
| 409 | Konflik operasi/data sesuai handler |
| 415 | Format body tidak diterima |
| 422 | Fitur ML kurang/tidak valid |
| 429 | Batas request; periksa `Retry-After` |
| 503 | Model/dependency/store belum siap |

Respons dapat memakai `detail` atau `message`. Tidak semua kegagalan domain dipetakan ke status yang sama; beberapa alur agent mengembalikan informasi kegagalan pada payload. Catat `X-Request-Id` jika tersedia, tanpa membagikan cookie atau secret. Jangan mengulang mutasi berulang kali tanpa memeriksa apakah tindakan sebelumnya sudah tercatat.


---

## Endpoint ManualMechanic v2 (Components, Procurement, PDF, Audit & Demo Sandbox)

Semua mutasi menggunakan metode `POST` dan wajib menyertakan header `x-mm-client: web` (sesuai kebijakan keamanan HTTP backend).

| Method & Path | Akses | Fungsi |
| --- | --- | --- |
| `GET /api/components?pump_id=Pump-03` | Auth / Demo | Daftar 4 komponen stabil (`pump`, `valve`, `cooler`, `accumulator`) beserta status terpisah & kebaruan data |
| `GET /api/components/:id` | Auth / Demo | Detail lengkap komponen (part terpasang, bukti sensor, sitasi manual RAG, riwayat, stok, kompatibilitas) |
| `GET /api/verifications` | Auth / Demo | Daftar catatan pemeriksaan & verifikasi teknis sesi aktif |
| `POST /api/verifications` | Auth / Demo | Mencatat hasil inspeksi teknisi; menolak part tidak kompatibel/belum terverifikasi |
| `GET /api/procurement/inventory-check?part=SP-002&qty=1` | Auth / Demo | Cek stok fisik, reservasi, tersedia, dan dalam pesanan (`on_order_qty`) |
| `POST /api/procurement/reservations` | Auth / Demo | Reservasi stok gudang untuk menyelesaikan kasus tanpa menerbitkan PO |
| `GET /api/procurement/catalog?spare_part_id=SP-002&qty=1` | Auth / Demo | Cari penawaran aktif pada katalog supplier demo untuk part terverifikasi |
| `POST /api/procurement/compare` | Auth / Demo | Perbandingan opsi pengadaan deterministik (BigInt IDR + asumsi downtime opsional) |
| `GET /api/procurement/purchase-orders` | Auth / Demo | Daftar PO terisolasi sesuai sesi |
| `GET /api/procurement/purchase-orders/:id` | Auth / Demo | Detail PO beserta baris item, riwayat approval, Goods Receipt, notifikasi, dan audit trail |
| `POST /api/procurement/purchase-orders` | Auth / Demo | Membuat draf PO (`DRAFT`) setelah part terverifikasi & penawaran masih berlaku (idempoten) |
| `POST /api/procurement/purchase-orders/:id/update` | Auth / Demo | Mengubah draf PO; menaikkan `version`, memperbarui `snapshot_hash`, dan membatalkan approval lama |
| `POST /api/procurement/purchase-orders/:id/submit` | Auth / Demo | Mengajukan draf `DRAFT → PENDING_APPROVAL` |
| `POST /api/procurement/purchase-orders/:id/approve` | Supervisor / Owner | Menyetujui PO terikat pada `version` dan `snapshot_hash` |
| `POST /api/procurement/purchase-orders/:id/reject` | Supervisor / Owner | Menolak PO (alasan wajib diisi) |
| `POST /api/procurement/purchase-orders/:id/cancel` | Auth / Demo | Membatalkan PO yang belum `DISPATCHED` |
| `POST /api/procurement/purchase-orders/:id/dispatch` | Supervisor / Owner | Mengirim PO (`APPROVED → DISPATCHED`, idempoten, tidak menambah stok, kirim notifikasi demo) |
| `POST /api/procurement/purchase-orders/:id/retry-notification` | Supervisor / Owner | Mencoba ulang pengiriman Telegram yang gagal tanpa menggandakan PO |
| `POST /api/procurement/purchase-orders/:id/receipts` | Auth / Demo | Mencatat Goods Receipt pada PO `DISPATCHED` (idempoten, mencegah double-count, menambah stok) |
| `GET /api/procurement/purchase-orders/:id/pdf` | Auth / Demo | Unduh PDF Purchase Order dari snapshot tersimpan (berlabel DEMO jika simulasi) |
| `GET /api/work-orders/:id/pdf` | Auth / Demo | Unduh PDF Work Order |
| `GET /api/audit-events` | Auth / Demo | Jejak audit terstruktur per entitas dan sesi |
| `POST /api/case-history/:id/verify` | Supervisor / Owner (juga peran supervisor di Demo) | Verifikasi catatan penyelesaian agar masuk ke indeks RAG (bukan retraining ML). Catatan lama yang disahkan oleh selain supervisor/owner tetap tersimpan, tetapi tidak dipakai sebagai bukti sampai disahkan ulang lewat endpoint ini |
| `POST /api/demo/sessions` | Publik | Mulai sesi demo terisolasi (`mm_demo_session` HttpOnly cookie) |
| `GET /api/demo/sessions/current` | Publik | Info sesi demo aktif |
| `POST /api/demo/sessions/role` | Demo | Ganti peran sandbox (`teknisi` / `supervisor` / `procurement`) khusus dalam sesi demo |
| `POST /api/demo/sessions/reset` | Demo | Reset data sesi demo (dibatasi kuota reset) |
| `POST /api/demo/sessions/exit` | Demo | Hapus sesi demo dan bersihkan cookie |
