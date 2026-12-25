# Audit ML dan Keandalan Prediksi — ManualMechanic v2

## 1. Pemisahan Sumber Sinyal

ManualMechanic memisahkan tiga sumber informasi yang berbeda dan tidak mencampurkannya:

1. **Anomaly Score (`IsolationForest`)** — dihitung oleh `ml/app.py` (`StandardScaler` + `IsolationForest`) dari 34 fitur agregat (`mean` dan `std` dari 17 sensor). Nilai lebih negatif berarti lebih menyimpang dari siklus sehat latih (`is_anomaly = score < threshold`). Pembacaan yang jauh di luar rentang data latih dilaporkan lewat `out_of_range` dan selalu dianggap anomali, karena classifier tidak dapat dipercaya di sana.
2. **Probabilitas Classifier (`RandomForestClassifier.predict_proba`)** — 4 classifier independen (`cooler`, `valve`, `pump`, `accumulator`). Nilai `confidence` adalah probabilitas kelas teratas (`max(predict_proba)`), **bukan persentase kerusakan fisik**.
3. **Ringkasan Bahasa LLM (`LlmService`)** — narasi penjelasan berdasarkan hasil tool. LLM tidak menganalisis angka sensor mentah dan tidak menjadi sumber probabilitas maupun total biaya pengadaan.

## 2. Kontrak Fitur Sensor (Tidak Diubah)

Urutan 34 fitur pada `ml/data.py` (`PS1_mean`, `PS1_std`, ..., `SE_mean`, `SE_std`) dipertahankan tetap sama agar seluruh konsumen (`SimService`, `MlService`, `ToolsService`, `ml/app.py`) tetap sinkron.

## 3. Evaluasi Generalisasi & Keterbatasan

Berdasarkan artefak tersimpan `ml/artifacts/metrics.json` dan `ml/artifacts/overfit_check.json` (dataset UCI *Condition Monitoring of Hydraulic Systems*, 2.205 siklus, split 75/25):

| Komponen | Akurasi Split Acak | Macro-F1 Split Acak | Akurasi Split Berurutan (Kronologis) |
| --- | ---: | ---: | ---: |
| Cooler | 99,82% | 0,9982 | 100,00% |
| Valve | 98,73% | 0,9855 | 34,78% |
| Pump | 99,82% | 0,9981 | 73,01% |
| Accumulator | 98,91% | 0,9875 | 27,72% |

Catatan kritis:
- Penurunan tajam pada split berurutan untuk `valve` (34,78%) dan `accumulator` (27,72%) menunjukkan model sangat sensitif terhadap pergeseran distribusi antar-sesi/waktu.
- Dari 2.205 siklus hanya **21 yang benar-benar sehat** (siklus 1664–1673, 1756, dan 1787–1796). `IsolationForest` kini dilatih hanya pada 21 siklus itu; versi lama diam-diam mencampurkan siklus yang sudah terdegradasi.
- Dengan ambang produksi, detektor menandai 92,08% dari 2.184 siklus terdegradasi. Pada siklus yang sama, detektor lama 73,0%; khusus gangguan tunggal naik dari 29,7% menjadi 84,5%. Angka ini tidak bertahan bila kelompok sehatnya berganti, lihat bagian 6.
- **Koreksi:** alarm palsu 95,24% yang dulu dilaporkan di sini dihitung dengan ambang yang ikut memakai kelompok uji. Hasil yang benar ada di bagian 6. Kesimpulannya tetap: detektor belum dapat dipakai pada mesin lain tanpa data sehat dari mesin tersebut.
- Enam jenis model dicoba untuk memperbaiki split berurutan dan tidak ada yang konsisten lebih baik. Batasnya ada pada dataset, bukan pada kode.
- Model dilatih pada satu test rig laboratorium UCI dan **belum dikalibrasi maupun divalidasi pada mesin hidrolik pabrik nyata**.

## 4. Metodologi Kalibrasi (Tanpa Kebocoran Data)

