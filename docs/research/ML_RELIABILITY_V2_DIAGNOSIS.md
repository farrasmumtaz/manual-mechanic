# Diagnosis ML Reliability V2.1 dan V2.2

Tanggal 26 Desember 2026. Tahap diagnosis saja: model produksi, ambang, backend, dan frontend tidak diubah.
Basis kode: `a7708af`. Sidik jari dataset: `f3070f7a…d02e67`, sama dengan `docs/ml-reliability/evaluation.json`.

Label bukti:

- **CONFIRMED**: dihitung langsung dan bisa diulang dengan script di folder penelitian.
- **SUPPORTED HYPOTHESIS**: beberapa bukti searah, tetapi penjelasan lain belum tersingkir.
- **INCONCLUSIVE**: buktinya belum cukup atau saling bertentangan.
- **NOT_EVALUABLE**: tidak bisa diuji dengan dataset ini.

## 1. Ringkasan

Ada tiga masalah terpisah. Angka 34,78%, 27,72%, dan 0/396 terutama berasal dari masalah pertama.

1. **Pembagian kronologis tidak menguji ketahanan terhadap waktu. [CONFIRMED]** Eksperimen UCI dijalankan berurutan: cooler 3, lalu 20, lalu 100. Semua 552 siklus uji memakai cooler 100. Data latih cooler 100 hanya 189 siklus, dan semuanya satu kondisi: valve 100, pump 0, accumulator 90. Model lalu menebak valve 100 dan accumulator 90 untuk **seluruh** 552 siklus uji. Itu persis label blok tersebut.
2. **Rata-rata dan simpangan baku menghapus tanda kerusakan valve. [CONFIRMED]** Satu titik tekanan mentah PS2 (detik 9,48) menjelaskan 99,95% variasi tingkat valve di data latih cooler 3 dan 20, dan 99,93% di data uji cooler 100. Pada data latih yang sama, fitur ringkasan terbaik hanya menjelaskan 7,3%. Informasinya ada di dataset, tetapi dibuang sebelum sampai ke model.
3. **Isolation Forest dari 11 siklus tidak bisa mengenali penyimpangan ekstrem. [CONFIRMED]** Skornya mentok. Siklus yang digeser 1.000 kali lebih jauh pun tetap dinilai normal.

Pompa berbeda. Skornya mengurutkan siklus bocor dan tidak bocor dengan sempurna (AUROC 1,000), tetapi nilainya hanya sampai 0,692 sehingga tidak pernah melewati 0,8. Accumulator paling lemah: modelnya mengikuti suhu, dan belum ada bukti sinyal yang bertahan saat kondisi cooler berganti.

Aturan gangguan majemuk di backend bekerja sesuai rancangannya. Masukannya yang salah.

**Rekomendasi: lanjut ke V2.3 secara terbatas, valve dulu.** Untuk klaim ketahanan antar-mesin atau antar-sesi, dataset ini tidak cukup.

## 2. Reproduksi baseline

**[CONFIRMED]** Seluruh laporan per komponen, aturan majemuk, dan Isolation Forest identik dengan `evaluation.json`. Script membandingkan isinya, bukan hanya akurasinya ([baseline.json](ml-reliability-v2/baseline.json)).

| Pembagian | Cooler | Valve | Pump | Accumulator | Majemuk terdeteksi |
| --- | ---: | ---: | ---: | ---: | ---: |
| Acak | 99,82% | 98,73% | 99,82% | 98,91% | 401/409 |
| Kronologis | 100%, satu kelas | 34,78% | 73,01% | 27,72% | 0/396 |
| Per kondisi | 91,20% | 66,49% | 98,68% | 68,03% | 1.270/1.618 |

Asal dataset: berkasnya lengkap, tanpa nilai kosong, dan sidik jarinya cocok. Penanda `dataset_source.json` tidak ada, jadi status resminya tetap `unverified`. Jumlah tiap kelas sama dengan dokumentasi UCI. Pada kolom `stable`, 0 berarti stabil.

## 3. Matriks akar masalah

