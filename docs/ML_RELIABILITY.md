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
- Dari 2.205 siklus hanya **21 yang benar-benar sehat**, terkumpul dalam 3 sesi rekaman. `IsolationForest` kini dilatih hanya pada 21 siklus itu; versi lama diam-diam mencampurkan siklus yang sudah terdegradasi.
- Deteksi gangguan 92,08% (2.184 siklus). Pada siklus yang sama, detektor lama 73,0%; khusus gangguan tunggal naik dari 29,7% menjadi 84,5%.
- **Alarm palsu pada sesi sehat yang belum pernah dilihat: 95,24%** (validasi per sesi), sama dengan pendekatan lama. Detektor belum dapat dipakai pada mesin lain tanpa data sehat dari mesin tersebut.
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
