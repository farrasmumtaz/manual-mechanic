# PRD: ML Reliability V2.3, fitur transien untuk valve

Ditulis 26 Desember 2026, sebelum satu pun konfigurasi B–E dilatih di V2.3. Kriteria di bawah tidak boleh dilonggarkan setelah hasil keluar.

## 1. Pendahuluan

Model valve memakai rata-rata dan simpangan baku 17 sensor per siklus. V2.1–V2.2 menunjukkan ringkasan itu menghapus tanda kerusakan valve. Penelitian ini menguji apakah fitur transien mengembalikannya, dengan Random Forest dan pengaturan yang sama persis, supaya hanya representasi fitur yang berubah.

Yang sudah diketahui sebelum PRD ini ditulis, dan karena itu bukan temuan independen:

- Audit 25 Desember: fitur per detik dengan Random Forest mencapai balanced accuracy LOCO 0,744 (cooler 100), 0,833 (20), dan 0,250 (3).
- Data mentah seluruh siklus sudah dilihat: PS2 naik lebih lambat bila valve makin rusak.

## 2. Tujuan

- Mengukur pengaruh representasi fitur terhadap klasifikasi valve pada kondisi cooler yang tidak dilatih.
- Menjelaskan apakah sinyal sekitar detik 9,5 masuk akal secara fisik, artefak, atau jalan pintas.
- Memutuskan apakah ada kandidat yang layak masuk V2.4.

## 3. Rancangan yang dikunci

**Model:** `new_forest()` dari `ml/train.py` (250 pohon, `class_weight="balanced"`), seed 42; seed 1, 2, 3 untuk kestabilan.

**Konfigurasi**

| Kode | Fitur |
| --- | --- |
| A | 34 fitur mean/std (baseline) |
| B | Rata-rata per detik, 17 sensor × 60 |
| C | Fitur transien dari 9 sensor cepat (PS1–PS6, EPS1, FS1, FS2) |
| D | A + C |
| E | Fitur transien dari sensor sirkuit kerja di sekitar valve (PS1, PS2, PS3, FS1) |

**Fitur transien.** Saat perubahan beban dicari otomatis dari siklus latih tiap fold, tanpa label dan tanpa memasukkan detik 9,5 secara manual. Untuk tiap kejadian dan sensor: perubahan level, puncak, lembah, rentang, slope terbesar dan terkecil, luas di bawah kurva, waktu respons 50%, settling time, dan simpangan baku jendela berjalan terbesar. Semua dihitung relatif terhadap level sebelum kejadian.

**Pembagian data**

1. `GROUP`: 5 fold per kombinasi kondisi, fold yang sama dengan `evaluate_reliability.py`.
2. `LOCO`: sisihkan cooler 100, 20, lalu 3.
3. `CHRONO`: 75/25 menurut urutan siklus. Hanya pembanding historis, bukan validasi waktu.

**Kandidat layak V2.4** bila memenuhi semuanya dengan seed 42:

- K1. Balanced accuracy dan macro-F1 lebih tinggi dari A pada GROUP dan rata-rata LOCO.
- K2. Balanced accuracy ≥ 0,80 di **setiap** fold LOCO.
- K3. Recall valve 73 ≥ 0,90 di setiap fold LOCO.
- K4. False negative rate ≤ 0,10 di setiap fold LOCO dan tidak lebih tinggi dari A di fold mana pun.
- K5. Rentang balanced accuracy antar-seed ≤ 0,05 di setiap fold LOCO.

K2 gagal berarti hasil antar-cooler dinyatakan **belum konklusif**. Bila lebih dari satu lolos, dipilih yang fold terburuknya tertinggi, lalu yang fiturnya paling sedikit.

## 4. User stories

