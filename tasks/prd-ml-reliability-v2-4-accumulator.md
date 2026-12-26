# PRD: ML Reliability V2.4, ketahanan valve E dan fitur accumulator

Ditulis 26 Desember 2026, sebelum stress test, ablation, dan model accumulator V2.4 dijalankan. Kriteria tidak boleh diubah setelah hasil keluar. Semua hasil adalah **exploratory evaluation**: dataset ini sudah dianalisis di V2.1–V2.3.

Dikerjakan di satu sesi Claude Code, satu story per tahap dengan commit lokal. Ralph Loop tidak dijalankan.

## 1. Yang sudah dilihat sebelum rancangan ini dikunci

- Semua hasil V2.1–V2.3, termasuk accuracy accumulator 27,72% pada pembagian kronologis.
- Kurva median PS1, PS2, dan FS1 per tingkat accumulator dan cooler, dari **seluruh** siklus stabil:
  - PS1 naik lebih cepat pada awal siklus (0–1 detik) bila tekanan accumulator lebih rendah, di ketiga cooler.
  - Kecepatan itu juga berubah antar-cooler, sehingga nilai mentahnya tumpang tindih.
  - Pada cooler 3, accumulator 130 bereaksi berbeda di detik 18,9.
- Belum ada model accumulator dengan fitur transien yang dilatih di proyek ini.

## 2. Bagian A: ketahanan kandidat valve E

Model E dilatih dengan data asli; hanya data uji yang diganggu. Pembagian: LOCO (sisihkan cooler 100, 20, 3). Seed 42 untuk stress test; gangguan acak diulang dengan 3 bibit acak dan diambil yang terburuk. "% rentang" = persen dari (persentil 99,9 − persentil 0,1) sinyal pada data latih.

| Gangguan | Besaran | Syarat minimum | Dasar |
| --- | --- | --- | --- |
| Pergeseran awal siklus, semua sensor | ±0,01; ±0,02; ±0,05; ±0,1; ±0,5 detik | ±0,05 detik | 0,01 detik = satu sampel PS. Selebihnya simulasi sensitivitas |
| Pergeseran satu sensor terhadap sensor lain | ±0,01; ±0,05; ±0,1 detik | ±0,05 detik | 0,1 detik = satu sampel FS1. Selebihnya simulasi |
| Noise Gauss tiap sampel | 0,1; 0,5; 1; 2% rentang | 0,5% | Simulasi; spesifikasi sensor rig tidak ditemukan |
| Sampel hilang acak, diisi interpolasi | 1; 5; 20% | 5% | Simulasi |
| Celah berurutan mulai detik 9,3, diisi interpolasi | 0,1; 0,3; 0,5 detik | 0,1 detik | Simulasi kasus terburuk |
| Sampling PS diturunkan, data uji saja dan dilatih ulang | 50; 20; 10 Hz | 50 Hz | Laju asli 100 Hz dari dokumentasi UCI |
| Offset pembacaan | ±0,5; ±1; ±2% rentang | ±1% | Simulasi |
| Skala amplitudo | ±1; ±2; ±5% | ±1% | Simulasi |

Satu gangguan **lulus** bila di setiap cooler balanced accuracy ≥ 0,80 dan valve rusak yang dianggap sehat ≤ 10%, sama dengan K2 dan K4 di V2.3. **E disebut robust** hanya bila semua syarat minimum lulus.

Diagnosis tambahan yang ikut dikunci, bukan kandidat baru: saat awal siklus digeser, jam siklus dicocokkan ulang memakai bentuk sinyal detik 17,5–50 terhadap rata-rata siklus latih. Ini menguji apakah masalah jam bisa diperbaiki tanpa sinyal perintah.

**Ablation** (LOCO dan GROUP, seed 42, 1, 2, 3): E lengkap; tanpa PS1, PS2, PS3, atau FS1; dan masing-masing sensor sendirian. Sensor disebut **mendominasi** bila menghapusnya membuat E gagal K2 atau K4 di salah satu cooler. Sensor disebut **tidak diperlukan** bila menghapusnya tidak menurunkan balanced accuracy lebih dari 0,02 di cooler mana pun.

**Audit kebocoran:** label latih diacak harus menghasilkan skor sekitar 0,25; fitur satu siklus tidak boleh bergantung pada siklus lain; mengubah data uji tidak boleh mengubah model; fitur dari empat perubahan beban lain menjadi kontrol negatif. Bila ada kebocoran material, bagian accumulator dihentikan.

