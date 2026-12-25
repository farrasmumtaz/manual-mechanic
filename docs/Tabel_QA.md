# Hasil QA FE-01

Tanggal: 24 Desember 2026, 01.30–02.00 WIB. Tes ulang malamnya, 20.37–20.57 WIB, lalu QA-11 dan QA-12 lagi 21.18–21.28 dan 21.50–21.56, lalu QA-05 dan QA-28 22.45–22.52, lalu QA-12 23.28–23.45 WIB.
Tempat tes: https://manualmechanic.vercel.app lewat Brave. Tes ukuran HP dan tablet memakai browser bawaan Claude karena jendela Brave tidak bisa dikecilkan.
Sesi: tanpa login, mode demo, lalu akun teknisi, supervisor, dan owner.

Status awal: PASS = sesuai, FAIL = rusak, BLOCKED = belum bisa dites.
Status sekarang (24 Desember 2026, malam): PASS = sesuai, termasuk yang sudah diperbaiki dan tayang di situs asli, SEBAGIAN = masih ada sisa, BELUM = belum diperbaiki.
Severity: P0 = menghalangi pemakaian, P1 = penting, P2 = ringan.

## Ringkasan tes

| | PASS | FAIL | SEBAGIAN | BELUM |
|---|---|---|---|---|
| Tes awal, 28 skenario | 16 | 12 | - | - |
| Sekarang, 30 skenario | 28 | - | 2 | - |

QA-29 dan QA-30 ditemukan belakangan, jadi total ada 14 skenario yang pernah gagal. Dua belas sudah beres, dua baru sebagian.

Tes ulang di situs asli, 24 Desember 20.37–20.57, versi `main` 12f70cf (PR 6 sampai 11):

| Sesi | Yang dicek | Hasil |
|---|---|---|
| Demo | QA-11, 12, 14, 18 | QA-14 dan 18 lolos. QA-12 baru sebagian, lalu lolos setelah PR 16. QA-11 masih gagal, lalu lolos setelah PR 12 |
| Teknisi | QA-03, 10, 12, 16, 18, 20, 21, 28 | QA-10, 16, 18, 20 lolos. QA-03, 12, 21, 28 masih ada sisa |
| Supervisor | QA-03, 12, 18, 24, 28, 30 | QA-18, 24, 30 lolos. QA-03, 12, 28 masih ada sisa |
| Owner | QA-03, 10, 18, 21, 25, 28, 30 | QA-10, 18, 25, 30 lolos. QA-03, 21, 28 masih ada sisa |

Yang masih tersisa:

- QA-03: hampir beres setelah server pindah ke Singapura. Sisanya pembukaan pertama yang masih 5–8 detik, bagian Farras (layanan ML).
- QA-21: belum dikerjakan, di backend.
- Mulai 24 Desember malam, Yafi tidak mengubah backend dan ML. Temuannya diteruskan ke Farras.

Akun asli hanya dibaca, tidak ada data yang diubah. Tanda "-" di kolom "Hasil tes ulang" berarti skenario itu tidak diulang malam ini, jadi statusnya dari tes awal.

## Tabel QA

