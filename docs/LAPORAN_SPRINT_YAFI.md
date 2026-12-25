# Laporan akhir sprint Yafi, 24–26 Desember 2026

Peran: Frontend & product readiness.
Diperbarui 26 Desember 2026 dini hari, setelah daftar tugas dicocokkan lagi dengan [halaman Notion tim](https://app.notion.com/p/ManualMechanic-Team-Sprint-Jobdesk-24-26-Desember-2026-43fdf11a54848159a2a7e05aa40287e9).
Deadline laporan: Sabtu 26 Desember 2026, 23.59 WIB.

## Hasil akhir

Dari 12 butir tugas di Notion, 10 selesai dan 2 baru sebagian. Semua tugas sudah dikerjakan, tetapi belum semuanya tuntas. Yang menahan status DONE adalah serah terima ke Rafi (FE-03), harga dan rumus yang belum dikunci (FE-04), dan satu dokumen yang belum dibaca (FE-01).

| ID | Prioritas | Tugas | Status | Yang masih kurang |
|---|---|---|---|---|
| FE-01 | P0 | Audit alur pengguna dan integrasi | PARTIAL, syarat minimal terpenuhi | `TEAM_WORKFLOW.md` belum dibaca, `AGENTS.md` tidak ada di `main` |
| FE-02 | P0 | Perbaikan bug prioritas | DONE | Tidak ada |
| FE-03 | P0 | Alur demo dan serah terima | PARTIAL | Belum dikirim ke Rafi |
| FE-04 | P1 | Landing page dan kalkulator ROI | PARTIAL | Harga dan rumus masih draf, menunggu persetujuan Farras dan Rafi. Email formulir belum ada |

## Tabel tugas dari Notion

| ID | Butir tugas di Notion | Status | Bukti |
|---|---|---|---|
| FE-01 | Samakan branch dengan `main`, baca `AGENTS.md` dan `TEAM_WORKFLOW.md` | Sebagian | Branch sudah sama pada 24 Desember. Dokumennya belum dibaca |
| FE-01 | Uji login, navigasi, dashboard, 3D, histori, perintah kerja, stok, pengadaan, persetujuan | Selesai | [Tabel_QA.md](Tabel_QA.md). Aksi yang mengubah data dicoba di mode demo, karena Notion melarang menulis ke data production |
| FE-01 | Uji tiap role, akses terlarang ditolak backend | Selesai | QA-02, QA-08, QA-19, QA-23. Memakai akun tim di situs asli, bukan akun lokal |
| FE-01 | Uji loading, data kosong, error API, sesi habis, refresh, ukuran layar, bahasa | Selesai | QA-03, QA-12 sampai QA-17, QA-26, QA-27 |
| FE-01 | Buat QA matrix, minimal 12 skenario | Selesai | 30 skenario |
| FE-02 | Pilih maksimal 3 bug, perbaiki, jalankan tes terkait | Selesai | QA-09, QA-07, dan QA-03 bagian frontend di [PR 6](https://github.com/farrasmumtaz/manual-mechanic/pull/6) |
| FE-02 | Jalankan tes dan build frontend, buat PR dengan bukti | Selesai | 353 tes frontend lolos dan build berhasil di `d3e3c1e`. CI `main` di `fffc1ba` lolos |
| FE-03 | Susun storyboard 3–5 menit | Selesai, durasinya berbeda | [DEMO_FE-03.md](DEMO_FE-03.md), 2 menit 50 detik. Naskah tim menulis batas panitia 90 detik sampai 3 menit |
| FE-03 | Tandai data simulasi, fitur belum aktif, dan bagian yang berfungsi | Selesai | Kolom "Status fitur" di storyboard |
| FE-03 | Buat daftar screenshot dan rekaman untuk Rafi | Selesai | 18 gambar 1920×1080 di `demo-fe03/`, diambil ulang 26 Desember di versi terbaru (`bdc79cf`) |
| FE-04 | Audit landing page, buat wireframe | Selesai | [wireframe.html](landing/wireframe.html). Landing page belum ada di `frontend/src` |
| FE-04 | Cocokkan teks, harga, dan rumus ROI dengan Rafi | Sebagian | Wireframe sudah memakai draf Rafi 26 Desember. Rafi belum menyetujui beberapa perbedaan kecil di kalkulator |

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

Tidak ada dependency baru di semua PR ini.

## Kekurangan yang masih ada

### Harus beres sebelum 26 Desember 23.59

1. Storyboard dan gambar demo belum dikirim ke Rafi.
2. Harga dan rumus di wireframe masih draf. Farras perlu menyetujui batas kuota per paket dan penurunan otomatis Free, karena keduanya belum ada di kode.
3. Rafi perlu menyetujui perbedaan di kalkulator: paket Free tanpa angka setahun, contoh awal 30 menit, dan cara menulis titik impas. Kuota Pro untuk 15 mesin juga perlu diputuskan.
4. Gambar demo dan wireframe terbaru belum masuk ke `main`, perlu PR baru dari `yafi`.
5. `TEAM_WORKFLOW.md` belum dibaca, dan perlu ditanyakan ke Farras apakah `AGENTS.md` memang ada.
6. Laporan ini belum dikirim ke tim.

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
- Rekaman demo lengkap.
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
- Next step: baca `TEAM_WORKFLOW.md`, tanyakan `AGENTS.md` ke Farras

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
- Status: PARTIAL
- Output: [DEMO_FE-03.md](DEMO_FE-03.md) dan 18 gambar di `demo-fe03/`
- Bukti verifikasi: semua adegan dijalankan di mode demo situs asli, terakhir 26 Desember dengan `main` di `bdc79cf`
- Temuan utama: agen sekarang selalu menunggu supervisor sebelum membuat perintah kerja, jadi storyboard lama diganti
- Asumsi/TBD: durasi belum diukur dengan suara
- Blocker: tidak ada
- Next step: kirim ke Rafi, lalu latihan dan rekam

### FE-04 Landing page dan kalkulator ROI

- PIC dan task ID: Yafi, FE-04
- Status: PARTIAL
- Output: [wireframe.html](landing/wireframe.html) dan rumus asalnya di [README_RUMUS_ROI.md](landing/README_RUMUS_ROI.md), versi 26 Desember
- Bukti verifikasi: tampilan dicek di lebar 1280, 900, dan 375 piksel. Hasil kalkulator sama dengan kode Rafi di 4.320 kombinasi angka, dan cocok dengan tabel contohnya
- Temuan utama: harga sensor dan asumsi downtime turun 15% sudah dihapus Rafi. Di kode Rafi, 1 mesin masih dihitung untung setahun penuh walau fitur Free berkurang di bulan ke-4, jadi di wireframe angkanya tidak ditampilkan
- Asumsi/TBD: 30 menit lebih cepat, 12 kejadian, 4 jam, dan Rp5 juta per jam adalah contoh, belum ada sumbernya
- Blocker: persetujuan Rafi dan Farras, serta email formulir
- Next step: minta persetujuan Rafi dan Farras, lalu kunci harga dan rumusnya
