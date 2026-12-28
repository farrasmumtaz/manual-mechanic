# Catatan untuk backend

Ditulis 17 Desember 2026, dari pemeriksaan UI/UX di branch `yafi` (commit `7dbfa4e`).

Isinya hal-hal yang terlihat salah di layar, tetapi penyebabnya ada di backend. Tidak ada file backend yang diubah. Nomor baris mengikuti commit di atas.

## Ringkasan

| No | Masalah | Prioritas |
|---|---|---|
| 13 | Di server online semua mesin "Data kedaluwarsa", tidak ada data sensor live | Tinggi, sementara diperbaiki dengan `SIM_ON_READ` |
| 11 | Lima tes `phase-i1` gagal setelah `main` digabung ke `yafi` | Tinggi, menahan merge ke `main` |
| 1 | Bukti LOTO hanya tersimpan di browser teknisi | Tinggi, menyangkut keselamatan |
| 2 | Mesin kritis tidak dibuatkan masalah saat pemantauan otomatis mati | Tinggi |
| 3 | Notifikasi selalu ditujukan ke "Dewi Anggraini" | Tinggi |
| 4 | Permintaan pembelian otomatis tidak pernah berubah status | Sedang |
| 5 | Demo: Pump-03 "Mendesak" di satu layar, "Normal" di layar lain | Sedang |
| 10 | Bertanya "prioritas" ke asisten langsung membuat masalah baru | Sedang |
| 6 | Permintaan pembelian menyimpan ID, bukan nama suku cadang | Rendah |
| 7 | Demo: tombol periksa mesin selalu ditolak | Rendah, perlu keputusan |
| 8 | Proses analisis tidak mengirim kemajuan | Opsional |
| 9 | Kata sandi yang lupa tidak bisa diganti siapa pun | Sedang |
| 12 | Pencarian Basis pengetahuan ditolak di mode demo | Rendah |

## 1. Bukti LOTO hanya tersimpan di browser teknisi

**Yang terjadi.** Teknisi menekan "LOTO sudah terpasang" di halaman pekerjaan. Catatannya hanya masuk ke `localStorage` HP itu (`frontend/src/components/TechnicianTasks.tsx`, kunci `mm_steps:<id perintah kerja>`), lalu dihapus setelah laporan dikirim. Supervisor tidak bisa melihat siapa yang memasang LOTO dan kapan. Kalau teknisi ganti HP, langkahnya kembali ke awal.

**Yang dibutuhkan.**
- Simpan langkah yang sudah selesai per perintah kerja: langkah, siapa, kapan.
- Endpoint untuk mencatat satu langkah, misalnya `POST /api/work-orders/:id/steps`.
- Sertakan langkah itu di respons perintah kerja supaya supervisor bisa membacanya.
- Putuskan bersama: apakah `complete` harus ditolak bila LOTO belum tercatat? Sekarang perintah kerja bisa ditutup tanpa melewati langkah LOTO.

## 2. Mesin kritis tidak dibuatkan masalah saat pemantauan otomatis mati

**Yang terjadi.** Di ruang kendali ada mesin berstatus Kritis, tetapi daftar masalahnya kosong.

**Penyebab.** Agent hanya dipicu dari `tick()` di `backend/src/monitor/monitor.service.ts`, dan `tick()` berhenti lebih awal bila `status.auto.enabled` bernilai false. Timer untuk `tick()` juga hanya dipasang bila `SIM_ENABLED` aktif.

**Sementara ini.** Frontend menampilkan mesin kritis yang belum punya masalah sebagai tugas supervisor.

**Yang dibutuhkan.** Tetap catat mesin yang masuk status kritis walaupun tindakan otomatis dimatikan. Misalnya buat masalah berstatus `menunggu_persetujuan` tanpa menjalankan tindakan apa pun.

## 3. Notifikasi selalu ditujukan ke "Dewi Anggraini"

**Sudah diperbaiki:** penerimanya sekarang peran `supervisor`, dan semua kasus yang menunggu persetujuan mengirim satu notifikasi, termasuk dari chat LLM. Sesi demo menampilkannya sebagai pratinjau email tanpa mengirim apa pun.

