# Demo ManualMechanic (FE-03)

Diperbarui 26 Desember 2026. Semua adegan dicoba 25 Desember pukul 18.07–18.12 WIB di https://manualmechanic.vercel.app lewat Brave, mode demo, bahasa Indonesia. Frontend yang tayang saat itu sama dengan `main` di `d3e3c1e`.

Adegan 2, 3, dan 6 dicoba lagi pukul 21.29–21.31 WIB setelah PR 24, dengan `main` di `fffc1ba`. Ketiganya berjalan sampai selesai. Yang berubah: tulisan "keyakinan" di layar menjadi "Skor model (eksperimental)", dan kondisi mesin diperiksa lagi saat supervisor menyetujui. Pukul 21.33 semua adegan 1–7 dijalankan lagi dengan skrip di Edge, mode demo, dan semuanya selesai.

Tanggal 26 Desember pukul 01.51–01.53 semua adegan dijalankan lagi dengan skrip yang sama, dengan `main` di `bdc79cf` (setelah logo baru, PR 29, dan PR 30). Semuanya selesai, dan gambarnya diambil dari situ. Yang baru di layar: tombol **Lihat alasan model** di halaman kasus. Tombol itu tidak dipakai di storyboard ini, dan narasinya tidak berubah.

Urutan dan narasinya mengikuti naskah tim, [`DEMO_SCRIPT.md`](DEMO_SCRIPT.md).

Yang berubah dari storyboard 24 Desember:

- Durasinya 2 menit 50 detik, sebelumnya 4 menit. Menurut naskah tim, batas panitia 90 detik sampai 3 menit.
- Kasus risiko sedang tidak lagi langsung dijadwalkan. Semua perbaikan menunggu supervisor (commit `3ec6c6a`). Narasi "teknisi langsung dijadwalkan" sudah salah.
- Cerita pembelian memakai skenario **Stok gudang habis, harus membeli**, karena stok kumparan katup di demo sekarang benar 0.

## Persiapan

1. Jangan masuk dengan akun tim. Pilih bahasa Indonesia di halaman masuk.
2. Buka **Pengaturan sistem** dan pastikan **Jawaban AI lengkap** menyala.
3. Lakukan satu latihan penuh, dan tutup kotak "Selamat datang" di peran Teknisi dan Supervisor.
4. Klik **Keluar demo**, muat ulang halaman, lalu mulai merekam dari halaman masuk.
5. Rekam dalam satu pengambilan, minimal 720p. Kalau gagal, ulangi dari awal. Menurut naskah tim, suntingan tidak boleh menyembunyikan error atau percobaan ulang.
6. Nomor kasus, perintah kerja, dan pembelian berbeda di setiap sesi. Jangan disebut di narasi.

## Storyboard (2 menit 50 detik)

