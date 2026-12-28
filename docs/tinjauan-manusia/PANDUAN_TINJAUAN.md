# Panduan tinjauan materi untuk Kepin

Panduan ini tidak butuh pengetahuan pemrograman. Yang perlu dibuka hanya dokumen ini dan `lembar-tinjauan.csv` (bisa dibuka di Google Sheets atau Excel).

## Kenapa perlu ditinjau

Asisten AI di ManualMechanic sekarang tidak menulis jawaban teknis sendiri. Ia hanya memilih bahan yang sudah tersedia, lalu aplikasi yang menampilkannya. Karena itu, isi bahannya harus diperiksa orang dulu.

Selama belum diperiksa, pengguna hanya melihat judul dan halaman sumbernya. **Saat ini belum ada satu pun materi yang diperiksa.** Jadi makin banyak yang selesai ditinjau, makin berguna jawaban asisten.

## Siapa yang boleh mengesahkan

Kepin mengatur pekerjaannya dan boleh membaca semuanya. Namun yang mengesahkan harus orang yang paham hidrolik, misalnya teknisi berpengalaman, dosen, atau insinyur. Untuk materi keselamatan dan prosedur, cari orang yang memang berwenang di bidang K3.

Kalau orangnya belum ada, biarkan kolomnya kosong. Jangan menulis nama orang yang belum benar-benar memeriksa.

## Yang perlu dikerjakan, dari yang paling berguna

| Urutan | Bahan | Jumlah | Hasil setelah disahkan |
|---|---|---|---|
| 1 | Kartu konsep (draf ada di bawah) | 10 | Pertanyaan "apa itu…" bisa dijawab dengan penjelasan |
| 2 | Bagian panduan umum, dokumen 01 sampai 08 | 28 | Isi panduan bisa tampil, bukan hanya judulnya |
| 3 | Pertanyaan lanjutan dari asisten | 13 | Memastikan pertanyaannya aman dijawab tanpa menyentuh mesin |
| 4 | Ringkasan manual pabrikan dan rujukan | 124 | Isi ringkasan bisa tampil |
| 5 | Prosedur kerja resmi | 0 | Langkah kerja bisa tampil untuk mesin yang cocok |

Kalau waktunya sempit sebelum lomba, kerjakan urutan 1 saja.

## Cara mengisi lembar tinjauan

Satu baris berisi satu potongan materi. Isi kolom yang masih kosong:

1. **Keputusan**: tulis salah satu.
   - `penjelasan`: isinya benar dan hanya menjelaskan. Boleh ditampilkan.
   - `perintah kerja`: isinya menyuruh orang melakukan sesuatu pada mesin. Isinya tidak akan ditampilkan, cukup judul dan halamannya.
   - `salah`: isinya keliru atau berbahaya. Tulis alasannya di kolom catatan.
2. **Catatan**: koreksi atau alasan, bila ada.
3. **Nama peninjau**, **keahlian**, dan **tanggal** (contoh tanggal: 2026-12-30).

Aturan sederhananya: kalau satu kalimat saja menyuruh membuka, melepas, menyetel, menyalakan, atau mengganti sesuatu, pilih `perintah kerja`.

Kolom **Kode teks** jangan diubah. Kode itu mengunci persetujuan ke isi yang dibaca. Kalau isinya diubah satu huruf saja, persetujuannya gugur dan harus ditinjau ulang.

Kolom **Tampil bila disetujui** diisi otomatis oleh pagar aplikasi. `tidak` berarti pagarnya masih membaca ada kalimat perintah, jadi isinya tetap tidak tampil walaupun disetujui. Supaya bisa tampil, kalimatnya harus ditulis ulang lalu ditinjau lagi.

## Draf kartu konsep

> Semua teks di bagian ini masih DRAF. Ditulis dengan bantuan AI dari ringkasan yang ada di aplikasi, belum diperiksa siapa pun, dan belum dipasang di aplikasi.

Untuk tiap kartu, peninjau cukup menjawab: **benar**, **perlu diubah** (tulis perubahannya), atau **jangan dipakai**. Sertakan nama, keahlian, dan tanggal.

