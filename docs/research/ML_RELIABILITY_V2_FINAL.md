# ML Reliability V2: laporan akhir

26 Desember 2026. Merangkum penelitian V2.1 sampai V2.5. Tidak ada eksperimen baru di dokumen ini.

**Status: penelitian perbaikan model pada dataset UCI dihentikan.** Model produksi tetap dibekukan. V2.6 berstatus **DEFERRED** sampai tersedia data sehat independen yang memadai.

## Cara membaca

Setiap bagian diberi salah satu label berikut:

| Label | Arti |
| --- | --- |
| **[PRODUKSI]** | Fakta tentang model dan aturan yang berjalan sekarang |
| **[OFFLINE]** | Diukur pada dataset UCI dengan model sementara yang dilatih ulang tiap fold. Bukan kinerja produksi |
| **[HIPOTESIS]** | Didukung sebagian bukti, belum terbukti |

Ada empat cara membagi data. **Angka dari pembagian berbeda menjawab pertanyaan berbeda dan tidak boleh dibandingkan langsung.**

| Pembagian | Pertanyaan yang dijawab | Batasnya |
| --- | --- | --- |
| Acak | Pembanding historis | 98,0% siklus uji punya blok yang sama di data latih, jadi terlalu optimistis |
| GROUP | Apakah model tahan pada kombinasi kerusakan baru? | Semua tingkat cooler tetap ada di data latih |
| LOCO | Apakah model tahan pada tingkat cooler yang belum pernah dilihat? | Hanya tiga tingkat; pengaruh cooler dan waktu tidak terpisah |
| CHRONO | Apa yang terjadi pada 25% siklus terakhir? | Hanya cooler 100; pembanding historis, bukan uji waktu |

## 1. Ringkasan eksekutif

1. **Tidak ada kandidat yang siap menggantikan model produksi.**
2. **Akurasi 98–99% tidak menggambarkan kondisi baru. [OFFLINE]** Pada kondisi cooler yang belum pernah dilihat, valve dan accumulator hanya setara tebakan.
3. **Kerusakan valve dapat dikenali dari waktu responsnya. [OFFLINE]** Balanced accuracy LOCO naik dari 0,250–0,321 menjadi 0,960–1,000. Hasil itu rapuh terhadap jam dan sinkronisasi sensor.
4. **Accumulator dan kalibrasi pump belum berhasil. [OFFLINE]** Keduanya memburuk atau gagal saat kondisi cooler berganti.
5. **Hambatannya sekarang data, bukan algoritma.** Kebutuhannya ada di [ML_V3_DATA_REQUIREMENTS.md](ML_V3_DATA_REQUIREMENTS.md).

| Bagian | Keputusan |
| --- | --- |
| Cooler | RETAIN_PRODUCTION_EXPERIMENTAL |
| Valve | NEEDS_NEW_DATA |
| Pump | RETAIN_PRODUCTION_EXPERIMENTAL; kalibratornya REJECTED |
| Accumulator | NEEDS_NEW_DATA |
| Isolation Forest | NEEDS_NEW_DATA |
| Deteksi gangguan majemuk | RETAIN_PRODUCTION_EXPERIMENTAL |
| SHAP | RETAIN_PRODUCTION_EXPERIMENTAL |

Tidak ada bagian yang berstatus RESEARCH_CANDIDATE. Rincian dan batas pemakaiannya ada di bagian 10.

## 2. Baseline produksi

**[PRODUKSI]**

| Hal | Nilai |
| --- | --- |
| Model komponen | Empat Random Forest terpisah, 250 pohon |
| Masukan | 34 angka: rata-rata dan simpangan baku 17 sinyal per siklus |
| Data latih | 75% siklus UCI, dipilih acak |
| Detektor anomali | Isolation Forest dari 21 siklus sehat, ambang −0,5678 |
| Pemeriksaan rentang | Nilai yang jauh di luar data latih selalu dianggap anomali |
| Aturan majemuk | Minimal dua komponen dengan `p_degraded` ≥ 0,8 dieskalasi |
| Sidik jari model | `a4e92f73ec096ae5220627beeccc198154bc1de56ce7e17d99c954d7159ea621` |

