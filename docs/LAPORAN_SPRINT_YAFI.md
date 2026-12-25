# Laporan akhir sprint Yafi, 24–26 Desember 2026

Ditulis 25 Desember 2026 malam. Yang belum selesai ditulis apa adanya.

## FE-01 Audit frontend

- PIC dan task ID: Yafi, FE-01
- Status: PARTIAL
- Output: [Tabel_QA.md](Tabel_QA.md) dan gambar bukti di `qa-fe01/`
- Bukti verifikasi: 30 skenario di situs asli, 28 PASS dan 2 sebagian
- Temuan utama: 14 skenario pernah gagal, 12 sudah beres. Sisanya QA-03 (ruang kendali lambat saat pertama dibuka) dan QA-21 (isi kasus C-0136 bertentangan)
- Asumsi/TBD: aksi yang mengubah data asli belum dites, hanya dicoba di mode demo
- Blocker: sisa QA-03 dan QA-21 ada di backend dan ML, perlu Farras
- Next step: Farras meninjau usul di bagian akhir `Tabel_QA.md`

## FE-02 Perbaikan bug

- PIC dan task ID: Yafi, FE-02
- Status: DONE untuk bagian frontend
- Output: [PR 6](https://github.com/farrasmumtaz/manual-mechanic/pull/6) sampai [PR 17](https://github.com/farrasmumtaz/manual-mechanic/pull/17), semuanya sudah di-merge
- Implemented: QA-09, QA-07, dan QA-03 bagian frontend, lalu bug lain dari FE-01
- Tested: 25 Desember, di kode yang sama dengan `main` d3e3c1e, 67 file dan 353 tes frontend lolos, build berhasil
- Live verified dan deployed: file situs asli sama dengan hasil build `main` d3e3c1e
- Asumsi/TBD: tidak ada
- Blocker: tidak ada
- Next step: tidak ada

## FE-03 Alur demo

- PIC dan task ID: Yafi, FE-03
- Status: PARTIAL
- Output: [DEMO_FE-03.md](DEMO_FE-03.md) dan 18 gambar 1920×1080 di `demo-fe03/`
- Bukti verifikasi: semua adegan dijalankan di mode demo situs asli, 25 Desember 2026
- Temuan utama: agen sekarang selalu menunggu supervisor sebelum membuat perintah kerja, jadi storyboard lama diganti
- Asumsi/TBD: durasi 2 menit 50 detik dihitung dari panjang narasi, belum diukur dengan suara
- Blocker: tidak ada
- Next step: latihan sekali dengan narasi, rekam, lalu kirim ke Rafi

## FE-04 Landing page dan kalkulator ROI

- PIC dan task ID: Yafi, FE-04
- Status: PARTIAL
- Output: [wireframe.html](landing/wireframe.html), buka di browser. Rumusnya dari Rafi di [README_RUMUS_ROI.md](landing/README_RUMUS_ROI.md)
- Bukti verifikasi: tampilan dicek di lebar 1280, 900, dan 375 piksel. Hasil kalkulator sama dengan contoh di README Rafi (ROI 20%, balik modal 10 bulan, titik impas Rp2.500.000 per bulan). Batas paket di 1, 6, 7, 15, 16, 20, dan 21 mesin juga dicek
- Temuan utama: landing page belum ada di `frontend/src`. Klaim hemat waktu atau biaya belum boleh dipakai (CLM-07 di `validation/CLAIMS_AND_EVIDENCE_REGISTER.md`)
- Asumsi/TBD: email penerima formulir demo belum diputuskan. Mesin tambahan dapat diskon tahunan, hemat 2 bulan seperti paketnya. Batas kuota per paket, unggah manual, sensor fisik, dan koneksi ERP ditawarkan di paket tetapi belum ada di aplikasi
- Blocker: perlu keputusan tim soal email penerima dan isi paket yang belum ada di aplikasi
- Next step: review wireframe bersama Rafi, lalu putuskan apakah halamannya dibuat di `frontend/src`