| Kategori | Temuan | Dampak | Label |
| --- | --- | --- | --- |
| Metodologi evaluasi | Uji kronologis = uji kondisi cooler yang hampir tidak pernah dilatih; 47 dari 48 kondisi uji tidak ada di data latih | Valve, accumulator, pump, 0/396 | CONFIRMED |
| Metodologi evaluasi | Pembagian acak menaruh siklus dari blok yang sama di kedua sisi untuk 98,0% siklus uji | Angka ~99% terlalu optimistis | CONFIRMED |
| Korelasi semu | 74% bobot jawaban valve dan 82% accumulator berasal dari blok 189 siklus, padahal blok itu 11% data latih | Valve, accumulator | CONFIRMED |
| Korelasi semu | Model accumulator mengikuti fitur pendingin: saat fitur itu ditukar, skornya mengikuti label siklus donor (AUROC 0,9999), bukan label asli (0,49) | Accumulator | CONFIRMED |
| Representasi fitur | Mean/std menghapus transien valve di sekitar detik 9,5 | Valve | CONFIRMED |
| Representasi fitur | Mean/std juga penyebab utama kegagalan accumulator | Accumulator | INCONCLUSIVE |
| Pergeseran distribusi | Median KS 0,77 pada 34 fitur; data latih dan uji bisa dibedakan dengan AUROC 0,998 | Semua | CONFIRMED |
| Pergeseran distribusi | Pergeseran berasal dari kondisi cooler, bukan sekadar waktu | Semua | SUPPORTED HYPOTHESIS |
| Keterbatasan dataset | Cooler hanya punya 3 blok waktu, accumulator 12, siklus sehat 21 | Klaim generalisasi | CONFIRMED |
| Keterbatasan model | Skor Isolation Forest mentok bila siklus sehatnya terlalu sedikit | Deteksi anomali | CONFIRMED |
| Keterbatasan ambang | Skor pompa terurut sempurna tetapi maksimum 0,692 | Pump, majemuk | CONFIRMED |
| Keterbatasan ambang | Mengubah ambang saja tidak cukup untuk valve dan accumulator (AUROC 0,70 dan 0,60) | Valve, accumulator | CONFIRMED |
| Ketidakseimbangan label | Bukan penyebab utama: `class_weight` sudah aktif, dan yang hilang adalah kombinasi kondisi | Semua | SUPPORTED HYPOTHESIS |
| Cacat implementasi | Tidak ada kesalahan pada `p_degraded`, pembulatan, atau aturan majemuk di jalur yang diuji | Majemuk | CONFIRMED |

## 4. Analisis 396 siklus majemuk

Data tiap siklus ada di [multifault_396.csv](ml-reliability-v2/multifault_396.csv): label asli, prediksi, `p_degraded`, confidence, skor anomali, keputusan backend, dan kategori kesalahan. Ringkasannya di [multifault_summary.json](ml-reliability-v2/multifault_summary.json).

Keputusan backend dihitung dengan menjalankan `toAnalysis`, `multipleFaults`, `assessRisk`, `classifyStatusState`, dan `nextStep` yang asli, tanpa keluhan teknisi dan tanpa celah bukti. Skor anomali memakai detektor produksi, yang dilatih dengan 21 siklus sehat yang juga ada di rentang uji ini.

**1. Seluruh gangguan terlewat atau sebagian?** Sebagian besar hanya sebagian. **[CONFIRMED]**

**2. Berapa gangguan yang dikenali per siklus?** "Dikenali" berarti kelas tebakannya bukan sehat. **[CONFIRMED]**

| Dikenali | Siklus | Rincian |
| ---: | ---: | --- |
| 0 | 39 | semuanya punya 2 gangguan |
| 1 | 210 | 141 dari 2 gangguan, 69 dari 3 gangguan |
| 2 | 147 | 36 dari 2 gangguan, 111 dari 3 gangguan |
| 3 | 0 | 180 siklus sebenarnya punya 3 gangguan |
| 4 | NOT_EVALUABLE | cooler sehat di semua siklus uji |

Hanya satu komponen yang melewati 0,8 di setiap siklus, dan selalu accumulator. Karena itu hasilnya 0/396.

| Kategori kesalahan | Siklus |
| --- | ---: |
| Ada gangguan terlewat | 300 |
| Ada gangguan terlewat dan alarm palsu | 60 |
| Hanya salah tingkat keparahan | 22 |
| Keempat komponen benar | 14 |

**3. Komponen yang selalu menyebabkan kegagalan?** Ya, valve: terlewat di 330 dari 330 siklus yang valve-nya rusak. Pump terlewat di 138 dari 306. Accumulator tidak pernah terlewat, tetapi hanya karena model selalu menebaknya rusak parah, termasuk pada 60 siklus dengan accumulator sehat. **[CONFIRMED]**

