# ML Reliability V2.3: fitur transien untuk valve

Tanggal 26 Desember 2026. Penelitian offline saja: model, ambang, backend, frontend, dan SHAP produksi tidak diubah.
Lanjutan dari [diagnosis V2.1 dan V2.2](ML_RELIABILITY_V2_DIAGNOSIS.md). Rancangan dan kriterianya dikunci di [PRD](../../tasks/prd-ml-reliability-v2-3-valve.md) sebelum eksperimen dijalankan.

Label bukti:

- **CONFIRMED**: dihitung langsung dan bisa diulang dengan script penelitian. Berlaku untuk dataset ini.
- **SUPPORTED HYPOTHESIS**: beberapa bukti searah, tetapi penjelasan lain belum tersingkir.
- **INCONCLUSIVE**: buktinya belum cukup.
- **NOT_EVALUABLE**: tidak bisa diuji dengan dataset ini.

## 1. Ringkasan

Valve yang rusak membuka lebih lambat. Rata-rata dan simpangan baku satu siklus menghapus keterlambatan itu. Ketika fitur diganti dengan ukuran respons sesudah perubahan beban, Random Forest yang sama mengenali valve jauh lebih baik.

**Kandidat: konfigurasi E**, yaitu 200 fitur transien dari PS1, PS2, PS3, dan FS1. Hanya E yang memenuhi kelima kriteria.

| Cooler yang tidak dilatih | Balanced accuracy A (sekarang) | Balanced accuracy E | Valve rusak dianggap sehat, A | Valve rusak dianggap sehat, E |
| --- | --- | --- | --- | --- |
| 100 | 0,250 | 1,000 | 360 dari 360 | 0 dari 360 |
| 20 | 0,321 | 1,000 | 326 dari 360 | 0 dari 360 |
| 3 | 0,250 | 0,960 | 360 dari 360 | 19 dari 360 |

Menebak "sehat" terus-menerus menghasilkan balanced accuracy 0,250.

Tiga hal membatasi kesimpulan ini:

- Data mentah seluruh siklus sudah dilihat sebelum E dirancang. Hasilnya **bukan validasi independen**.
- Semua data berasal dari satu rig dengan jadwal beban yang selalu sama.
- Mengenali kerusakan belum berarti eskalasi. Untuk valve 90, sebagian besar skor E masih di bawah ambang 0,8 pada cooler 20 dan 3.

## 2. Konfigurasi eksperimen

| Hal | Nilai |
| --- | --- |
| Dataset | UCI Condition Monitoring of Hydraulic Systems, 2.205 siklus × 60 detik |
| Sidik jari dataset | `f3070f7ab4963013012043fad5685b97a38f2d10ec83a56e652613bf0bd02e67` |
| Jumlah per tingkat valve | 100: 1.125; 90: 360; 80: 360; 73: 360 |
| Model | Random Forest 250 pohon, `class_weight="balanced"`, sama untuk semua konfigurasi |
| Seed | 42 untuk angka utama; 1, 2, dan 3 untuk kestabilan |
| Jumlah pelatihan | 5 konfigurasi × 9 fold × 4 seed = 180 |
| Pencarian hyperparameter | tidak ada |

| Kode | Fitur | Jumlah fitur |
| --- | --- | --- |
| A | Rata-rata dan simpangan baku 17 sensor, seperti model sekarang | 34 |
| B | Rata-rata per detik, 17 sensor | 1.020 |
| C | Transien 9 sensor cepat (PS1–PS6, EPS1, FS1, FS2) | 450 |
| D | A + C | 484 |
| E | Transien PS1, PS2, PS3, FS1 | 200 |

**Fitur transien.** Saat perubahan beban dicari otomatis dari siklus latih tiap fold, tanpa label. Semua fold menemukan saat yang sama: detik 9,3; 18,9; 28,9; 38,9; dan 48,9. Detik 9,5 tidak pernah dimasukkan secara manual. Untuk tiap perubahan dan sensor dihitung sepuluh ukuran, antara lain waktu respons 50%, settling time, kemiringan, puncak, dan luas di bawah kurva.

**Pembagian data**

| Nama | Cara | Data uji |
| --- | --- | --- |
| LOCO | Satu tingkat cooler disisihkan seluruhnya | 741 (cooler 100), 732 (20), 732 (3) |
| GROUP | Lima lipatan; satu kombinasi kondisi tidak pernah ada di dua sisi | 2.205 total |
| CHRONO | 75% awal melatih, 25% akhir menguji | 552 |

