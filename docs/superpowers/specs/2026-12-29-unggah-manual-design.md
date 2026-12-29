# Unggah manual mesin sendiri

**Tujuan.** Pelanggan yang punya manual mesin sendiri (PDF) bisa memasukkannya ke Basis pengetahuan, lalu Asisten bisa merujuk halamannya. Model ML tidak dilatih ulang: model itu belajar dari sensor, bukan dari dokumen.

**Alur.** Supervisor atau owner memilih PDF, mengisi merek dan model, dan bila perlu memilih mesinnya. Teks dibaca per halaman di browser. Pengunggah membaca halaman, menandai halaman yang isinya boleh ditampilkan, lalu mengaktifkan manual. Manual bisa dihapus.

**Aturan**

- Isi halaman tampil hanya bila supervisor atau owner sudah menandainya. Halaman lain hanya tampil sebagai judul dan nomor halaman, sama seperti manual bawaan. Pagar teks (`unsafeReasons`) tetap berlaku sesudahnya.
- Unggahan tidak pernah masuk `RagService.search()`. Diagnosis, keputusan, dan perintah kerja tidak berubah.
- Asisten merujuknya bila merek, model, nomor dokumen, atau mesin yang dikaitkan disebut.
- Sesi demo tidak melihat unggahan.
- Jumlah manual mengikuti jatah paket bila paket diatur di server.
- Bila migration belum dijalankan, fitur lain tetap berjalan dan unggahan menjawab "belum siap".

**Pendekatan**

1. Tabel sendiri dan pencarian PostgreSQL (dipilih). Tidak menyentuh indeks yang ada, dan semua instance serverless langsung melihat data yang sama.
2. Dimasukkan ke indeks `RagService`. Ditolak: dokumen baru mengubah bobot kata, jadi skor manual bawaan dan bukti diagnosis ikut bergeser. Indeks di memori juga bisa basi di instance lain.
3. File PDF dikirim ke server. Ditolak: batas body Vercel 4,5 MB. PDF aslinya tidak disimpan, hanya teks dan sidik SHA-256.

**Batas.** PDF hasil scan (tanpa teks) belum didukung. Data antarperusahaan belum dipisah, jadi semua akun di server yang sama melihat manual yang aktif. Potongan halaman manual aktif dibaca layanan AI saat memilih rujukan.
