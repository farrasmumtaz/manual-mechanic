# Laporan akhir sprint Yafi, 24–26 Desember 2026

Peran: Frontend & product readiness.
Diperbarui 26 Desember 2026 siang, setelah daftar tugas dicocokkan lagi dengan [halaman Notion tim](https://app.notion.com/p/ManualMechanic-Team-Sprint-Jobdesk-24-26-Desember-2026-43fdf11a54848159a2a7e05aa40287e9).
Deadline laporan: Sabtu 26 Desember 2026, 23.59 WIB.

## Hasil akhir

Dari 12 butir tugas di Notion, 11 selesai dan 1 baru sebagian. Yang menahan status DONE tinggal satu dokumen yang belum dibaca (FE-01).

| ID | Prioritas | Tugas | Status | Yang masih kurang |
|---|---|---|---|---|
| FE-01 | P0 | Audit alur pengguna dan integrasi | PARTIAL, syarat minimal terpenuhi | `TEAM_WORKFLOW.md` belum dibaca. `AGENTS.md` memang belum ada, kata Farras pakai `TEAM_WORKFLOW.md` dulu |
| FE-02 | P0 | Perbaikan bug prioritas | DONE | Tidak ada |
| FE-03 | P0 | Alur demo dan serah terima | DONE | Tidak ada. Rekaman demo menyusul, bukan syarat Notion |
| FE-04 | P1 | Landing page dan kalkulator ROI | DONE | Tidak ada. Email formulir menyusul, bukan syarat Notion |

## Tabel tugas dari Notion

| ID | Butir tugas di Notion | Status | Bukti |
|---|---|---|---|
| FE-01 | Samakan branch dengan `main`, baca `AGENTS.md` dan `TEAM_WORKFLOW.md` | Sebagian | Branch sudah sama pada 24 Desember. `TEAM_WORKFLOW.md` belum dibaca, `AGENTS.md` belum ada di repo |
| FE-01 | Uji login, navigasi, dashboard, 3D, histori, perintah kerja, stok, pengadaan, persetujuan | Selesai | [Tabel_QA.md](Tabel_QA.md). Aksi yang mengubah data dicoba di mode demo, karena Notion melarang menulis ke data production |
| FE-01 | Uji tiap role, akses terlarang ditolak backend | Selesai | QA-02, QA-08, QA-19, QA-23. Memakai akun tim di situs asli, bukan akun lokal |
| FE-01 | Uji loading, data kosong, error API, sesi habis, refresh, ukuran layar, bahasa | Selesai | QA-03, QA-12 sampai QA-17, QA-26, QA-27 |
| FE-01 | Buat QA matrix, minimal 12 skenario | Selesai | 30 skenario |
| FE-02 | Pilih maksimal 3 bug, perbaiki, jalankan tes terkait | Selesai | QA-09, QA-07, dan QA-03 bagian frontend di [PR 6](https://github.com/farrasmumtaz/manual-mechanic/pull/6) |
| FE-02 | Jalankan tes dan build frontend, buat PR dengan bukti | Selesai | 353 tes frontend lolos dan build berhasil di `d3e3c1e`. CI `main` di `fffc1ba` lolos |
| FE-03 | Susun storyboard 3–5 menit | Selesai, durasinya berbeda | [DEMO_FE-03.md](DEMO_FE-03.md), 2 menit 50 detik. Naskah tim menulis batas panitia 90 detik sampai 3 menit |
| FE-03 | Tandai data simulasi, fitur belum aktif, dan bagian yang berfungsi | Selesai | Kolom "Status fitur" di storyboard |
| FE-03 | Buat daftar screenshot dan rekaman untuk Rafi | Selesai | 18 gambar 1920×1080 di `demo-fe03/`, diambil ulang 26 Desember di versi terbaru (`bdc79cf`). Dikirim ke Rafi 26 Desember pukul 13.46 |
| FE-04 | Audit landing page, buat wireframe | Selesai | [wireframe.html](landing/wireframe.html). Landing page belum ada di `frontend/src` |
| FE-04 | Cocokkan teks, harga, dan rumus ROI dengan Rafi | Selesai | Harga dan rumus disetujui Rafi 26 Desember. Dua koreksi rumus terakhir dari Rafi sudah masuk ke kalkulator |

## Pull request

| PR | Isi | Status |
|---|---|---|
| [6](https://github.com/farrasmumtaz/manual-mechanic/pull/6) | Asisten di demo, peringatan keliru, halaman yang tertahan loading | Merged |
| [7](https://github.com/farrasmumtaz/manual-mechanic/pull/7) | Sisa bug dari FE-01 | Merged |
| [8](https://github.com/farrasmumtaz/manual-mechanic/pull/8) | Permintaan pembelian otomatis terhubung ke formulir | Merged |
| [9](https://github.com/farrasmumtaz/manual-mechanic/pull/9) | Legenda ruang kendali tidak lagi menutupi status data | Merged |
| [10](https://github.com/farrasmumtaz/manual-mechanic/pull/10) | Peringatan "belum disimpan" yang keliru | Merged |
| [11](https://github.com/farrasmumtaz/manual-mechanic/pull/11) | Nama teknisi tetap tampil saat server lambat | Merged |
| [12](https://github.com/farrasmumtaz/manual-mechanic/pull/12) | Pemeriksaan suku cadang tersimpan di kasus asalnya | Merged |
| [13](https://github.com/farrasmumtaz/manual-mechanic/pull/13), [15](https://github.com/farrasmumtaz/manual-mechanic/pull/15), [16](https://github.com/farrasmumtaz/manual-mechanic/pull/16), [17](https://github.com/farrasmumtaz/manual-mechanic/pull/17) | Terjemahan yang tertinggal | Merged |
| [14](https://github.com/farrasmumtaz/manual-mechanic/pull/14) | Stok demo sesuai skenario, permintaan ditutup setelah dipesan. PR ini juga mengubah backend | Merged |
| [23](https://github.com/farrasmumtaz/manual-mechanic/pull/23) | Dokumen FE-01 sampai FE-04 | Merged |
| [25](https://github.com/farrasmumtaz/manual-mechanic/pull/25) | Gambar demo dan storyboard terbaru, logo baru | Merged |
| [26](https://github.com/farrasmumtaz/manual-mechanic/pull/26) | Ikon tab browser ikut memakai logo baru | Merged |
| [27](https://github.com/farrasmumtaz/manual-mechanic/pull/27) | Sorotan mesin 3D tidak lagi mati-nyala saat kursor bergerak | Merged |
| [28](https://github.com/farrasmumtaz/manual-mechanic/pull/28) | Sorotan mesin tidak lagi tertinggal setelah kursor pergi | Merged |
| [32](https://github.com/farrasmumtaz/manual-mechanic/pull/32) | Harga dan kalkulator ROI di wireframe, gambar demo terbaru | Merged |

Tidak ada dependency baru di semua PR ini.

## Kekurangan yang masih ada

### Harus beres sebelum 26 Desember 23.59

1. `TEAM_WORKFLOW.md` belum dibaca.
2. Laporan ini belum dikirim ke tim.

### Keputusan Rafi, 26 Desember

- Harga disetujui: Free Rp0 untuk 1 mesin, Pro Rp3 juta per bulan atau Rp30 juta per tahun, Max Rp7,5 juta per bulan atau Rp75 juta per tahun, Enterprise lewat penawaran khusus.
- Mesin tambahan di Pro (ke-7 sampai 15) berbagi kuota 200 sesi yang sama. Jatah per mesin turun dari 33 ke 13 sesi.
- Balik modal kontrak tahunan ditulis "tidak tercapai" kalau manfaatnya lebih kecil dari langganan setahun. Kalau ada biaya setup, langganan tahun berikutnya ikut dihitung.
- Titik impas sekarang mengurangkan penghematan suku cadang dan waktu staf lebih dulu.
- Email formulir "Minta demo" tetap TBD sampai tim sepakat alamatnya.

### Keputusan Farras, 26 Desember

- Kuota AI per bulan disetujui: Free 50 sesi selama 3 bulan pertama, Pro 200, Max 1.000. Dihitung per organisasi, jadi semua penggunanya berbagi kuota. Menurut Farras bisa dibuat di backend.
- Penurunan otomatis Free mulai bulan ke-4 disetujui: 5 sesi AI ringan, 1 manual aktif, dan 10 perintah kerja per bulan, dengan riwayat 30 hari.
- Fitur keselamatan, peringatan bahaya, dan penyelesaian pekerjaan yang masih aktif tidak boleh terblokir karena kuota atau penurunan paket.
- Keduanya belum ada di kode, jadi di pitch ditulis sebagai fitur yang direncanakan.
- `AGENTS.md` belum ada dan bisa ditambahkan Farras terpisah. Untuk sementara acuannya `TEAM_WORKFLOW.md`.

### Kekurangan aplikasi yang diketahui

| Kekurangan | Pemilik |
|---|---|
| QA-03: pembukaan pertama setelah server lama tidak dipakai masih 5–8 detik | Farras |
| QA-21: isi kasus C-0136 masih bertentangan | Farras |
| Jawaban asisten lambat, antara 4 dan 22 detik saat dicoba 25 Desember | Farras |
| Jawaban asisten kadang menulis "keyakinan 100%", padahal di layar lain sudah "Skor model (eksperimental)" | Farras |
| Data sensor masih simulasi, dan belum ada jalur untuk menerima sensor sungguhan | Farras |
| Model belum diuji di mesin pabrik | Tim |
| Kuota AI per paket, unggah manual, dan koneksi ERP ditawarkan di paket tetapi belum ada di aplikasi | Rafi dan Farras |
| `DEMO_SCRIPT.md` baris 86 masih menulis "Keyakinan modelnya", di layar sudah "Skor model" | Farras |

### Bukan syarat Notion, tetapi perlu untuk pitch

- Latihan demo dengan suara. Durasi 2 menit 50 detik baru dihitung dari panjang narasi, dan jawaban asisten yang lama bisa membuatnya lewat 3 menit.
- Rekaman demo lengkap 2 menit 50 detik, ditambah potongan adegan 1, 2, 5, dan 7. Rafi memintanya sebagai cadangan saat pitch.
- Email penerima formulir "Minta demo".

### Lanjutan setelah sprint

Notion juga menaruh AI-113E (label simulasi dan bukti di tampilan), AI-114E (tampilan persetujuan), dan AI-130B (dua jalur demo) atas nama Yafi. Ketiganya direncanakan setelah sprint, jadi tidak dihitung sebagai kekurangan sekarang dan belum dinilai di laporan ini.

## Laporan per tugas

### FE-01 Audit alur pengguna dan integrasi

- PIC dan task ID: Yafi, FE-01
- Status: PARTIAL
- Output: [Tabel_QA.md](Tabel_QA.md) dan gambar bukti di `qa-fe01/`
- Bukti verifikasi: 30 skenario di situs asli. 16 lolos sejak awal, 14 pernah gagal, dan 12 di antaranya sudah beres
- Temuan utama: yang tersisa QA-03 dan QA-21
- Asumsi/TBD: aksi yang mengubah data hanya dicoba di mode demo
- Blocker: QA-03 dan QA-21 ada di backend dan ML, perlu Farras
- Next step: baca `TEAM_WORKFLOW.md`

### FE-02 Perbaikan bug prioritas

- PIC dan task ID: Yafi, FE-02
- Status: DONE
- Output: PR 6 sampai PR 17
- Implemented: QA-09, QA-07, dan QA-03 bagian frontend, lalu bug lain dari FE-01
- Tested: 67 file dan 353 tes frontend lolos di `d3e3c1e`, build berhasil. CI `main` terakhir dicek di `bdc79cf`, lolos semua
- Live verified: alur demo adegan 1–7 berjalan sampai selesai di situs asli, terakhir 26 Desember 01.53 WIB
- Deployed: Vercel berhasil untuk frontend dan API di `fffc1ba`
- Asumsi/TBD: Notion meminta maksimal 3 bug, yang dikerjakan lebih dari itu. PR 14 juga mengubah backend, pastikan Farras sudah tahu
- Blocker: tidak ada
- Next step: tidak ada

### FE-03 Alur demo dan serah terima

- PIC dan task ID: Yafi, FE-03
- Status: DONE
- Output: [DEMO_FE-03.md](DEMO_FE-03.md) dan 18 gambar di `demo-fe03/`
- Bukti verifikasi: semua adegan dijalankan di mode demo situs asli, terakhir 26 Desember dengan `main` di `bdc79cf`
- Temuan utama: agen sekarang selalu menunggu supervisor sebelum membuat perintah kerja, jadi storyboard lama diganti
- Asumsi/TBD: durasi belum diukur dengan suara
- Blocker: tidak ada
- Next step: latihan dan rekam

### FE-04 Landing page dan kalkulator ROI

- PIC dan task ID: Yafi, FE-04
- Status: DONE
- Output: [wireframe.html](landing/wireframe.html) dan rumus asalnya di [README_RUMUS_ROI.md](landing/README_RUMUS_ROI.md), versi 26 Desember
- Bukti verifikasi: tampilan dicek di lebar 1280, 900, dan 375 piksel. Hasil kalkulator sama dengan kode terbaru Rafi di semua 36.288 kombinasi angka yang dicoba, dan cocok dengan tabel contohnya
- Temuan utama: harga sensor dan asumsi downtime turun 15% sudah dihapus Rafi. Kalkulator sekarang mengikuti kode Rafi sepenuhnya. Satu hal yang bisa ditanya juri: paket Free dihitung untung setahun penuh walau fiturnya berkurang di bulan ke-4
- Asumsi/TBD: 36 menit lebih cepat, 12 kejadian, 4 jam, dan Rp5 juta per jam adalah contoh, belum ada sumbernya
- Blocker: tidak ada
- Next step: sepakati email tim untuk formulir "Minta demo"
