# Phase W.6 - Offline preprocessing of 99 unique candidates

Baseline 7873af2. Seluruh **99 kandidat unik** menjalani pemeriksaan manifest, path dan hash. Dua salinan duplikat dari 101 file audit dikeluarkan. Bukti registrasi dan lisensi lokal tersedia untuk **5 paper**, sehingga cakupan verifikasi **5,05%**. Batch selesai dengan cakupan ekstraksi parsial.

## Hasil paper dan chunk

| Status paper | Jumlah |
|---|---:|
| Metadata/lisensi cocok dengan bukti tersimpan dan PDF, lalu diekstrak | 5 |
| Ditahan sebelum ekstraksi | 94 |
| Bukti registrasi lokal belum tersedia | 66 |
| DOI diri belum tersedia pada manifest | 27 |
| DOI placeholder | 1 |

Kelima paper yang lolos adalah DOI 10.3390/s21020433, 10.3390/s22072479, 10.3390/app10175933, 10.3390/s20113307, dan 10.3390/s23167152. Seluruhnya memiliki sebagian konten yang masih dikarantina.

**301 chunk diekstrak, 64 diterima sebagai narasi, 237 dikarantina oleh gate layout.** Jumlah chunk pada 94 paper yang ditahan belum diketahui karena full text belum diekstrak. Nilai kosong pada manifest berarti belum diproses, bukan keberhasilan bernilai nol. Paper yang ditahan dapat ditinjau ulang setelah bukti yang diperlukan tersedia.

[Manifest 99 kandidat](../../output/scientific-corpus-99/manifest.csv), [5 paper diterima untuk preprocessing](../../output/scientific-corpus-99/accepted-papers.csv), [94 paper ditahan beserta alasan](../../output/scientific-corpus-99/rejected-papers.csv), [ringkasan mesin](../../output/scientific-corpus-99/corpus-summary.json), dan [review 301 chunk](../../output/scientific-corpus-99-layout/review.json) menyimpan hasil aktual. Dokumen ilmiah tetap scope general dengan applicability kosong.

## Cakupan topik

Topik mengikuti folder dan manifest audit existing. Label menunjukkan kelompok penelitian, bukan hasil penilaian validitas ilmiah baru.

| Topik | Kandidat | Paper terverifikasi | Chunk diterima |
|---|---:|---:|---:|
| Hydraulic fault diagnosis | 15 | 2 | 37 |
| Sensors and condition monitoring | 10 | 3 | 27 |
| Component degradation and physical failure | 10 | 0 | 0 |
| ML predictive maintenance | 10 | 0 | 0 |
| Explainable AI | 10 | 0 | 0 |
| Multi-agent / agentic AI | 10 | 0 | 0 |
| RAG | 9 | 0 | 0 |
| Case-based reasoning | 5 | 0 | 0 |
| RL maintenance / scheduling | 10 | 0 | 0 |
| Procurement / supply chain | 5 | 0 | 0 |
| Human-AI collaboration / governance | 5 | 0 | 0 |
| **Total** | **99** | **5** | **64** |

[Cakupan terperinci](../../output/scientific-corpus-99/topic-coverage.csv) juga memuat jumlah chunk diekstrak dan dikarantina per topik. Angka nol pada topik lain menunjukkan belum ada ekstraksi yang lolos verifikasi pada batch ini.

## Perubahan pipeline dan gate

Pipeline existing mendapat pilihan --all-candidates --offline. Pemilihan memakai kandidat canonical dan deduplikasi SHA-256 dari audit. Pemeriksaan metadata/lisensi registrasi kini dilakukan sebelum PdfReader, kemudian pencocokan identitas/izin pada PDF, provenance, citasi dan kontrak RAG tetap dijalankan. Pilihan DOI pilot lama dipertahankan. Reviewer layout memproses jumlah dokumen staged yang lolos, dengan aturan W.5 yang sama.

Tidak ada gate DOI, hak VOR CC BY 4.0, jenis publikasi, atribusi, quote/provenance, batas produksi, atau tabel/rumus yang dilonggarkan. Batch mendukung seluruh kelompok topik audit sebagai referensi penelitian umum. Jalur produksi dan konfigurasi RAG/agent tetap terpisah dari staging ini.

## Verifikasi dan reproduksi

**23 tes terarah lulus** yang terdiri dari 17 regresi preprocessing dan 6 regresi layout. Kasus batch mencakup bukti cached yang valid, bukti hilang, DOI hilang, duplikat, rerun idempotent, penolakan lisensi sebelum ekstraksi dan larangan request online. Hash seluruh 99 sumber diperiksa ulang dan cocok dengan audit. Adapter kontrak RAG existing dijalankan pada lima keluaran terverifikasi. Seluruh 301 chunk beserta provenance span-nya divalidasi sebelum review layout. Build backend tidak diulang karena TypeScript produksi tidak berubah.

Dari root worktree, siapkan folder verification pada output terisolasi menggunakan lima snapshot existing di output/scientific-pilot/verification. Kemudian jalankan:

~~~powershell
python backend/scripts/preprocess-scientific-papers.py --audit docs/ai-architecture/scientific-corpus-audit/ingestion-manifest.csv --corpus C:/Papers --out-dir output/scientific-corpus-99 --all-candidates --offline
python backend/scripts/review-scientific-pilot.py --source output/scientific-corpus-99 --corpus C:/Papers --out-dir output/scientific-corpus-99-layout
python -m unittest discover -s backend/test -p test_scientific_preprocessing.py -q
python -m unittest discover -s backend/test -p test_scientific_layout_review.py -q
~~~

CLI preprocessing mengembalikan exit 1 ketika ada paper dikarantina. run-summary.json memuat klasifikasi lengkap. Pada rerun, lima identitas yang telah staged dilewati setelah hash keluaran diperiksa.

## Review manual yang masih diperlukan

- 66 kandidat DOI membutuhkan bukti registrasi lokal tepercaya yang cocok dengan judul, penulis, tahun dan izin reuse.
- 27 dokumen tanpa DOI diri serta satu placeholder memerlukan verifikasi identitas/versi. ID arXiv yang ditemukan pada audit belum menjadi bukti jurnal VOR untuk kontrak yang ada.
- Audit awal menemukan 29 PDF tanpa izin reuse eksplisit yang ditetapkan dan satu deklarasi CC BY-NC-ND. Deklarasi PDF harus dinilai bersama bukti sumber/versi. Label open access atau nama file saja tidak memberi kelulusan.
- 237 chunk membutuhkan pemeriksaan tabel, rumus, gambar atau layout numerik. Kuantitas ini tetap terpisah dari 94 paper yang belum diekstrak.
- Relevansi, mutu ilmiah, venue yang meragukan, dan applicability teknis memerlukan review ahli sebelum penggunaan produksi. Penilaian provenance teks tidak mengesahkan kesimpulan ilmiah.

Seluruh pekerjaan memakai source lokal dan snapshot existing secara offline. Artefak berisi metadata serta teks turunan dari paper berlisensi yang lolos. Raw PDF tetap berada di C:/Papers dan tidak ditambahkan ke Git. Tidak ada produksi, live API, frontend, dependency baru, perluasan korpus atau benchmark yang dijalankan.