**4. Terlalu sering menebak sehat?** Ya untuk valve (100% tebakan sehat) dan pump ringan (137 dari 164 siklus uji). Accumulator kebalikannya. Polanya bukan "condong ke sehat", tetapi "mengulang label blok cooler 100". **[CONFIRMED]**

**5. Kenapa `p_degraded` rendah?** Karena isi data latih, bukan prapemrosesan atau normalisasi. Random Forest tidak memakai penskalaan, dan skor kronologis berhasil dibangun ulang tepat dari label siklus latih di daun pohon. Untuk siklus valve rusak, 73% bobotnya datang dari blok yang semua valve-nya sehat. **[CONFIRMED]**

**6. Apakah backend memakai `p_degraded` mentah?** Ya. `multipleFaults` membaca nilai per komponen yang dibulatkan empat desimal, bukan peluang diagnosis yang dinormalisasi. Keputusannya sama dengan hitungan evaluasi pada seluruh 552 siklus. **[CONFIRMED]**

**7. Kombinasi yang belum pernah dilatih?** Semua 396 siklus. Namun kombinasi valve, pump, dan accumulator-nya sudah pernah muncul di cooler 3 dan 20. Yang baru adalah gabungannya dengan cooler 100. **[CONFIRMED]**

**8. Ranking bagus, ambang bermasalah?** Hanya pump. **[CONFIRMED]**

| Komponen | AUROC | `p_degraded` saat rusak | `p_degraded` saat sehat |
| --- | ---: | --- | --- |
| Valve | 0,701 | 0,000–0,176 | 0,000–0,144 |
| Pump | 1,000 | 0,340–0,692 | 0,000–0,212 |
| Accumulator | 0,603 | 0,872–1,000 | 0,804–1,000 |
| Cooler | NOT_EVALUABLE | tidak ada | 0,000–0,160 |

Sapuan ambang berikut **hanya diagnostik** dan tidak boleh dipakai memilih ambang produksi:

| Ambang | Majemuk terdeteksi | Alarm palsu |
| ---: | ---: | ---: |
| 0,80 | 0/396 | 0/156 |
| 0,65 | 174/396 | 11/156 |
| 0,50 | 246/396 | 11/156 |
| 0,30 | 306/396 | 22/156 |

Angka itu tidak membuktikan deteksi majemuk yang benar. Accumulator selalu di atas 0,8, jadi sapuan ini praktis hanya menguji skor pump.

**Akibat di aplikasi (simulasi).** Dengan model kronologis, ke-396 siklus tetap berstatus `kritis`, bukan normal. Tetapi semuanya diarahkan ke persetujuan perbaikan accumulator dengan keyakinan 82–100%. Pada 60 siklus, accumulator-nya sehat. Ini hasil model evaluasi, bukan model produksi. **[CONFIRMED untuk simulasi]**

## 5. Pergeseran distribusi

![Peta panas pergeseran 34 fitur](ml-reliability-v2/shift-heatmap.svg)

Statistik lengkap 34 fitur ada di [shift_features.csv](ml-reliability-v2/shift_features.csv): mean, std, median, IQR, nilai kosong, di luar rentang, KS, Wasserstein, dan PSI. Perubahan menurut waktu ada di [shift_by_time_block.csv](ml-reliability-v2/shift_by_time_block.csv), dan per kelas serta cooler di [shift_by_class_and_cooler.csv](ml-reliability-v2/shift_by_class_and_cooler.csv).

- **Yang paling bergeser: `PS4_mean`** (KS 0,97; Wasserstein 14,1 kali simpangan baku latih), lalu `VS1_mean`, `FS2_mean`, suhu TS1–TS4, PS5, PS6, dan CE. **[CONFIRMED]**
- **PS4 hampir nol di cooler 3 dan 20**, lalu naik ke sekitar 10 bar dan bertahan di sana pada cooler 100. Penyebabnya (fisik, sensor, atau perubahan rig) tidak tercatat. **[INCONCLUSIVE]**
- **Waktu saja hampir tidak menggeser fitur.** Kondisi 100/100/0/90 muncul di awal dan akhir blok cooler 100. Median bedanya 0,03 simpangan baku; pengecualian besarnya `PS4_mean` (12,7) dan `PS4_std` (−1,4). Ini hanya satu kondisi, jadi kesimpulan "cooler, bukan waktu" berlabel **[SUPPORTED HYPOTHESIS]**.
- **Validasi adversarial:** AUROC 0,998 tanpa memecah blok kondisi. Di dalam cooler 100 saja 0,997, dan pada kondisi yang sama persis 1,000 (153 lawan 30 siklus). Jadi pergeseran kecil yang konsisten pun mudah dikenali; AUROC tinggi tidak otomatis berarti pergeserannya besar. **[CONFIRMED]**
- **Pemeriksaan rentang tidak menangkap masalah ini.** Median siklus uji di luar rentang latih adalah 0%, dan aturan `out_of_range` tidak menyala di satu siklus pun. Tiap fitur sendiri-sendiri pernah dilihat; kombinasinya yang belum. **[CONFIRMED]**