CHRONO hanya pembanding historis. Semua siklus ujinya memakai cooler 100 dan data latih cooler 100 hanya berisi satu kondisi, jadi ini **bukan validasi waktu yang independen**.

**Reproduksi baseline. [CONFIRMED]** Hasil valve GROUP dan CHRONO identik dengan `evaluation.json`. LOCO untuk A dan B cocok dengan audit 25 Desember. Untuk B pada cooler 100, angka audit 0,744 hanya keluar bila sinyal disimpan dengan presisi lebih rendah (float32); dengan presisi penuh hasilnya 0,748. Rinciannya di [baseline.json](ml-reliability-v2/v2_3/baseline.json).

## 3. Apakah sinyalnya masuk akal?

![Sinyal mentah](ml-reliability-v2/v2_3/valve-raw-signal.svg)

**Ini keterlambatan fisik valve, bukan artefak. [CONFIRMED untuk rig ini]** Sebelum valve membuka, PS2 nol dan PS1 tertahan di sekitar 190 bar. Makin rusak valve, makin telat PS2 naik setelah detik 9,3:

| Tingkat valve | Waktu respons PS2 (terkecil–terbesar dari semua siklus) |
| --- | --- |
| 100 | 0,07–0,09 detik |
| 90 | 0,14–0,17 detik |
| 80 | 0,24–0,28 detik |
| 73 | 0,37–0,41 detik |

![Waktu respons](ml-reliability-v2/v2_3/valve-response-time.svg)

Alasan ini bukan jalan pintas statistik:

- Rentang PS2 tidak bertumpang tindih, dan hampir sama di ketiga cooler.
- Valve sehat yang sudah stabil maupun belum stabil sama-sama merespons dalam 0,07–0,09 detik.
- Tingkat valve menjelaskan 99,8% variasi waktu respons PS2 di detik 9,3, tetapi hanya 0,3–3% di empat perubahan beban lain. Tandanya muncul saat valve berpindah posisi, bukan di sepanjang siklus.
- Artinya cocok dengan dokumentasi UCI, yang menyebut tingkat ini "small lag", "severe lag", dan "close to total failure".

**Letak sensor terhadap valve. [SUPPORTED HYPOTHESIS]** Perilaku sinyal menunjukkan PS1 berada sebelum valve dan PS2 sesudahnya. Skema pipa resminya belum bisa diperiksa karena PDF disertasinya gagal diunduh.

**Kebutuhan sampling. [CONFIRMED untuk PS2]** Keempat tingkat masih terpisah pada 10 pembacaan per detik, tetapi tidak pada 5, 2, atau 1. Karena itu rata-rata per detik (B) masih kehilangan sebagian tandanya.

## 4. Hasil

![Perbandingan konfigurasi](ml-reliability-v2/v2_3/config-comparison.svg)

Seed 42. FNR adalah bagian valve rusak yang dianggap sehat.

| Konfigurasi | LOCO cooler 100 | LOCO cooler 20 | LOCO cooler 3 | Rata-rata LOCO | GROUP | CHRONO | FNR terburuk di LOCO |
| --- | --- | --- | --- | --- | --- | --- | --- |
| A | 0,250 | 0,321 | 0,250 | 0,274 | 0,658 | 0,250 | 100% |
| B | 0,748 | 0,833 | 0,250 | 0,611 | 0,755 | 0,725 | 100% |
| C | 1,000 | 1,000 | 0,935 | 0,978 | 1,000 | 0,788 | 8,6% |
| D | 1,000 | 0,998 | 0,794 | 0,931 | 1,000 | 0,588 | 27,5% |
| **E** | **1,000** | **1,000** | **0,960** | **0,987** | **1,000** | **1,000** | **5,3%** |

Semua angka selain kolom terakhir adalah balanced accuracy.

- **Representasi fitur adalah penyebab utama kegagalan valve. [CONFIRMED]** Model, seed, dan pembagian datanya sama; hanya fiturnya yang berbeda.
- **Menambahkan 34 fitur lama ke fitur transien justru merusak hasil. [CONFIRMED]** D lebih buruk dari C di cooler 3 dan CHRONO. Fitur lama ikut membawa pola cooler.
- **Sensor lebih sedikit lebih tahan. [CONFIRMED pada pembagian ini]** E mengungguli C di cooler 3 dan CHRONO dengan kurang dari separuh fiturnya.
- **Skor 1,000 pada GROUP bukan bukti kesempurnaan.** Ketiga tingkat cooler dan kondisi yang mirip tetap ada di data latih. LOCO adalah ujian yang lebih berat.
- **Alarm palsu valve nol** untuk C, D, dan E di semua pembagian (seed 42). A salah menuduh 30% valve sehat pada GROUP.

