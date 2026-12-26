# ML Reliability V2.5: rig, waktu valve, dan kalibrasi pump

26 Desember 2026. Branch lokal `research/ml-reliability-v2`. Tidak ada perubahan pada produksi.

Semua angka adalah **exploratory evaluation** pada dataset UCI yang sama dengan V2.1–V2.4. Ini bukan validasi independen dan bukan bukti untuk mesin industri lain. Rancangan dan kriteria dikunci di [PRD V2.5](../../tasks/prd-ml-reliability-v2-5-timing-calibration.md) sebelum model dilatih.

## Ringkasan

| Komponen | Keputusan | Alasan |
| --- | --- | --- |
| Valve | **NEEDS_NEW_DATA** | Pergeseran jam seluruh siklus dapat diatasi dengan acuan V11. Selisih waktu antar-sensor 20–50 ms belum bisa diatasi, dan waktu perintah V10 tidak direkam |
| Pump, kalibrasi sigmoid dan isotonic | **REJECTED** | Membaik pada GROUP, tetapi memburuk ketika cooler 100 atau cooler 3 belum pernah dilihat |
| Accumulator | **NEEDS_NEW_DATA**, tetap dari V2.4 | Tidak diuji ulang |
| Cooler | **INCONCLUSIVE** | Tidak diteliti di V2.5 |

**Rekomendasi:** hentikan pencarian fitur dan kalibrasi pada dataset UCI ini. Model produksi tetap dipertahankan. Langkah berikutnya yang berguna adalah data baru, bukan model baru (bagian 6).

## 1. Verifikasi rig

### Sumber