**Yang terjadi.** Nama penerima ditulis langsung di kode, jadi akun supervisor yang sebenarnya tidak pernah disebut.

**Lokasi.** `backend/src/agent/agent.service.ts` baris 87 dan 176.

**Yang dibutuhkan.** Ambil penerima dari akun aktif dengan peran supervisor atau owner. Kalau belum ada, simpan peran (`supervisor`) sebagai penerima, bukan nama orang.

## 4. Permintaan pembelian otomatis tidak pernah berubah status

**Yang terjadi.** Saat stok kosong, agent membuat permintaan pembelian berstatus `menunggu persetujuan`. Di kode backend hanya ada perintah membuat data itu, tidak ada yang mengubah statusnya. Akibatnya permintaan tampil "menunggu persetujuan" selamanya, padahal tidak ada yang bisa menyetujuinya.

**Lokasi.** `backend/src/tools/tools.service.ts` baris 306.

**Yang dibutuhkan.** Pilih salah satu:
- hubungkan permintaan ini ke pembelian (PO) yang dibuat kemudian dan ikuti statusnya, atau
- hentikan tabel terpisah ini dan langsung buat draf PO.

Statusnya sebaiknya memakai nilai tetap (enum), bukan kalimat bebas.

## 5. Demo: Pump-03 "Mendesak" di satu layar, "Normal" di layar lain

**Yang terjadi.** Di mode demo, Tugas saya menampilkan Pump-03 sebagai mendesak. Di ruang kendali, mesin yang sama berstatus Normal.

**Penyebab.** Masalah demo dibuat di `backend/src/procurement/demo-session.service.ts` (`seedScenario`, risiko `tinggi`), sedangkan `GET /api/overview` memakai status simulator yang dipakai bersama. Keduanya tidak saling tahu.

**Yang dibutuhkan.** Untuk sesi demo, sesuaikan status Pump-03 di `overview` dengan skenario demonya. Masalah demo juga memakai status `dipantau`, sehingga tidak ikut dihitung sebagai masalah terbuka (`open_case` kosong). Ini sebaiknya dibetulkan bersamaan.

## 6. Permintaan pembelian menyimpan ID, bukan nama suku cadang

**Yang terjadi.** Kolom `part_name` berisi ID seperti `SP-002`.

**Lokasi.** `backend/src/tools/tools.service.ts` baris 306, `part_name: inventory.part_id`. Pengecekan duplikat di baris 303 memakai nilai yang sama, jadi ubah keduanya bersamaan.

**Sementara ini.** Frontend mencari namanya sendiri dari daftar stok.

**Yang dibutuhkan.** Simpan `part_id` dan `part_name` terpisah.

## 7. Demo: tombol periksa mesin selalu ditolak

**Yang terjadi.** Di demo, `POST /api/diagnose` dijawab "Sesi demo hanya dapat mengubah data sandbox demo, bukan data operasional." `GET /api/technicians` juga ditolak.

**Penyebab.** Disengaja, lewat `DEMO_WRITE_PREFIXES` dan `DEMO_BLOCKED_PREFIXES` di `backend/src/auth/auth.guard.ts`. Ini bukan bug.

**Sementara ini.** Frontend mematikan tombolnya di demo dan menjelaskan alasannya.

**Keputusan yang dibutuhkan.** Pemeriksaan mesin adalah fitur utama aplikasi, tetapi tidak bisa dicoba di demo. Apakah mau dibuat versi demo yang hasilnya disimpan dengan `demo_session_id`?

## 8. Proses analisis tidak mengirim kemajuan (opsional)

Analisis bisa berjalan belasan detik dan frontend tidak tahu sedang sampai mana. Sekarang frontend hanya menampilkan lama waktu berjalan. Kalau backend bisa mengirim tahapnya (misalnya lewat SSE), tahap yang sebenarnya bisa ditampilkan.

## 9. Kata sandi yang lupa tidak bisa diganti siapa pun