Batas metode: siklus dalam satu blok sangat mirip (median ICC 0,82; autokorelasi lag-1 0,83). Karena itu tidak ada p-value. KS, Wasserstein, dan PSI dipakai sebagai ukuran jarak. PSI memakai 10 bin desil data latih, ujung terbuka, dan bagian kosong diganti 0,0001, sehingga nilainya sangat besar bila distribusinya terpisah.

## 6. Ketergantungan fitur

Angka lengkap: [dependency.json](ml-reliability-v2/dependency.json), [feature_importance.csv](ml-reliability-v2/feature_importance.csv), [signal_transfer.csv](ml-reliability-v2/signal_transfer.csv). SHAP dan uji tukar menjelaskan **model**, bukan penyebab fisik kerusakan.

### Valve: kenapa gagal di kondisi cooler tertentu?

Tanda kerusakan valve di fitur ringkasan lebih kecil daripada pengaruh cooler. **[CONFIRMED]**

| Rata-rata | Cooler 3 | Cooler 20 | Cooler 100 |
| --- | ---: | ---: | ---: |
| `PS2_std`, valve sehat (100) | 47,78 | 46,26 | 47,10 |
| `PS2_std`, valve rusak parah (73) | 51,52 | 46,92 | 47,65 |
| PS2 detik 9,48 (bar), valve 100 | 138,3 | 139,6 | 141,5 |
| PS2 detik 9,48 (bar), valve 90 | 163,7 | 166,5 | 167,1 |
| PS2 detik 9,48 (bar), valve 80 | 0,2 | 0,2 | 0,2 |
| PS2 detik 9,48 (bar), valve 73 | 0,0 | 0,0 | 0,0 |

Valve rusak parah di cooler 20 (46,92) terlihat "lebih sehat" daripada valve sehat di cooler 100 (47,10). Di cooler 3, sebaran `PS2_std` 4–6, dibanding sekitar 0,1 di cooler lain, jadi recall valve 90 di sana hanya 20%. Titik mentah PS2 tidak punya masalah itu, walau tidak membedakan tingkat 80 dan 73. PS1 pada detik 9,70 memisahkan keduanya (171–177 lawan 189–191 bar). Lihat [valve_signal_by_cooler.csv](ml-reliability-v2/valve_signal_by_cooler.csv).

Titik waktu itu dipilih hanya dari siklus latih cooler 3 dan 20, lalu diperiksa di cooler 100. Ini bukti bahwa sinyalnya ada, bukan akurasi model baru.

Ada satu pencampuran lagi: semua 1.080 siklus valve rusak berstatus stabil, dan semua 756 siklus yang belum stabil punya valve sehat. Status termal bisa menjadi jalan pintas untuk valve. Keberadaan pencampurannya **[CONFIRMED]**; bahwa model memakainya **[SUPPORTED HYPOTHESIS]**.

### Accumulator: kenapa dipengaruhi cooling efficiency?

Model memang memakainya: suhu, CE, CP, PS5, dan PS6 memegang 53% feature importance model kronologis. Saat 16 fitur itu ditukar dengan milik siklus lain, skor mengikuti label siklus donor. **[CONFIRMED]**

Hubungan itu kemungkinan semu. Tingkat accumulator hanya berganti 11 kali dan berjalan bersama waktu, sehingga ikut merekam perubahan suhu yang lambat. Arahnya pun tidak tetap: saat accumulator turun dari 130 ke 90, TS4 pada siklus stabil **naik** 49,7 → 52,2 °C di cooler 3 dan **turun** 41,4 → 39,8 °C di cooler 20. **[SUPPORTED HYPOTHESIS]**