| Waktu | Halaman | Narasi | Expected output | Status fitur | Fallback |
|---|---|---|---|---|---|
| 0:00–0:20 | Halaman masuk. Klik **Coba demo**, pilih **Stok gudang habis, harus membeli**, lalu **Mulai demo** | "Saat mesin hidrolik pabrik bermasalah, data sensor, manual, stok, dan penawaran supplier tersebar di banyak tempat. ManualMechanic menyatukannya dengan agen AI. Semua data di video ini adalah data latihan." | Tugas saya, kartu Pump-03 "Katup lambat bereaksi", tanda Mendesak, label DEMO | Berfungsi, kasus pertamanya disiapkan | [1](demo-fe03/1-tugas-saya.jpg). Muat ulang, lalu mulai demo lagi |
| 0:20–0:55 | **Tanya asisten**, ketik `Analisis Pump-03`, **Kirim**, lalu **Buka masalah**. Buka **Lihat data sensor dan manual**, gulir ke **Catatan langkah sistem** | "Teknisi cukup memberi satu perintah. Agen memilih alatnya sendiri: membaca sensor, memastikan datanya valid, mendeteksi anomali, memperkirakan gangguan, lalu mencari panduan di manual. Setiap langkah tercatat di sini. Dugaannya, katup lambat bereaksi. Karena risikonya tinggi, agen berhenti dan menunggu keputusan manusia." | Kasus baru, "Perlu keputusan" dan "Risiko tinggi", belum ada perintah kerja, 7 sampai 9 langkah tercatat, jangan sebut jumlahnya | Berfungsi, sensor simulasi. Kata-kata jawabannya bisa berbeda | [2a](demo-fe03/2-jawaban-asisten.jpg), [2b](demo-fe03/2-kasus-katup.jpg), [2c](demo-fe03/2-catatan-langkah.jpg) |
| 0:55–1:13 | Halaman kasus, **Coba sebagai** Supervisor, klik **Tugaskan teknisi** | "Teknisi tidak bisa menyetujui tindakan ini. Setelah supervisor menyetujuinya, barulah perintah kerja dibuat dan teknisi yang tersedia dijadwalkan." | "Berhasil ditugaskan", status "Sedang dikerjakan" | Berfungsi | [3a](demo-fe03/3-keputusan-supervisor.jpg), [3b](demo-fe03/3-teknisi-ditugaskan.jpg) |
| 1:13–1:38 | Halaman kasus, peran Teknisi, **Siapkan suku cadang**. Pilih **Perlu ganti suku cadang**, isi `Koil katup panas`, klik **Simpan dan cek stok**, lalu **Ajukan pembelian** | "Dugaan sistem tetap dipastikan teknisi di mesin. Stok gudang nol, jadi sistem membandingkan harga, ongkos kirim, waktu tiba, dan garansi dari tiga supplier contoh. Teknisi hanya bisa mengajukan, bukan menyetujui." | "Stok gudang 0, kurang dari 1 yang dibutuhkan". Rp3.070.000 tiba 6 hari, Rp3.220.000 tiba 3 hari, Rp3.600.000 tiba 1 hari | Berfungsi, supplier dan harga contoh | [4a](demo-fe03/4-pemeriksaan.jpg), [4b](demo-fe03/4-pilih-supplier.jpg) |
| 1:38–2:00 | Halaman pembelian, peran Supervisor. Klik **Setujui pembelian**, **Kirim pesanan ke supplier**, **Catat barang diterima** | "Supervisor menyetujui, baru pesanan bisa dikirim. Di demo ini tidak ada supplier sungguhan yang dihubungi. Stok bertambah setelah barang dicatat diterima, bukan saat dipesan." | "Sudah disetujui", "Dalam perjalanan", lalu "Barang sudah diterima" | Persetujuan dan pencatatan berfungsi, pengiriman simulasi | [5a](demo-fe03/5-persetujuan.jpg), [5b](demo-fe03/5-disetujui.jpg), [5c](demo-fe03/5-dikirim-simulasi.jpg), [5d](demo-fe03/5-barang-diterima.jpg) |
| 2:00–2:35 | **Keluar demo**, pilih **Stok gudang masih cukup**, **Mulai demo**. **Tanya asisten**, ketik `Pump-03 terdengar kasar`, **Buka masalah**, tunjukkan **Penilaian bukti**. Peran Supervisor, **Tugaskan teknisi**, lalu buka **Perintah kerja** | "Sekarang keadaan lain, dengan satu keluhan singkat dari teknisi. Agen mencocokkan keluhan itu dengan data sensor dan menduga ada kebocoran di dalam pompa. Skor modelnya di atas delapan puluh persen, tetapi itu bukan bukti kerusakan. Jadi agen menyiapkan rencana dan menunggu. Setelah supervisor menyetujui, perintah kerja dan jadwal teknisi dibuat otomatis." | "Risiko sedang", "Perlu keputusan", "Skor model 86% (eksperimental)". Setelah ditugaskan, ada satu perintah kerja dengan nama teknisi dan jadwal | Berfungsi, sensor simulasi | [6a](demo-fe03/6-keluhan-asisten.jpg), [6b](demo-fe03/6-kasus-pompa.jpg), [6c](demo-fe03/6-penilaian-bukti.jpg), [6d](demo-fe03/6-berhasil-ditugaskan.jpg), [6e](demo-fe03/6-perintah-kerja.jpg) |
| 2:35–2:50 | **Ruang kendali** | "Model kami belum diuji di mesin pabrik sungguhan, dan itu langkah berikutnya. ManualMechanic: agen AI yang bekerja, manusia yang memutuskan." | Denah 3D enam mesin, Pump-03 "Waspada" | Berfungsi, sensor simulasi | [7](demo-fe03/7-ruang-kendali.jpg) |

