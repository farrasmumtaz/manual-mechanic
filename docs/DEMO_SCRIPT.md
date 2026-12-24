# Skrip video demo (target 4 menit 30 detik)

Skrip ini mengikuti mode **Coba demo** pada aplikasi. Ada enam unit (`Pump-01` sampai `Pump-06`), dan unit yang bermasalah selalu **Pump-03**. Video memakai dua contoh keadaan:

1. **Stok gudang habis, harus membeli**: gangguan katup berisiko tinggi, menunggu supervisor, lalu pembelian suku cadang.
2. **Stok gudang masih cukup**: gangguan pompa berisiko sedang, agent bertindak sendiri.

**Tech League 2026 membatasi video demo 90 detik sampai 3 menit, jadi skrip ini harus dipotong sebelum direkam untuk lomba tersebut.** Tulisan **tebal** adalah nama tombol, menu, atau pilihan di layar.

## Persiapan sebelum merekam

- Pakai layar lebar (laptop atau monitor), bahasa **Indonesia**, dan browser yang tidak sedang masuk dengan akun tim.
- Buka **Coba demo** sekali sebagai latihan. Ganti **Coba sebagai** ke Teknisi, Supervisor, dan Pengadaan, lalu tutup jendela "Selamat datang" dengan **Mulai bekerja**. Jendela itu muncul sekali untuk tiap peran di browser yang sama.
- Buka **Pengaturan sistem** (ikon geser di kanan atas) dan matikan **Jawaban AI lengkap** bila menyala. Adegan 7 ditulis untuk mode aturan, supaya jawabannya tidak bergantung pada kuota atau kecepatan Gemini.
- Setelah latihan, tekan **Keluar demo** dan muat ulang halaman, sehingga rekaman dimulai dari halaman masuk.
- Mulai sesi baru tepat sebelum merekam. Satu sesi berlaku 4 jam dan dibatasi 400 panggilan ke server, termasuk pembaruan data otomatis.
- Jangan merekam nama pengguna, kata sandi, atau notifikasi pribadi.

## Ringkasan waktu

| Adegan | Waktu | Durasi | Isi |
|---|---|---|---|
| 1 | 0:00–0:25 | 25 dtk | Masalah dan pembukaan demo |
| 2 | 0:25–0:55 | 30 dtk | Enam unit, Pump-03 kritis |
| 3 | 0:55–1:35 | 40 dtk | Agent memeriksa dan memberi alasan |
| 4 | 1:35–2:05 | 30 dtk | Keputusan supervisor |
| 5 | 2:05–2:40 | 35 dtk | Pemeriksaan teknisi dan pilihan supplier |
| 6 | 2:40–3:15 | 35 dtk | Persetujuan, pengiriman, penerimaan |
| 7 | 3:15–3:55 | 40 dtk | Risiko sedang, agent bertindak sendiri |
| 8 | 3:55–4:30 | 35 dtk | Batasan dan penutup |

## Adegan 1: Masalah (0:00–0:25)

**Layar:** halaman masuk ManualMechanic, lalu halaman "Pilih contoh keadaan".

**Aksi:**
1. Tahan halaman masuk beberapa detik, lalu klik **Coba demo**.
2. Pilih **Stok gudang habis, harus membeli**, lalu klik **Mulai demo**.

**Narasi:**
> Saat mesin hidrolik bermasalah, teknisi harus membaca sensor, mencari manual, mengecek stok, dan menunggu persetujuan. Koordinasi itu sering memakan waktu. ManualMechanic adalah agen AI yang menyatukan langkah tersebut. Semua data di video ini adalah data latihan.

## Adegan 2: Enam unit, satu yang kritis (0:25–0:55)

**Layar:** Tugas saya, lalu Ruang kendali dengan peta 3D.

**Aksi:**
1. Tunjukkan tugas "Katup lambat bereaksi" untuk Pump-03 di **Tugas saya**.
2. Buka menu **Ruang kendali** dan tunggu peta 3D selesai dimuat.
3. Klik label **Pump-03** pada peta. Bagian mesin terpisah dan katup proporsional bertanda merah.