| ID | Role | Skenario | Expected | Actual awal | Status awal | Hasil tes ulang | Status sekarang | Severity | Bukti | Sisa pekerjaan |
|---|---|---|---|---|---|---|---|---|---|---|
| QA-01 | Tanpa login | Buka halaman login, klik "Lupa kata sandi" | Form dan petunjuk tampil | Tampil, tanpa error di console | PASS | - | PASS | - | Dilihat langsung | - |
| QA-02 | Tanpa login | Panggil 20 endpoint GET yang butuh login | Semua 401 | Semua 401 | PASS | - | PASS | - | Status respons API | - |
| QA-03 | Demo | Buka Ruang kendali, 3D, Beli suku cadang | Isi tampil dalam beberapa detik | Hanya loading setelah 6–8 detik. `/api/overview` 11,4 detik saat halaman dimuat, 4,2–4,6 detik saat dipanggil sendiri, 5,3 detik di pemuatan lain | FAIL | Stok, Perintah kerja, Masalah mesin, dan Pembelian tidak menunggu overview lagi (PR 6). `/api/overview`: demo 6–8 detik, teknisi 18,6, supervisor 12,2 dan 22,9, owner 12,0 dan 5,6. Ruang kendali dan halaman mesin tetap menunggu. Tombol "Ajukan pembelian baru" juga baru muncul setelah overview selesai. Diukur lagi 24 Desember malam di demo, setelah server pindah ke Singapura (commit 7dbe9ab, Farras): `/api/overview` sekitar 0,4 detik, Ruang kendali tampil dalam 1,7–2,3 detik. Pembukaan pertama setelah server lama tidak dipakai masih 7,6 detik | SEBAGIAN | P1 | [gambar](qa-fe01/qa03-loading.jpg) | Farras: pembukaan pertama, lihat bagian "QA-03, sisa untuk Farras" |
| QA-04 | Demo teknisi | Tugas saya → periksa suku cadang → simpan hasil | Hasil tersimpan, lanjut ke cek stok | Sesuai | PASS | - | PASS | - | Pesan "Check result saved" | - |
| QA-05 | Demo teknisi | Pilih skenario "Stok gudang habis, harus membeli" | Stok 0, diarahkan membeli | Stok tampil 6 dan "tidak perlu membeli" | FAIL | PR 14. Kumparan katup tertulis habis di Stok dan di halaman kasus. Formulir menulis stok 0 dan langsung mengarahkan memilih supplier. Di skenario stok tersedia, seal berisi 2 | PASS | P1 | [gambar](qa-fe01/qa05-stok-ada.jpg) | - |
| QA-06 | Demo teknisi, supervisor | Ajukan pembelian, lalu setujui sebagai supervisor | Status menjadi disetujui | Sesuai. Pengajuan sekitar 13 detik (dua permintaan), persetujuan 7,7 detik | PASS | - | PASS | - | [gambar](qa-fe01/qa06-po-disetujui.jpg) | Lambatnya masuk QA-03 |
| QA-07 | Demo supervisor | Pindah halaman tepat setelah menyetujui | Pindah tanpa peringatan | Muncul "Unsaved changes, discard?" padahal persetujuan sudah tersimpan | FAIL | PR 6 dan 10. Halaman kasus dicek di situs asli lewat demo, halaman lain baru lewat tes otomatis | PASS | P1 | [gambar](qa-fe01/qa07-peringatan-keliru.jpg) | - |
| QA-08 | Demo teknisi | Panggil API setujui PO, kirim PO, kelola tim, performance | Ditolak backend | Semua 403 | PASS | - | PASS | - | Status respons API | - |
| QA-09 | Demo | Klik contoh pertanyaan di Tanya asisten | Ada jawaban, atau tombol nonaktif dengan penjelasan | Selalu error "Sesi demo hanya dapat mengubah data sandbox demo" | FAIL | Backend sekarang menerima chat dari demo. Jawaban muncul dalam 19 detik | PASS | P1 | [gambar](qa-fe01/qa09-asisten-error.jpg) | - |
| QA-10 | Demo | Buka 3D dan halaman mesin Pump-03 | Model dan sensor tampil, status seragam | Model dan sensor tampil. Statusnya bertentangan: katup "Warning" di 3D, "Good" di halaman mesin, mesin "Normal", padahal ada tugas mendesak | FAIL | PR 7. Halaman mesin Pump-01 menandai akumulator sesuai pemeriksaan teknisi, dicek di akun teknisi dan owner | PASS | P2 | [gambar](qa-fe01/qa10-3d.jpg) | - |
| QA-11 | Demo supervisor | Buka kasus setelah PO disetujui | Kesiapan pengadaan ikut berubah | Masih "Tertahan" dan "Belum ada verifikasi teknis" | FAIL | PR 12. Dicek di demo pada C-0166 dan C-0168: nomor kasus ikut terkirim, dan verifikasi teknis, kecocokan, serta stok di kasusnya jadi terpenuhi. Kesiapan masih "On hold" karena identitas komponen demo "simulated" | PASS | P2 | Teks halaman C-0137 | Farras: apakah komponen demo dengan identitas "simulated" memang harus tetap tertahan |
| QA-12 | Demo | Ganti bahasa ke Inggris, Jerman, Indonesia | Semua teks ikut berganti | Bagian kesiapan pengadaan tetap Indonesia dan ada kalimat campuran. "aman" tidak diterjemahkan, tombol halaman berikutnya jadi "Up next" | FAIL | PR 7, 12, 13, 15, dan 16. Dicek di demo pada C-0198 dan C-0200 dalam 7 bahasa, sebelum dan sesudah disetujui supervisor. Tidak ada kalimat Indonesia tersisa di halaman kasus, jejak AI, pratinjau email, dan linimasa | PASS | P2 | Teks halaman C-0137 dan Ruang kendali | Di luar batas QA-12: isi "Lihat laporan" dan sebagian pesan galat server. Asisten: jawaban tetap sudah diterjemahkan dan live 25 Desember (PR 17), belum dicek langsung di layar. Jawaban panjang dari AI masih Indonesia, bagian Farras (`llm.service.ts`, perintah AI dan pilihan bahasa di `/chat`) |
| QA-13 | Demo | Ganti tema, refresh di halaman PO dan mesin | Halaman dan role tetap | Sesuai | PASS | - | PASS | - | Dilihat langsung | - |
| QA-14 | Demo teknisi | Buka Stok di HP (375 px) | Jumlah stok langsung terlihat | Kolom jumlah tertutup, harus digeser ke samping | FAIL | PR 7. Di layar 375 px jumlah stok terlihat tanpa digeser, dicek lewat demo | PASS | P2 | [gambar](qa-fe01/qa14-stok-hp.jpg) | - |
| QA-15 | Demo | Tugas saya, Ruang kendali, 3D di HP, dan Ruang kendali di tablet (768 px) | Tidak ada bagian yang keluar layar | Sesuai | PASS | - | PASS | - | Lebar isi tidak melebihi layar | - |
| QA-16 | Demo | Buka PO dan kasus yang tidak ada, lalu alamat yang salah | Pesan jelas dan jalan kembali | PO dan kasus: pesan jelas. Alamat salah: halaman 404 bawaan Vercel tanpa tombol kembali | FAIL | PR 7. Alamat salah menampilkan "Page not found" dengan tombol kembali, dicek di akun teknisi | PASS | P2 | [gambar](qa-fe01/qa16-404.jpg) | - |
| QA-17 | Demo | Buka Perintah kerja saat belum ada data | Pesan kosong tampil | Sesuai | PASS | - | PASS | - | Dilihat langsung | - |
| QA-18 | Teknisi | Login, lalu logout, lalu buka halaman lama | Masuk sesuai role, setelah logout diminta login lagi | Login dan logout berfungsi, API setelahnya 401. Tapi muncul pesan merah "Your session has ended" seolah ada masalah. Tidak selalu: muncul di logout teknisi, tidak di logout owner | FAIL | PR 7. Dicek di demo, akun teknisi, supervisor, dan owner. Pesannya tidak muncul walau 4–5 permintaan data masih berjalan | PASS | P2 | [gambar](qa-fe01/qa18-pesan-logout.jpg) | - |
| QA-19 | Teknisi | Buka Tim, Performance, dan API penugasan | Ditolak backend | Menu tidak tampil, halaman menampilkan pesan khusus owner/supervisor, ketiga API 403 | PASS | - | PASS | - | Status respons API | - |
| QA-20 | Teknisi | Lihat Masalah mesin, Perintah kerja, Stok, Pembelian (data asli) | Data tampil | 80 kasus, 49 perintah kerja, 7 barang, 2 pembelian. Daftar kasus masih loading setelah 10 detik pada pemuatan pertama | PASS | Stok, Perintah kerja, dan Pembelian tampil di akun teknisi | PASS | - | Dilihat langsung | Lambatnya masuk QA-03 |
| QA-21 | Teknisi | Buka kasus C-0136 | Dugaan, alasan, dan pertanyaan saling cocok | Judul "Accumulator pressure drop", tapi AI menulis tidak ada anomali dan tidak perlu tindakan. Teknisi diminta menjawab, padahal tidak ada pertanyaannya | FAIL | PR 7 untuk tampilan. Isi C-0136 masih bertentangan, dicek di akun teknisi dan owner | SEBAGIAN | P1 | [gambar](qa-fe01/qa21-kasus-bertentangan.jpg) | Farras: isi klarifikasi C-0136 |
| QA-22 | Teknisi | Cari "Tekanan nitrogen akumulator" di Basis pengetahuan | Hasil dengan sumbernya | 5 bagian beserta nama dokumen dan nomor bagian | PASS | - | PASS | - | Dilihat langsung | - |
| QA-23 | Semua role | Izin untuk aksi yang mengubah data | Ditolak untuk role yang salah | Tidak dicoba di production. Tes backend lokal lolos: auth 23, penugasan 11, pengadaan 4 | PASS | - | PASS | - | `auth`, `technician-assignment`, `v2-procurement-hardening` | - |
| QA-24 | Supervisor | Login, buka Tim, Performance, Stok, Perintah kerja, Pembelian, dan kasus | Sesuai role | Semua halaman terbuka. Tim hanya bisa menambah teknisi, sesuai aturan. Halaman kasus baru meminta isinya setelah overview selesai, siap sekitar 15 detik | PASS | Ruang kendali, Masalah mesin, Stok, Pembelian, Tim, dan Performance terbuka. Tim hanya bisa menambah teknisi | PASS | - | Dilihat langsung | Persetujuan hanya dites di demo (QA-06) |
| QA-25 | Owner | Login, buka Tugas, Tim, Performance, dan Pembelian | Akses supervisor ditambah kelola supervisor | Semua terbuka. Tim menampilkan daftar supervisor, tombol nonaktifkan, dan pilihan membuat supervisor | PASS | Ruang kendali, Tim, Stok, Pembelian, dan kasus terbuka. Pilihan membuat supervisor tampil | PASS | - | Dilihat langsung | Tombol yang mengubah akun tidak ditekan |
| QA-26 | Supervisor | Sesi berakhir saat aplikasi masih terbuka, lalu pindah halaman | Diminta login lagi, data tidak tertinggal di layar | Sesuai. Sesi diakhiri lewat API logout, bukan menunggu 30 menit | PASS | - | PASS | - | Status sesi dan layar | - |
| QA-27 | Supervisor | Internet putus lalu tersambung lagi | Pesan offline tampil, data dimuat lagi | Sesuai. Putusnya disimulasikan di browser | PASS | - | PASS | - | [gambar](qa-fe01/qa27-offline.jpg) | - |
| QA-28 | Supervisor | Tindak lanjuti "Permintaan pembelian otomatis" di Stok | Bisa disetujui atau ditolak | PR-0002 dan PR-0003 berstatus menunggu persetujuan, tapi tidak ada tombolnya. Halaman Pembelian malah menulis tidak ada pembelian berjalan. Di backend juga tidak ada kode yang mengubah statusnya | FAIL | PR 8 dan 14. Dicek di demo: PR-0004 punya tombol "Buat pembelian", menjadi "Pembelian sudah dibuat" setelah PO-0010 dibuat, dan terbuka lagi setelah PO-0010 dibatalkan | PASS | P1 | [gambar](qa-fe01/qa28-permintaan-tertahan.jpg) | - |
| QA-29 | Demo supervisor | Tugaskan teknisi saat server lambat | Nama teknisi yang ditugaskan tampil | Tertulis "Belum ada teknisi yang tersedia", padahal WO-0055 sudah ditugaskan ke Fajar Nugroho | FAIL | PR 11. Dicek di demo dengan kegagalan yang disimulasikan | PASS | P1 | Kasus C-0160 dan respons API | - |
| QA-30 | Demo | Buka Ruang kendali di layar 1707 px | Semua tulisan terbaca | Status data menimpa keterangan status | FAIL | PR 9. Dicek di demo, akun supervisor, dan owner | PASS | P2 | [sesudah perbaikan](demo-fe03/lama-24des/1-ruang-kendali.jpg) | - |