**Yang terjadi.** Satu-satunya cara mengganti kata sandi adalah `POST password` di `backend/src/auth/profile.controller.ts`, dan itu butuh kata sandi lama. Owner dan supervisor juga tidak punya endpoint untuk mengganti kata sandi anggota tim.

**Yang dibutuhkan.** Endpoint di `technicians.controller.ts` supaya owner atau supervisor bisa memberi kata sandi baru, lalu semua sesi lama akun itu dikeluarkan. Setelah ada, frontend tinggal menambah tombolnya di Kelola tim.

## 10. Bertanya "prioritas" ke asisten langsung membuat masalah baru

**Yang terjadi.** Pesan yang mengandung kata "prioritas", "urutan", atau "semua unit" terlihat seperti pertanyaan biasa, tetapi menjalankan `triage()`. Fungsi itu memanggil `diagnose` untuk setiap mesin yang tidak normal, jadi masalah baru langsung tercatat.

**Lokasi.** `chatPolicy` di `backend/src/agent/agent.service.ts`, pemeriksaan kata `['prioritas', 'triage', 'semua unit', 'semua pompa', 'urutan']`.

**Sementara ini.** Frontend tidak lagi menyediakan tombol dengan kalimat itu.

**Yang dibutuhkan.** Jawab dengan peringkat dari status yang sudah ada, tanpa memanggil `diagnose`.

## 11. Lima tes `phase-i1-functional-integration.spec.ts` gagal setelah `main` digabung ke `yafi`

**Sudah diperbaiki** di commit `debeb10`. Semua 299 tes backend lolos.

**Yang terjadi.** Tes 1, 2, 3, 4, dan 7 memakai pembacaan sensor dengan `ts: 100` (tahun 1970). Commit `7a6b1f7` di `yafi` menunda diagnosis bila data lebih tua dari `DATA_STALE_SECONDS` (10 menit), jadi statusnya `gagal`. Tes lain di backend lolos (294 dari 299).

**Yang dibutuhkan.** Dua perubahan di data tiruan tes itu:
- Ganti `ts: 100` dengan waktu sekarang, misalnya `ts: Date.now() / 1000`.
- Tambahkan `sensors: {}` di `sim.profiles`, karena `check_sensor_validity` sekarang juga membaca batas fisik sensor dari sana.

Dua perubahan ini belum dicoba.

## 12. Pencarian Basis pengetahuan ditolak di mode demo

`POST /api/knowledge/search` dan `POST /api/knowledge/ask` hanya membaca data, tapi `assertDemoRequestAllowed` di `backend/src/auth/auth.guard.ts` menolaknya karena tidak ada di `DEMO_WRITE_PREFIXES`. Untuk sementara frontend mematikan pencarian di mode demo.

**Saran:** izinkan dua alamat itu untuk sesi demo. Setelah itu, hapus `demo={!!demoSession}` pada `KnowledgeBase` di `frontend/src/App.tsx`.

## 13. Di server online semua mesin "Data kedaluwarsa", tidak ada data sensor live

Ditambahkan 20 Desember 2026, dari commit `6193938`.

**Yang terjadi.** Di situs yang sudah online, Pump-01 sampai Pump-06 semuanya berlabel "Data kedaluwarsa". Status mesin, diagnosis otomatis, dan peta fasilitas jadi tidak berguna karena tidak ada data baru.

**Penyebab.**
- `staleReading()` di `backend/src/domain.ts` menganggap data kedaluwarsa bila bacaan terakhir lebih tua dari `DATA_STALE_SECONDS` (bawaan 600 detik).
- Satu-satunya kode yang menulis ke tabel `sensor_readings` adalah simulator (`backend/src/sim/sim.service.ts`, baris 91 untuk detak biasa dan baris 150 untuk pemulihan setelah perintah kerja ditutup). Tidak ada endpoint untuk menerima data dari sensor sungguhan.
- `backend/vercel.json` mengisi `"SIM_ENABLED": "false"`. Simulator perlu proses yang terus jalan dan berdetak tiap `TICK_SECONDS`, sedangkan fungsi Vercel hanya hidup saat ada request. Jadi tidak ada bacaan baru yang masuk.
- `/api/health` di `manualmechanic-api.vercel.app` sehat dan database terhubung. Masalahnya hanya tidak ada yang mengisi data.