**Narasi:**
> Kami masuk sebagai teknisi. Ruang kendali menampilkan enam unit hidrolik. Lima unit normal, sedangkan Pump-03 kritis. Saat dipilih, mesin terurai menjadi bagian-bagiannya. Dugaan masalahnya ada di katup proporsional. Gambar ini ilustrasi, dan data sensornya simulasi dari dataset publik UCI.

## Adegan 3: Agent memeriksa dan memberi alasan (0:55–1:35)

**Layar:** halaman mesin Pump-03, lalu halaman masalah yang baru dibuat.

**Aksi:**
1. Klik **Buka halaman mesin**, lalu klik **Periksa mesin ini**.
2. Tunjukkan lencana **Perlu keputusan** dan **Risiko tinggi**.
3. Gulir ke **Lihat data sensor dan manual**, buka, lalu gulir perlahan sampai **Catatan langkah sistem**.

**Narasi:**
> Kami minta agent memeriksa mesin ini. Agent membaca sensor, memastikan datanya valid, mendeteksi anomali, lalu memperkirakan bagian yang terganggu. Setelah itu agent mencari riwayat dan panduan di manual. Setiap langkah tercatat dan bisa diperiksa. Angka keyakinan menunjukkan seberapa yakin model, bukan persentase kerusakan, dan belum diuji pada mesin nyata. Karena risikonya tinggi, agent berhenti dan menunggu keputusan manusia.

## Adegan 4: Keputusan supervisor (1:35–2:05)

**Layar:** halaman masalah yang sama, panel kanan.

**Aksi:**
1. Gulir ke atas dan tunjukkan panel "Menunggu supervisor".
2. Ubah **Coba sebagai** menjadi **Supervisor**.
3. Biarkan pilihan **Pilihkan untuk saya**, lalu klik **Tugaskan teknisi**.
4. Tunjukkan pesan "Berhasil ditugaskan" beserta nama teknisinya.

**Narasi:**
> Teknisi tidak bisa menyetujui tindakan berisiko tinggi. Kami berganti peran menjadi supervisor. Supervisor membaca alasannya, lalu menyetujui. Baru sekarang agent membuat perintah kerja, memilih teknisi yang tersedia, dan menjadwalkannya. Karena stok kosong, agent juga mencatat permintaan suku cadang.

## Adegan 5: Pemeriksaan teknisi dan pilihan supplier (2:05–2:40)

**Layar:** halaman masalah, lalu Beli suku cadang.

**Aksi:**
1. Ubah **Coba sebagai** menjadi **Teknisi**, lalu klik **Siapkan suku cadang**.
2. Pilih **Perlu ganti suku cadang**. Kumparan katup proporsional (`COIL-PR24-55`) sudah terpilih.
3. Isi "Apa yang Anda temukan?" dengan `Koil katup panas dan respons katup lambat`.
4. Klik **Simpan dan cek stok**. Tunjukkan stok 0 dan tiga supplier demo.
5. Biarkan pilihan yang sudah ditandai, lalu klik **Ajukan pembelian**.

**Narasi:**
> Dugaan sistem tetap harus dipastikan di mesin. Teknisi mencatat temuannya dan memilih suku cadang yang cocok. Stok gudang nol, jadi sistem membandingkan tiga supplier contoh dari harga, ongkos kirim, waktu tiba, dan garansi. Teknisi mengajukan pembelian, tetapi tidak bisa menyetujui pengajuannya sendiri.

## Adegan 6: Persetujuan sampai barang diterima (2:40–3:15)

**Layar:** halaman detail pembelian, lalu Stok suku cadang.

**Aksi:**
1. Ubah **Coba sebagai** menjadi **Supervisor**, lalu klik **Setujui pembelian**.
2. Ubah **Coba sebagai** menjadi **Pengadaan**, lalu klik **Kirim pesanan ke supplier**.
3. Klik **Catat barang diterima**.
4. Buka menu **Stok suku cadang** dan tunjukkan stok kumparan katup menjadi 1.