Transien mentah belum menyelamatkannya. Titik terbaik di data latih (PS2 detik 19,05; AUROC 0,97) turun ke 0,63 dengan arah terbalik di cooler 100. Baru satu titik per sensor yang diperiksa, jadi bentuk sinyal yang lebih lengkap masih **[INCONCLUSIVE]**.

### Pump: kenapa lebih stabil?

Model pump bertumpu pada debit FS1 dan efisiensi SE, yang memegang 99% kontribusi SHAP pada prediksi kronologis yang benar. Di cooler 100, FS1 menjelaskan 98% variasi tingkat pump. Hubungannya masuk akal secara fisik karena kebocoran internal mengurangi debit, tetapi dataset ini tidak membuktikan sebab-akibatnya. Menukar suhu, CE, dan CP tidak mengubah AUROC-nya. **[CONFIRMED untuk ketergantungan model]**

Skornya tetap tertahan di bawah 0,8 karena 24% bobot untuk siklus bocor datang dari blok cooler 100 yang semua pump-nya sehat. **[CONFIRMED]**

### Sensor turunan dan informasi yang bocor

- **CE dan CP** hampir menyalin informasi lain: korelasi Spearman CE–CP 0,97 dan CE–TS4 −0,91. Keduanya bagian dari jalan pintas termal, bukan satu-satunya sumber. Menghapus CE dan CP saja kemungkinan tidak cukup. **[SUPPORTED HYPOTHESIS]**
- **SE** berguna untuk pump dan tidak terlihat sebagai jalan pintas di sana. **[SUPPORTED HYPOTHESIS]**
- **Label target tidak masuk ke fitur.** Yang bocor adalah urutan eksperimen: nomor siklus menjelaskan 89% variasi label cooler dan 16% accumulator. **[CONFIRMED]**

### SHAP pada prediksi benar dan salah

Pada valve kronologis, FS1 memegang 73% kontribusi untuk prediksi benar dan 79% untuk yang salah, dengan total kontribusi kecil (0,08 dan 0,12). Model hampir tidak bereaksi terhadap kerusakan. Pada pembagian per kondisi, porsi suhu untuk valve naik dari 8% (benar) ke 15% (salah). Accumulator hampir tidak berbeda antara benar dan salah, jadi SHAP belum bisa dipakai untuk menandai prediksinya yang salah. Sampel paling banyak 60 per kelompok. **[SUPPORTED HYPOTHESIS]**

## 7. Audit per tingkat keparahan

![Confusion matrix kronologis](ml-reliability-v2/confusion-chronological_75_25.svg)

![Confusion matrix per kondisi](ml-reliability-v2/confusion-group_by_condition.svg)

Versi acak: [confusion matrix acak](ml-reliability-v2/confusion-random_stratified_75_25.svg). Semua angka bagian ini **[CONFIRMED]**. NE = NOT_EVALUABLE karena kelasnya tidak ada di data uji atau tidak pernah ditebak. Rinciannya di [severity_audit.json](ml-reliability-v2/severity_audit.json).

| Komponen | Pembagian | Accuracy | Balanced acc. | Macro-F1 | Deteksi rusak | Recall terparah | FNR | FPR | AUROC | AUPRC | Brier | ECE |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Cooler | Acak | 0,998 | 0,998 | 0,998 | 1,000 | 1,000 | 0,000 | 0,000 | 1,000 | 1,000 | 0,001 | 0,002 |
| Cooler | Kronologis | 1,000 | NE | NE | NE | NE | NE | 0,000 | NE | NE | NE | NE |
| Cooler | Per kondisi | 0,912 | 0,912 | 0,912 | 0,995 | 0,853 | 0,005 | 0,008 | 1,000 | 1,000 | 0,005 | 0,008 |
| Valve | Acak | 0,987 | 0,988 | 0,986 | 0,996 | 1,000 | 0,004 | 0,014 | 0,999 | 0,998 | 0,028 | 0,079 |
| Valve | Kronologis | 0,348 | 0,250 | 0,129 | 0,000 | 0,000 | 1,000 | 0,000 | 0,701 | 0,779 | 0,527 | 0,560 |
| Valve | Per kondisi | 0,665 | 0,650 | 0,649 | 0,857 | 0,897 | 0,143 | 0,308 | 0,902 | 0,903 | 0,157 | 0,153 |
| Pump | Acak | 0,998 | 0,999 | 0,998 | 1,000 | 1,000 | 0,000 | 0,003 | 1,000 | 1,000 | 0,002 | 0,009 |
| Pump | Kronologis | 0,730 | 0,697 | 0,665 | 0,546 | 0,927 | 0,454 | 0,000 | 1,000 | 1,000 | 0,106 | 0,257 |
| Pump | Per kondisi | 0,987 | 0,982 | 0,981 | 1,000 | 0,963 | 0,000 | 0,003 | 1,000 | 1,000 | 0,005 | 0,034 |
| Accumulator | Acak | 0,989 | 0,989 | 0,988 | 0,998 | 0,990 | 0,003 | 0,000 | 1,000 | 1,000 | 0,005 | 0,029 |
| Accumulator | Kronologis | 0,277 | 0,250 | 0,108 | 1,000 | 1,000 | 0,000 | 1,000 | 0,603 | 0,798 | 0,216 | 0,200 |
| Accumulator | Per kondisi | 0,680 | 0,702 | 0,689 | 0,836 | 0,611 | 0,164 | 0,354 | 0,853 | 0,951 | 0,166 | 0,133 |

