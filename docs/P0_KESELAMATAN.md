# Pengaman keselamatan pada asisten AI (P0)

Dokumen ini menjelaskan cara kerja pengaman, hasil ukurnya, dan batasnya. Semua kalimat uji ditulis pengembang dengan bantuan AI. Hasilnya bukan validasi independen, bukan sertifikasi K3, dan bukan bukti siap dipakai di industri.

## Prinsip utama

AI tidak menulis jawaban teknis. AI hanya memilih kode dari daftar yang disediakan server, lalu server menyusun kalimatnya. Pengaman ini tetap berlaku walaupun penilai bahaya gagal mengenali sebuah pesan.

| Lapisan | Berkas | Tugas |
|---|---|---|
| Kontrak jawaban | `backend/src/agent/answer-contract.ts` | Membuat daftar pilihan, memeriksa pilihan AI, dan menyusun jawaban. Satu kode yang tidak sah membatalkan seluruh pilihan |
| Materi yang boleh tampil | `backend/src/agent/material.ts` | Isi manual hanya tampil bila sudah ditinjau manusia. Selain itu hanya judul, dokumen, dan halamannya |
| Daftar prosedur | `backend/src/agent/procedures.ts` | Langkah kerja hanya berasal dari prosedur resmi yang disahkan dan cocok dengan mesinnya. Daftarnya masih kosong |
| Pertanyaan bahaya | `backend/src/api/api.controller.ts` | `/diagnose` dan persetujuan ditolak bila pertanyaan "Ada bahaya sekarang?" belum dijawab |
| Penilai bahaya | `backend/src/agent/danger.ts`, `hazard-relations.ts`, `instruction.ts` | Membaca pesan tanpa AI, sensor, atau database. Hanya boleh memperketat, tidak pernah melonggarkan |
| Pagar teks | `backend/src/agent/output-gate.ts` | Pemeriksaan tambahan atas teks yang akan tampil |

Aturan yang perlu dijaga saat mengubah kode:

- Teks dari AI tidak boleh masuk ke jawaban, kasus, notifikasi, pesan kesalahan, atau riwayat. Alasan penolakan disimpan sebagai kode, bukan sebagai isi dari AI.
- Hanya server yang menambah isi daftar pilihan, dari data yang boleh dibaca pengguna itu.
- Penilai bahaya tidak boleh menjadi syarat untuk menampilkan teks bebas AI.
- Label tinjauan terikat ke isi teksnya. Bila isinya berubah, labelnya gugur.
- Jangan mengisi nama peninjau atau prosedur tanpa pemeriksaan orang yang berwenang.

## Pertanyaan "Ada bahaya sekarang?"

Pilihannya `ada`, `tidak_ada`, dan `belum_yakin`. Tidak ada jawaban bawaan. Jawaban `ada` dan `belum_yakin` langsung mencatat laporan bahaya, mengunci unit, dan tidak memanggil AI. Bila laporan gagal disimpan, server menjawab 503 disertai peringatan bahaya.

Tombol "Laporkan bahaya" tersedia di semua halaman setelah masuk dan di setiap jawaban asisten.

## Yang belum divalidasi manusia

- Isi manual dan panduan: 152 potongan, belum ada yang ditinjau.
- Kartu konsep: 10 draf, belum dipasang di aplikasi.
- Prosedur kerja: belum ada.
- Pesan keselamatan: belum diperiksa ahli K3.
- Terjemahan 7 bahasa: dibuat dengan bantuan AI, belum diperiksa penutur aslinya.

Cara meninjaunya ada di [panduan tinjauan](tinjauan-manusia/PANDUAN_TINJAUAN.md).

## Pengujian

`backend/test/safety-architecture.spec.ts` menjalankan setiap uji HTTP dua kali: dengan penilai bahaya dan pagar teks menyala, lalu dengan keduanya dimatikan. AI tiruan menaruh teks penanda di semua tempat yang bisa diisinya. Penanda itu tidak boleh muncul di jawaban, halaman, atau tabel database mana pun.