Skrip `ml/evaluate_calibration.py` disediakan untuk mengevaluasi kalibrasi probabilitas secara non-destruktif tanpa mengubah artefak produksi:
- Pembagian data: **60% latih / 20% kalibrasi (`FrozenEstimator`) / 20% uji** terstratifikasi.
- Membandingkan model mentah vs `sigmoid` (Platt) vs `isotonic` menggunakan **multi-class log loss**, **multi-class Brier score**, **macro-F1**, dan **reliability bins**.
- Karena manfaat kalibrasi pada rig tunggal belum menjamin generalisasi ke mesin pabrik nyata, model produksi v1 tetap dipertahankan dan dashboard v2 menampilkan status **belum terkonfirmasi teknisi** secara eksplisit.

## 5. Perbedaan RAG vs Pelatihan Ulang Model ML

- **Penambahan ke RAG (`POST /api/case-history/:id/verify`)**: hanya memasukkan catatan penyelesaian yang telah diverifikasi ke indeks pencarian teks TF-IDF agar agen dapat mengutip pengalaman perbaikan sebelumnya.
- **Pelatihan ulang model ML (`ml/train.py`)**: proses terpisah secara offline yang membutuhkan data sensor berlabel dan evaluasi ulang. Menutup Work Order **tidak** melatih ulang model ML.

## 6. Evaluasi Ulang Tanpa Kebocoran Ambang

Hasil lengkap ada di [evaluation.json](ml-reliability/evaluation.json) dan dibuat oleh `ml/evaluate_reliability.py`. Model evaluasi hanya hidup di memori. Model produksi, ambangnya, dan `metrics.json` tidak berubah.

```bash
cd ml
python evaluate_reliability.py --data data/uci --out ../docs/ml-reliability/evaluation.json --svg ../docs/ml-reliability/reliability-diagram.svg
```

**Data.** 2.205 siklus UCI. Salinan yang dipakai tidak membawa penanda `dataset_source.json`, jadi `source` tercatat `unverified`. Keasliannya didukung bukti lain: split acak menghasilkan confusion matrix keempat komponen yang sama persis dengan `metrics.json`. Sidik jari datanya tersimpan di `dataset_sha256`.

### Cara membagi data

| Pembagian | Latih / uji | Pertanyaan yang dijawab |
| --- | --- | --- |
| Acak terstratifikasi | 1.653 / 552 | Pembanding historis. Siklus berdekatan yang hampir sama ada di kedua sisi, jadi hasilnya terlalu optimistis. |
| Kronologis | 1.653 / 552 | Apakah model tahan pada bagian akhir eksperimen? |
| Per kondisi eksperimen | 5 lipatan, 437–446 siklus uji | Apakah model tahan pada kombinasi tingkat kerusakan yang belum pernah dilihat? Ada 144 kombinasi, masing-masing 10–230 siklus, dan satu kombinasi tidak pernah terpecah. |

Random Forest dilatih ulang di tiap lipatan tanpa penskalaan dan tanpa kalibrator. Untuk Isolation Forest, penskalaan, pelatihan, dan ambang hanya memakai kelompok latih.

### Hasil per komponen

Alarm palsu = siklus dengan komponen sehat yang dinilai menurun. Deteksi = siklus dengan komponen menurun yang dinilai menurun, walau tingkatnya keliru. Brier dan ECE mengukur skor "komponen ini menurun", bukan skor diagnosis gabungan.

