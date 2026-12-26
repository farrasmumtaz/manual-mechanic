# ML Reliability V2.4: ketahanan valve E dan fitur accumulator

Tanggal 26 Desember 2026. Seluruh hasil di sini adalah **exploratory evaluation**: dataset yang sama sudah dianalisis di [V2.1–V2.2](ML_RELIABILITY_V2_DIAGNOSIS.md) dan [V2.3](ML_RELIABILITY_V2_3_VALVE.md). Model, ambang, backend, frontend, dan artefak produksi tidak diubah.

Rancangan, besaran gangguan, dan kriteria dikunci di [PRD V2.4](../../tasks/prd-ml-reliability-v2-4-accumulator.md) sebelum eksperimen dijalankan. Kurva sinyal accumulator dari semua siklus sudah dilihat sebelum rancangan dikunci.

Label bukti:

- **CONFIRMED**: dihitung langsung dan bisa diulang. Hanya berlaku untuk dataset ini.
- **SUPPORTED HYPOTHESIS**: beberapa bukti searah, tetapi penjelasan lain belum tersingkir.
- **INCONCLUSIVE**: buktinya belum cukup.
- **NOT_EVALUABLE**: tidak bisa diuji dengan data yang ada.

## 1. Ringkasan

1. **Valve E tidak robust terhadap waktu. [CONFIRMED]** E tahan terhadap noise, sampel hilang, offset, dan skala. Tetapi bila sinyal terbaca 0,01 detik lebih awal, valve rusak yang terlewat di cooler 3 naik dari 5,3% ke 17,5%.
2. **Tidak ada fitur accumulator yang layak. [CONFIRMED]** Fitur transien memperbaiki hasil di ketiga cooler, tetapi cooler terburuknya hanya 0,365. Syaratnya 0,80.
3. **Alarm palsu hampir tidak berkurang**, dari 11 menjadi 10. Mengganti accumulator juga menghilangkan 106 deteksi gangguan majemuk di cooler 3.
4. **Ada keadaan operasi yang hanya muncul di cooler 3. [CONFIRMED]** Pada 240 siklus, tekanan bertahan di sekitar 188 bar dan debit hampir berhenti selama kira-kira 29 detik. Model yang dilatih di cooler lain tidak pernah melihatnya.

**Rekomendasi:** lanjutkan valve E hanya bila waktu perintah valve bisa direkam. Hentikan penelitian fitur accumulator di dataset ini.

## 2. Konfigurasi

| Hal | Nilai |
| --- | --- |
| Dataset | UCI Condition Monitoring of Hydraulic Systems, 2.205 siklus × 60 detik |
| Sidik jari | `f3070f7ab4963013012043fad5685b97a38f2d10ec83a56e652613bf0bd02e67` |
| Tingkat accumulator | 130: 599; 115: 399; 100: 399; 90: 808 |
| Model | Random Forest 250 pohon, `class_weight="balanced"`, tanpa pencarian hyperparameter |
| Seed | 42 (angka utama); 1, 2, 3 (kestabilan) |
| LOCO | Satu tingkat cooler disisihkan: 741, 732, dan 732 siklus uji |
| GROUP | Lima lipatan menurut kombinasi kondisi, 2.205 siklus uji |
| CHRONO | 75/25 menurut urutan, 552 siklus uji; pembanding historis, bukan validasi waktu |

## 3. Bagian A: valve E

### 3.1 Audit kebocoran

**Tidak ditemukan kebocoran. [CONFIRMED]** ([valve_leakage_audit.json](ml-reliability-v2/v2_4/valve_leakage_audit.json))

| Pemeriksaan | Hasil |
| --- | --- |
| Sumber fitur | Hanya PS1, PS2, PS3, FS1. Tidak ada label, nomor siklus, urutan, atau metadata kondisi |
| Fitur satu siklus bergantung pada siklus lain? | Tidak |
| Saat perubahan beban berubah bila data uji diacak? | Tidak |
| Normalisasi dan pemilihan fitur | Tidak ada; keempat sensor dan sepuluh ukuran ditetapkan di PRD V2.3 |
| Label latih diacak | 0,10–0,29; nilai tebakan 0,25 |
| Kontrol negatif: hanya empat perubahan beban lain | 0,355 / 0,249 / 0,249 (cooler 100 / 20 / 3) |
| Hanya perubahan beban pertama | 1,000 / 1,000 / 0,977 |