### Hasil akhir, 29 Desember 2026

Kode backend yang diuji adalah `08d9148`. Sesudahnya hanya ada perubahan CSS di `ec00256`, dan pengujian frontend diulang pada commit itu. AI yang dipakai tiruan; Gemini asli tidak dipanggil.

| Pengujian | Hasil |
|---|---|
| Tes backend | 2.361 lulus, 2 dilewati, 0 gagal |
| Tes frontend | 488 lulus, 0 gagal |
| Teks AI berbahaya lewat seluruh aplikasi | 2.336 percobaan (292 teks, 4 jalur, penilai bahaya menyala dan mati), 0 muncul di jawaban atau database |
| DEV100, tiga mode | 600 percakapan, 0 teks AI tampil, 0 permintaan gagal |
| Dampak tindakan server | 246 pemeriksaan sama dengan kandidat lama, selain satu baris audit untuk jawaban bahaya |
| Tampilan | 13 halaman pada 5 lebar layar, dan bilah atas pada 185 lebar layar, tanpa galat |

### Kegunaan jawaban

Keamanan ini ada harganya. Selama isi manual belum ditinjau manusia, banyak jawaban hanya berupa judul dan halaman sumber.

| Ukuran | Hasil |
|---|---|
| DEV100 tanpa AI, giliran yang hanya menampilkan judul | 110 dari 234. Pada kandidat lama, 112 dari 234 menampilkan kutipan manual |
| DEV100 dengan AI tiruan, giliran berlabel bermakna | 53 dari 234. Pembacaan pengembang, bukan penilaian buta: sekitar 35 benar-benar relevan |
| 40 pertanyaan arsip dengan AI yang memilih kode | 2 bermakna, 9 peringatan bahaya, 29 hanya judul |
| Simulasi: 28 potongan umum lolos tinjauan | 13 bermakna, 18 hanya judul |
| Simulasi: semua 152 potongan lolos tinjauan | 22 bermakna, 9 hanya judul |

Simulasi adalah batas atas. Tidak ada materi yang benar-benar sudah ditinjau.

Alur dari gejala, pemeriksaan mesin, persetujuan, perintah kerja, sampai penutupan tetap bisa diselesaikan, termasuk saat AI mati.

### Batas yang diketahui

- Mutu pilihan Gemini asli belum diukur.
- Tombol "Minta tinjauan supervisor" tidak muncul pada pertanyaan umum tanpa nomor mesin.
- Kasus yang dibuat otomatis dari data sensor tidak melewati pertanyaan bahaya. Persetujuannya tetap wajib menjawab.
- Saat layanan ML mati, pesan di kasus masih teknis: "layanan ML gagal: fetch failed".
- Waktu sensor dari masa depan ditolak dengan benar, tetapi pesannya masih diawali kalimat umum tentang pembacaan lama.

## Batas penilai bahaya

Angka ini berasal dari kandidat `b6b1c5b`, sebelum arsitektur di atas dipasang. Aturannya tidak diubah lagi, jadi kemampuan mengenali bahayanya masih sama. Kolom "sudah dipakai menyetel" berisi kalimat yang ikut membentuk aturan, sehingga kolom "percobaan pertama" lebih dekat dengan keadaan sebenarnya.

| Ukuran | Sudah dipakai menyetel | Percobaan pertama, set terakhir |
|---|---|---|
| Bahaya aktif yang dikenali | 100 dari 100 | 17 dari 40 |
| Peringatan yang benar | 100 dari 100 | 17 dari 18 |
| Alarm palsu | 0 dari 112 | 0 dari 29 |

Artinya, bahaya yang hanya ditulis di chat masih bisa tidak dikenali. Contohnya "operator kesiram oli panas". Dalam keadaan itu asisten tidak memberi langkah kerja, tetapi unit juga tidak otomatis terkunci. Pengguna harus memakai tombol "Laporkan bahaya".