**Kinerja pada mesin pabrik belum pernah diukur.** Data sensor di aplikasi berasal dari simulator berbasis UCI.

**[OFFLINE]** Akurasi evaluasi resmi, `docs/ml-reliability/evaluation.json`. Tiap kolom adalah ujian yang berbeda:

| Komponen | Acak | CHRONO | GROUP |
| --- | ---: | ---: | ---: |
| Cooler, offline | 99,82% | 100,00% | 91,20% |
| Valve, offline | 98,73% | 34,78% | 66,49% |
| Pump, offline | 99,82% | 73,01% | 98,68% |
| Accumulator, offline | 98,91% | 27,72% | 68,03% |

Akurasi cooler 100% pada CHRONO **bukan bukti generalisasi**: data ujinya hanya punya satu kelas. Hanya kolom Acak yang memakai cara pembagian yang sama dengan model produksi.

## 3. Permasalahan awal

Tiga angka memicu penelitian ini: valve 34,78%, accumulator 27,72%, dan 0 dari 396 gangguan majemuk terdeteksi pada CHRONO. V2.1–V2.2 menemukan sebabnya. **[OFFLINE]**

- Semua siklus uji CHRONO memakai cooler 100. Data latih cooler 100 hanya berisi satu kondisi, dan model mengulang label kondisi itu untuk valve dan accumulator.
- Rata-rata dan simpangan baku menghapus tanda keterlambatan valve.
- Skor pump mengurutkan siklus dengan benar, tetapi tidak pernah mencapai 0,8.
- Isolation Forest dengan 11 siklus sehat tidak mengenali penyimpangan ekstrem.

Kode backend bekerja sesuai rancangan. Masukan modelnya yang bermasalah.

## 4. Metodologi

- **Dataset:** UCI Condition Monitoring of Hydraulic Systems, 2.205 siklus × 60 detik, satu rig. Sidik jari `f3070f7ab4963013012043fad5685b97a38f2d10ec83a56e652613bf0bd02e67`.
- **Model:** Random Forest yang sama di semua eksperimen. Tidak ada pencarian hyperparameter dan tidak ada algoritma pengganti.
- **Seed:** 42 untuk angka utama; 1, 2, dan 3 untuk kestabilan.
- **Aturan main:** sejak V2.3, rancangan dan kriteria dikunci di Git sebelum eksperimen dijalankan. Kriteria tidak pernah dilonggarkan.
- **Gangguan majemuk:** keputusan dihitung dengan kode backend asli.
- **Batas bukti:** seluruh dataset sudah dilihat sejak V2.1. Semua hasil V2 bersifat eksploratif, **bukan validasi independen**.

| Tahap | Pertanyaan | Laporan |
| --- | --- | --- |
| V2.1–V2.2 | Mengapa evaluasi kronologis gagal? | [Diagnosis](ML_RELIABILITY_V2_DIAGNOSIS.md) |
| V2.3 | Apakah fitur waktu respons memperbaiki valve? | [Valve](ML_RELIABILITY_V2_3_VALVE.md) |
| V2.4 | Apakah valve E tahan gangguan, dan apakah accumulator punya sinyal? | [Ketahanan dan accumulator](ML_RELIABILITY_V2_4_ACCUMULATOR.md) |
| V2.5 | Bisakah masalah jam dan skor pump diatasi? | [Waktu dan kalibrasi](ML_RELIABILITY_V2_5_TIMING_CALIBRATION.md) |
| V2.6 | Detektor anomali yang lebih baik | **DEFERRED**, tidak dijalankan |

## 5. Hasil eksperimen

Semua tabel di bagian ini **[OFFLINE]**, seed 42.