## Perlu diperhatikan

- Tombol "Kirim pesanan ke supplier" di mode demo tidak mengirim Telegram sungguhan. Dicek lagi saat FE-03: server menyatakan Telegram belum dikonfigurasi dan statusnya tercatat `simulated`. Kalau bot nanti diaktifkan, sesi demo ikut mengirim pesan sungguhan. Tulisan "Pesanan terkirim ke supplier." jadi kurang tepat selama masih simulasi.
- Sesi demo dibatasi 400 panggilan API (`demo-session.service.ts`), dan pemuatan data berkala ikut dihitung. Perlu diingat saat latihan demo.
- Tidak ada data asli yang diubah. Tes di akun teknisi, supervisor, dan owner hanya membaca data. Kedua sesi demo sudah ditutup lewat tombol Keluar.

## Belum dites

Aksi berikut mengubah data asli, jadi tidak dicoba di production. Perlu dites di data uji:

- Menugaskan dan menyelesaikan perintah kerja, menerima barang, mengubah stok.
- Mengirim laporan masalah dan jawaban teknisi.
- Membuat dan menonaktifkan akun, mengganti kata sandi.
- Jawaban asisten di akun asli.

## Perbaikan FE-02

Dikerjakan 24 Desember di branch `yafi`, PR: https://github.com/farrasmumtaz/manual-mechanic/pull/6. Di-merge ke `main` 24 Desember dan sudah tayang di https://manualmechanic.vercel.app. Kolom "Actual awal" dan "Status awal" di tabel adalah kondisi sebelum perbaikan.