Ukuran yang tidak punya penyebut ditulis NOT_EVALUABLE di CSV. Contohnya precision valve 90 pada A, karena A tidak pernah menebak kelas itu di LOCO.

Confusion matrix: [LOCO](ml-reliability-v2/v2_3/confusion-LOCO.svg), [GROUP](ml-reliability-v2/v2_3/confusion-GROUP.svg), [CHRONO](ml-reliability-v2/v2_3/confusion-CHRONO.svg). Semua metrik per fold dan seed: [metrics_per_fold.csv](ml-reliability-v2/v2_3/metrics_per_fold.csv).

## 5. Penilaian kriteria

| Kriteria yang dikunci | B | C | D | E |
| --- | --- | --- | --- | --- |
| K1. Lebih baik dari A di GROUP dan rata-rata LOCO | lulus | lulus | lulus | lulus |
| K2. Balanced accuracy ≥ 0,80 di setiap cooler | gagal | lulus | gagal (0,794) | lulus |
| K3. Recall valve 73 ≥ 0,90 di setiap cooler | gagal | lulus | lulus | lulus |
| K4. FNR ≤ 10% di setiap cooler dan tidak di atas A | gagal | lulus | gagal | lulus |
| K5. Rentang antar-seed ≤ 0,05 | gagal | gagal (0,054) | lulus | lulus (0,017) |
| **Layak masuk V2.4** | tidak | tidak | tidak | **ya** |

C gagal tipis di K5 dan D gagal tipis di K2. Batasnya tidak dilonggarkan. Hasil terburuk E dari keempat seed adalah 0,954. Penilaian ini dihitung otomatis dari CSV ke [decision.json](ml-reliability-v2/v2_3/decision.json).

## 6. Analisis valve rusak yang terlewat

**Jumlah siklus rusak yang dianggap sehat, seed 42**

| Konfigurasi | LOCO valve 90 | LOCO valve 80 | LOCO valve 73 | CHRONO valve 90 / 80 / 73 |
| --- | --- | --- | --- | --- |
| A | 360 | 360 | 326 | 120 / 120 / 120 |
| B | 200 | 161 | 120 | 68 / 40 / 0 |
| C | 31 | 0 | 0 | 102 / 0 / 0 |
| D | 100 | 0 | 0 | 120 / 78 / 0 |
| E | 19 | 0 | 0 | 0 / 0 / 0 |

Setiap sel LOCO punya 360 siklus rusak; setiap sel CHRONO 120.

**Sisa kesalahan E sempit. [CONFIRMED]** Semuanya valve 90 yang ditebak 100 saat cooler 3 disisihkan. Valve 80 dan 73 tidak pernah terlewat. Keyakinan E saat salah rata-rata 0,44, dan tidak pernah mencapai 0,8. Pada seed lain jumlahnya 14–21.

**Tandanya masih ada, tetapi hutan tidak selalu memakainya. [SUPPORTED HYPOTHESIS]** Pada 19 siklus itu PS2 merespons dalam 0,15–0,17 detik, jelas terpisah dari valve sehat (paling lambat 0,09). Fitur lain bergeser di cooler 3:

- Median waktu respons PS1 0,34 detik. Data latih berakhir di 0,33 untuk valve sehat dan mulai di 0,35 untuk valve 90.
- Median waktu respons PS3 0,19 detik. Data latih berakhir di 0,18 untuk valve sehat dan mulai di 0,20 untuk valve 90.

Banyak pohon memutuskan dari fitur yang bergeser itu, lalu suaranya mengalahkan PS2. Kemungkinan perbaikannya belum diuji, karena mengujinya sekarang berarti menyetel berdasarkan data uji.

**Dikenali belum tentu melewati 0,8. [CONFIRMED]** Jumlah siklus rusak dengan `p_degraded` di bawah 0,8 pada E:

| Data uji | Valve 90 | Valve 80 | Valve 73 |
| --- | --- | --- | --- |
| LOCO cooler 100 | 1 dari 120 | 0 dari 120 | 0 dari 120 |
| LOCO cooler 20 | 107 dari 120 | 0 dari 120 | 0 dari 120 |
| LOCO cooler 3 | 95 dari 120 | 0 dari 120 | 0 dari 120 |
| CHRONO | 120 dari 120 | 81 dari 120 | 0 dari 120 |