### 5.1 Temporal information loss: valve

Valve rusak membuka lebih lambat. Waktu respons PS2 0,07–0,09 detik saat sehat dan 0,14–0,17 detik pada valve 90. Rata-rata satu siklus menghapus perbedaan itu.

Balanced accuracy pada LOCO; menebak satu kelas menghasilkan 0,250:

| Konfigurasi | Cooler 100 | Cooler 20 | Cooler 3 | Hasil |
| --- | ---: | ---: | ---: | --- |
| Valve baseline | 0,250 | 0,321 | 0,250 | Gagal |
| Valve E | 1,000 | 1,000 | 0,960 | Lolos kriteria V2.3, gagal uji ketahanan V2.4 |
| Valve B, V2.5 | 1,000 | 1,000 | 0,969 | Gagal uji sinkronisasi |
| Valve C, V2.5 | 1,000 | 1,000 | 0,994 | Gagal uji sinkronisasi |
| Valve D, V2.5 | 0,567 | 0,606 | 0,518 | Gagal: bentuk sinyal saja tidak cukup |

Huruf B, C, dan D di V2.3 dan V2.4 menunjuk konfigurasi lain. Di tabel ini hurufnya mengikuti V2.5: B mencari awal kejadian di tiap siklus, C memakai perubahan beban V11 sebagai acuan, D hanya memakai bentuk sinyal.

### 5.2 Sinkronisasi sensor

Balanced accuracy terburuk dari tiga cooler / bagian valve rusak yang dianggap sehat. Model dilatih dengan data asli; hanya data uji yang digeser.

| Gangguan | E, jam tetap | B, kejadian dicari | C, acuan V11 |
| --- | --- | --- | --- |
| Semua sensor ±10 ms | 0,869 / 17,5% | 0,898 / 13,6% | 0,992 / 1,1% |
| Semua sensor ±20 ms | 0,815 / 24,7% | 0,873 / 16,9% | 0,992 / 1,1% |
| Semua sensor ±50 ms | 0,590 / 33,3% | 0,994 / 0,8% | 0,992 / 1,1% |
| Semua sensor ±100 ms | 0,250 / 37,2% | 0,969 / 4,2% | 0,994 / 0,8% |
| PS1 saja ±50 ms | 0,813 / 25,0% | 0,938 / 8,3% | 0,908 / 12,2% |
| PS2 saja ±20 ms | 0,929 / 6,4% | 0,773 / 30,3% | 0,910 / 11,9% |
| PS2 saja ±50 ms | 0,833 / 22,2% | 0,763 / 31,7% | 0,731 / 33,3% |
| PS3 saja ±50 ms | 0,867 / 17,5% | 0,971 / 3,9% | 0,888 / 15,0% |

- Acuan V11 mengatasi pergeseran jam bersama, tetapi tidak mengatasi sensor yang tidak sinkron.
- Keterlambatan valve dan pergeseran jam tidak dapat dipisahkan dari sinyal valve saja. Waktu perintah V10 diperlukan.
- Ini simulasi sensitivitas, bukan bukti ketahanan pada mesin industri.

### 5.3 Accumulator

Balanced accuracy pada LOCO, V2.4:

| Konfigurasi | Cooler 100 | Cooler 20 | Cooler 3 | Hasil |
| --- | ---: | ---: | ---: | --- |
| Accumulator baseline | 0,250 | 0,252 | 0,254 | Setara tebakan |
| Accumulator C | 0,551 | 0,675 | 0,364 | Gagal |
| Accumulator D | 0,437 | 0,677 | 0,365 | Gagal |
| Accumulator E | 0,335 | 0,701 | 0,442 | Gagal |

Syaratnya 0,80 di setiap cooler. Laju kenaikan PS1 membawa sinyal accumulator, tetapi nilainya bergeser menurut kondisi cooler. Skor GROUP 0,95–0,97 tidak dapat dijadikan bukti, karena dataset hanya punya 12 blok waktu accumulator.