| Kode | Judul | Draf | Sumber |
|---|---|---|---|
| K-POMPA | Pompa hidrolik dan kebocoran internalnya | Pompa mengalirkan oli bertekanan ke mesin. Kebocoran internal berarti sebagian oli kembali di dalam pompa, bukan menetes ke luar. Tandanya bisa berupa debit dan tekanan turun, daya motor naik, dan oli lebih panas. | Dokumen 01 bagian 1.1, dokumen 03 bagian 3.2 |
| K-KATUP | Katup proporsional | Katup proporsional mengatur aliran oli sedikit demi sedikit sesuai sinyal listrik. Katup yang kotor atau aus bereaksi lebih lambat, sehingga gerakan mesin bisa tersendat atau terlambat. | Dokumen 01 bagian 1.2, dokumen 04 bagian 4.1 |
| K-PENDINGIN | Pendingin oli dan suhu oli | Pendingin membuang panas dari oli. Oli yang terlalu panas menjadi lebih encer, mempercepat keausan pompa, dan merusak seal. | Dokumen 01 bagian 1.3, dokumen 05 bagian 5.1 dan 5.3 |
| K-AKUMULATOR | Akumulator dan pre-charge | Akumulator menyimpan energi lewat gas nitrogen yang dipisahkan dari oli. Pre-charge adalah tekanan awal gas itu. Bila berkurang, denyut tekanan bisa membesar dan pompa lebih sering menyala. | Dokumen 01 bagian 1.4, dokumen 06 bagian 6.1 dan 6.2 |
| K-OLI | Kebersihan oli | Kotoran di oli berkaitan dengan sebagian besar keausan pompa. Oli yang keruh atau putih seperti susu bisa menandakan ada air di dalamnya. | Dokumen 03 bagian 3.3 |
| K-SEAL | Seal pompa | Seal menahan oli supaya tidak keluar dari celah pompa. Seal bisa rusak karena aus, panas, atau kotoran. | Dokumen 03 bagian 3.1, dokumen 05 bagian 5.3 |
| K-BEDA-GEJALA | Beda kebocoran pompa dan pendingin kotor | Keduanya membuat oli panas. Kebocoran pompa juga menurunkan debit dan tekanan. Pendingin yang kotor menurunkan efisiensi pendingin tanpa mengubah debit. | Dokumen 08 bagian 8.2 |
| K-LOTO | Apa itu LOTO | LOTO adalah singkatan dari Lockout Tagout, yaitu cara mengunci dan memberi tanda pada sumber energi supaya mesin tidak bisa dinyalakan orang lain selama dikerjakan. Pelaksanaannya mengikuti prosedur perusahaan. | Dokumen 02 bagian 2.1 |
| K-ENERGI-TERSIMPAN | Tekanan yang tersimpan di sistem hidrolik | Tekanan bisa tetap ada walaupun pompa sudah mati, terutama di akumulator. Oli bertekanan dapat menembus kulit dan menyebabkan cedera serius. | Dokumen 02 bagian 2.2 dan 2.3 |
| K-SENSOR-RUSAK | Tanda sensor bermasalah | Nilai nol, nilai yang tidak pernah berubah, atau data yang hilang pada satu sensor bisa berarti sensornya yang rusak, bukan mesinnya. | Dokumen 01 bagian 1.5, dokumen 07 bagian 7.4 |

## Pertanyaan lanjutan dari asisten

Pertanyaan ini sudah tampil di aplikasi. Tolong pastikan semuanya bisa dijawab dari panel atau jarak aman, tanpa membuka atau menyentuh mesin. Tandai yang tidak.

1. Mesin nomor berapa yang bermasalah?
2. Di bagian mana gejalanya terlihat atau terdengar?
3. Sejak kapan gejalanya muncul?
4. Apakah gejalanya terus-menerus atau hilang timbul?
5. Apakah gejalanya muncul saat mesin berbeban, saat siaga, atau keduanya?
6. Alarm atau kode apa yang tampil di panel?
7. Apakah suhu di panel naik perlahan atau tiba-tiba?
8. Apakah tekanan di panel turun terus, berdenyut, atau tidak mau naik?
9. Gerakan mana yang melambat atau tersendat?
10. Suara seperti apa yang terdengar dari jarak aman?
11. Apakah terlihat oli menetes atau menggenang dari jarak aman?
12. Apakah ada perbaikan atau perubahan setelan sebelum gejala muncul?
13. Apakah gejala yang sama pernah terjadi di mesin ini?

## Prosedur kerja

Aplikasi belum punya satu pun prosedur, dan itu disengaja. Prosedur tidak boleh dikarang atau disalin dari ringkasan. Untuk memasukkan satu prosedur, semua data ini wajib ada:

- Dokumen resmi, nomor revisi, dan halamannya.
- Komponen, merek, model, dan seri yang dicakup.
- Syarat sebelum mulai, termasuk cara mengamankan sumber energi.
- Langkah lengkap sesuai dokumen, tanpa dipotong.
- Nama orang berwenang yang mengesahkan, tanggalnya, dan masa berlakunya.

Kalau satu saja kosong, aplikasi tidak menampilkannya.

## Yang juga perlu dilihat orang

- **Pesan keselamatan** ("hentikan mesin bila aman, jauhkan orang, hubungi supervisor") belum diperiksa ahli K3.
- **Terjemahan** pesan keselamatan ke 7 bahasa dibuat dengan bantuan AI dan belum diperiksa penutur aslinya.

## Setelah selesai

Kirim lembarnya ke Farras. Hasil tinjauan dimasukkan ke aplikasi oleh pengembang, lalu diuji ulang. Mengisi lembar ini saja belum mengubah apa pun di aplikasi.