Pada A, seluruh valve rusak di LOCO dan CHRONO berada di bawah 0,8. Daftar lengkap siklus yang terlewat ada di [false_negatives.csv](ml-reliability-v2/v2_3/false_negatives.csv).

## 7. Dampak pada gangguan majemuk

Hanya skor valve yang diganti. Model cooler, pump, dan accumulator, ambang 0,8, dan aturan minimal dua komponen tetap. Keputusan dihitung dengan kode backend asli. Semua skor berasal dari model yang tidak melihat siklus itu.

| Data uji | Siklus majemuk | Terdeteksi, A | Terdeteksi, E | Alarm palsu, A | Alarm palsu, E |
| --- | --- | --- | --- | --- | --- |
| GROUP | 1.618 | 1.270 (78%) | 1.355 (84%) | 5 dari 587 | 4 dari 587 |
| LOCO cooler 20 | 711 | 285 (40%) | 387 (54%) | 0 dari 21 | 0 dari 21 |
| LOCO cooler 3 | 511 | 271 (53%) | 405 (79%) | 196 dari 221 | 196 dari 221 |
| CHRONO | 396 | 0 | 148 (37%) | 0 dari 156 | 11 dari 156 |
| LOCO cooler 100 | – | NOT_EVALUABLE | NOT_EVALUABLE | – | – |

Cooler 100 tidak bisa dinilai: data latihnya tidak berisi cooler sehat, sehingga skor kerusakan cooler tidak terdefinisi.

**Dikenali dan melewati ambang adalah dua hal berbeda.** Rata-rata komponen rusak per siklus majemuk:

| Data uji | Kelasnya dikenali rusak, A → E | Skornya melewati 0,8, A → E |
| --- | --- | --- |
| GROUP | 2,58 → 2,68 | 2,44 → 2,64 |
| LOCO cooler 20 | 1,52 → 1,98 | 1,39 → 1,75 |
| LOCO cooler 3 | 2,37 → 3,04 | 1,32 → 1,84 |
| CHRONO | 1,27 → 2,11 | 0,85 → 1,22 |

- **Deteksi majemuk membaik di setiap data uji yang bisa dinilai. [CONFIRMED]** Pada seed lain, E mendeteksi 387–389 (cooler 20), 393–410 (cooler 3), dan 148–202 (CHRONO).
- **Tidak semua deteksi didukung alasan yang benar.** Pada cooler 3, 354 dari 405 deteksi E punya dua komponen yang benar-benar rusak di atas ambang; pada CHRONO, 118 dari 148. Sisanya terbantu komponen sehat yang skornya terlalu tinggi.
- **Alarm palsu CHRONO naik dari 0 ke 11 (sampai 20 pada seed lain). [CONFIRMED]** Pada 11 siklus itu valve memang rusak, tetapi accumulator yang sehat juga mendapat skor di atas 0,8. Dulu kesalahan accumulator ini tertutup karena valve tidak pernah terdeteksi.
- **196 alarm palsu di cooler 3 tidak berubah.** Valve bukan penyebabnya; skornya tidak pernah melewati 0,8 pada valve sehat.
- **Keputusan akhir backend.** Eskalasi pada siklus majemuk naik dari 1.271 ke 1.355 (GROUP), 291 ke 393 (cooler 20), dan 0 ke 148 (CHRONO). Pada siklus tidak majemuk di GROUP, eskalasi turun dari 143 ke 34. Pada cooler 3 semua 511 siklus majemuk sudah dieskalasi sejak A lewat aturan lain, jadi E tidak mengubah jumlahnya.

Data lengkap: [multifault_by_config.csv](ml-reliability-v2/v2_3/multifault_by_config.csv) dan [multifault_by_config.json](ml-reliability-v2/v2_3/multifault_by_config.json).

## 8. Biaya dan perubahan bila nanti dipakai

| Hal | A | E |
| --- | --- | --- |
| Waktu Random Forest per siklus | 26,5 ms | 27,2 ms |
| Waktu menghitung fitur per siklus | tidak diukur | 1,8 ms |
| Angka mentah yang dibutuhkan per siklus | 34 ringkasan sudah jadi | 18.600 |

Waktu diukur di laptop, satu siklus sekali jalan. Komputasi bukan hambatannya; datanya yang menjadi hambatan. Tidak ada bagian berikut yang diubah sekarang:

- **Sensor:** PS1–PS3 dan FS1 minimal 10 pembacaan per detik. Untuk mesin nyata disarankan 50–100, supaya ada jarak aman.
- **Perintah valve:** waktu perintah berpindah harus ikut direkam. Dataset ini tidak memuatnya; waktu respons di sini dihitung dari jam siklus yang selalu sama.
- **API dan database:** `/predict` dan `sensor_readings` hanya membawa 34 mean/std. Perlu sinyal mentah, atau fitur yang sudah dihitung di dekat mesin.
- **Simulator:** `profiles.json` hanya menyimpan mean/std, jadi tidak bisa menghasilkan keterlambatan valve.
- **Penjelasan SHAP:** perlu nama dan arti fitur baru, dan tetap bukan bukti penyebab fisik.

## 9. Keputusan dan keterbatasan

**E layak masuk penelitian V2.4 sebagai kandidat, bukan sebagai pengganti model produksi.** Peningkatannya konsisten di ketiga cooler, tetapi hasil terburuknya tetap di cooler 3.

Yang perlu dijawab V2.4 sebelum integrasi apa pun:

- Skor valve 90 yang terlalu rendah untuk ambang 0,8, dikalibrasi tanpa memakai data uji.
- Accumulator yang salah tuduh, karena kesalahannya kini ikut memicu alarm majemuk.

Yang hanya bisa diselesaikan dengan data baru:

| Pertanyaan | Status | Data yang dibutuhkan |
| --- | --- | --- |
| Berlaku di mesin lain? | NOT_EVALUABLE | Rekaman beberapa mesin dan jenis valve |
| Tahan terhadap waktu dan keausan alami? | NOT_EVALUABLE | Rekaman dari hari atau sesi terpisah |
| Berlaku pada jadwal beban lain? | NOT_EVALUABLE | Siklus beban bervariasi dengan waktu perintah valve |
| Akurasi yang benar-benar independen? | NOT_EVALUABLE | Set uji baru yang belum pernah dilihat saat merancang fitur |
| Tahan terhadap derau sensor lapangan? | INCONCLUSIVE | Rekaman sensor lapangan; di sini belum diuji |
| Kondisi rusak yang belum stabil? | NOT_EVALUABLE | Semua siklus valve rusak di dataset ini sudah stabil |

Keterbatasan lain: siklus berurutan pada kondisi yang sama saling mirip, jadi 2.205 siklus bukan 2.205 bukti terpisah. Karena itu laporan ini tidak memberi selang kepercayaan.

## 10. Ringkasan Ralph

Tujuh story selesai dalam tujuh dari maksimal sepuluh iterasi, satu commit lokal per story. Catatan lengkapnya di [progress.txt](../../research/ralph_v2_3/progress.txt).

| Story | Hasil |
| --- | --- |
| US-001 Reproduksi baseline | Lulus |
| US-002 Analisis sinyal mentah | Lulus: keterlambatan fisik, bukan artefak |
| US-003 Fitur transien | Lulus: saat perubahan beban dicari dari data latih saja |
| US-004 Eksperimen terkontrol | Lulus: 180 pelatihan |
| US-005 Evaluasi | Lulus |
| US-006 Dampak gangguan majemuk | Lulus; LOCO cooler 100 NOT_EVALUABLE |
| US-007 Pemilihan kandidat | Lulus: E |

**BLOCKED: loop Ralph sebagai proses terpisah.** Plugin `ralph-loop` belum terpasang dan membutuhkan `jq`, yang tidak ada. Menjalankannya di container membutuhkan kredensial Claude di dalam container. Sebagai gantinya, iterasi yang sama dijalankan di satu sesi oleh satu agent, tanpa `--dangerously-skip-permissions`.

## 11. Cara mengulang

Butuh dataset UCI, lingkungan Python `ml/`, dan `backend/node_modules`. Skor per siklus disimpan di folder kerja di luar Git. Tidak ada model yang ditulis ke disk.

```bash
python research/ml_reliability_v2/valve_baseline.py --data <UCI>
python research/ml_reliability_v2/valve_signal.py --data <UCI>
python research/ml_reliability_v2/valve_experiment.py --data <UCI> --work <folder kerja>
python research/ml_reliability_v2/valve_multifault.py --data <UCI> --work <folder kerja> --backend-modules <backend/node_modules>
python research/ml_reliability_v2/valve_decision.py --data <UCI> --work <folder kerja>
python -m pytest research/ml_reliability_v2/test_research.py
```