| Komponen | Pembagian | Akurasi | Balanced accuracy | Macro-F1 | Alarm palsu | Deteksi | Brier | ECE |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Cooler | Acak | 99,82% | 99,82% | 0,9982 | 0,00% | 100,00% | 0,0005 | 0,0017 |
| Cooler | Kronologis | 100,00% | NOT_EVALUABLE | NOT_EVALUABLE | 0,00% | NOT_EVALUABLE | NOT_EVALUABLE | NOT_EVALUABLE |
| Cooler | Per kondisi | 91,20% | 91,17% | 0,9116 | 0,81% | 99,45% | 0,0047 | 0,0077 |
| Valve | Acak | 98,73% | 98,81% | 0,9855 | 1,43% | 99,63% | 0,0278 | 0,0786 |
| Valve | Kronologis | 34,78% | 25,00% | 0,1290 | 0,00% | 0,00% | 0,5266 | 0,5603 |
| Valve | Per kondisi | 66,49% | 65,02% | 0,6488 | 30,76% | 85,65% | 0,1569 | 0,1532 |
| Pump | Acak | 99,82% | 99,89% | 0,9981 | 0,33% | 100,00% | 0,0020 | 0,0088 |
| Pump | Kronologis | 73,01% | 69,72% | 0,6651 | 0,00% | 54,57% | 0,1064 | 0,2566 |
| Pump | Per kondisi | 98,68% | 98,16% | 0,9810 | 0,25% | 100,00% | 0,0050 | 0,0338 |
| Accumulator | Acak | 98,91% | 98,86% | 0,9875 | 0,00% | 99,75% | 0,0051 | 0,0285 |
| Accumulator | Kronologis | 27,72% | 25,00% | 0,1085 | 100,00% | 100,00% | 0,2164 | 0,1997 |
| Accumulator | Per kondisi | 68,03% | 70,22% | 0,6886 | 35,39% | 83,56% | 0,1657 | 0,1328 |

NOT_EVALUABLE pada cooler kronologis: semua 552 siklus ujinya sehat (tingkat 100), jadi balanced accuracy, macro-F1, deteksi, dan kalibrasi tidak punya kelas pembanding. **Akurasi 100% di situ bukan bukti generalisasi.**

Precision dan recall tiap tingkat (urutan dari sehat ke paling parah, n = jumlah siklus uji):

| Komponen | Pembagian | n | Precision | Recall |
| --- | --- | --- | --- | --- |
| Cooler (100 / 20 / 3) | Acak | 186 / 183 / 183 | 1,00 / 1,00 / 0,99 | 1,00 / 0,99 / 1,00 |
| Cooler (100 / 20 / 3) | Kronologis | 552 / 0 / 0 | 1,00 / — / — | 1,00 / — / — |
| Cooler (100 / 20 / 3) | Per kondisi | 741 / 732 / 732 | 0,99 / 0,86 / 0,89 | 0,99 / 0,89 / 0,85 |
| Valve (100 / 90 / 80 / 73) | Acak | 280 / 92 / 86 / 94 | 1,00 / 0,95 / 0,99 / 1,00 | 0,99 / 0,98 / 0,99 / 1,00 |
| Valve (100 / 90 / 80 / 73) | Kronologis | 192 / 120 / 120 / 120 | 0,35 / — / — / — | 1,00 / 0,00 / 0,00 / 0,00 |
| Valve (100 / 90 / 80 / 73) | Per kondisi | 1.125 / 360 / 360 / 360 | 0,83 / 0,23 / 0,64 / 0,92 | 0,69 / 0,35 / 0,66 / 0,90 |
| Pump (0 / 1 / 2) | Acak | 306 / 123 / 123 | 1,00 / 1,00 / 0,99 | 1,00 / 1,00 / 1,00 |
| Pump (0 / 1 / 2) | Kronologis | 224 / 164 / 164 | 0,60 / 1,00 / 1,00 | 1,00 / 0,16 / 0,93 |
| Pump (0 / 1 / 2) | Per kondisi | 1.221 / 492 / 492 | 1,00 / 0,96 / 0,98 | 1,00 / 0,98 / 0,96 |
| Accumulator (130 / 115 / 100 / 90) | Acak | 144 / 98 / 120 / 190 | 0,99 / 0,97 / 0,98 / 1,00 | 1,00 / 0,99 / 0,97 / 0,99 |
| Accumulator (130 / 115 / 100 / 90) | Kronologis | 133 / 133 / 133 / 153 | — / — / — / 0,28 | 0,00 / 0,00 / 0,00 / 1,00 |
| Accumulator (130 / 115 / 100 / 90) | Per kondisi | 599 / 399 / 399 / 808 | 0,59 / 0,67 / 0,73 / 0,75 | 0,65 / 0,84 / 0,71 / 0,61 |