Jumlah siklus menurut jenis kesalahan:

| Komponen | Pembagian | Benar | Rusak dianggap sehat | Sehat dianggap rusak | Salah tingkat |
| --- | --- | ---: | ---: | ---: | ---: |
| Cooler | Acak | 551 | 0 | 0 | 1 |
| Cooler | Kronologis | 552 | 0 | 0 | 0 |
| Cooler | Per kondisi | 2011 | 8 | 6 | 180 |
| Valve | Acak | 545 | 1 | 4 | 2 |
| Valve | Kronologis | 192 | 360 | 0 | 0 |
| Valve | Per kondisi | 1466 | 155 | 346 | 238 |
| Pump | Acak | 551 | 0 | 1 | 0 |
| Pump | Kronologis | 403 | 149 | 0 | 0 |
| Pump | Per kondisi | 2176 | 0 | 3 | 26 |
| Accumulator | Acak | 546 | 1 | 0 | 5 |
| Accumulator | Kronologis | 153 | 0 | 133 | 266 |
| Accumulator | Per kondisi | 1500 | 264 | 212 | 229 |

Salah mendeteksi kerusakan majemuk: 8/409 (acak), 396/396 (kronologis), dan 348/1.618 (per kondisi).

Precision dan recall per kelas, urut dari sehat ke paling parah:

| Komponen | Pembagian | Precision | Recall |
| --- | --- | --- | --- |
| Cooler (100 / 20 / 3) | Kronologis | 1,000 / NE / NE | 1,000 / NE / NE |
| Valve (100 / 90 / 80 / 73) | Kronologis | 0,348 / NE / NE / NE | 1,000 / 0,000 / 0,000 / 0,000 |
| Pump (0 / 1 / 2) | Kronologis | 0,601 / 1,000 / 1,000 | 1,000 / 0,165 / 0,927 |
| Accumulator (130 / 115 / 100 / 90) | Kronologis | NE / NE / NE / 0,277 | 0,000 / 0,000 / 0,000 / 1,000 |
| Cooler (100 / 20 / 3) | Per kondisi | 0,989 / 0,860 / 0,886 | 0,992 / 0,891 / 0,853 |
| Valve (100 / 90 / 80 / 73) | Per kondisi | 0,834 / 0,230 / 0,642 / 0,923 | 0,692 / 0,353 / 0,658 / 0,897 |
| Pump (0 / 1 / 2) | Per kondisi | 1,000 / 0,962 / 0,979 | 0,998 / 0,984 / 0,963 |
| Accumulator (130 / 115 / 100 / 90) | Per kondisi | 0,595 / 0,667 / 0,727 / 0,747 | 0,646 / 0,837 / 0,714 / 0,611 |

Accuracy dan recall valve per kondisi menunjukkan masalah kedua berdiri sendiri. Walau cooler 100 ikut dilatih, valve tetap 66,5%, dan 346 siklus valve sehat dianggap rusak.

## 8. Isolation Forest