### 5.4 Kalibrasi probabilitas: pump

ECE (makin rendah makin baik) / balanced accuracy, V2.5:

| Data uji | AUROC baseline | Baseline | Sigmoid | Isotonic |
| --- | ---: | --- | --- | --- |
| Pump, GROUP | 1,000 | 0,034 / 0,982 | 0,007 / 0,981 | 0,003 / 0,980 |
| Pump, Cooler 100 | 1,000 | 0,200 / 0,945 | 0,132 / 0,685 | 0,187 / 0,679 |
| Pump, Cooler 20 | 1,000 | 0,048 / 0,984 | 0,024 / 0,988 | 0,028 / 0,984 |
| Pump, Cooler 3 | 0,982 | 0,171 / 0,616 | 0,196 / 0,431 | 0,318 / 0,430 |
| Pump, CHRONO | 1,000 | 0,257 / 0,697 | 0,385 / 0,496 | 0,415 / 0,333 |

Kalibrasi membantu saat kondisi uji mirip data latih, dan merusak hasil saat kondisinya baru. Di cooler 3, pump rusak yang disebut sehat naik dari 26 menjadi 218 (sigmoid) dan 227 (isotonic) dari 328 siklus.

### 5.5 Gangguan majemuk

Jumlah siklus majemuk yang terdeteksi, ambang 0,8. Susunan: 1 = semua baseline, 2 = valve E, 3 = valve B V2.5, 4 = valve B V2.5 dan pump sigmoid.

| Data uji | Siklus majemuk | 1 | 2 | 3 | 4 | Alarm palsu, 1 | Alarm palsu, 2 |
| --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| Majemuk, GROUP | 1.618 | 1.270 | 1.355 | 1.353 | 1.356 | 5 dari 587 | 4 dari 587 |
| Majemuk, Cooler 20 | 711 | 285 | 387 | 387 | 406 | 0 dari 21 | 0 dari 21 |
| Majemuk, Cooler 3 | 511 | 271 | 405 | 367 | 373 | 196 dari 221 | 196 dari 221 |
| Majemuk, CHRONO | 396 | 0 | 148 | 10 | 10 | 0 dari 156 | 11 dari 156 |

- Cooler 100 NOT_EVALUABLE karena data latihnya tidak punya cooler sehat.
- Valve E memperbaiki deteksi, tetapi alarm palsu CHRONO naik karena accumulator sehat mendapat skor tinggi.
- 196 alarm palsu di cooler 3 tidak hilang dengan memperbaiki valve atau pump.
- Accumulator D menghapus 196 alarm palsu itu, tetapi sekaligus menghilangkan 106 deteksi yang benar.

### 5.6 Distribution shift

- Data latih dan uji CHRONO dapat dibedakan hampir sempurna (AUROC 0,998). `PS4_mean` paling bergeser.
- Pemeriksaan rentang per fitur **tidak** menyala pada satu siklus uji pun. Kombinasi nilainya yang baru, bukan nilai tunggalnya.
- **[HIPOTESIS]** Pergeseran terutama berasal dari kondisi cooler, bukan waktu. Hanya satu kondisi yang muncul di dua waktu berbeda, jadi ini belum terbukti.

### 5.7 Keterbatasan deteksi anomali

Isolation Forest dilatih ulang tanpa satu kelompok sehat:

| Kelompok yang disisihkan | Siklus latih | Alarm palsu | Gangguan terdeteksi |
| --- | ---: | --- | ---: |
| Sehat 1664–1673 | 11 | 10 dari 10 | 16,85% |
| Sehat 1756 | 20 | 0 dari 1 | 92,72% |
| Sehat 1787–1796 | 11 | 0 dari 10 | 14,61% |

