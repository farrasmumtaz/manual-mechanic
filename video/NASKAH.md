# Naskah pitch revisi ManualMechanic

Versi 10 November 2026. Naskah ini belum mengganti suara di preview. Rekaman production menunjukkan data tersimpan; diagram menjelaskan alur tanpa menjalankan transaksi baru. Durasi mengikuti pembacaan narator.

## 1. Dari peringatan menuju tindakan.

Halo, kami tim CPEES dari Telkom University. Saya Farras, bersama Daffa. Inilah Manual Mechanic, agen AI untuk membantu tim perawatan mesin hidrolik.

## 2. Yang lambat sering kali koordinasinya.

Setelah alarm muncul, pekerjaan belum selesai. Teknisi masih harus mencari panduan, memeriksa suku cadang, menghubungi penanggung jawab, lalu mencatat hasilnya kembali. Informasi ada di banyak tempat. Perpindahan inilah yang ingin kami kurangi, agar perhatian teknisi kembali pada pemeriksaan dan perawatan.

## 3. Satu alur, dari sensor sampai tindakan.

Manual Mechanic menghubungkan pembacaan sensor, analisis machine learning, manual bersitasi, dan tindakan operasional. Agen memakai dua belas tool untuk mengecek stok, membuat work order, menjadwalkan teknisi, mengajukan pembelian, serta mengirim notifikasi. Setiap langkah meninggalkan jejak yang dapat ditinjau.

## 4. Otonomi yang tahu batasnya.

Agen tidak selalu langsung bertindak. Keyakinan minimal delapan puluh persen dan risiko tidak tinggi membuka jalur otomatis. Bukti yang belum cukup membutuhkan klarifikasi, atau eskalasi ke teknisi senior. Perbaikan berisiko tinggi menunggu persetujuan Owner atau supervisor. Batas ini diperiksa oleh backend dan lapisan tool, termasuk ketika percakapan memakai LLM.

## 5. Kondisi unit terlihat dalam satu peta.

Di dashboard, enam unit ditampilkan dalam peta tiga dimensi. Warna dan label mengikuti status pembacaan terakhir dari backend dan model. Pengguna dapat memilih mesin, melihat informasi unit, lalu membuka kasus terkait. Posisi pada peta bersifat ilustratif. Pada demonstrasi ini, data sensornya berasal dari simulator, bukan pemasangan sensor fisik di pabrik.

## 6. Keputusan bisa ditelusuri kembali.

Saat menemukan gangguan, agen menghubungkan sensor, hasil model, hipotesis, dan panduan perawatan. Jejak kasus menjelaskan tindakan apa yang dipilih dan hasil tool yang benar-benar tercatat. Gangguan majemuk dapat dialihkan ke pemeriksaan senior. Sensor yang tidak valid ditangani sebagai masalah sensor, sehingga tidak langsung dituduh sebagai kerusakan mesin. Pengguna tetap dapat memeriksa bukti sebelum mengambil keputusan.

## 7. Rekomendasi menjadi pekerjaan yang tercatat.

Work order menghubungkan pekerjaan dengan unit, prioritas, kasus, teknisi, dan jadwal. Supervisor dapat meninjau pilihan teknisi, lalu menugaskan atau menggantinya sesuai keahlian dan ketersediaan. Pada lingkungan lokal, pemantauan berkelanjutan dapat memicu jalur otomatis. Rekaman production ini menunjukkan hasil dan antarmuka yang tersimpan. Pembuatan tindakan baru tidak kami jalankan untuk kebutuhan pengambilan gambar.

## 8. Tanggung jawab terhubung ke akun.

Owner memiliki seluruh akses supervisor dan dapat membuat akun supervisor. Supervisor dapat membuat akun teknisi serta menentukan keahlian dan tingkatnya. Profil teknisi lama dihubungkan secara eksplisit ke akun login. Setelah ditugaskan, teknisi melihat pekerjaan miliknya pada Tugas saya. Backend juga menolak penyelesaian pekerjaan yang bukan milik teknisi tersebut.

## 9. Pemakaian part masuk ke riwayat stok.

Inventaris menjadi bagian dari pekerjaan, bukan sekadar daftar terpisah. Penyelesaian work order yang mencantumkan part memotong satu unit stok dan menyimpan riwayat mutasi. Stok kosong menolak penutupan. Permintaan berulang tidak memotong dua kali, dan kegagalan penyimpanan membatalkan perubahan dalam transaksi yang sama.

## 10. Laporan lapangan bisa dimulai dari percakapan.

Teknisi dapat menulis pertanyaan atau keluhan dengan bahasa biasa. Pertanyaan stok membaca data inventaris, sementara laporan unit dapat dikaitkan ke kasus yang relevan. Mode LLM mendukung gambar untuk membantu laporan lapangan. Jika layanan LLM tidak tersedia, mode policy tetap menjalankan alur utama. Hasil pekerjaan yang selesai menjadi riwayat pencarian untuk penanganan berikutnya.

## 11. Bukti yang dapat diperiksa.

Model menggunakan dataset UCI Hydraulic Systems, dua ribu dua ratus lima siklus dari tujuh belas sensor. Rata-rata akurasi validasi lima fold per komponen berada pada rentang sembilan puluh delapan koma satu hingga sembilan puluh sembilan koma delapan dua persen. Pada pemeriksaan sepuluh November dua ribu dua puluh enam, dua ratus lima tes otomatis lulus.

## 12. Jujur tentang batasan. Terarah untuk langkah berikutnya.

Hasil benchmark belum menjadi jaminan akurasi lapangan. Dataset berasal dari satu test rig, dan evaluasi kronologis menunjukkan penurunan pada katup serta akumulator. Langkah berikutnya adalah pilot pada mesin setempat, evaluasi terpisah, dan pengukuran dampak operasional.

## 13. Peringatan menjadi tindakan yang dapat ditinjau.

Manual Mechanic membantu tim menghubungkan bukti dengan tindakan, sambil menjaga keputusan berisiko di tangan manusia. Kami tim CPEES dari Telkom University. Terima kasih.