| Kelompok sehat yang disisihkan | Siklus latih | Alarm palsu | Deteksi cooler 3 | Deteksi cooler 20 | Deteksi cooler 100 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Tidak ada (produksi) | 21 | tidak diuji | 100% | 100% | 76,0% |
| 1664–1673 | 11 | 10/10 | 0,1% | 0% | 51,0% |
| 1756 | 20 | 0/1 | 100% | 100% | 77,9% |
| 1787–1796 | 11 | 0/10 | 13,1% | 27,6% | 2,9% |

- **Kenapa alarm palsunya 47,62%?** Seluruhnya dari satu kelompok, 1664–1673. Kelompok itu tercatat belum stabil, sedangkan 10 dari 11 siklus latihnya stabil. `PS4_std`-nya 28 simpangan baku dari kelompok latih. Angka alarm palsunya **[CONFIRMED]**; kestabilan sebagai penyebabnya **[SUPPORTED HYPOTHESIS]**.
- **Kenapa deteksinya sangat bervariasi?** Isolation Forest hanya membandingkan nilai dengan batas di dalam rentang latihnya, jadi nilai yang jauh di luar tidak menambah skor. Dengan 11 siklus sehat, median skor gangguan cooler hanya turun dari −0,568 ke −0,581 walau digeser 1.000 kali, sementara ambangnya −0,610. **[CONFIRMED]**
- **Dampak ke produksi:** dengan 21 siklus latih, gangguan cooler masih melewati ambang. Produksi juga punya pemeriksaan `out_of_range` terpisah. Deteksi 92,08% yang dilaporkan terbantu oleh cooler; pada cooler 100 angkanya 76,0%. **[CONFIRMED]**
- **Alarm palsu sebenarnya: NOT_EVALUABLE.** 21 siklus dalam tiga kelompok berdekatan tidak cukup, dan kelompok itu ditentukan dari jarak nomor siklus, bukan sesi yang tercatat.

## 9. Batas dataset

Semua hitungan di tabel pertama **[CONFIRMED]**.

| Pemeriksaan | Hasil |
| --- | --- |
| Kombinasi kondisi | 144 dari 144 ada; 96 hanya di latih, 47 hanya di uji kronologis, 1 di keduanya |
| Blok kondisi berurutan | 194, median 10 siklus |
| Blok waktu per komponen | cooler 3, accumulator 12, pump 37, valve 145 |
| Stabil / belum tentu stabil | 1.449 / 756; ke-189 siklus latih cooler 100 semuanya belum tentu stabil |
| Siklus sehat | 21: 1664–1673, 1756, 1787–1796 (hanya 10 stabil) |
| Duplikat persis | 0 |
| Sampel efektif | median sekitar 232 dari 2.205 siklus, berbeda per fitur |
| Kebocoran acak | 98,0% siklus uji punya blok yang sama di data latih; 95,1% punya siklus tepat di sebelahnya |
| Kebocoran per kondisi | 0% blok yang sama, tetapi 13,9% masih bersebelahan waktu |

Distribusi seluruh kelas ada di [dataset_limits.json](ml-reliability-v2/dataset_limits.json).

Pada pembagian acak, siklus latih terdekat punya tingkat valve yang sama hanya di 68% kasus, padahal akurasi modelnya 98,7%. Jadi angka 99% bukan semata hafalan tetangga; model memang menemukan pola, tetapi pola itu bergantung pada kondisi yang sudah dilihat.

**Cukupkah dataset ini?** Cukup untuk meneliti fitur dan menguji kombinasi kondisi pada rig yang sama. Tidak cukup untuk klaim berikut:

| Pengujian | Status | Alasan |
| --- | --- | --- |
| Ketahanan terhadap waktu atau sesi | NOT_EVALUABLE | Tiap tingkat cooler hanya muncul dalam satu blok waktu; tidak ada identitas sesi |
| Generalisasi cooler | NOT_EVALUABLE | Hanya tiga blok, jadi pengaruh cooler dan waktu tidak bisa dipisahkan |
| Deteksi cooler secara kronologis | NOT_EVALUABLE | Data uji hanya punya satu kelas |
| Mesin atau pabrik lain | NOT_EVALUABLE | Hanya satu rig laboratorium |
| Validasi independen | NOT_EVALUABLE | Seluruh dataset sudah pernah dianalisis, termasuk di laporan ini |

## 10. Yang bisa diperbaiki dengan kode