| QA | Perubahan | Bukti |
|---|---|---|
| QA-09 | Dibatalkan sebelum merge. Backend sekarang menerima chat dari sesi demo, jadi asisten tidak perlu dinonaktifkan lagi. Gambar lama sudah tidak berlaku | Dicek di situs asli 24 Desember malam: asisten menjawab di mode demo |
| QA-07 | Peringatan hanya muncul selama perubahan sedang dikirim, tidak lagi saat data dimuat ulang. Berlaku juga di pemeriksaan suku cadang | [gambar](qa-fe01/fe02-pindah-setelah-setuju.jpg) |
| QA-03 | Stok, Perintah kerja, Masalah mesin, dan Pembelian tidak lagi menunggu `/api/overview` | [gambar](qa-fe01/fe02-stok-tanpa-overview.jpg) |

- Implemented: ya.
- Tested: 223 tes frontend lolos, 7 di antaranya baru. Build berhasil. Dicek di browser dengan server tiruan yang sengaja dibuat lambat.
- Live verified: QA-03 ya, Stok tampil sebelum `/api/overview` selesai. QA-07 belum, karena mengubah data.
- Deployed: ya.

Ruang kendali, 3D, halaman mesin, asisten, dan formulir pembelian baru masih menunggu overview karena memakai datanya.

## Perbaikan sisa bug frontend

Dikerjakan 24 Desember di branch `yafi-qa-sisa`, PR: https://github.com/farrasmumtaz/manual-mechanic/pull/7. Di-merge ke `main` 24 Desember dan sudah tayang di https://manualmechanic.vercel.app.

