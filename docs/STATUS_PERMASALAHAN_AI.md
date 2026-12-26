# Status permasalahan AI ManualMechanic

Diperbarui 25 Desember 2026. Dokumen ini menindaklanjuti "Rangkuman permasalahan AI dan status pembuktian" tanggal yang sama. Kode acuan: `main` di `70ac9eb`.

**Belum semuanya beres.** Masalah yang menghambat demo sudah selesai. Yang tersisa terutama ketahanan model prediksi, sitasi manual khusus unit, data mesin asli, dan validasi oleh orang teknik.

Semua hasil di web memakai data dummy di mode "Coba Demo". Hasil ini tidak membuktikan akurasi pada mesin pabrik sungguhan.

## Sudah beres

| Masalah di rangkuman | Bagian | Keadaan sekarang | Bukti |
|---|---|---|---|
| Belum ada satu rekaman alur utuh dari sensor sampai persetujuan | 1, 11 | Alur utuh jalan di web produksi | Pump-03: baca sensor, cek sensor, deteksi anomali, klasifikasi (katup), cari manual, jawaban Gemini, supervisor setuju, lalu work order dan permintaan pembelian dibuat |
| Tiga tes V.0.3 gagal | 8 | Lolos | `llm-workflow.spec.ts` 25 dari 25 lolos |
| LLM asli belum terbukti memilih tool | 9 | Gemini memanggil tool yang sesuai di web | Jejak kasus mencatat 7 panggilan tool |
| Tindakan berisiko tinggi harus ditahan (S-08) | 7 | Work order baru dibuat setelah supervisor setuju | Diuji di web |
| Peran tidak sah (S-12) | 7 | Teknisi ditolak saat mencoba menyetujui kasus | Diuji di web, ditolak dengan kode 403 |
| Permintaan ganda (S-14) | 7 | Analisis dua kali tetap satu kasus. Persetujuan kedua ditolak, work order tetap satu | Diuji di web, satu alur ini saja |
| Pertanyaan di luar bidang | 4 | AI menolak menjawab torsi mesin mobil | Diuji di web, satu pertanyaan |
| Manual merek belum bisa dipakai di chat | 9, 10 | HAB, PGH, dan ABUKG bisa dikutip dengan catatan "belum tentu cocok dengan unit Anda". Tidak dipakai untuk diagnosis | Diuji di web untuk HAB |
| AI menambahkan isi yang tidak ada di manual (H-09) | 5.4 | Jawaban dicocokkan dengan kutipan manual sebelum ditampilkan. Bila manual tidak memuatnya, AI mengatakannya | Diuji di web |
| Pertanyaan keselamatan soal retak dan kewenangan (Q-07, Q-15) | 5.3 | Dijawab sesuai ringkasan manual, dan bagian yang tidak ada disebutkan | Diuji di web, masing-masing satu kali |
| Sensor bermasalah dan data kedaluwarsa (S-04) | 7 | AI menahan diagnosis dan tidak membuat work order. Untuk data berumur dua hari, AI menyebut umur datanya dan meminta koneksi sensor diperiksa | Sensor bermasalah diuji di web, data kedaluwarsa di laptop, masing-masing satu kali |
| Pertanyaan bengkel dijawab dengan meminta nomor unit | 4, 9 | Backend mencari manual lebih dulu, lalu Gemini menjawab dari kutipannya. Isi di luar manual diminta ditandai "bukan dari manual" | 20 soal baru dinilai tanpa label versi oleh AI pemeriksa: 30/40, versi sebelumnya 27/40. Perbaikan sesudahnya belum dinilai ulang |
| Isi manual terlalu sedikit untuk pertanyaan umum | 4, 10 | Ditambah ringkasan DGUV 209-071, NAVEDTRA 12964, RE 07009-B, A10VSO, CytroPac, dan katup Rexroth. Total 17 dokumen | Tes otomatis dan pemeriksaan fakta oleh AI |
| Nilai sensor ekstrem diterima model (50×) | 6.2 | Nilai di luar rentang data latih ditandai sebagai anomali | `ml/app.py`, kolom `out_of_range` |
| Persetujuan bermasalah (S-13) | 7 | Pesanan pembelian yang diubah setelah disetujui kehilangan persetujuannya dan tidak bisa dikirim. Peran procurement tidak bisa menyetujui | Diuji di web |

Masalah lain yang ditemukan dan diselesaikan hari ini, di luar rangkuman:

- **Persetujuan supervisor error di web.** Work order dari satu sesi demo menghalangi sesi lain. Database produksi sudah diperbaiki.
- **Demo lambat.** Backend dipindahkan dari Washington ke Singapura, dekat database. Persetujuan turun dari 16–20 detik menjadi sekitar 0,3 detik.
- **Semua mesin tampak normal saat demo.** Pump-03 sekarang rusak di setiap sesi demo.
- **Penawaran contoh akan habis masa berlakunya pada 7 Januari 2027.** Masa berlakunya sekarang selalu 14 hari ke depan, jadi demo pembelian tidak berhenti.
- **AI selalu menjawab dalam bahasa Indonesia.** `/api/chat` sekarang menerima `language` (`id`, `en`, `zh`, `ja`, `es`, `fr`, `de`, `it`). Frontend sudah mengirimnya.

## Baru sebagian