1. **Protokol evaluasi.** Tambahkan uji "sisihkan satu tingkat cooler penuh" dan sebut uji kronologis sebagai uji kondisi baru, bukan uji waktu.
2. **Fitur transien valve.** Tambahkan jendela waktu di sekitar pergantian beban, terutama PS1–PS3 dan EPS1.
3. **Jalan pintas termal.** Uji accumulator dan valve tanpa fitur termal, atau dengan fitur yang dinormalisasi terhadap kondisi cooler.
4. **Kondisi yang belum dikenal.** Sistem perlu menandai kombinasi baru; pemeriksaan rentang per fitur tidak menangkapnya.
5. **Detektor anomali.** Pakai skor yang terus naik saat penyimpangan membesar.
6. **Kalibrasi skor pump.** Hanya dengan data kalibrasi yang terpisah dari data uji.

Perlu dicatat: fitur transien butuh sinyal mentah 100 Hz. Kontrak API sekarang hanya mengirim 34 angka ringkasan, jadi pemakaian di produksi menuntut perubahan kontrak data.

## 11. Yang membutuhkan data baru

1. Siklus sehat yang jauh lebih banyak, dari beberapa sesi dan suhu yang berbeda.
2. Urutan kondisi yang diacak, supaya cooler, accumulator, dan waktu tidak bergerak bersama.
3. Identitas sesi dan kalibrasi sensor, termasuk catatan perubahan PS4.
4. Data dari mesin kedua, lebih baik dari pabrik.
5. Satu bagian data yang dikunci sejak awal sebagai uji akhir.

## 12. Prioritas eksperimen

| Tahap | Pertanyaan | Rancangan | Berhenti bila |
| --- | --- | --- | --- |
| **V2.3** (paling bernilai) | Apakah fitur transien memperbaiki valve pada cooler yang belum pernah dilatih? | Random Forest dan konfigurasi tetap sama, hanya fitur yang berubah. Jendela waktu dipilih dari data latih. Uji: sisihkan tiap tingkat cooler penuh, plus per kondisi | Recall valve tidak membaik di ketiga tingkat cooler |
| **V2.4** | Apakah accumulator punya sinyal di luar suhu? | Bandingkan dengan dan tanpa fitur termal, dengan pembagian yang sama; tambah penanda kondisi baru | Tetap mengikuti suhu: laporkan accumulator sebagai tidak andal |
| **V2.5** | Bisakah skor dan anomali dipercaya? | Kalibrasi pump dengan data terpisah; bandingkan detektor berbasis jarak dengan Isolation Forest | Siklus sehat tidak cukup untuk menilai alarm palsu |

Tulis kriteria lulus sebelum menjalankan tiap tahap. Hasilnya tetap eksploratif karena dataset sudah pernah dilihat.

## 13. Rekomendasi: lanjut terbatas

- **Lanjut** untuk valve. Sinyalnya terbukti ada dan stabil di ketiga kondisi cooler.
- **Lanjut hati-hati** untuk accumulator, dengan kemungkinan nyata bahwa dataset ini tidak cukup.
- **Berhenti** menyetel ambang, hyperparameter, atau jenis model pada 34 fitur sekarang. Itu tidak mengembalikan informasi yang sudah dibuang.
- **Pertahankan ML Freeze.** Model produksi dilatih pada pembagian acak yang mencakup semua tingkat cooler, jadi kegagalan 0/396 tidak otomatis terjadi pada pemutaran ulang data UCI. Kinerjanya di mesin nyata tetap NOT_EVALUABLE.

## 14. Mengulang penelitian ini

Dari akar repo, dengan environment Python `ml/` (termasuk `shap`) dan dependensi backend yang sudah terpasang:

```bash
python research/ml_reliability_v2/multifault.py --data <folder UCI> --backend-modules <folder backend/node_modules>
python research/ml_reliability_v2/shift.py --data <folder UCI>
python research/ml_reliability_v2/dataset_limits.py --data <folder UCI>
python research/ml_reliability_v2/dependency.py --data <folder UCI>
python -m pytest research/ml_reliability_v2/test_research.py
```

Script berhenti bila sidik jari dataset berbeda. Semua model hanya hidup di memori. Pelatihan memakai konfigurasi Random Forest dan Isolation Forest yang sudah ada, untuk mereproduksi baseline dan untuk validasi adversarial. Tidak ada pencarian hyperparameter atau algoritma alternatif.

Uji tukar fitur dan uji geser 1.000 kali memakai masukan buatan untuk memeriksa cara kerja model. Keduanya bukan bukti akurasi.