Tambahan dari naskah tim ada di adegan 6: buka **Perintah kerja**. Panel "Berhasil ditugaskan" hanya menulis nama teknisi. Nomor dan jadwalnya tampil di halaman Perintah kerja.

Tunggu sampai peran selesai berganti sebelum menekan **Siapkan suku cadang**. Saat dicoba terlalu cepat, yang terbuka malah daftar pembelian kosong.

Tombol **Tugaskan teknisi** ada di kolom kanan dan perlu digulir sedikit di layar laptop.

Kalau setelah menyetujui muncul "Rencana belum bisa disetujui", kondisi mesinnya berubah sejak dianalisis. Klik **Periksa kondisi terbaru**, lalu setujui lagi. Saat merekam, lebih aman mulai demo dari awal. Ini belum pernah muncul saat dicoba, baru dibaca dari kode.

Kalau situs tidak bisa dibuka sama sekali saat presentasi, putar rekaman lengkap. Simpan salinannya di laptop.

## Lama menunggu

Diukur satu kali, dari klik sampai layar berubah.

| Langkah | Detik |
|---|---|
| Jawaban asisten | 4,0 dan 3,2. Setelah PR 24, dua kali dicoba: adegan 2 sekitar 4 dan 11, adegan 6 di atas 11 dan sekitar 22. Naskah tim mencatat 4 sampai 11 |
| Simpan dan cek stok | 0,3 |
| Ajukan pembelian | 0,8 |
| Setujui pembelian | 0,4 |
| Kirim pesanan | 0,5 |
| Catat barang diterima | 0,4 |

Pembukaan pertama setelah server lama tidak dipakai bisa 5–8 detik (QA-03). Buka aplikasinya sebentar sebelum merekam.

## Status fitur

Berfungsi, dicoba di production lewat mode demo:
- Analisis lewat asisten, dugaan penyebab, sumber manual, dan catatan langkah agen.
- Risiko tinggi dan risiko sedang sama-sama menunggu supervisor. Perintah kerja baru ada setelah **Tugaskan teknisi**.
- Pemeriksaan teknisi, cek stok, perbandingan supplier, pengajuan, persetujuan orang lain, pencatatan barang.

Simulasi atau contoh:
- Semua data sensor. Pump-03 di demo memutar rekaman data UCI, yaitu alat uji hidrolik, bukan mesin pabrik. Model AI juga dilatih dengan data itu.
- Kasus pertama di Tugas saya. Isinya disiapkan di kode. Yang hasil model adalah kasus baru dari asisten.
- Email ke supervisor. Hanya pratinjau, tidak dikirim.
- Supplier, harga, dan waktu kirim.
- Pesan ke supplier. Aplikasi menulis "Pesanan terkirim ke supplier", padahal tidak ada supplier sungguhan yang dihubungi.
- Stok yang bertambah hanya berlaku di sesi demo itu.

Tidak dicek ulang hari ini, menurut tes 24 Desember belum bisa dipakai di demo:
- Pencarian di Basis pengetahuan.
- Menugaskan teknisi pilihan sendiri dan menyelesaikan perintah kerja.
- Skenario gangguan bertahap di simulator.