**Narasi:**
> Supervisor menyetujui pembelian. Bagian pengadaan mengirim pesanan, dan di demo ini tidak ada supplier sungguhan yang dihubungi. Stok belum berubah saat pesanan dikirim. Setelah barang dicatat diterima, stok kumparan katup naik dari nol menjadi satu. Setiap keputusan tersimpan di riwayat.

## Adegan 7: Risiko sedang, agent bertindak sendiri (3:15–3:55)

**Layar:** "Pilih contoh keadaan", Tanya asisten, lalu halaman masalah.

**Aksi:**
1. Klik **Keluar demo**. Halaman "Pilih contoh keadaan" langsung terbuka.
2. Pilih **Stok gudang masih cukup**, lalu klik **Mulai demo**.
3. Buka menu **Tanya asisten**, ketik `Pump-03 terdengar kasar`, lalu klik **Kirim**.
4. Tunjukkan nomor perintah kerja, nama teknisi, dan jadwal pada jawaban.
5. Klik **Buka masalah** dan tunjukkan **Risiko sedang**.

**Narasi:**
> Sekarang keadaan yang berbeda. Teknisi cukup menulis keluhan. Agent mencocokkannya dengan data sensor dan menduga kebocoran di dalam pompa. Keyakinan model melewati ambang delapan puluh persen dan risikonya sedang. Maka agent langsung mengecek stok, membuat perintah kerja, menjadwalkan teknisi, dan mencatat notifikasi. Otonominya mengikuti tingkat risiko.

## Adegan 8: Batasan dan penutup (3:55–4:30)

**Layar:** halaman masalah dari adegan 7, lalu Ruang kendali.

**Aksi:**
1. Buka **Lihat data sensor dan manual** dan tahan pada kalimat "Angkanya belum diuji pada mesin nyata."
2. Buka menu **Ruang kendali** dan akhiri pada peta enam unit.

**Narasi:**
> Kami ingin jujur tentang batasannya. Model dilatih dengan data satu alat uji, bukan mesin pabrik. Akurasinya di mesin nyata belum terbukti, dan transaksi di video ini hanya simulasi. Langkah berikutnya adalah uji coba bersama teknisi di lapangan. ManualMechanic mengubah peringatan mesin menjadi tindakan yang bisa ditelusuri, dengan keputusan berisiko tetap di tangan manusia. Terima kasih.

## Yang tidak boleh diklaim

- Akurasi pada mesin nyata, penghematan waktu, atau penghematan biaya. Belum ada pengukurannya.
- Sensor pabrik, supplier, atau pembayaran sungguhan. Semuanya data latihan.
- Bahwa gangguan di video ditemukan oleh pemantauan otomatis. Pada mode demo, pemeriksaan dimulai oleh pengguna.
- Bahwa jawaban di adegan 7 ditulis Gemini. Adegan itu memakai mode aturan.
- Penutupan perintah kerja. Mode demo tidak menyediakannya, jadi langkah itu tidak ada di skrip.

## Bila ada yang tidak sesuai saat merekam

| Gejala | Tindakan |
|---|---|
| Peta 3D lama dimuat | Tunggu sebelum merekam adegan 2, atau potong jedanya saat menyunting |
| Salah klik atau urutan tertukar | Klik **Ulangi demo**. Contoh keadaannya tetap sama, peran kembali ke Teknisi, dan data sesi diulang dari awal. Tombol ini dibatasi 5 kali per 15 menit pada pengaturan bawaan |
| Muncul pesan batas pemanggilan sesi | Klik **Ulangi demo**, atau keluar lalu mulai demo lagi |
| Mesin berstatus "Belum bisa dinilai" | Layanan ML sedang tidak tersedia. Jangan merekam sampai Pump-03 kembali **Kritis** |
| Video melewati batas durasi | Persingkat adegan 5 dan 6 lebih dulu. Pertahankan adegan 4, 7, dan 8 |