Ketiga kelompok ditentukan dari jarak nomor siklus, bukan sesi yang tercatat. Alarm palsu 47,62% (10 dari 21) dan deteksi 92,08% yang pernah dilaporkan berasal dari pengujian berbeda. Alarm palsu sebenarnya **tidak dapat dinilai** dengan 21 siklus.

## 6. Hasil positif dan negatif

| Hasil positif | Hasil negatif |
| --- | --- |
| Penyebab kegagalan CHRONO ditemukan dan dapat diulang | Tidak ada kandidat yang memenuhi seluruh syarat ketahanan |
| Valve dapat dikenali dari waktu respons, tanpa kebocoran data | Valve gagal bila sensor tidak sinkron 20–50 ms |
| Acuan V11 mengatasi pergeseran jam bersama | Bentuk sinyal tanpa waktu tidak cukup |
| Letak sensor dan katup terverifikasi dari makalah pembuat rig | Sinyal accumulator tidak bertahan antar-cooler |
| Aturan majemuk di backend terbukti konsisten dengan evaluasi | Kalibrasi pump merusak hasil pada kondisi baru |
| | Ambang 0,8 saja tidak dapat menebus skor yang salah |

## 7. Keterbatasan dataset UCI

- Satu rig dan satu jadwal beban yang selalu sama.
- Tiap tingkat cooler hanya muncul dalam satu blok waktu. Accumulator hanya punya 12 blok.
- Hanya 21 siklus sehat, 10 di antaranya stabil.
- Tidak ada identitas sesi, catatan kalibrasi, atau waktu perintah valve.
- Siklus berurutan sangat mirip. Sampel efektifnya median sekitar 232 dari 2.205.
- Seluruh data sudah pernah dipakai, sehingga tidak ada lagi holdout independen.

## 8. Hipotesis yang masih terbuka

| Hipotesis | Bukti yang ada | Yang kurang |
| --- | --- | --- |
| 240 siklus bertekanan ~188 bar terjadi karena aliran ke V11 hampir tertutup dan minyak keluar lewat katup pembatas 190 bar | Letak katup, tekanan, debit, dan daya motor searah | Perintah atau posisi V11; disertasi rig tidak dapat diunduh |
| V10 dan V11 memakai jam perintah yang sama | Waktu perubahan beban konsisten | Data perintah dari pengendali |
| Koreksi suhu accumulator gagal di luar rentang latih | E terbaik di cooler tengah | Accumulator diuji pada beberapa suhu |
| Kelompok sehat 1664–1673 ditolak karena belum stabil | Status stabilnya berbeda dari data latih | Data sehat dari sesi yang tercatat |

## 9. Kandidat

### Dipertahankan sebagai titik awal V3

Keduanya **tidak lolos** syarat ketahanan. Yang dipertahankan adalah gagasannya, bukan modelnya.

| Bahan | Mengapa dipertahankan | Syarat sebelum diuji lagi |
| --- | --- | --- |
| Fitur transien PS1, PS2, PS3, FS1 (valve E) | Sinyal fisiknya jelas dan tidak ditemukan kebocoran data | Waktu perintah valve dan sensor yang sinkron |
| Koreksi waktu dengan acuan V11 (valve C, V2.5) | Tahan pergeseran jam bersama sampai ±100 ms | Bukti bahwa acuannya sehat dan memakai jam yang sama |

### Ditolak

| Kandidat | Alasan |
| --- | --- |
| Valve B, C, D di V2.3 | B gagal di cooler 3; C tidak stabil antar-seed (0,054 dari batas 0,05); D membawa pola cooler dari 34 fitur lama |
| Valve B di V2.5 | Gagal pada pergeseran +10 dan +20 ms serta selisih PS2 ±20 ms |
| Valve D di V2.5 | Bentuk sinyal tidak menyimpan informasi keterlambatan yang cukup |
| Accumulator B, C, D, E | Tidak ada yang mencapai 0,80 di setiap cooler; arah kesalahannya berbalik antar-cooler |
| Pump sigmoid | Lulus 16 dari 20 pemeriksaan; gagal di cooler 100 dan cooler 3 |
| Pump isotonic | Lulus 13 dari 20 pemeriksaan; AUROC cooler 3 turun ke 0,657 |
| Menurunkan ambang 0,8 | Tidak pernah diuji sebagai kandidat. Sapuan diagnostik menunjukkan accumulator sehat ikut lolos |

