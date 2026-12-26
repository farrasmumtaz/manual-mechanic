# PRD: ML Reliability V2.5, verifikasi rig, waktu valve, dan kalibrasi pump

Ditulis 26 Desember 2026, sebelum model V2.5 mana pun dilatih. Kriteria tidak boleh diubah setelah hasil keluar. Semua hasil adalah **exploratory evaluation**: dataset ini sudah dianalisis di V2.1–V2.4.

Dikerjakan di satu sesi Claude Code biasa dengan commit lokal. Ralph Loop tidak dijalankan.

## 1. Yang sudah dilihat sebelum rancangan ini dikunci

- Semua hasil V2.1–V2.4, termasuk rapuhnya valve E terhadap jam siklus dan `p_degraded` pump maksimum 0,692 pada pembagian kronologis.
- Gambar 2 dalam Schütze dkk., J. Sens. Sens. Syst. 7, 359–371 (2018): letak sensor dan katup.
- Median dan sebaran PS2 per cooler di sekitar perubahan beban 18,9; 28,9; 38,9; dan 48,9 detik, tanpa label valve.
- Hasil koreksi jam V2.4: gagal di cooler 3 walaupun tanpa gangguan (FNR 15,6%). Pendekatan C di bawah adalah versi per kejadian dari gagasan yang sama, jadi peluang gagalnya sudah diketahui.

## 2. Waktu valve

Random Forest `new_forest()` tanpa perubahan. Sensor PS1, PS2, PS3, FS1. Kejadian dicari dari data latih saja, tanpa label.

| Kode | Cara | Jumlah fitur |
| --- | --- | --- |
| A | Valve E asli: jendela pada jam tetap | 200 |
| B | Awal tiap kejadian dicari di siklus itu sendiri, lalu jendela dipasang di sana. Empat jarak waktu V10 ke perubahan beban berikutnya ditambahkan supaya keterlambatan tidak hilang | 204 |
| C | Satu koreksi jam per siklus dari empat perubahan beban V11 pada PS2 (18,9–48,9 detik). Kejadian V10 di 9,3 detik tidak ikut dipakai menghitung koreksi | 200 |
| D | Sepuluh ukuran bentuk per sensor dan kejadian yang tidak menyimpan waktu mutlak maupun jarak antar-sensor | 200 |

**Dasar fisik C.** V10 terletak di antara PS1 dan PS2. V11 adalah katup lain, sesudah PS2. Kerusakan valve yang diberi label ada di V10, jadi perubahan beban oleh V11 dapat menjadi acuan yang tidak ikut terlambat. Anggapan yang tidak dapat dibuktikan dari dataset: V10 dan V11 diperintah oleh satu pengatur waktu yang sama.

**Deteksi awal kejadian** (B dan C): PS2 dirata-ratakan 5 sampel; awal = saat pertama melewati 25% perubahan pada rata-rata siklus latih, searah dengannya, dalam jendela −0,6 sampai +1,5 detik; posisi antar-sampel diinterpolasi. Koreksi siklus = median selisih terhadap siklus latih rata-rata dari kejadian V11 yang terdeteksi; nol bila tidak ada. Pada B, kejadian yang tidak terdeteksi memakai koreksi itu.

**Sepuluh ukuran D**, jendela −0,6 sampai +3,5 detik: perubahan bersih, lonjakan di atas level awal dan akhir, penurunan di bawah keduanya, slope terbesar, slope terkecil, waktu 10–50%, waktu 50–90%, luas sisa terhadap level akhir dibagi perubahan bersih, jumlah kuadrat slope, dan simpangan baku berjalan terbesar.

**Evaluasi awal:** LOCO, GROUP, CHRONO (pembanding historis), seed 42, 1, 2, 3.

**Stress test:** LOCO, seed 42, hanya data uji yang diganggu; tidak ada data latih buatan.

| Gangguan | Besaran | Syarat minimum |
| --- | --- | --- |
| Semua sensor bergeser | ±10, ±20, ±50, ±100 ms | sampai ±50 ms |
| Satu sensor bergeser (PS1, PS2, PS3, FS1) | ±10, ±20, ±50, ±100 ms | sampai ±50 ms |
| Noise; sampel hilang; offset; skala | 0,5%; 5%; ±1%; ±1% | semuanya, seperti V2.4 |

**Lulus** bila di setiap cooler balanced accuracy ≥ 0,80 dan valve rusak yang dianggap sehat ≤ 10%.

**Kandidat valve** harus memenuhi semuanya:

- T1. Tanpa gangguan, seed 42, setiap fold LOCO: balanced accuracy ≥ 0,80, recall valve 73 ≥ 0,90, FNR ≤ 10%.
- T2. Rentang balanced accuracy antar-seed ≤ 0,05 di setiap fold LOCO.
- T3. Semua syarat minimum stress test lulus.