## Yang jangan ditampilkan atau dibacakan

- "Keyakinan 100%" di adegan 2. Itu keyakinan model, bukan ketepatan.
- Kalimat "Tekanan dan aliran oli turun" di adegan 6. Menurut pengecekan 24 Desember, tekanannya hampir sama dengan kondisi sehat dan aliran hanya turun 3%.
- Bagian "Kesiapan pengadaan" yang tertulis "Tertahan". Letaknya tepat di bawah Penilaian bukti, jadi berhenti menggulir sebelum sampai ke sana.
- Akurasi di mesin nyata, atau penghematan waktu dan biaya. Belum ada pengukurannya.

Kalau juri bertanya kenapa di adegan 6 asisten menulis sensor masih normal padahal dugaannya 86% bocor, jawab apa adanya: deteksi anomali dan model penebak gangguan memberi hasil berbeda, jadi teknisi harus memeriksa mesinnya.

## Daftar gambar dan rekaman untuk Rafi

Folder `docs/demo-fe03/` berisi 18 gambar ukuran penuh (1920×1080), diambil 26 Desember pukul 01.51–01.53 di mode demo, setelah logo baru dan PR 30, dan siap dipakai untuk pitch. Gambar di `lama-24des/` menunjukkan alur lama, jangan dipakai.

| No | Yang diambil | Bentuk | Status |
|---|---|---|---|
| 1 | Jawaban asisten sampai Catatan langkah sistem | Rekaman 20 detik dan gambar | Gambar siap (2a–2c), rekaman belum |
| 2 | Supervisor memutuskan, teknisi ditugaskan | Rekaman 10 detik dan gambar | Gambar siap (3a, 3b), rekaman belum |
| 3 | Teknisi mencatat pemeriksaan | Gambar | Siap (4a) |
| 4 | Perbandingan tiga supplier | Gambar | Siap (4b) |
| 5 | Pembelian disetujui sampai barang diterima | Rekaman 15 detik dan gambar | Gambar siap (5a–5d), rekaman belum |
| 6 | Keluhan teknisi, risiko sedang, perintah kerja | Gambar | Siap (6a–6e) |
| 7 | Ruang kendali, Pump-03 waspada | Rekaman 10 detik dan gambar | Gambar siap (7), rekaman belum |
| 8 | Alur lengkap adegan 1–7 | Rekaman 2 menit 50 detik | Belum |

Yang jangan dipakai di pitch:
- Angka di gambar halaman masuk (Rp 14.8M, 186 bar, 24 sets). Itu hiasan.
- Akurasi model 98–99% tanpa penjelasan. Pada pembagian data berurutan, akurasi katup hanya 0,35 dan akumulator 0,28 (`DATASET.md`).
- Nama akun, kata sandi, atau halaman Tim.

## Cek sebelum merekam

- Pump-03 harus **Kritis** di skenario stok habis dan **Waspada** di skenario stok cukup. Kalau tertulis "Belum bisa dinilai", layanan ML sedang mati.
- Satu sesi demo berlaku 4 jam, 400 panggilan data, dan 10 kali ulang. Mulai sesi baru sebelum merekam.
- Baca dulu jawaban asisten di adegan 2. Kata-katanya berubah setiap kali, dan kadang menulis "keyakinan 100%" atau "sensor normal". Kalau itu muncul, ulangi demo sebelum merekam.
- Rekam setelah kode selesai, karena versi di video harus sama dengan versi yang dikumpulkan. Kalau aturan agent atau mode demo berubah lagi, coba ulang adegan 2, 3, dan 6.
- Tanggal supplier contoh tidak lagi habis pada 7 Januari 2027. Sudah diperbaiki Farras (commit `6b63f20`).

## Belum selesai

- Latihan penuh dengan narasi dan mengukur waktunya.
- Merekam nomor 1, 2, 5, 7, dan 8, lalu mengirim gambar dan rekamannya ke Rafi.