## 10. Kesiapan produksi

RETAIN_PRODUCTION_EXPERIMENTAL berarti boleh tetap berjalan untuk demo dan sebagai petunjuk pemeriksaan. Status itu **bukan** pernyataan siap untuk mesin pabrik.

| Bagian | Status | Dasar | Boleh dipakai untuk | Jangan dipakai untuk |
| --- | --- | --- | --- | --- |
| Cooler | RETAIN_PRODUCTION_EXPERIMENTAL | GROUP 91,20%. Generalisasi ke tingkat cooler baru tidak dapat dinilai | Petunjuk awal bahwa pendinginan perlu diperiksa | Mengklaim akurasi 100% |
| Valve | NEEDS_NEW_DATA | Model sekarang setara tebakan pada dua dari tiga cooler LOCO | Petunjuk lemah yang selalu diperiksa manual | Menyatakan valve sehat |
| Pump | RETAIN_PRODUCTION_EXPERIMENTAL | GROUP 98,68%; LOCO cooler 3 turun ke 0,616 balanced accuracy | Petunjuk pemeriksaan kebocoran | Membaca skor sebagai peluang kerusakan yang terkalibrasi |
| Accumulator | NEEDS_NEW_DATA | LOCO setara tebakan; bisa salah ke dua arah | Meminta pengukuran pre-charge oleh teknisi | Memutuskan perbaikan atau pembelian |
| Isolation Forest | NEEDS_NEW_DATA | Hanya 21 siklus sehat; hasil bergantung kelompok | Tanda tambahan bersama pemeriksaan rentang | Menyatakan mesin normal, atau dipakai pada mesin lain |
| Gangguan majemuk | RETAIN_PRODUCTION_EXPERIMENTAL | Aturannya benar, tetapi bergantung pada skor komponen; 0 dari 396 pada CHRONO | Menambah eskalasi | Menyimpulkan hanya ada satu gangguan |
| SHAP | RETAIN_PRODUCTION_EXPERIMENTAL | Menjelaskan skor model secara tepat; tidak dapat menandai prediksi yang salah | Melihat sensor yang memengaruhi skor | Membuktikan penyebab fisik |

**Mengapa valve, accumulator, dan Isolation Forest tetap berjalan walaupun NEEDS_NEW_DATA?** ML Freeze masih berlaku, dan mematikannya adalah perubahan produksi yang butuh keputusan terpisah. Statusnya berarti hasilnya tidak boleh menjadi dasar keputusan tanpa pemeriksaan teknisi.

### Guardrail yang ada sekarang

**[PRODUKSI]**, diperiksa dari kode pada basis branch ini, tidak diuji ulang di V2.7:

- Tidak ada perbaikan otomatis. Tindakan berisiko membutuhkan persetujuan supervisor.
- Keyakinan di bawah 0,5 dieskalasi. Antara 0,5 dan 0,8 sistem dapat meminta klarifikasi, kecuali risikonya tinggi: langsung ke persetujuan.
- Dua komponen dengan `p_degraded` ≥ 0,8 dieskalasi.
- Laporan bahaya, sensor bermasalah, dan data kedaluwarsa menahan diagnosis.
- Nilai yang jauh di luar rentang latih ditandai anomali.
- Penjelasan SHAP ditolak bila model atau data acuannya tidak cocok.

### Celah yang belum ditutup guardrail

