# Penjelasan model (SHAP)

Fitur "Lihat alasan model" menjelaskan **keluaran model**, bukan penyebab fisik kerusakan. Fitur ini hanya untuk dibaca:
tidak mengubah diagnosis, skor, risiko, kecukupan bukti, persetujuan, atau pengadaan.

## Yang dihitung

- Target: `p_degraded = 1 - P(kelas sehat)` tiap komponen. Ini bukan skor diagnosis, yang membandingkan semua kemungkinan sekaligus dan bisa bergeser karena keluhan teknisi.
- Metode: `TreeExplainer` dari `shap` 0.54.1, cara *interventional*, dibandingkan dengan siklus sehat UCI.
- Rumus: `skor awal + jumlah seluruh 34 kontribusi = p_degraded`.
- Kontribusi satu sensor = kontribusi rata-rata (`mean`) + kontribusi naik-turunnya (`std`). Kalau arahnya berlawanan, rincian menampilkan keduanya.

## Toleransi

| Pemeriksaan | Batas | Diperiksa di |
| --- | --- | --- |
| Skor awal + 34 kontribusi terhadap `p_degraded` | 0,001 (0,1 poin) | layanan ML dan backend |
| Skor hitung ulang terhadap skor yang tersimpan | 0,0001 | backend; skor disimpan empat desimal |

Selisih terbesar yang terukur pada 200 siklus uji per komponen: di bawah 0,0000001. Di luar batas, penjelasan tidak ditampilkan.

## Acuan sehat

Acuannya seluruh 21 siklus yang keempat komponennya sehat di dataset UCI. Kelemahannya:

- **11 dari 21 siklus belum stabil** menurut kolom kestabilan di `profile.txt`.
- **15 dari 21 pernah dipakai melatih** model komponen.
- Siklus sehat berada di tiga rentang nomor siklus yang terpisah. Pemisahan ini **heuristik** (jarak lebih dari 30 siklus), bukan bukti bahwa ketiganya sesi rekaman yang independen.
- Ini data laboratorium, bukan batas normal mesin pelanggan.

Kepekaan hasil bila hanya 10 siklus stabil yang dipakai (200 siklus uji terganggu per komponen):

| Komponen | Sensor teratas sama | Tiga teratas sama | Perubahan terbesar satu sensor | Skor awal, 21 lalu 10 |
| --- | --- | --- | --- | --- |
| Pendingin | 100% | 100% | 0,1 poin | 0,1% lalu 0,0% |
| Katup | 96% | 84,5% | 4,2 poin | 10,9% lalu 12,2% |
| Pompa | 94,5% | 100% | 2,6 poin | 0,9% lalu 0,0% |
| Akumulator | 93,5% | **42,5%** | **10,3 poin** | 14,9% lalu 12,1% |

Urutan sensor kedua dan ketiga pada **akumulator** karena itu tidak boleh dianggap kokoh; rinciannya di aplikasi menyebutkan hal ini.
"Tiga teratas sama" membandingkan isi ketiganya, tanpa melihat urutan.

## Kapan penjelasan ditolak

Penilaian menyimpan sidik jari SHA-256 model, sidik jari acuan, versi penjelas, hash pembacaan sensor, dan `p_degraded` keempat komponen.
Penjelasan hanya diberikan kalau semuanya cocok. Backend memakai pembacaan yang tersimpan di penilaian itu, tidak pernah pembacaan terbaru.
Kasus lama tanpa data ini tetap bisa dibuka, tetapi tidak punya penjelasan.

## Hasil uji model

| Komponen | Pembagian acak | Berurutan |
| --- | --- | --- |
| Pendingin | 99,8% | belum bisa dinilai: data ujinya hanya punya satu kelas |
| Katup | 98,7% | 34,8% |
| Pompa | 99,8% | 73,0% |
| Akumulator | 98,9% | 27,7% |

Pembagian acak cenderung terlalu bagus karena siklus berdekatan mirip. Angka berurutan berasal dari model terpisah yang dilatih `train.py` pada 75% siklus pertama, bukan model yang dipakai aplikasi.

## Mengukur ulang

`python ml/evaluate_explanations.py --data <folder UCI>` membaca model yang ada, tidak melatih apa pun, lalu menulis `ml/artifacts/explanation_card.json`.
Kartu itu terikat pada sidik jari model dan acuannya. Setelah model diganti, jalankan lagi; tanpa itu aplikasi tidak menampilkan angka hasil uji.