| QA | Penyebab | Perubahan | Bukti |
|---|---|---|---|
| QA-10 | 3D memakai hasil pemeriksaan teknisi, halaman mesin hanya memakai sensor | Halaman mesin ikut menampilkan hasil teknisi. Tulisan "Tidak ada yang perlu dilakukan" tidak muncul lagi selama masih ada pekerjaan. Penjelasan khusus demo dihapus sebelum merge, karena Pump-03 sekarang benar-benar tampil rusak di sesi demo | [gambar](qa-fe01/sisa-qa10-mesin.jpg) |
| QA-12 | Teks dari server dan beberapa kata belum ada di kamus | 67 teks ditambahkan di 7 bahasa. Tombol halaman sekarang "Next" | Tes dan teks halaman |
| QA-14 | Tabel stok dipaksa minimal 600 piksel | Tabel muat di layar 375 dan 320 piksel | [gambar](qa-fe01/sisa-qa14-stok-hp.jpg) |
| QA-16 | Vercel hanya mengenal alamat yang terdaftar | Alamat salah membuka halaman "Halaman tidak ditemukan" dengan tombol kembali | [gambar](qa-fe01/sisa-qa16-404.jpg) |
| QA-18 | Permintaan yang masih berjalan saat logout mendapat 401 | Pesan "Sesi berakhir" tidak muncul kalau pengguna sendiri yang logout | Tes dan browser |
| QA-21 (frontend) | Kasus menunggu jawaban, tapi pertanyaannya kosong | Halaman kasus tidak lagi meminta jawaban dan menjelaskan alasannya | Tes dan browser |

- Implemented: ya.
- Tested: 239 tes frontend lolos, 23 di antaranya baru. Build berhasil. Digabung dengan PR 6 di salinan sementara: tidak bentrok, 246 tes lolos. Browser dicek dengan data tiruan lokal.
- Live verified: QA-16 (`/halaman-salah`) dan QA-10 (Pump-01, akumulator ditandai teknisi) ya, dengan akun teknisi dan bahasa Inggris. QA-14 (HP) dan QA-18 (logout) ya. QA-12 baru sebagian, lihat tabel. QA-21 tidak terlihat, karena C-0136 sekarang punya teks pertanyaan.
- Deployed: ya.

Terjemahan selain Inggris belum diperiksa penutur aslinya.

## QA-28, bagian frontend

Dikerjakan 24 Desember di branch `yafi-qa-28`, PR: https://github.com/farrasmumtaz/manual-mechanic/pull/8. Dibuat di atas PR 6 dan PR 7, jadi urutan merge-nya 6, 7, lalu 8. Di-merge ke `main` 24 Desember dan sudah tayang di https://manualmechanic.vercel.app.

- Status "Menunggu persetujuan" menjadi "Perlu dibelikan", karena permintaan ini tidak punya persetujuan sendiri. Persetujuan ada di pesanan pembelian.
- Tombol "Buat pembelian" membuka formulir dengan mesin dan bagiannya sudah terpilih. Kalau perintah kerjanya tidak ada di 60 terbaru, yang terbuka halaman pembelian biasa.
- Kalau perintah kerjanya sudah selesai atau dibatalkan, tertulis "Pekerjaan sudah ditutup" tanpa tombol.
- Jumlah dari permintaan belum ikut terisi di formulir.
- Tested: 250 tes frontend lolos, 4 di antaranya baru. Build berhasil. Dicek di Brave dengan data tiruan lokal: [layar lebar](qa-fe01/qa28-permintaan-baru.jpg), [HP](qa-fe01/qa28-permintaan-hp.jpg).
- Live verified: sebagian. PR-0002 dan PR-0003 tampil "Pekerjaan sudah ditutup", sesuai perintah kerjanya. Tombol "Buat pembelian" belum dicoba di situs asli karena tidak ada permintaan yang masih terbuka.
- Deployed: ya.

## Sisa QA-07

Dikerjakan 24 Desember di branch `yafi`, PR: https://github.com/farrasmumtaz/manual-mechanic/pull/10. CI 8 dari 8 hijau, di-merge ke `main` 24 Desember tanpa review Farras, dan sudah tayang di https://manualmechanic.vercel.app.

- Peringatan "belum disimpan" juga keliru di halaman kasus, laporan perintah kerja, dan ubah stok. Peringatannya tetap muncul selama data dimuat ulang, padahal perubahannya sudah tersimpan. Di halaman kasus terlihat di situs asli lewat mode demo, dua lainnya dari tes.
- Sekarang peringatan hanya muncul selama perubahan sedang dikirim atau ada isian yang belum disimpan. Kalau supervisor memilih teknisi sendiri, peringatan bertahan sampai pilihan itu selesai diproses.
- Implemented: ya.
- Tested: 252 tes frontend lolos, 4 di antaranya baru. Cek tipe dan build berhasil.
- Live verified: halaman kasus ya, lewat mode demo. Keputusan supervisor tersimpan di detik ke-12 dan peringatannya langsung hilang, padahal data masih dimuat ulang sampai detik ke-24. Laporan perintah kerja dan ubah stok belum, karena keduanya mengubah data asli.
- Deployed: ya.

## QA-29, pesan teknisi keliru