| Sumber | Status | Dipakai untuk |
| --- | --- | --- |
| Disertasi Helwig, Universität des Saarlandes ([URL](https://publikationen.sulb.uni-saarland.de/bitstream/20.500.11880/27392/1/Diss_Helwig.pdf)) | **BLOCKED**: server menjawab HTTP 403 dengan halaman anti-bot. Perlindungan itu tidak dilewati | Tidak ada. Bab 4.5 dan Gambar 4-9 sampai 4-16 belum diperiksa |
| [1] Schütze, Helwig, Schneider, "Sensors 4.0", J. Sens. Sens. Syst. 7, 359–371 (2018), CC BY ([PDF](https://jsss.copernicus.org/articles/7/359/2018/jsss-7-359-2018.pdf)) | Sumber primer, dibaca | Skema rig (Gambar 2, hal. 363), cara kerja (hal. 362), ketelitian accumulator (hal. 364) |
| [2] Schneider, Helwig, Klein, Schütze, Proceedings 2(13), 781 (2018), CC BY ([halaman](https://www.mdpi.com/2504-3900/2/13/781)) | Sumber primer, dibaca | Pengaruh laju sampel (hal. 2–3) |
| [3] `description.txt` dan `documentation.txt` dari dataset UCI | Sumber primer, dibaca | Satuan, laju sampel, label |
| [4] Ankit Naik, notebook Wolfram Community (2026) ([halaman](https://www.wolframcloud.com/obj/b73b57c1-1ff1-4566-9d5d-4ca0cc9a3c7e)) | Sumber **sekunder**, mengutip disertasi | Setelan 190 bar pada V8 |

**Apakah rig itu sama dengan dataset UCI?** Ya. Bagian "Data availability" pada [1] (hal. 369) menunjuk langsung ke dataset UCI ini. Jumlah 17 sensor, siklus 60 detik, empat jenis kerusakan, dan tekanan accumulator 130/115/100/90 bar juga cocok.

### Letak komponen, dari Gambar 2 pada [1]

Sirkuit kerja, searah aliran:

`MP1 → V6, V7 → katup searah → A1–A4 → V8, V9 → PS1 → V10 → PS2, TS1 → V11 → FS1 → PS3, TS2 → filter F1 → tangki`

| Komponen | Letak dan peran | Dasar |
| --- | --- | --- |
| V10 | Katup buka-tutup di antara PS1 dan PS2 | Gambar 2. Data mendukung: PS2 = 0 saat detik 4–9, lalu naik |
| V11 | Katup pembatas tekanan sesudah PS2, sebelum FS1. Memberi beban | Letak dari Gambar 2; peran beban dari [4] dan pola PS2 |
| V7 | Katup pembatas tekanan di sisi pompa, sebelum katup searah | Gambar 2. Setelannya tidak diketahui |
| V8 | Katup pembatas tekanan di sisi accumulator, sesudah katup searah | Letak dari Gambar 2; 190 bar dari [4] |
| V9 | Saluran bocor dengan penghambat yang dapat diatur | Letak dari Gambar 2; peran meniru kebocoran pompa dari [4] |
| A1, A2, A3, A4 | 130, 115, 100, 90 bar, masing-masing lewat V1–V4 | Gambar 2 |
| VS1, TS5, EPS1 | Di MP1. TS5 tidak ada dalam dataset UCI | Gambar 2, [3] |
| PS4, PS5, TS3, PS6, TS4, FS2 | Sirkuit pendingin SP1. PS5/TS3 sebelum cooler C1, PS6/TS4 sesudahnya | Gambar 2 |

Gambar 2 juga menunjukkan cabang dari simpul PS2 lewat sensor CS ke tangki. Aliran di cabang itu **tidak** terukur oleh FS1.

**Belum terverifikasi:** siapa yang memerintah V10 dan V11, waktu perintahnya, jadwal beban resmi, dan cara kondisi diganti. Dataset hanya memuat hasil pengukurannya.

### Batas 190 bar dan 240 siklus

![Keadaan tekanan tinggi](ml-reliability-v2/v2_5/rig-state.svg)

| Median | Keadaan tekanan tinggi | Siklus itu sendiri, V10 tertutup (detik 4–9) | Pembanding cooler 3, detik 22–48 |
| --- | --- | --- | --- |
| PS1 (bar) | 188,5 | 189,6 | 151,2 |
| PS2 (bar) | 165,0 | 0 | 125,8 |
| FS1 (l/menit) | 1,1 | 0 | 7,7 |
| EPS1 (W) | 2.833 | 2.836 | 2.323 |

**Terbukti dari data**

- PS1 tidak pernah melebihi 191,9 bar pada seluruh 13,2 juta sampel. Saat V10 tertutup, median PS1 189,9–191,4 bar pada ketiga cooler.
- Daya motor dalam keadaan ini sama dengan daya saat V10 tertutup. Pompa tetap bekerja melawan tekanan batas.
- V10 terbuka, karena PS2 terbaca 165 bar.
- Keadaan mulai pada perubahan beban sekitar detik 19 dan biasanya berakhir pada perubahan beban detik 49.
- Semua 240 siklus terjadi di cooler 3; 225 di antaranya dengan pump bocor dan 236 dengan accumulator di bawah 130 bar.

**Hipotesis yang didukung, belum terbukti:** aliran ke V11 hampir tertutup, sehingga minyak dari pompa keluar lewat katup pembatas tekanan 190 bar. Letak katup pada diagram dan tekanan, debit, serta daya motor semuanya sesuai.

**Yang belum bisa dijelaskan**

- Mengapa jalur V11 hampir tertutup. Dataset tidak merekam perintah atau posisi V11.
- V7 atau V8 yang membuka. Tidak ada sensor debit di saluran keduanya.
- Selisih PS1–PS2 tetap 23,5 bar walaupun FS1 turun dari 7,7 menjadi 1,1 l/menit. Pada pembanding selisihnya 25,3 bar. Bila hanya V10 yang menahan aliran, selisih itu seharusnya mengecil. Bisa jadi ada aliran lewat cabang CS atau ada selisih pembacaan sensor; dataset tidak dapat membedakannya.

240 siklus tersebut **tidak dihapus** dari eksperimen mana pun.

## 2. Waktu valve

| Kode | Cara |
| --- | --- |
| A | Valve E asli, jendela pada jam tetap |
| B | Awal tiap kejadian dicari di siklus itu, jarak waktu V10–V11 ditambahkan |
| C | Satu koreksi jam per siklus dari empat perubahan beban V11 |
| D | Bentuk sinyal saja, tanpa waktu mutlak |

Kejadian dicari dari data latih tanpa label. Konfigurasi A menghasilkan ulang angka V2.3 persis.

### Tanpa gangguan, seed 42

| | Balanced accuracy cooler 100 / 20 / 3 | Valve 90 dianggap sehat | Valve 80 | Valve 73 |
| --- | --- | --- | --- | --- |
| A | 1,000 / 1,000 / 0,960 | 19 dari 360 | 0 | 0 |
| B | 1,000 / 1,000 / 0,969 | 15 dari 360 | 0 | 0 |
| C | 1,000 / 1,000 / **0,994** | **3 dari 360** | 0 | 0 |
| D | 0,567 / 0,606 / 0,518 | 149 dari 360 | 55 dari 360 | 6 dari 360 |

Bentuk sinyal saja tidak cukup. Informasi kerusakan valve terutama ada pada **waktu**, bukan bentuk.

### Stress test

![Pergeseran jam siklus](ml-reliability-v2/v2_5/valve-timing-stress.svg)

Angka terburuk dari ketiga cooler. FNR = bagian valve rusak yang dianggap sehat.

| Gangguan | A: balanced acc. / FNR | B | C |
| --- | --- | --- | --- |
| Semua sensor ±10 ms | 0,869 / 17,5% | 0,898 / 13,6% | **0,992 / 1,1%** |
| Semua sensor ±20 ms | 0,815 / 24,7% | 0,873 / 16,9% | **0,992 / 1,1%** |
| Semua sensor ±50 ms | 0,590 / 33,3% | 0,994 / 0,8% | **0,992 / 1,1%** |
| Semua sensor ±100 ms | 0,250 / 37,2% | 0,969 / 4,2% | **0,994 / 0,8%** |
| PS1 saja, ±50 ms | 0,813 / 25,0% | 0,938 / 8,3% | 0,908 / 12,2% |
| PS2 saja, ±20 ms | 0,929 / 6,4% | 0,773 / 30,3% | 0,910 / 11,9% |
| PS2 saja, ±50 ms | 0,833 / 22,2% | 0,763 / 31,7% | 0,731 / 33,3% |
| PS3 saja, ±50 ms | 0,867 / 17,5% | 0,971 / 4,2% | 0,888 / 15,0% |
| Syarat minimum yang gagal | 10 dari 36 | 6 dari 36 | 4 dari 36 |

Kesalahan hampir selalu mengenai valve 90. Pada syarat minimum terburuk untuk C (PS2 terlambat 50 ms, cooler 3), semua valve 90 dianggap sehat, sedangkan recall valve 80 tetap 0,967 dan valve 73 tetap 0,958.

| Kriteria | A | B | C | D |
| --- | --- | --- | --- | --- |
| T1, tanpa gangguan | Lulus | Lulus | Lulus | Gagal |
| T2, kestabilan seed | Lulus | Lulus | Lulus | Gagal |
| T3, semua syarat minimum | Gagal | Gagal | Gagal | Gagal |

**Tidak ada kandidat yang lulus.** C adalah perbaikan nyata untuk jam siklus yang bergeser, tetapi gagal bila satu sensor tidak sinkron 20–50 ms. B gagal pada pergeseran +10 dan +20 ms tetapi lulus pada ±50 ms; penyebab pola tak teratur itu tidak diselidiki. Pada CHRONO, B turun ke 0,813 dan C ke 0,950, sedangkan A 1,000.

### Batas identifiability

Keterlambatan V10 dan pergeseran jam muncul sebagai satu jumlah pada waktu kejadian. Sinyal V10 sendiri tidak dapat memisahkan keduanya.

- Dengan jam tetap, jarak antara valve 100 paling lambat (persentil 95) dan valve 90 paling cepat (persentil 5) adalah **57 ms** di semua cooler.
- Terhadap acuan V11, jarak itu menyusut menjadi **25 ms**, karena waktu V11 sendiri berubah antar-siklus dan cooler. Median acuannya bergerak dari −11 sampai +15 ms.
- Acuan V11 hanya sah bila V10 dan V11 diperintah oleh jam yang sama dan V11 sendiri sehat. Dataset tidak dapat membuktikan keduanya.

Karena B, C, dan D gagal, sesuai aturan yang dikunci: **waktu perintah V10 diperlukan, dan pencarian solusi berbasis sinyal saja dihentikan.** Waktu perintah saja juga belum cukup; sensor harus tersinkron. Pada uji ini C masih lulus pada selisih ±10 ms dan mulai gagal pada 20 ms.

## 3. Kalibrasi pump

Angka V2.2 dihasilkan ulang: pada CHRONO, AUROC 1,000 tetapi `p_degraded` pump rusak paling tinggi 0,692. Kalibrator hanya dilatih dari prediksi out-of-fold di dalam data latih. Syarat dukungan data untuk isotonic terpenuhi di semua fold.

![Reliability diagram](ml-reliability-v2/v2_5/pump-reliability.svg)

| Data uji | Metode | AUROC | AUPRC | Brier | ECE | Recall 0 / 1 / 2 | Pump rusak ≥ 0,8 | Pump sehat ≥ 0,8 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| GROUP | A Random Forest | 1,000 | 1,000 | 0,005 | 0,034 | 0,998 / 0,984 / 0,963 | 980 dari 984 | 1 dari 1.221 |
| | B sigmoid | 1,000 | 1,000 | 0,001 | 0,007 | 0,998 / 0,974 / 0,972 | 983 | 3 |
| | C isotonic | 1,000 | 0,999 | 0,002 | 0,003 | 0,998 / 0,976 / 0,965 | 982 | 3 |
| Cooler 100 | A | 1,000 | 1,000 | 0,046 | 0,200 | 1,000 / 0,848 / 0,988 | 198 dari 328 | 0 dari 413 |
| | B | 1,000 | 1,000 | 0,058 | 0,132 | 1,000 / 0,457 / 0,598 | 215 | 0 |
| | C | 1,000 | 0,999 | 0,095 | 0,187 | 1,000 / 0,451 / 0,585 | 47 | 0 |
| Cooler 20 | A | 1,000 | 1,000 | 0,007 | 0,048 | 1,000 / 0,951 / 1,000 | 284 dari 328 | 0 dari 404 |
| | B | 1,000 | 1,000 | 0,003 | 0,024 | 1,000 / 1,000 / 0,963 | 307 | 0 |
| | C | 1,000 | 1,000 | 0,007 | 0,028 | 1,000 / 0,988 / 0,963 | 250 | 0 |
| Cooler 3 | A | 0,982 | 0,965 | 0,063 | 0,171 | 0,963 / 0,585 / 0,299 | 0 dari 328 | 0 dari 404 |
| | B | 0,983 | 0,967 | 0,128 | 0,196 | 0,995 / **0,000** / 0,299 | 98 | 1 |
| | C | 0,657 | 0,619 | 0,311 | 0,318 | 0,998 / **0,000** / 0,293 | 96 | 1 |
| CHRONO | A | 1,000 | 1,000 | 0,106 | 0,257 | 1,000 / 0,165 / 0,927 | 0 dari 328 | 0 dari 224 |
| | B | 1,000 | 1,000 | 0,282 | 0,385 | 1,000 / 0,000 / 0,488 | 0 | 0 |
| | C | 0,994 | 0,995 | 0,303 | 0,415 | 1,000 / 0,000 / 0,000 | 0 | 0 |

- **Normalisasi ikut mengubah skor.** Jumlah tiga skor sebelum dinormalisasi berkisar 0,32–1,43 untuk sigmoid di LOCO dan 0,21–1,81 untuk isotonic. Di cooler 3, normalisasi mengubah `p_degraded` rata-rata 0,11 (sigmoid) dan 0,13 (isotonic), paling besar 0,43 dan 0,79.
- **Salah menurut kelas tebakan di cooler 3:** pump rusak yang disebut sehat naik dari 26 menjadi 218 (sigmoid) dan 227 (isotonic). Pump sehat yang disebut rusak turun dari 15 menjadi 2 dan 1.
- **Hasil keempat seed searah** untuk ECE dan Brier di cooler 3. Di cooler 100, sebagian ECE sigmoid lebih baik dan sebagian lebih buruk, tetapi balanced accuracy selalu ≤ 0,752.

Dari 20 pemeriksaan yang dikunci, sigmoid lulus 16 dan isotonic 13. Keduanya gagal pada kalibrasi dan balanced accuracy di cooler 100 dan cooler 3.

**Kesimpulan:** kalibrasi memperbaiki skor hanya bila kondisi ujinya mirip data latih. Skor pump rendah di V2.2 karena model berpindah ke kondisi cooler yang jarang atau belum pernah dilihat, bukan karena skala skornya salah. Kalibrator yang dilatih dari kondisi lama tidak bisa mengetahui pergeseran itu.

## 4. Gangguan majemuk

Fold identik, ambang 0,8, seed 42, kode backend asli. Keputusan Python dan backend sama untuk semua siklus. Accumulator dan cooler tetap baseline. Kandidat valve menurut aturan yang dikunci adalah **B**, karena balanced accuracy terburuknya tertinggi (0,763 dibanding C 0,731). Aturan itu tidak diganti walaupun C lebih baik pada banyak pengujian lain; C tidak diuji di bagian ini.

| Data uji | Susunan | Terdeteksi | Precision | Alarm palsu | Exact match | Recall gangguan berat |
| --- | --- | --- | --- | --- | --- | --- |
| GROUP | 1 Baseline | 1.270 dari 1.618 | 0,996 | 5 dari 587 | 0,357 | 0,818 |
| | 2 Valve E asli | 1.355 | 0,997 | 4 | 0,660 | 0,821 |
| | 3 Valve B | 1.353 | 0,997 | 4 | 0,660 | 0,821 |
| | 4 Valve B + pump sigmoid | 1.356 | 0,997 | 4 | 0,660 | 0,821 |
| Cooler 20 | 1 | 285 dari 711 | 1,000 | 0 dari 21 | 0,000 | 0,267 |
| | 2 | 387 | 1,000 | 0 | 0,000 | 0,462 |
| | 3 | 387 | 1,000 | 0 | 0,000 | 0,462 |
| | 4 | 406 | 1,000 | 0 | 0,000 | 0,462 |
| Cooler 3 | 1 | 271 dari 511 | 0,580 | 196 dari 221 | 0,000 | 0,678 |
| | 2 | **405** | 0,674 | 196 | 0,000 | 0,782 |
| | 3 | 367 | 0,652 | 196 | 0,000 | 0,776 |
| | 4 | 373 | 0,656 | 196 | 0,000 | 0,818 |
| CHRONO, 396 kasus historis | 1 | 0 dari 396 | tidak terdefinisi | 0 dari 156 | 0,100 | 0,350 |
| | 2 | **148** | 0,931 | 11 | 0,243 | 0,625 |
| | 3 | 10 | 1,000 | 0 | 0,159 | 0,373 |
| | 4 | 10 | 1,000 | 0 | 0,138 | 0,373 |

Cooler 100 NOT_EVALUABLE karena cooler sehat tidak ada di data latihnya. Recall gangguan berat = komponen pada tingkat terparah yang `p_degraded`-nya ≥ 0,8.

- **Fold terburuk** untuk susunan 2–4 adalah GROUP lipatan 3: 221 dari 431 (51,3%).
- Susunan 2, 3, dan 4 sama-sama memenuhi aturan "lebih baik dari baseline" pada setiap bagian. Itu **tidak** membuat valve atau pump layak dipakai, karena syarat komponennya sendiri gagal.
- Valve B dan pump terkalibrasi tidak memberi keuntungan yang konsisten dibanding valve E asli. Di cooler 3 keduanya mendeteksi lebih sedikit.
- Di cooler 3, 196 dari 221 alarm palsu tidak berubah pada susunan mana pun. Memperbaiki valve atau pump tidak menyelesaikannya.

## 5. Pemeriksaan

- Uji otomatis menjaga: acuan V11 menghapus pergeseran jam tetapi mempertahankan keterlambatan valve; fitur D tidak berubah saat sinyal digeser; kalibrator pump hanya memakai prediksi out-of-fold.
- Tidak ada pencarian hyperparameter, algoritma tambahan, dependency baru, atau konfigurasi tambahan setelah hasil keluar.
- Tabel identifiability awalnya memakai acuan berbeda per fold sehingga cooler tidak dapat dibandingkan. Tabel itu dihitung ulang dengan satu acuan bersama. Tabel ini deskriptif dan tidak memengaruhi model atau pilihan kandidat.

## 6. Apakah dataset UCI masih layak dilanjutkan?

**Untuk memperbaiki valve, pump, dan accumulator: tidak.** Dataset ini sudah mencapai batas informasinya untuk tujuan itu.

- Valve membutuhkan waktu perintah yang tidak direkam.
- Pump gagal pada cooler yang belum pernah dilihat. Hanya ada tiga tingkat cooler, jadi tiap uji berarti kehilangan sepertiga ragam kondisi.
- Accumulator sudah dihentikan di V2.4 dengan alasan serupa.
- Semua siklus berasal dari satu rig dan sudah dipakai berulang kali. Percobaan tambahan makin berisiko cocok secara kebetulan.

Dataset ini masih berguna untuk demo, uji regresi, dan menjelaskan batas model.

**Data baru yang paling berguna, berurutan**

1. Waktu perintah V10 dan V11 dalam jam yang sama dengan sensor, dengan selisih antar-sensor paling besar 10 ms.
2. Kondisi pump sehat dan bocor pada suhu minyak yang berubah bertahap, bukan hanya tiga tingkat.
3. Rekaman dari rig atau mesin kedua yang tidak dipakai saat melatih.
4. Posisi atau perintah V11, untuk menjelaskan 240 siklus.

## 7. Menjalankan ulang

```
python research/ml_reliability_v2/rig_state.py --data <folder UCI>
python research/ml_reliability_v2/valve_timing.py --data <folder UCI> --work <sementara> --part fit --config A      # juga B, C, D
python research/ml_reliability_v2/valve_timing.py --data <folder UCI> --work <sementara> --part stress --config A   # juga B, C, D
python research/ml_reliability_v2/valve_timing.py --data <folder UCI> --work <sementara> --part decide
python research/ml_reliability_v2/pump_calibration.py --data <folder UCI> --work <sementara>
python research/ml_reliability_v2/timing_multifault.py --data <folder UCI> --old <skor V2.3-V2.4> --work <sementara> --backend-modules <backend/node_modules>
python -m pytest research/ml_reliability_v2/test_research.py
```

CSV, JSON, dan grafik ada di [`v2_5`](ml-reliability-v2/v2_5). Model hanya hidup di memori; dataset mentah dan skor per siklus tidak masuk Git.

V2.6 tidak dimulai.