## 3. Bagian C: lima konfigurasi accumulator

Model `new_forest()` tanpa perubahan, seed 42 (utama) dan 1, 2, 3.

| Kode | Fitur | Jumlah |
| --- | --- | --- |
| A | 34 mean/std, seperti produksi | 34 |
| B | Mean/std PS1, PS2, PS3, FS1 | 8 |
| C | Transien PS1, PS2, PS3, FS1 di tiap perubahan beban, ditambah 7 ukuran kenaikan PS1 di awal siklus | 207 |
| D | A + C | 241 |
| E | C yang dikoreksi terhadap suhu TS1 dan debit FS1, lalu 20 fitur yang paling konsisten antar-cooler | 20 |

Tujuh ukuran awal siklus PS1, dihitung pada detik 0–3 terhadap level detik 2,5–3: kenaikan total, waktu mencapai 50% dan 90% kenaikan, slope terbesar, slope rata-rata 10–90%, luas kekurangan tekanan, dan penurunan terdalam dari nilai awal.

**Konfigurasi E**, seluruhnya dihitung dari data latih fold itu:

1. Tiap fitur C diregresikan ke rata-rata TS1 dan FS1 dengan intersep terpisah per tingkat accumulator (kemiringan bersama). Pengaruh TS1 dan FS1 dikurangi dari fitur; TS1 dan FS1 sendiri tidak menjadi prediktor. Dasarnya regresi untuk menghapus pengaruh lingkungan, yang lazim dalam pemantauan kondisi struktur.
2. Skor konsistensi = nilai eta² terkecil dari accumulator di antara tingkat cooler latih yang punya minimal dua tingkat accumulator. Diambil 20 tertinggi. Angka 20 ditetapkan sekarang dan tidak dicari.

## 4. Bagian D: evaluasi dan kriteria

Pembagian: LOCO, GROUP, CHRONO (pembanding historis), serta siklus stabil dan belum stabil secara terpisah.

**Peningkatan konsisten (P):** balanced accuracy lebih tinggi dari A minimal 0,05 di setiap cooler LOCO, pada keempat seed.

**Layak dilanjutkan** bila memenuhi semuanya, seed 42 kecuali disebut lain:

- K1. Balanced accuracy dan macro-F1 lebih tinggi dari A pada GROUP dan rata-rata LOCO.
- K2. Balanced accuracy ≥ 0,80 di setiap fold LOCO.
- K3. Recall accumulator 90 ≥ 0,90 di setiap fold LOCO.
- K4. Accumulator rusak yang dianggap sehat ≤ 10% di setiap fold LOCO.
- K5. Rentang balanced accuracy antar-seed ≤ 0,05 di setiap fold LOCO.
- K6. Accumulator sehat yang dituduh rusak ≤ 10% di setiap fold LOCO.

**Kandidat terbaik** untuk Bagian E = balanced accuracy fold LOCO terburuk tertinggi di antara B–E, lalu fitur paling sedikit. Bila tidak lolos K1–K6, tetap diuji tetapi dilaporkan **tidak layak**.

**Ketergantungan suhu**, dibandingkan dengan A pada LOCO:

- |korelasi Spearman| skor `p_degraded` dengan rata-rata TS1 di dalam tingkat accumulator yang sama, rata-rata semua tingkat.
- Kenaikan kesalahan saat pengukuran suhu ditukar dengan siklus lain dalam data uji.

Disebut berkurang hanya bila keduanya lebih rendah dari A.

## 5. Bagian E: gangguan majemuk

Out-of-fold dengan fold yang sama untuk semua komponen; pump, cooler, ambang 0,8, dan kode backend tetap. Tiga susunan: semua baseline; valve E + accumulator A; valve E + accumulator terbaik. Kandidat tidak dipilih dari hasil bagian ini.

## 6. Story

1. US-101 Rancangan dikunci.
2. US-102 Audit kebocoran, stress test, dan ablation valve E.
3. US-103 Investigasi accumulator.
4. US-104 Eksperimen accumulator dan evaluasi.
5. US-105 Gangguan majemuk.
6. US-106 Kelayakan integrasi, laporan, berhenti sebelum V2.5.

## 7. Bukan tujuan

Mengubah produksi, ambang, API, simulator, atau SHAP; algoritma lain; pencarian hyperparameter; dependency baru; push, merge, atau deploy.