Kontrol negatif mendukung bahwa tandanya berasal dari saat valve berpindah, bukan dari identitas blok. Yang tetap ada: E dirancang setelah seluruh data dilihat, dan itu tidak bisa dihapus dengan audit.

### 3.2 Rumus 200 fitur E

Untuk tiap sensor *s* dan saat perubahan beban *e* (9,3; 18,9; 28,9; 38,9; 48,9 detik), jendelanya *e* − 0,5 sampai *e* + 3 detik. *x₀* = rata-rata bagian awal jendela sampai 0,1 detik sebelum *e*. *d(t)* = *x(t)* − *x₀*.

| Fitur | Rumus | Satuan PS / FS | Bergantung pada jam siklus? |
| --- | --- | --- | --- |
| `perubahan_level` | rata-rata *d* pada 0,5 detik terakhir | bar / L/mnt | Lemah |
| `puncak`, `lembah`, `rentang` | maks *d*, min *d*, selisihnya | bar / L/mnt | Lemah |
| `slope_maks`, `slope_min` | perubahan antar-sampel terbesar dan terkecil × laju sampel | bar/detik / (L/mnt)/detik | Lemah |
| `std_berjalan_maks` | simpangan baku terbesar dalam jendela berjalan 0,2 detik | bar / L/mnt | Lemah |
| `luas` | rata-rata *d* × 3,5 detik | bar·detik / (L/mnt)·detik | **Kuat** |
| `waktu_respons_50` | saat pertama \|*d*\| ≥ 50% maksimumnya, dikurangi *e* | detik | **Kuat** |
| `settling_time` | saat terakhir *d* keluar dari ±5% rentang di sekitar level akhir, dikurangi *e* | detik | **Kuat** |

- **Sensor:** PS1–PS3 100 Hz (bar), FS1 10 Hz (L/menit), menurut dokumentasi UCI.
- **Semua fitur memakai *e* yang tetap.** E mencari saat perubahan beban di data latih, lalu memakai jam yang sama untuk setiap siklus baru. E tidak mendeteksi awal kejadian di siklus baru.
- **Sinkronisasi:** keempat sensor dan awal siklus harus memakai jam yang sama. Batas yang lulus uji ada di bawah.

### 3.3 Stress test

Model dilatih dengan data asli; hanya data uji yang diganggu. Angka di tabel adalah cooler terburuk. Lulus berarti balanced accuracy ≥ 0,80 dan valve rusak yang dianggap sehat (FNR) ≤ 10% di setiap cooler.

![Stress test](ml-reliability-v2/v2_4/valve-stress.svg)

| Gangguan | Syarat minimum | Balanced accuracy | Macro-F1 | FNR | Hasil |
| --- | --- | --- | --- | --- | --- |
| Tanpa gangguan | – | 0,960 | 0,972 | 5,3% | – |
| Awal siklus bergeser | ±0,05 detik | 0,590 | 0,610 | 33,3% | **Gagal** |
| Satu sensor bergeser | ±0,05 detik | 0,813 | 0,823 | 25,0% | **Gagal** |
| Noise | 0,5% rentang | 0,919 | 0,930 | 7,5% | Lulus, juga pada 2% |
| Sampel hilang acak | 5% | 0,958 | 0,971 | 5,6% | Lulus, juga pada 20% |
| Celah mulai detik 9,3 | 0,1 detik | 0,960 | 0,972 | 5,3% | Lulus; gagal pada 0,3 detik |
| Sampling PS turun, model lama | 50 Hz | 0,971 | 0,976 | 2,2% | Lulus sampai 20 Hz; gagal pada 10 Hz |
| Sampling PS turun, dilatih ulang | 50 Hz | 0,977 | 0,984 | 3,1% | Lulus sampai 10 Hz |
| Offset | ±1% rentang | 0,960 | 0,972 | 5,3% | Lulus; tidak berpengaruh |
| Skala | ±1% | 0,956 | 0,969 | 5,8% | Lulus, juga pada ±5% |

**E tidak memenuhi syarat robust yang dikunci. [CONFIRMED]**