**Yang dibutuhkan.** Pilih salah satu, atau keduanya:
1. Untuk produksi: endpoint penerima data, misalnya `POST /api/readings` berisi `pump_id`, `ts`, `features`, dilindungi API key khusus perangkat. Data diisi gateway atau perangkat di pabrik. Validasi `features` sama dengan yang dipakai `check_sensor_validity`.
2. Untuk demo online: endpoint detak, misalnya `POST /api/sim/tick` (dilindungi secret), yang menjalankan satu langkah simulator untuk semua pompa. Panggil secara terjadwal, misalnya lewat GitHub Actions `schedule` tiap 5 menit, supaya data tidak pernah lebih tua dari 10 menit. Cron Vercel paket Hobby hanya sekali sehari, jadi tidak cukup. Cara lain: jalankan backend di host yang selalu menyala dengan `SIM_ENABLED=true` (blueprint `render.yaml` sudah ada, tapi paket gratis Render tidur kalau tidak dipakai).

**Jangan** menaikkan `DATA_STALE_SECONDS` untuk menyembunyikan label ini. Itu membuat data lama terlihat seperti kondisi terkini.

**Dari sisi frontend.** Belum ada perubahan. Setelah ada sumber data, label akan hilang dengan sendirinya.

**Perbaikan sementara (20 Desember 2026, dikerjakan di branch `yafi` atas permintaan Yafi).** Pengaturan baru `SIM_ON_READ`:
- `SimService.topUp()` di `backend/src/sim/sim.service.ts`. Bila `SIM_ON_READ=true` dan `SIM_ENABLED=false`, setiap kali `recent()` membaca data, pompa `is_demo` yang bacaan terakhirnya lebih dari 30 detik lalu diisi sampai 40 bacaan sehat (cukup untuk jendela model `CONFIG.WINDOW`), berjarak `TICK_SECONDS`, berakhir di waktu sekarang. Pompa yang bukan `is_demo` tidak pernah disentuh.
- Paling sering sekali tiap 30 detik per instance. Kunci advisory `157002` mencegah dua instance mengisi bersamaan. Bila gagal, hanya dicatat di log dan tidak menggagalkan request.
- Data lama dipangkas ke 240 bacaan per pompa demo, sama seperti simulator biasa (`prune()`).
- `backend/vercel.json` sekarang mengisi `"SIM_ON_READ": "true"`. `overview.simulator` bernilai true, jadi Ruang kendali menulis "Data sensornya dari simulasi".
- Tes: `backend/test/sim-on-read.spec.ts`.

**Perbaikan balapan (26 Desember 2026).** Sebelumnya pembaca kedua tidak menunggu pengisian yang sedang berjalan, jadi sebagian mesin (biasanya Pump-02 dan Pump-03) sempat tampil "Data lama" pada muat pertama.
- Semua pembaca di luar transaksi sekarang menunggu pengisian selesai, juga bila instance lain yang mengisi (paling lama 5 detik). Pembaca di dalam transaksi tidak menunggu, supaya tidak saling mengunci.
- Bila pengisian gagal, data lama tetap tampil sebagai data lama dan dicoba lagi setelah 5 detik.
- Waktu sensor yang lebih maju dari 60 detik atau bukan angka wajar tidak lagi dianggap segar (`staleReading()`). Batas 10 menit tidak berubah.
- Tes: `backend/test/sensor-freshness.spec.ts`. PGlite menjalankan transaksi satu per satu, jadi balapan antar koneksi hanya teruji penuh bila `SENSOR_TEST_DATABASE_URL` diisi PostgreSQL sementara yang sudah dimigrasi. Data sensor di database itu dihapus.

**Batasan.** Bacaan yang diisi selalu sehat, jadi mesin online akan tampil normal. Gangguan dari skenario simulator tidak tersimpan antar-request di serverless. Ini tetap simulasi, bukan pengganti endpoint data sensor sungguhan (pilihan 1 di atas).