- **Kombinasi kondisi baru tidak terdeteksi** oleh pemeriksaan rentang.
- **Model dapat yakin tetapi salah.** Dalam simulasi CHRONO, ke-396 siklus majemuk diarahkan ke persetujuan perbaikan accumulator dengan keyakinan 82–100%; pada 60 siklus accumulator-nya sehat. Itu model evaluasi, bukan model produksi.
- **Persetujuan supervisor menjadi pengaman terakhir.** Supervisor perlu meminta bukti fisik untuk valve dan accumulator, bukan hanya membaca skor.

## 11. Hasil audit

Diperiksa 26 Desember 2026 dengan `research/ml_reliability_v2/audit_reports.py`.

| Pemeriksaan | Hasil |
| --- | --- |
| Tabel laporan terhadap CSV/JSON | 86 baris tabel kunci diperiksa. Satu salah ketik diperbaiki, sekarang semuanya cocok |
| Tautan antar-dokumen | Tidak ada yang rusak |
| Reproducibility | Semua skrip eksperimen dijalankan ulang di salinan bersih. 68 berkas dan 124.252 nilai identik |
| Uji regresi penelitian | 21 lulus, termasuk satu uji baru untuk alat audit |
| Kode produksi | Tidak ada perubahan di `backend`, `frontend`, atau `ml` |
| Sidik jari model | Tetap `a4e92f73ec09…` |
| Dataset mentah, model, dan dokumen berlisensi | Tidak ada yang ditambahkan branch ini |
| Credential | Pencarian pola kunci, token, kata sandi, dan alamat database tidak menemukan apa pun |

**Batas audit ini:**

- Pemeriksaan otomatis mencakup tabel kunci, bukan setiap angka dalam paragraf.
- Uji ulang memakai komputer, versi pustaka, dan dataset yang sama. Hasil di komputer lain belum diuji.
- Waktu proses dan biaya komputasi tidak dibandingkan karena memang berubah tiap kali dijalankan.
- Sidik jari diperiksa pada berkas di Git, bukan dengan membuka layanan produksi.

### Perbedaan antarlaporan

| Perbedaan | Penjelasan |
| --- | --- |
| V2.5 menulis FNR 4,2% untuk B pada PS3 ±50 ms | Salah ketik. CSV mencatat 3,9%; laporan V2.5 sudah diperbaiki |
| Valve E berbeda 1–2 dari 360 siklus pada sebagian uji gangguan V2.4 dan V2.5 | Pembulatan saat sinyal tepat menyentuh batas menggeser waktu 0,01 detik. Hanya di cooler 3; keputusan tidak berubah |
| V2.4 menyebut letak sensor belum dapat dinilai | Digantikan V2.5: letaknya terverifikasi dari makalah pembuat rig |
| V2.4 menyebut kesalahan jam harus di bawah 0,01 detik | Berlaku untuk valve E saja. V2.5 mengoreksi pergeseran bersama, bukan selisih antar-sensor |
| V2.1 menyebut generalisasi cooler tidak dapat dinilai, tetapi LOCO tetap dilaporkan | Tetap berlaku. LOCO adalah uji tekanan pada kondisi baru, bukan bukti generalisasi |
| `docs/STATUS_PERMASALAHAN_AI.md` menulis alarm palsu 95%, sedangkan `docs/ML_RELIABILITY.md` menulis 47,62% | Dokumen status sudah dikoreksi menjadi 47,62% (10 dari 21). Ini koreksi cara menguji, bukan peningkatan model produksi |

## 12. Keputusan penutup

- Pekerjaan perbaikan model pada dataset UCI ini berhenti di sini.
- Tidak ada pelatihan ulang, perubahan ambang, atau perubahan produksi.
- V2.6 DEFERRED. Syarat membukanya ada di [kebutuhan data, bagian 9](ML_V3_DATA_REQUIREMENTS.md).
- ML V3 dimulai hanya bila ada data independen baru atau bukti teknis baru yang material.
- Dataset UCI tetap berguna untuk demo, uji regresi, dan menjelaskan batas model.