- **Batas jam sangat sempit.** Sinyal terlambat 0,01–0,02 detik masih lulus. Sinyal lebih awal 0,01 detik sudah gagal di cooler 3. Jarak antar-tingkat valve sendiri hanya sekitar 0,07 detik.
- **Arah gagalnya berbeda.** Sinyal lebih awal membuat valve rusak terlihat sehat. Sinyal terlambat 0,05 detik membuat sampai 61% valve sehat dituduh rusak.
- **Kesalahan paling berbahaya**, yaitu valve 80 atau 73 dianggap sehat, nol pada semua syarat minimum. Kesalahan itu muncul pada celah 0,3 detik (23 siklus) dan jam yang maju 0,1 detik (15) atau 0,5 detik (240).
- **Antar-sensor:** PS1, PS2, atau PS3 yang 0,05 detik lebih awal menggagalkan E. PS3 gagal bahkan pada 0,01 detik (FNR 12,2%). FS1 tidak berpengaruh.

**Bisakah jamnya diperbaiki dari sinyal lain?** Sebagian. Jam dicocokkan ulang memakai bentuk sinyal detik 17,5–50. Untuk cooler 100 dan 20 hasilnya kembali 1,000 bahkan setelah bergeser 0,5 detik. Untuk cooler 3 FNR-nya 15,6%, dan itu terjadi juga tanpa pergeseran. **[CONFIRMED]** Kemungkinan penyebabnya keadaan operasi khusus cooler 3 di bagian 4.3. **[SUPPORTED HYPOTHESIS]**

**Dasar besaran gangguan.** Hanya dua yang punya dasar terdokumentasi: 0,01 detik (satu sampel PS) dan 0,1 detik (satu sampel FS1). Spesifikasi akurasi sensor rig tidak ditemukan. Sisanya simulasi sensitivitas dan **bukan bukti** ketahanan di mesin industri.

Data lengkap: [valve_stress.csv](ml-reliability-v2/v2_4/valve_stress.csv), termasuk recall setiap kelas, dan [valve_clock_correction.csv](ml-reliability-v2/v2_4/valve_clock_correction.csv).

### 3.4 Ablation sensor

Cooler 3 disisihkan, seed 42. Pada cooler 100 dan 20, menghapus satu sensor tidak mengubah apa pun.

| Sensor yang dipakai | Balanced accuracy | Macro-F1 | FNR | Recall valve 90 |
| --- | --- | --- | --- | --- |
| E lengkap | 0,960 | 0,972 | 5,3% | 0,842 |
| Tanpa PS1 | 0,942 | 0,953 | 5,8% | 0,767 |
| Tanpa PS2 | 0,898 | 0,920 | **13,3%** | 0,600 |
| Tanpa PS3 | 0,969 | 0,975 | 2,8% | 0,875 |
| Tanpa FS1 | 0,950 | 0,962 | 5,6% | 0,800 |
| Hanya PS1 | 0,642 | 0,666 | 26,1% | 0,450 |
| Hanya PS2 | 0,765 | 0,698 | 3,1% | 0,058 |
| Hanya PS3 | 0,865 | 0,886 | 17,5% | 0,458 |
| Hanya FS1 | 0,858 | 0,871 | 14,4% | 0,608 |

- **PS2 mendominasi. [CONFIRMED]** Tanpa PS2, E gagal K4 pada keempat seed. PS2 memegang 36–40% feature importance.
- **PS3 tidak diperlukan. [CONFIRMED]** FS1 dan PS1 juga memenuhi batas penurunan 0,02 pada seed 42, tetapi melewatinya pada seed lain (sampai 0,021 dan 0,040).
- **Tidak ada sensor tunggal yang cukup.** Menghapus dua sensor sekaligus tidak diuji.

## 4. Bagian B: investigasi accumulator

### 4.1 Kenapa hanya 27,72%?

**Model menjawab "90" untuk seluruh 552 siklus uji. [CONFIRMED]** Hanya 153 di antaranya benar-benar 90, dan 153/552 = 27,72%. Data latih cooler 100 hanya 189 siklus, semuanya accumulator 90. Model belajar "keadaan cooler 100 = accumulator 90".

LOCO menunjukkan masalahnya bukan hanya pembagian kronologis. Baseline juga hanya mendapat 0,250–0,254 di setiap cooler, setara menebak satu kelas.

### 4.2 Dari mana 11 alarm palsu?