**Pilihan untuk bagian 4:** di antara B, C, D, balanced accuracy terburuk tertinggi pada semua syarat minimum; seri dimenangkan FNR terburuk lebih rendah. Bila gagal T1–T3, tetap diuji tetapi dilaporkan tidak layak.

**Identifiability.** Keterlambatan perintah–gerak V10 dan pergeseran jam masuk ke waktu kejadian sebagai penjumlahan. Keduanya hanya bisa dipisahkan lewat acuan lain yang cukup teliti (B, C) atau lewat bentuk (D). Bila B, C, dan D semuanya gagal T1–T3, laporan menyatakan waktu perintah V10 diperlukan dan pencarian solusi berbasis sinyal saja dihentikan. Diagnosis pendukung: jarak waktu respons V10 per tingkat valve dibanding ketelitian acuan, per cooler.

## 3. Kalibrasi pump

Fitur 34 mean/std dan Random Forest tidak berubah.

- P-A: Random Forest baseline.
- P-B: sigmoid (Platt).
- P-C: isotonic, hanya bila di data latih fold luar ada ≥ 1.000 siklus dan tiap tingkat pump punya ≥ 100 siklus dan ≥ 10 kombinasi kondisi. Selain itu NOT_EVALUABLE.

**Protokol.** Fold luar: GROUP, LOCO, CHRONO. Di dalam data latih tiap fold luar: GroupKFold 5 menurut kombinasi kondisi; prediksi out-of-fold melatih satu kalibrator per tingkat pump; Random Forest akhir dilatih dengan seluruh data latih; tiga skor terkalibrasi dinormalisasi agar berjumlah 1. Fold luar tidak dipakai untuk melatih, memilih, atau mengatur apa pun. Ambang 0,8 tetap.

**Dilaporkan:** sebaran `p_degraded`, AUROC, AUPRC, Brier, ECE, reliability diagram, recall per tingkat, FP dan FN menurut kelas tebakan maupun ambang 0,8, dan `p_degraded` sebelum dan sesudah normalisasi. Seed 42 utama; 1, 2, 3 untuk kestabilan.

**Kandidat pump** (P-B atau P-C) harus memenuhi semuanya di **setiap** fold LOCO dan gabungan GROUP, seed 42:

- C1. ECE dan Brier tidak lebih buruk dari P-A lebih dari 0,01, dan ECE ≤ 0,10.
- C2. AUROC ≥ 0,95 dan tidak turun lebih dari 0,01.
- C3. Balanced accuracy tidak turun lebih dari 0,02.
- C4. Pump sehat dengan `p_degraded` ≥ 0,8 paling banyak 5%.
- C5. Pump rusak dengan `p_degraded` ≥ 0,8 tidak berkurang dari P-A.

CHRONO dilaporkan tetapi tidak dapat meluluskan sendirian. Bila P-A sudah gagal ranking (AUROC < 0,95) di suatu fold, kalibrasi tidak dapat disebut menyelesaikan masalah. Pilihan untuk bagian 4: jumlah syarat C1–C5 yang lulus terbanyak, lalu ECE LOCO terburuk terendah.

## 4. Gangguan majemuk

Out-of-fold, fold identik, ambang 0,8, kode backend asli, accumulator dan cooler baseline:

1. Semua baseline.
2. Valve A (E asli) + pump baseline.
3. Kandidat valve bagian 2 + pump baseline.
4. Kandidat valve bagian 2 + pump terkalibrasi bagian 3.

Dilaporkan: recall, precision, alarm palsu, exact match, recall gangguan berat (komponen pada tingkat terparah dengan `p_degraded` ≥ 0,8), per cooler, 396 kasus historis, dan fold terburuk. LOCO cooler 100 NOT_EVALUABLE karena cooler sehat tidak ada di data latih.

Susunan disebut lebih baik dari susunan 1 hanya bila di setiap bagian yang dapat dinilai (GROUP per fold, LOCO 20, LOCO 3) recall tidak turun dan proporsi alarm palsu tidak naik lebih dari 1 poin persentase. Hasil 396 kasus atau rata-rata tidak boleh menjadi dasar pilihan.

## 5. Keputusan akhir per komponen

- RESEARCH_CANDIDATE: semua syaratnya lulus.
- NEEDS_NEW_DATA: gagal, dan penyebabnya informasi yang tidak direkam dataset.
- REJECTED: gagal, dan perubahan membuat hasil lebih buruk dari baseline di salah satu fold LOCO.
- INCONCLUSIVE: selain itu.

## 6. Story

1. US-201 Verifikasi rig dan rancangan dikunci.
2. US-202 Waktu valve.
3. US-203 Kalibrasi pump.
4. US-204 Gangguan majemuk.
5. US-205 Laporan, lalu berhenti sebelum V2.6.

## 7. Bukan tujuan

Mengubah produksi, ambang, backend, frontend, Vercel, atau database; accumulator; algoritma lain; pencarian hyperparameter; dependency baru; push, merge, atau deploy. Bila kandidat gagal, tidak ada konfigurasi tambahan.