Ditemukan 24 Desember saat mengecek PR 10 di mode demo, skenario "Stok gudang habis", kasus C-0160. Diperbaiki di branch `yafi`, PR: https://github.com/farrasmumtaz/manual-mechanic/pull/11. CI 8 dari 8 hijau, di-merge ke `main` 24 Desember tanpa review Farras, dan sudah tayang di https://manualmechanic.vercel.app.

- Setelah supervisor menekan "Tugaskan teknisi", layar menulis "Belum ada teknisi yang tersedia". Di server, WO-0055 sudah ditugaskan ke Fajar Nugroho.
- Penyebab: halaman mengambil perintah kerjanya lewat `/api/cases/:id/context` dengan batas 15 detik (`api.ts`). Permintaannya melewati batas, lalu `Cases.tsx` menyembunyikan kegagalan itu dan menganggap tidak ada teknisi. Pemuatan ulang berikutnya mulai tepat 15 detik setelah keputusan tersimpan, sesuai batas itu.
- Perbaikan: kalau pengambilan pertama gagal, nama teknisi diambil dari data kasus setelah halaman dimuat ulang. Kalau itu juga gagal, tertulis "Nama teknisinya belum bisa dimuat. Lihat di halaman Perintah kerja." Teks barunya sudah ada di 7 bahasa.
- Implemented: ya.
- Tested: 255 tes frontend lolos, 3 di antaranya baru. Cek tipe dan build berhasil.
- Live verified: ya, lewat mode demo (kasus C-0162). Kegagalannya disimulasikan dengan memblokir permintaan itu di browser. Layar menulis namanya belum bisa dimuat, lalu berganti menjadi "Fajar Nugroho akan memeriksa Pump-03" setelah pemuatan berikutnya, sekitar 40 detik kemudian.
- Deployed: ya.

## QA-11 dan sisa QA-12

Dikerjakan 24 Desember di branch `yafi`, PR: https://github.com/farrasmumtaz/manual-mechanic/pull/12. CI 8 dari 8 hijau, di-merge ke `main` 24 Desember tanpa review Farras, atas keputusan Yafi (commit 4b96a39).

- QA-11: nomor kasus sekarang ikut tersimpan kalau formulir dibuka dari halaman kasus, Tugas saya, atau permintaan di Stok. Kalau pengguna mengganti mesin atau bagiannya, nomor kasus tidak dipakai.
- QA-11: kalau pemeriksaan terakhir milik kasus lain, formulir meminta hasil pemeriksaan untuk kasus ini. Server memang mensyaratkan pemeriksaan per kasus.
- QA-11: halaman kasus dimuat ulang setelah hasil pemeriksaan tersimpan. Sebelumnya masih menampilkan data lama.
- QA-12: kalimat data sensor, alasan permintaan pembelian, dan daftar sumber bukti ditambahkan di 7 bahasa, 18 teks. Tanda desimal di kalimat sensor mengikuti bahasanya.
- QA-12: pelakunya tidak disebut dua kali lagi di "Langkah berikutnya".
- Implemented: ya.
- Tested: 273 tes frontend lolos, 18 di antaranya baru. Cek tipe dan build berhasil.
- Live verified: QA-11 ya, lewat mode demo, dari Tugas saya dan dari halaman kasus. Pemeriksaan milik C-0166 tidak dipakai untuk C-0168, formulirnya meminta hasil baru. Halaman kasus memuat data baru begitu dibuka lagi, servernya butuh 7,2 detik. Jalur dari Stok belum, karena tidak ada permintaan pembelian di sesi demo.
- Live verified: QA-12 sebagian. Kalimat sensor, sumber bukti, dan "Langkah berikutnya" sudah dicek dalam bahasa Inggris. Alasan permintaan pembelian dan 6 bahasa lain belum dilihat di situs asli.
- Deployed: ya, 24 Desember sekitar pukul 21.17.

Sisa QA-12 yang ditemukan saat pengecekan ini:

- "Hari ini, 23.24" di jadwal perintah kerja. Fungsi `when` di `plain.ts` menggabungkan kata dan jam, dan gabungannya tidak ada di kamus.
- Contoh isian di kotak teks panjang tetap Indonesia. `localize.ts` melewati semua `textarea`, padahal terjemahannya sudah ada.
- Kalimat tetap dari server yang belum ada di kamus: "Tidak ada gangguan terdeteksi pada cakupan model untuk {mesin}." dan "{bagian}: mendekati gagal total".
- Status mentah tampil di "This case is now tidak_ada_gangguan".

Keempatnya sudah diperbaiki 24 Desember malam, PR: https://github.com/farrasmumtaz/manual-mechanic/pull/13. CI 8 dari 8 hijau, di-merge ke `main` tanpa review Farras, atas keputusan Yafi (commit ab9e9c3). Tiga kalimat lain di halaman yang sama ikut ditambahkan: deviasi sensor, "semua sensor valid", dan "Kasus … dibuat". Totalnya 7 teks di 7 bahasa.