**Semuanya satu blok berurutan, siklus 1757–1767. [CONFIRMED]** Valve-nya memang rusak (10 siklus valve 73, satu valve 80), sedangkan accumulator sehat mendapat skor 0,87–0,90.

- Ke-133 siklus dengan accumulator sehat di data uji mendapat skor ≥ 0,8; tidak satu pun ditebak sehat.
- 75% suara untuk 11 siklus itu berasal dari blok latih cooler 100 yang seluruhnya accumulator 90.
- Kontribusi SHAP tersebar tipis: `FS1_std`, `TS1_std`, `TS4_mean`, `PS5_mean`, dan `CP_mean`, masing-masing 0,02–0,03. Fitur suhu dan pendingin memegang 44%. SHAP menjelaskan model, bukan penyebab fisik.

Jadi alarm palsu itu kesalahan accumulator lama yang baru terlihat setelah valve terdeteksi. Fitur yang mendorong prediksi salah dan benar pada LOCO sama; SHAP belum bisa menandai prediksi yang salah.

### 4.3 Sinyal yang bisa diamati

![Sinyal accumulator](ml-reliability-v2/v2_4/accumulator-raw-signal.svg)

**Pengisian: tandanya ada, tetapi tercampur kondisi cooler. [CONFIRMED]** Pada awal siklus PS1 naik dari sekitar 145–150 ke 190 bar. Makin rendah tekanan accumulator, makin cepat naiknya:

| Laju kenaikan PS1, median (bar/detik) | 130 | 115 | 100 | 90 |
| --- | --- | --- | --- | --- |
| Cooler 100 | 54,4 | 56,7 | 61,8 | 67,1 |
| Cooler 20 | 51,2 | 54,3 | 58,7 | 64,4 |
| Cooler 3 | 49,6 | 52,0 | 55,3 | 60,9 |

Urutannya sama di ketiga cooler, tetapi nilainya bergeser. Accumulator 115 di cooler 100 (56,7) lebih cepat dari accumulator 100 di cooler 3 (55,3). Tanpa mengetahui keadaan operasi, satu angka punya dua arti.

**Ketergantungan suhu.** Rata-rata TS1 terpisah menurut cooler (sekitar 36, 45, dan 56 °C). Di dalam satu cooler suhu tampak menjelaskan 75–93% variasi accumulator, tetapi arahnya tidak sama antar-cooler. Hubungan itu lebih cocok dengan urutan eksperimen daripada dengan accumulator. **[SUPPORTED HYPOTHESIS]**

**Keadaan khusus cooler 3. [CONFIRMED]** Pada 240 siklus, PS1 bertahan di sekitar 188 bar dan FS1 turun ke sekitar 1 L/menit, dari perubahan beban detik 18,9 sampai sekitar detik 49.

- Semuanya di cooler 3: 71, 91, dan 74 dari 133 siklus pada accumulator 115, 100, dan 90; hanya 4 dari 333 pada accumulator 130.
- 225 dari 240 siklus itu juga punya kebocoran pump.
- Penyebabnya **NOT_EVALUABLE** tanpa skema dan catatan percobaan. Akibatnya jelas: rata-rata PS1 dan FS1 di siklus itu tidak sebanding dengan siklus lain.

**Pelepasan.** Penurunan PS1 setelah detik 9,3 juga sedikit berbeda antar-tingkat, tetapi bercampur dengan perpindahan valve. **[INCONCLUSIVE]**

### 4.4 Skema rig

**Posisi sensor terhadap accumulator: NOT_EVALUABLE.** Skema resmi tidak bisa dibaca:

- [Disertasi Helwig](https://publikationen.sulb.uni-saarland.de/handle/20.500.11880/27392?locale=en): situsnya memakai proteksi anti-bot, dan itu tidak dilewati. Unduh manual lewat browser bisa menutup celah ini.
- Makalah SENSOR 2015: server penerbit tidak merespons. Makalah I2MTC 2015: tidak dibaca.

Yang bisa dipastikan dari sumber yang terbaca:

- [arXiv 2308.06987](https://arxiv.org/pdf/2308.06987), makalah yang memakai rig yang sama, menyebut gangguannya sebagai penurunan tekanan pre-charge accumulator. Dalam pengujian per sensor mereka, PS1 menghasilkan kesalahan terendah untuk accumulator (1,7%).
- [Dokumentasi UCI](https://archive.ics.uci.edu/dataset/447/condition+monitoring+of+hydraulic+systems) menyatakan arti tiap tingkat dan laju sampling, tanpa letak sensor.
- [Makalah 2026 tentang dataset ini](https://www.sciencepublishinggroup.com/article/10.11648/j.acis.20261403.12) melaporkan validasi acak bisa melebihkan akurasi sampai 26 poin, dan tidak ada model yang konsisten mengalahkan Random Forest untuk accumulator. Hanya sebagian teksnya yang terbaca.

## 5. Bagian C dan D: eksperimen accumulator

| Kode | Fitur | Jumlah |
| --- | --- | --- |
| A | 34 mean/std, seperti produksi | 34 |
| B | Mean/std PS1, PS2, PS3, FS1 | 8 |
| C | Transien keempat sensor + 7 ukuran kenaikan PS1 di awal siklus | 207 |
| D | A + C | 241 |
| E | C dikoreksi terhadap TS1 dan FS1, lalu 20 fitur paling konsisten antar-cooler di data latih | 20 |

Koreksi dan pemilihan fitur E hanya belajar dari data latih fold itu. Totalnya 180 pelatihan.

![Perbandingan konfigurasi](ml-reliability-v2/v2_4/accumulator-config-comparison.svg)

**Balanced accuracy, seed 42**

| Konfigurasi | Cooler 100 | Cooler 20 | Cooler 3 | Rata-rata LOCO | GROUP | CHRONO |
| --- | --- | --- | --- | --- | --- | --- |
| A | 0,250 | 0,252 | 0,254 | 0,252 | 0,785 | 0,250 |
| B | 0,251 | 0,251 | 0,233 | 0,245 | 0,412 | 0,310 |
| C | 0,551 | 0,675 | 0,364 | 0,530 | 0,947 | 0,434 |
| D | 0,437 | 0,677 | 0,365 | 0,493 | 0,972 | 0,269 |
| E | 0,335 | 0,701 | 0,442 | 0,493 | 0,959 | 0,632 |

**Kriteria yang dikunci**

| Kriteria | B | C | D | E |
| --- | --- | --- | --- | --- |
| Peningkatan konsisten: ≥ 0,05 di atas A, tiap cooler dan seed | gagal | **lulus** | **lulus** | gagal |
| K1. Lebih baik dari A di GROUP dan rata-rata LOCO | gagal | lulus | lulus | lulus |
| K2. Balanced accuracy ≥ 0,80 di setiap cooler | gagal | gagal | gagal | gagal |
| K3. Recall accumulator 90 ≥ 0,90 di setiap cooler | gagal | gagal | gagal | gagal |
| K4. Rusak dianggap sehat ≤ 10% | gagal | gagal | gagal | gagal |
| K5. Rentang antar-seed ≤ 0,05 | lulus | gagal | gagal | gagal |
| K6. Sehat dituduh rusak ≤ 10% | gagal | gagal | gagal | gagal |
| **Layak dilanjutkan** | tidak | tidak | tidak | **tidak** |

**Arah kesalahannya berbalik antar-cooler (seed 42)**

| Konfigurasi | Rusak dianggap sehat, cooler 100 / 20 / 3 | Sehat dituduh rusak, cooler 100 / 20 / 3 |
| --- | --- | --- |
| A | 100% / 98% / 0% | 0% / 0% / 98% |
| C | 0% / 16% / 81% | 100% / 23% / 0% |
| D | 0% / 5% / 81% | 100% / 34% / 3% |
| E | 85% / 13% / 3% | 0% / 2% / 74% |

- **Fitur transien membawa sinyal accumulator, tetapi belum bisa dipindah ke kondisi cooler baru. [CONFIRMED]** Pada C dan D polanya cocok dengan laju kenaikan PS1: cooler 100 naik lebih cepat, jadi accumulator sehat terbaca rusak; cooler 3 naik lebih lambat, jadi accumulator rusak terbaca sehat.
- **Koreksi suhu hanya membantu di antara kondisi yang dikenal. [SUPPORTED HYPOTHESIS]** E paling baik di cooler 20, yang suhunya di antara dua cooler latih. Di kedua ujung, koreksinya harus menebak di luar rentang latih.
- **Skor GROUP 0,95–0,97 menyesatkan untuk accumulator. [CONFIRMED]** Dataset hanya punya 12 blok waktu accumulator. Pada GROUP, siklus dari blok cooler dan accumulator yang sama ada di data latih.
- **CHRONO E 0,632 bukan bukti keberhasilan.** Hanya satu kondisi cooler yang diuji, dan recall accumulator 115-nya nol.

**Ukuran lain, seed 42**

| Konfigurasi | Macro-F1 LOCO, cooler 100 / 20 / 3 | Recall accumulator 90, cooler 100 / 20 / 3 | Brier, cooler 100 / 20 / 3 | ECE, cooler 100 / 20 / 3 |
| --- | --- | --- | --- | --- |
| A | 0,076 / 0,081 / 0,085 | 0,000 / 0,006 / 1,000 | 0,237 / 0,366 / 0,406 | 0,294 / 0,474 / 0,464 |
| B | 0,078 / 0,079 / 0,152 | 0,003 / 0,003 / 0,647 | 0,514 / 0,551 / 0,378 | 0,572 / 0,629 / 0,418 |
| C | 0,455 / 0,678 / 0,316 | 0,655 / 1,000 / 0,459 | 0,141 / 0,085 / 0,182 | 0,108 / 0,120 / 0,167 |
| D | 0,322 / 0,633 / 0,320 | 0,749 / 1,000 / 0,489 | 0,134 / 0,079 / 0,260 | 0,070 / 0,119 / 0,179 |
| E | 0,229 / 0,687 / 0,372 | 0,213 / 1,000 / 0,970 | 0,269 / 0,068 / 0,247 | 0,413 / 0,094 / 0,235 |

**Siklus stabil dan belum stabil (LOCO, balanced accuracy)**

| Konfigurasi | Stabil, cooler 100 / 20 / 3 | Belum stabil, cooler 100 / 20 / 3 |
| --- | --- | --- |
| A | 0,250 / 0,250 / 0,250 | 0,250 / 0,252 / 0,256 |
| C | 0,437 / 0,692 / 0,352 | 0,546 / 0,519 / 0,480 |
| D | 0,382 / 0,700 / 0,358 | 0,471 / 0,462 / 0,488 |
| E | 0,311 / 0,694 / 0,375 | 0,320 / 0,769 / 0,559 |

Siklus belum stabil sebagian besar berasal dari satu tingkat accumulator per cooler (213 dari 252); tiga tingkat lain masing-masing hanya 13 siklus. Kegagalan LOCO tetap ada pada siklus stabil, jadi pemanasan bukan satu-satunya penyebab. **[CONFIRMED]**

Data lengkap: [metrik per fold dan seed](ml-reliability-v2/v2_4/accumulator_metrics_per_fold.csv), [stabil dan belum stabil](ml-reliability-v2/v2_4/accumulator_stable_unstable.csv), [keputusan dan fitur pilihan E](ml-reliability-v2/v2_4/accumulator_decision.json). Confusion matrix: [LOCO](ml-reliability-v2/v2_4/accumulator-confusion-LOCO.svg), [GROUP](ml-reliability-v2/v2_4/accumulator-confusion-GROUP.svg), [CHRONO](ml-reliability-v2/v2_4/accumulator-confusion-CHRONO.svg).

### Apakah ketergantungan suhu berkurang?

**INCONCLUSIVE.** Menurut uji yang dikunci, C dan E "berkurang", tetapi uji itu ternyata terlalu lemah:

| Konfigurasi | \|Korelasi\| skor dengan TS1 dalam tingkat yang sama | Tambahan kesalahan saat pengukuran suhu ditukar |
| --- | --- | --- |
| A | 0,300 | 0,002 |
| C | 0,289 | 0,000 |
| D | 0,345 | −0,002 |
| E | 0,280 | −0,006 |

Selisih korelasinya kecil. Uji penukaran tidak bermakna untuk A, karena A sudah berada di tingkat tebakan sehingga kesalahannya tidak bisa naik lagi. C memang tidak memakai pengukuran suhu, tetapi tekanan yang dipakainya tetap berubah bersama kondisi cooler. Kegagalan LOCO menunjukkan ketergantungan pada **keadaan operasi** belum hilang.

## 6. Bagian E: gangguan majemuk

Kandidat menurut aturan PRD adalah D (cooler terburuk 0,365; C 0,364, praktis seri). **D tidak layak**; angka di bawah hanya menunjukkan dampaknya. Semua susunan memakai fold yang sama, model pump dan cooler lama, ambang 0,8, dan kode backend asli.

| Data uji | Ukuran | 1. Semua baseline | 2. Valve E + accumulator A | 3. Valve E + accumulator D |
| --- | --- | --- | --- | --- |
| GROUP | Terdeteksi dari 1.618 | 1.270 (78,5%) | 1.355 (83,7%) | 1.577 (97,5%) |
| | Precision | 99,6% | 99,7% | 99,4% |
| | Alarm palsu dari 587 | 5 | 4 | 10 |
| | Semua komponen tepat, dari 2.205 | 788 | 1.456 | 1.928 |
| | Komponen rusak dianggap sehat, dari 5.134 | 427 | 272 | 12 |
| LOCO cooler 20 | Terdeteksi dari 711 | 285 (40,1%) | 387 (54,4%) | 616 (86,6%) |
| | Alarm palsu dari 21 | 0 | 0 | 0 |
| | Komponen rusak dianggap sehat, dari 2.019 | 916 | 590 | 29 |
| LOCO cooler 3 | Terdeteksi dari 511 | 271 (53,0%) | 405 (79,3%) | **299 (58,5%)** |
| | Precision | 58,0% | 67,4% | 100% |
| | Alarm palsu dari 221 | 196 | 196 | 0 |
| | Komponen rusak dianggap sehat, dari 1.819 | 395 | 54 | **377** |
| CHRONO | Terdeteksi dari 396 kasus historis | 0 | 148 (37,4%) | 148 (37,4%) |
| | Precision | NOT_EVALUABLE | 93,1% | 93,7% |
| | Alarm palsu dari 156 | 0 | 11 | 10 |
| | Semua komponen tepat, dari 552 | 55 | 134 | 144 |
| | Komponen rusak dianggap sehat, dari 1.107 | 509 | 149 | 149 |
| LOCO cooler 100 | – | NOT_EVALUABLE | NOT_EVALUABLE | NOT_EVALUABLE |

Precision LOCO cooler 20 adalah 100% di ketiga susunan. Semua komponen tepat selalu nol pada LOCO, karena tingkat cooler yang diuji tidak pernah ada di data latih.

- **Sebelas alarm palsu: satu hilang, sepuluh tetap. [CONFIRMED]** D masih menuduh seluruh 133 accumulator sehat di data kronologis; hanya sebagian skornya yang turun di bawah 0,8.
- **396 kasus historis: tidak berubah**, tetap 148 terdeteksi pada susunan 2 dan 3.
- **Hilangnya 196 alarm palsu di cooler 3 bukan kemajuan murni. [CONFIRMED]** D menebak hampir semua accumulator di sana sehat. Akibatnya 106 deteksi majemuk ikut hilang dan 323 accumulator rusak dianggap sehat. Eskalasi backend pada siklus majemuk turun dari 511 ke 361.
- **Kenaikan di cooler 20 dan GROUP nyata pada data ini**, tetapi tidak bertahan di cooler 3.

Hasil keempat seed ada di [multifault_three_setups.csv](ml-reliability-v2/v2_4/multifault_three_setups.csv); siklus yang berubah di [multifault_three_setups.json](ml-reliability-v2/v2_4/multifault_three_setups.json).

## 7. Bagian F: kelayakan integrasi

Analisis saja; tidak ada yang diimplementasikan. Angka per siklus 60 detik, diukur di laptop ([feasibility.json](ml-reliability-v2/v2_4/feasibility.json)).

| Hal | Sekarang | Valve E | Accumulator D (tidak layak) |
| --- | --- | --- | --- |
| Jumlah fitur | 34 | 200 | 241, termasuk 34 fitur lama dan 200 fitur valve E |
| Payload fitur, JSON | 0,6 KB | 6,1 KB | 6,9 KB |
| Payload sinyal mentah, JSON | – | 112 KB | sama |
| Penyimpanan fitur per mesin per hari | 0,2 MB | 1,2 MB | 1,4 MB |
| Penyimpanan sinyal mentah per mesin per hari | – | 107 MB | sama |
| Waktu ekstraksi fitur | – | 1,6 ms | 1,6 ms |
| Waktu prediksi | 27 ms | 27 ms | 28 ms |
| Waktu SHAP | 4,9 ms | 1,3 ms | 2,7 ms |

Penyimpanan dihitung untuk angka biner 4 byte dan mesin yang jalan terus.

- **Sampling minimum:** 10 Hz bila model dilatih pada laju yang sama; 20 Hz bila memakai model 100 Hz. Ini hanya berlaku dengan jam yang tepat. Usulan tetap 100 Hz.
- **Ketepatan jam:** kesalahan harus di bawah 0,01 detik. Ini syarat yang paling berat, dan membutuhkan waktu perintah valve dari pengendali mesin.
- **Ekstraksi di edge: masuk akal.** Hitungannya ringan dan mengurangi data 93 kali. Sinyal mentah di sekitar kejadian sebaiknya tetap disimpan sebentar untuk audit.
- **API dan database:** `/predict` dan `sensor_readings` perlu membawa fitur baru, versi fitur, laju sampling, dan mutu jam.
- **Simulator:** `profiles.json` hanya punya mean/std, sehingga perlu bank fitur transien dari siklus asli.
- **SHAP:** cocok secara teknis. Nama fitur seperti "PS2 @9,3 waktu respons" perlu diterjemahkan untuk pengguna, dan 200 fitur yang saling berkorelasi membuat kontribusinya terbagi.

## 8. Kesimpulan menurut kekuatan bukti

**CONFIRMED (pada dataset ini)**

- Valve E tidak bocor data, tetapi rapuh terhadap jam siklus; PS2 mendominasi.
- 27,72% berasal dari model yang selalu menjawab 90.
- Sebelas alarm palsu berasal dari accumulator sehat yang mengikuti blok latih cooler 100.
- Tidak ada konfigurasi accumulator yang memenuhi K2, K3, K4, atau K6.
- Cooler 3 punya keadaan operasi yang tidak ada di cooler lain.

**SUPPORTED HYPOTHESIS**

- Laju kenaikan PS1 membawa sinyal tekanan accumulator yang tergeser oleh keadaan operasi.
- Koreksi suhu gagal ketika harus menebak di luar rentang latih.

**INCONCLUSIVE**

- Apakah ketergantungan suhu berkurang.
- Nilai diagnostik fase pelepasan accumulator.

**NOT_EVALUABLE**

- Posisi sensor terhadap accumulator dan penyebab keadaan khusus cooler 3.
- Gangguan majemuk ketika cooler 100 disisihkan.
- Ketahanan di mesin lain, sesi lain, atau jadwal beban lain.

## 9. Rekomendasi

1. **Valve E:** pertahankan sebagai kandidat penelitian dengan syarat waktu perintah valve tersedia. Jangan dipasang ke produksi.
2. **Accumulator:** hentikan pencarian fitur di dataset ini. Dua belas blok waktu tidak cukup untuk memisahkan accumulator dari suhu dan urutan percobaan.
3. **Aplikasi sekarang:** perlakukan hasil accumulator sebagai petunjuk untuk diperiksa teknisi, bukan kepastian.

**Yang membutuhkan data baru**

- Waktu perintah valve dan jam sensor yang tersinkron.
- Urutan accumulator, cooler, dan suhu yang diacak, dengan pengulangan pada hari berbeda.
- Accumulator yang diuji pada beberapa suhu untuk tiap tingkat tekanan.
- Beberapa mesin, jenis valve, dan jadwal beban.
- Set uji yang belum pernah dilihat, serta spesifikasi sensor dan skema rig.

## 10. Catatan pelaksanaan dan cara mengulang

Dikerjakan dalam satu sesi Claude Code dengan enam story dan commit lokal; **Ralph Loop tidak dijalankan**. Catatannya di [progress.md](../../research/v2_4/progress.md).

```bash
python research/ml_reliability_v2/valve_robustness.py --data <UCI> --part audit      # juga: stress, ablation, chart
python research/ml_reliability_v2/valve_experiment.py --data <UCI> --work <folder kerja>
python research/ml_reliability_v2/accumulator_experiment.py --data <UCI> --work <folder kerja>
python research/ml_reliability_v2/accumulator_investigation.py --data <UCI> --work <folder kerja>
python research/ml_reliability_v2/accumulator_multifault.py --data <UCI> --work <folder kerja> --backend-modules <backend/node_modules>
python research/ml_reliability_v2/feasibility.py --data <UCI>
python -m pytest research/ml_reliability_v2/test_research.py
```