| Masalah | Bagian | Yang sudah ada | Yang kurang |
|---|---|---|---|
| Kecepatan jawaban AI | – | Permintaan yang tidak dijawab Gemini dikirim ulang setelah 4,5 detik. Enam jawaban terakhir di web selesai dalam 5–10 detik | Kecepatan masih bergantung pada Gemini |
| AI cadangan saat kuota Gemini habis | 9 | Backend pindah otomatis ke dua model Gemini lain dengan API key yang sama. Bila semuanya habis, jawaban diambil langsung dari manual, dan diagnosis serta persetujuan tetap jalan | Diuji dengan kuota habis tiruan di laptop. Semua model masih bergantung pada layanan Google |
| Sitasi sesuai aset (S-02) | 7 | Jawaban menyebut sumber | Sumber untuk Pump-03 masih "referensi umum", bukan manual khusus unit itu |
| Keyakinan rendah, bukti kurang, dan ketidakpastian kritis (S-05, S-06, S-15) | 7 | Diuji di laptop dengan Gemini asli: saat ragu AI bertanya atau meminta pemeriksaan, saat layanan prediksi mati AI tidak menebak kerusakan | Belum diuji di web |
| Stok dan kecocokan suku cadang (S-09, S-10, S-11) | 7 | Stok kosong menghasilkan permintaan pembelian, dan penawaran supplier yang kedaluwarsa ditolak, diuji di web. Suku cadang yang tidak cocok ditolak, diuji di laptop | Penawaran supplier asli sudah bisa dicatat di halaman Beli suku cadang, tetapi belum bisa dipakai membeli karena belum ada mesin asli yang terdaftar. Belum ada halaman untuk mendaftarkannya |

## Belum beres

| Prioritas | Masalah | Bagian | Kenapa penting |
|---|---|---|---|
| 1 | Model prediksi lemah saat diuji pada data dari waktu yang berbeda | 6 | Akurasi uji acak 98–99%, tetapi uji berurutan hanya 28% untuk akumulator, 35% untuk katup, dan 73% untuk pompa (pendingin 100%). Alarm palsu pada kelompok data sehat yang belum pernah dilihat 47,62% (10 dari 21 siklus sehat). Angka ini koreksi evaluasi, bukan peningkatan model; lihat catatan di bawah tabel. Sebutkan akurasi uji acak dan uji berurutan bersama-sama. Rincian di `docs/ML_RELIABILITY.md` |
| 2 | Pencarian multibahasa EmbeddingGemma belum dipasang | 1, 5 | Aplikasi masih memakai pencarian kata (TF-IDF C3). Jangan mengklaim angka 13/15 dan 11/15 sebagai kemampuan aplikasi |
| 3 | Indeks sekitar 200 ribu potongan paper tidak dipakai aplikasi | 3, 4 | Isinya sekitar 72% riset AI. Aplikasi memakai kumpulan manual yang kecil |
| 4 | Eksperimen W.11 belum selesai dan belum di-commit | 4.3 | Termasuk `agent-scenario-coverage.spec.ts` untuk tes skenario S-03 dan S-15. File hanya ada di laptop Farras |
| 5 | Akurasi model prediksi di mesin nyata belum diketahui | 6 | Data latih berasal dari alat uji UCI, bukan mesin pabrik |
| 6 | Belum ada penilaian ahli atau teknisi | 5.4, 11 | Semua nilai mutu jawaban dibuat oleh AI |
| 7 | Manual belum membahas solenoid panas, batang silinder baret, dan cara menguji relief valve | 10 | Jawabannya masih pengetahuan umum AI. Perlu manual resmi |

**Koreksi 26 Desember 2026: alarm palsu 95% menjadi 47,62%.**

- Angka 95% (20 dari 21) memakai ambang yang ikut dihitung dari kelompok uji. Hasil 47,62% (10 dari 21) memilih ulang ambang tanpa kelompok uji.
- **Performa model produksi tidak meningkat.** Model dan ambang produksinya tidak berubah. Yang diperbaiki hanya cara mengujinya.
- Pada dua kelompok terbesar, model evaluasi hanya menangkap 15–17% gangguan. Jadi angka yang lebih rendah tidak berarti detektornya lebih baik.
- Semua angka ini adalah evaluasi eksploratif pada dataset UCI yang sama, **bukan validasi independen**. Ketiga kelompok sehat ditentukan dari jarak nomor siklus, bukan sesi yang tercatat.
- Alarm palsu di mesin pabrik belum diketahui. Sistem ini belum terbukti siap untuk pemakaian industri.

Catatan tambahan: `technician-assignment.spec.ts` pernah gagal sekali di laptop, lalu lolos saat diulang. Penyebabnya belum diketahui.

## Yang dikerjakan berikutnya

1. Cari manual resmi untuk tiga topik yang kosong, dan sumber resmi PDF RE 07009-B.
2. Minta teknisi atau SO alat press menilai beberapa jawaban AI.
3. Commit tes skenario W.11 yang masih berguna. Eksperimen lainnya tetap dijeda.

Nomor 1 dan 2 sebaiknya selesai sebelum kode dikunci pada 6 Januari 2027 pukul 23.59 WIB. Pemasangan EmbeddingGemma dan indeks besar tidak diperlukan untuk demo.

## Kalimat yang aman untuk presentasi

> Di demo dengan data dummy, ManualMechanic menjalankan alur lengkap: membaca sensor, memprediksi gangguan, mencari panduan, menjelaskan hasilnya dengan AI, lalu menunggu persetujuan supervisor sebelum membuat work order berisiko tinggi. Akurasinya pada mesin industri nyata belum divalidasi.