- Implemented: ya.
- Tested: 285 tes frontend lolos, 11 di antaranya baru. Cek tipe dan build berhasil.
- `plain.test.ts` sebelumnya tidak pernah dijalankan, karena `vitest.config.ts` hanya mengambil file `.test.tsx`. Sekarang ikut dijalankan, dan tes lamanya lolos.
- Live verified: ya, lewat mode demo dalam bahasa Inggris. Enam bahasa lain belum dilihat di situs asli.
- Deployed: ya, 24 Desember sekitar pukul 21.50.

## QA-05 dan QA-28, bagian backend

Dikerjakan 24 Desember malam di branch `yafi`, dengan izin Farras. `main` ditarik dulu, tidak ada konflik. PR: https://github.com/farrasmumtaz/manual-mechanic/pull/14. CI 8 dari 8 hijau, di-merge ke `main` tanpa review Farras, atas keputusan Yafi (commit c6695de).

- QA-05: angka stok di demo dibaca dari gudang asli, yang isinya 6. Sekarang stoknya ditentukan skenario: SP-002 berisi 0 di empat skenario katup, SP-001 berisi 2 di skenario stok tersedia. Skenario sensor rusak tidak diubah.
- QA-05: angka yang sama dipakai di formulir pembelian, halaman Stok, detail bagian mesin, asisten, dan agent. Barang yang diterima di demo menambah stok demo saja. Stok gudang asli tidak berubah.
- QA-28: permintaan tertulis "Pembelian sudah dibuat" selama pesanan yang masih berlaku mencukupi jumlahnya. Kalau pesanannya ditolak atau dibatalkan, permintaannya kembali "Perlu dibelikan". Status ini dihitung saat dibaca, jadi tidak ada data lama yang diubah.
- QA-28: halaman Stok langsung mengambil status baru setelah pesanan dibuat atau dibatalkan. Status barunya ada di 7 bahasa.
- Laporan kasus masih menulis status permintaan yang lama.
- Implemented: ya.
- Tested: 489 tes backend lolos dan 1 dilewati, dengan layanan ML asli menyala, 10 di antaranya baru. 287 tes frontend lolos, 2 di antaranya baru. Cek tipe dan build keduanya berhasil.
- CI pertama gagal karena tes baru menghabiskan batas pembukaan sesi demo, sehingga tes demo lain ditolak. Tesnya diperbaiki, kode aplikasinya tidak berubah.
- Live verified: ya, lewat mode demo dalam bahasa Inggris. Gudang asli tetap 6 setelah pengecekan.
- Belum dilihat di situs asli: permintaan yang pesanannya ditolak supervisor (belum ada tesnya, baru dari kode), dan tiga skenario katup lainnya (sudah ada tesnya).
- Deployed: ya, 24 Desember sekitar pukul 22.45.

## Merge ke main

- Sebelum merge, ketiga branch disesuaikan dengan perubahan `main` pada sore 24 Desember, yang bentrok dengan `App.tsx`, `Cases.tsx`, `types.ts`, dan kamus bahasa.
- Tested: 248 tes frontend lolos pada kode gabungan, dan isinya sama persis dengan `main` setelah merge. CI ketiga PR 8 dari 8 hijau, CI `main` setelah merge hijau (commit 6acc4d5).
- PR di-merge tanpa review Farras, atas keputusan Yafi.

## Perlu Farras

- Tes backend `scalable-c3.spec.ts` kadang gagal di CI dengan `C3_DISK_MEMORY_BUDGET_EXHAUSTED`. Terjadi di `main` commit 2972f92, lalu lolos di PR yang memuat kode backend yang sama.

- QA-03: `/api/overview` dulu 4 sampai 23 detik, sekarang sekitar 0,4 detik. Sisanya ada di bagian "QA-03, sisa untuk Farras".
- QA-10: `/api/components` membaca status mesin dari memori tanpa memperbaruinya (`components.service.ts:314`), sedangkan `/readings` menghitung ulang. Hasilnya bisa berbeda. Ini dari membaca kode, belum terlihat langsung: 5 kali dicek di production, keduanya sama.
- QA-11: bagian frontend sudah tayang. Yang perlu dijawab Farras: apakah komponen demo dengan identitas "simulated" memang harus tetap tertahan.
- QA-21: C-0136 berstatus `menunggu_klarifikasi` tanpa pertanyaan, dan isinya bertentangan. Daftar kasus juga tidak mengirim `question`, jadi Tugas saya masih menulis "Jawab pertanyaan" untuk kasus seperti ini.

## QA-12, jejak AI dan isi email

Dikerjakan 24 Desember sekitar pukul 23.00. Perbaikannya di frontend, backend tidak berubah.

Batas QA-12: semua kalimat tetap dari server di halaman masalah dan pratinjau email. Yang tidak termasuk: teks bebas dari model AI, catatan yang diketik orang, judul buku manual, nama alat seperti `get_sensor_data`, kode status, dan email asli yang dikirim (tetap Indonesia, karena server tidak menyimpan bahasa penerima).