"—" berarti NOT_EVALUABLE: untuk precision, tingkat itu tidak pernah diprediksi; untuk recall, tingkat itu tidak ada di data uji. Confusion matrix lengkap ada di berkas JSON.

![Diagram keandalan skor degradasi per komponen](ml-reliability/reliability-diagram.svg)

Titik di bawah garis putus-putus berarti skornya terlalu yakin, titik di atasnya berarti terlalu rendah. Titik kosong berisi kurang dari 20 siklus dan tidak layak dijadikan kesimpulan.

### Isolation Forest per kelompok sehat

| Kelompok sehat yang disisihkan | Latih / uji | Ambang | Alarm palsu | Gangguan terdeteksi |
| --- | ---: | ---: | ---: | ---: |
| Siklus 1664–1673 | 11 / 10 | −0,6096 | 10 dari 10 | 16,85% |
| Siklus 1756 | 20 / 1 | −0,5679 | 0 dari 1 | 92,72% |
| Siklus 1787–1796 | 11 / 10 | −0,6476 | 0 dari 10 | 14,61% |

| | Lama | Baru |
| --- | ---: | ---: |
| Ambang saat menguji kelompok sehat | −0,5678, dari semua 21 siklus termasuk kelompok uji | Dipilih ulang tanpa kelompok uji |
| Alarm palsu pada kelompok yang belum dilihat | 95,24% (20 dari 21) | **47,62% (10 dari 21)** |
| Gangguan terdeteksi | 92,08% dengan ambang produksi | **14,61%–92,72%**, tergantung kelompok |

Angka alarm palsu yang lebih rendah **bukan** berarti detektornya lebih baik. Detektor yang dilatih dan diberi ambang dari 11 siklus saja menjadi lebih longgar, sehingga pada dua kelompok besar ia hanya menangkap 15–17% gangguan. Hasil per kelompok juga ekstrem: 10 dari 10 alarm palsu di satu kelompok dan 0 dari 10 di kelompok lain.

### Aturan gangguan majemuk

Aturan operasional: minimal dua komponen dengan `p_degraded` ≥ 0,8 dieskalasi ke teknisi senior.

| Pembagian | Siklus majemuk terdeteksi | Alarm palsu |
| --- | ---: | ---: |
| Acak | 401 dari 409 (98,04%) | 0 dari 143 (0,00%) |
| Kronologis | 0 dari 396 (0,00%) | 0 dari 156 (0,00%) |
| Per kondisi | 1.270 dari 1.618 (78,49%) | 5 dari 587 (0,85%) |

Pada pembagian kronologis tidak ada satu pun siklus majemuk yang tertangkap, karena skor katup dan pompa tidak pernah mencapai 0,8 di sana. Aturan ini pengaman tambahan, bukan jaminan. Ambang 0,8 sengaja tidak diubah: menyetelnya pada data uji ini hanya memindahkan kebocoran.

Diagnosis tunggal membagi keyakinannya bila dua komponen rusak: pada skor yang sama besar, nilainya tidak pernah melewati 50%. Karena itu status mesin, penilaian bukti, asisten, dan halaman kasus membaca daftar komponen majemuk langsung, bukan hanya label teratas. Tanpa itu, 12 siklus UCI dengan dua komponen menurun tampil sebagai "normal" (dihitung dengan model produksi pada seluruh dataset).

### Batas yang harus disebut saat mengutip angka ini

- Ketiga kelompok sehat adalah **perkiraan dari jeda urutan siklus** (> 30), bukan sesi rekaman yang tercatat. Dataset tidak menyimpan identitas sesi, dan semuanya berada dalam rentang 133 siklus. Satu kelompok hanya berisi satu siklus.
- 21 siklus sehat terlalu sedikit untuk memperkirakan alarm palsu dengan teliti.
- Pembagian per kondisi masih menguji rig yang sama, dan siklus uji bisa bersebelahan waktu dengan siklus latih dari kondisi yang mirip.
- Seluruh data berasal dari satu rig laboratorium. Tidak ada angka di sini yang membuktikan kinerja pada mesin pabrik.
