# Koreksi narasi asli

Suara asli berdurasi sekitar 3:59. Preview menambahkan sekitar tiga detik penutup. Tidak ada voice cloning atau panggilan ElevenLabs untuk preview ini.

| Waktu rekaman | Yang perlu diperjelas | Kalimat pengganti yang disarankan |
| --- | --- | --- |
| 01:12–01:17 | Jaminan absolut bahwa aturan tidak bisa dilewati | Aturan tindakan diperiksa di backend dan lapisan tool, termasuk saat menggunakan LLM. |
| 01:36–01:41 | Narasi menyebut demonstrasi lokal; sumber video yang tersedia adalah production | Berikut adalah aplikasi production. Cuplikan ini menunjukkan data yang tersimpan; skenario pemantauan otomatis dijelaskan secara terpisah. |
| 01:47–02:32 | Uraian skenario perubahan sensor dan persetujuan bukan tindakan baru yang direkam | Dalam skenario pemantauan lokal yang aktif, gangguan dapat memicu jalur otomatis atau persetujuan. Cuplikan ini memperlihatkan antarmuka work order yang sudah tersimpan. |
| 02:56–02:59 | Kata belajar dapat disalahartikan sebagai pelatihan model otomatis | Hasil pekerjaan menjadi riwayat yang dapat dicari untuk membantu penanganan berikutnya. |
| 03:17–03:24 | Angka dataset dari transkripsi otomatis belum pasti | Model dievaluasi dengan dataset UCI Hydraulic Systems: dua ribu dua ratus lima siklus dari tujuh belas kanal sensor. |
| 03:24–03:32 | Audio menyebut 131 tes | Pada pemeriksaan sepuluh November dua ribu dua puluh enam, dua ratus lima tes otomatis lulus: seratus dua puluh tiga backend dan delapan puluh dua frontend. |

Pernyataan enam unit Normal sesuai snapshot production yang diambil. Status itu dapat berubah saat data diperbarui. Benchmark validasi lima fold 98,10–99,82% berasal dari satu test rig; hasil kronologis lebih rendah untuk beberapa komponen dan bukan bukti akurasi lapangan.

Naskah versi revisi lengkap berada di `src/story.mjs`. Nama pembuka mengikuti rekaman: Farras bersama Daffa, tim CPEES dari Telkom University.

Rekam potongan pengganti di ruangan yang sama, dengan jarak mikrofon dan volume serupa. Sisakan diam sekitar satu detik sebelum dan sesudah tiap kalimat. Tidak perlu membayar layanan voice clone.