- Kalimatnya dikumpulkan langsung dari kode backend, bukan dari yang kebetulan terlihat. 224 kalimat ditambahkan di 7 bahasa.
- Ikut diterjemahkan karena ada di halaman yang sama: ringkasan masalah, pertanyaan ke teknisi, sumber bukti, letak di buku manual ("bagian 1.2, referensi umum"), dan ringkasan awal enam skenario demo.
- Tes baru membaca kode backend. Kalau ada kalimat baru di server yang belum diterjemahkan, CI gagal.
- Implemented: ya.
- Tested: 314 tes frontend lolos, 27 di antaranya baru. Satu tes merender kasus asli demo C-0176 dalam 7 bahasa dan mencari kata Indonesia; dengan kamus lama tes itu gagal, sekarang lolos. Cek tipe dan build berhasil.
- Terjemahan belum dibaca penutur asli.
- Deployed: ya, 24 Desember sekitar pukul 23.27. PR: https://github.com/farrasmumtaz/manual-mechanic/pull/15, CI 8 dari 8 hijau, commit merge f1c6d44.
- Live verified: sebagian. Demo C-0188 dibuka dalam bahasa Inggris dan Jerman, sebelum dan sesudah disetujui supervisor. Jejak AI (19 langkah), pratinjau email, ringkasan, dan sumber bukti lolos. Lima bahasa lain hanya dicek lewat tes.

Setelah PR 15, dua kalimat masih Indonesia di situs asli:

- "Referensi umum tersedia. Periksa identitas komponen dan manual yang berlaku bersama teknisi." di "Dasar dari manual".
- "Work order … dibuat" di linimasa kasus.

Penyebabnya: tes hanya membaca file server yang didaftarkan, dan dua tempat ini belum masuk daftar. Keduanya sudah ditambahkan, dan ternyata ada 16 kalimat yang kurang.

- Implemented: ya, 16 kalimat di 7 bahasa.
- Tested: 317 tes frontend lolos. Tes halaman kasus sekarang juga memuat linimasa dan saran manual. Cek tipe dan build berhasil.
- Deployed: ya, 24 Desember sekitar pukul 23.38. PR: https://github.com/farrasmumtaz/manual-mechanic/pull/16, CI 8 dari 8 hijau, commit merge cb5c43d.
- Live verified: ya, lewat demo skenario stok habis. C-0200 (menunggu keputusan) dan C-0198 (sudah disetujui) dibaca dalam 7 bahasa dan dicari kata Indonesianya: tidak ada, selain judul buku manual dan nama mesin. Lima skenario demo lain hanya dicek lewat tes.

Di luar batas QA-12 dan masih Indonesia: isi "Lihat laporan" dan file unduhannya (dibuat server sebagai satu dokumen), serta sebagian pesan galat dari server.

## QA-03, sisa untuk Farras

Diukur di situs asli lewat mode demo, 24 Desember 23.45–23.58, setelah commit 7dbe9ab live.

| Yang diukur | Sebelum | Sekarang |
|---|---|---|
| `/api/overview`, server sudah aktif | 4–23 detik | 0,35–0,5 detik |
| `/api/overview`, pembukaan pertama | 11,4 detik | 4,7 dan 7,6 detik |
| `/api/overview`, 8 permintaan bersamaan | belum pernah diukur | 0,4–11,3 detik |
| Cek mesin, dari klik sampai halaman masalah | belum pernah diukur | 0,4 detik |
| Setujui masalah | 16–20 detik (angka Farras) | 0,6 detik |

Penyebab utama: server di Washington, database di Singapura. Sudah dibetulkan Farras.

Penyebab sisanya, layanan ML:

- `updateStatus` di `monitor.service.ts` meminta satu prediksi per mesin, jadi 6 permintaan ke ML, dan ML mengerjakannya bergantian.
- Diukur di laptop dengan `ml/artifacts/model.joblib`: 1 mesin 395 ms, 6 mesin dalam satu panggilan 397 ms, 24 permintaan bersamaan 8,6 detik.
- Sebagian besar waktunya dipakai menyiapkan pekerja paralel (`n_jobs=-1`). Dengan `n_jobs=1` hasilnya sama persis dan waktunya 164 ms.
- Layanan ML masih di Washington (`iad1`), sekitar 0,4 detik per panggilan ringan.
- Belum dipastikan: berapa bagian dari 7,6 detik itu yang berasal dari ML yang baru dinyalakan.

Usul:

1. Set `n_jobs = 1` pada model saat dimuat di `ml/app.py`.
2. Tambah endpoint yang menerima beberapa mesin sekaligus, lalu pakai di `updateStatus`.
3. Pindahkan layanan ML ke Singapura juga.

Frontend: tidak ada yang perlu diubah. Dari 8,3 detik pembukaan pertama, 7,6 detik menunggu `/api/overview`.