### US-001: Reproduksi baseline
**Deskripsi:** Sebagai peneliti, saya ingin mereproduksi model valve 34 fitur supaya pembandingnya sah.
- [ ] Sidik jari dataset sama dengan `evaluation.json`
- [ ] Laporan valve GROUP dan CHRONO identik dengan `evaluation.json`
- [ ] Hasil LOCO A dan B sama dengan audit 25 Desember
- [ ] Tidak ada kondisi (GROUP) atau tingkat cooler (LOCO) di kedua sisi fold; tidak ada prapemrosesan yang dilatih dari data uji
- [ ] Tests pass

### US-002: Analisis sinyal mentah valve
**Deskripsi:** Sebagai peneliti, saya ingin tahu pola fisik respons valve.
- [ ] CSV waktu respons, slope, amplitudo, settling time, dan sebarannya per tingkat valve dan cooler
- [ ] Grafik sinyal mentah per tingkat valve dan cooler
- [ ] Putusan berlabel: fisik, artefak, atau jalan pintas, dengan sumber konfigurasi rig
- [ ] Tests pass

### US-003: Fitur transien
**Deskripsi:** Sebagai peneliti, saya ingin fitur A–E yang waktunya ditentukan dari data latih saja.
- [ ] Fungsi pencari kejadian tidak menerima label dan hanya menerima siklus latih
- [ ] Tes membuktikan mengubah siklus uji tidak mengubah kejadian yang ditemukan
- [ ] Waktu kejadian tiap fold tersimpan
- [ ] Tests pass

### US-004: Eksperimen Random Forest terkontrol
**Deskripsi:** Sebagai peneliti, saya ingin semua konfigurasi memakai model dan fold yang sama.
- [ ] 5 konfigurasi × 9 fold × 4 seed selesai
- [ ] Parameter hutan identik selain `random_state`; sidik jari fold tersimpan
- [ ] Tests pass

### US-005: Evaluasi generalisasi
**Deskripsi:** Sebagai peneliti, saya ingin metrik lengkap per fold.
- [ ] CSV per konfigurasi, seed, dan fold memuat semua metrik yang diminta
- [ ] Confusion matrix dan grafik perbandingan
- [ ] Metrik yang tidak sah ditulis NOT_EVALUABLE
- [ ] Tests pass

### US-006: Dampak ke gangguan majemuk
**Deskripsi:** Sebagai peneliti, saya ingin tahu efek model valve pada aturan backend.
- [ ] Model komponen lain dan ambang 0,8 tetap
- [ ] Jumlah komponen yang diklasifikasikan benar dipisah dari jumlah yang melewati 0,8
- [ ] Keputusan dihitung kode backend asli
- [ ] Tests pass

### US-007: Rekomendasi
**Deskripsi:** Sebagai pemilik produk, saya ingin keputusan lanjut atau berhenti.
- [ ] K1–K5 dinilai otomatis dari CSV
- [ ] Biaya inferensi dan perubahan simulator, API, dan sensor dicatat
- [ ] Laporan `docs/research/ML_RELIABILITY_V2_3_VALVE.md` berlabel bukti
- [ ] Berkas produksi tidak berubah dan sidik jari model tetap `a4e92f73ec09`
- [ ] Tests pass

## 5. Kebutuhan fungsional

- FR-1: Script berhenti bila sidik jari dataset berbeda.
- FR-2: Pencarian kejadian dihitung ulang di tiap fold hanya dari siklus latih.
- FR-3: Semua keluaran dapat dibuat ulang dari folder UCI dengan perintah yang tertulis di laporan.
- FR-4: Tidak ada model yang ditulis ke disk.

## 6. Di luar cakupan

Algoritma lain, pencarian hyperparameter, perubahan ambang, perubahan produksi, V2.4, dan push atau PR.

## 7. Batas yang sudah diketahui

Seluruh dataset sudah pernah dilihat, jadi hasilnya eksploratif. Hanya satu rig, dan tiap tingkat cooler hanya punya satu blok waktu.

## 8. Pertanyaan terbuka

Tidak ada yang menghalangi pekerjaan. Loop Ralph terpisah menunggu izin; lihat `research/ralph_v2_3/progress.txt`.
