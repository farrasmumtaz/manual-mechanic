# Phase W.3 ? Isolated scientific RAG integration

**Integrasi pilot terverifikasi; coverage ilmiah masih parsial karena karantina.** Baseline ae99c01. Tidak ada ingestion produksi, aktivasi flag operasional, endpoint baru, perubahan konfigurasi produksi, atau penyalinan paper ke backend/knowledge.

## Hasil aktual

[Eksekusi integrasi](../../output/scientific-rag-pilot/integration-results.json) memakai RagService produksi dengan **TypeScript-C3 yang sudah ada**, bukan mesin/index kedua. Manual dibaca dari salinan temporary; history memakai adapter kosong read-only tanpa koneksi database. Hasil: **49 chunk manual tetap identik + 48 chunk ilmiah = 97 terindeks**. Semua **301 kandidat** W.2 tercatat di [review](../../output/scientific-rag-pilot/review.json); **253 dikarantina**, tidak berada dalam eligible index. Lima paper yang sama saja dipakai.

| DOI | Kandidat | Naratif diindeks | Karantina |
|---|---:|---:|---:|
| 10.3390/s21020433 | 77 | 15 | 62 |
| 10.3390/s22072479 | 71 | 11 | 60 |
| 10.3390/app10175933 | 56 | 1 | 55 |
| 10.3390/s20113307 | 46 | 9 | 37 |
| 10.3390/s23167152 | 51 | 12 | 39 |
| **Total** | **301** | **48** | **253** |

Query research sensor faults hydraulic machinery mengembalikan DOI 10.3390/s21020433 pada halaman PDF **2, 3, 19**, dengan author/tahun, URL lisensi CC BY 4.0, hash sumber/teks dan span provenance. Permintaan asset_technical untuk komponen sintetis yang belum dipetakan ke manual menghasilkan **abstained=true / no_asset_applicable_manual**, meskipun research tersedia. Query tidak didukung menghasilkan **abstained=true / no_verified_scientific_evidence**. Rebuild tetap 97 ID unik. Hash knowledge base pabrikan dan seluruh staging W.2 sebelum/sesudah sama.

## Peninjauan tabel dan rumus

Status W.2 memvalidasi identitas/lisensi dan provenance teks, bukan ketepatan tata letak matematika. Triage sekarang meninjau seluruh halaman teks lima paper dan memverifikasi ulang semua span melalui pypdf dan bukti registrasi offline yang sama. Halaman dengan penanda Table/Figure/Equation, operator/karakter matematika, atau baris dengan >=4 angka dikarantina **secara keseluruhan**, termasuk chunk naratif lain di halaman tersebut. Ini sengaja konservatif: 253 bukan jumlah chunk yang terbukti salah, melainkan belum layak dipakai tanpa pemeriksaan layout.

Contoh yang memerlukan karantina: formula korelasi/covariance pada halaman PDF 8 paper app10175933 terlinear menjadi simbol dan urutan angka tanpa struktur pecahan; tabel kondisi/efisiensi pada halaman PDF 9 paper s23167152 memisahkan label, unit dan angka. Ekstraksi sebelumnya juga pernah menganggap 100 Full efficiency sebagai heading (sudah diperbaiki pada W.2). Tidak ada renderer/OCR baru dipasang, dan tidak ada klaim bahwa tata letak visual telah diverifikasi. Narasi yang lolos tetap bukti penelitian umum, bukan validasi ilmiah atau instruksi perawatan spesifik.

## Perubahan minimal pada jalur existing

- Opsi constructor **knowledgeDir** menyediakan korpus manual terisolasi; default tetap CONFIG.KNOWLEDGE_DIR. Opsi **scientificPilot: {sourceDir, reviewFile}** harus diberikan eksplisit dan hanya menerima engine typescript-c3; tidak diaktifkan dari environment atau deployment.
- Loader read-only memeriksa ledger/hash seluruh artefak, bukti Crossref DOI/metadata/lisensi VOR, keutuhan review semua chunk, halaman/spans dan ID unik. Review hilang/tidak lengkap, metadata/lisensi berubah atau input tidak valid tidak dapat menghasilkan chunk ilmiah yang diterima. Duplikat DOI/hash tidak diindeks ulang; konflik ditolak. Snapshot yang dibangun tetap memakai buildIndex dan mekanisme swap existing.
- kind scientific dan metadata scientific terpisah dari manual. DOI, author/tahun, halaman fisik/cetak, license URI, registry provenance, hash PDF/teks dan offset span dipertahankan sampai citation KnowledgeService. Paper yang salah tempat di jalur manual ditolak sebagai manual, bukan diberi applicability palsu.
- Pada instance pilot, search dengan konteks komponen memprioritaskan manual specific yang lolos **manualMatches** sebelum sumber umum/scientific. Filter manufacturer/model/series tidak dapat mengubah paper menjadi bukti aset.
- **retrieveEvidence** memakai pencarian C3 dan formatter existing. purpose research mengembalikan paper; purpose asset_technical hanya menerima manual specific dengan identitas dan mapping komponen terverifikasi, serta memisahkan supporting_research. Ambang kecukupan lexical 0.08 digunakan bersama dengan KnowledgeService existing tanpa pelonggaran. Ini pemilihan bukti, bukan semantic entailment atau otorisasi tindakan.
- KnowledgeService existing mendukung kind ilmiah dalam eksplorasi dan menyimpan sitasi ilmiah; jalur abstention serta safety notice existing dipertahankan. Tidak ada LLM/provider dipanggil pada pilot ini.

## Reproduksi terarah

Dari root worktree, dengan pypdf existing dan backend sudah dibangun:

~~~powershell
python backend/scripts/review-scientific-pilot.py --source output/scientific-pilot --corpus C:/Papers --out-dir output/scientific-rag-pilot
node backend/scripts/run-scientific-rag-pilot.mjs --source=output/scientific-pilot --review=output/scientific-rag-pilot/review.json --out-dir=output/scientific-rag-pilot
python -m unittest discover -s backend/test -p test_scientific_layout_review.py -v
~~~

Dari backend:

~~~powershell
node --experimental-vm-modules node_modules/jest/bin/jest.js --runInBand --config ./test/scientific-rag.jest.config.cjs --silent
npm.cmd run build
~~~

Hasil: **25 tes Jest pada 3 suite + 2 tes layout Python = 27 tes unik lulus**, serta **backend production build PASS**. Termasuk ingestion/read-only loading, deduplikasi rebuild/ledger, karantina integritas/lisensi/review, citation DOI/page/provenance, perlindungan metadata dari mutasi caller, prioritas manual serta isolasi aset, abstention ilmiah/teknis, default scientific-off, dan regresi RAG baseline/G2. Mapping aset yang positif pada tes hanya fixture sintetis di temporary copy; tidak membuktikan pemasangan atau approval aset nyata. Tidak ada full benchmark atau Rust optimization. Original manufacturer files, 301 chunk W.2, frontend, dependency/lockfile dan database tidak berubah.

## Batas dan kesiapan

Belum siap untuk seluruh 301 chunk atau ingestion produksi. Tabel, rumus dan gambar yang dikarantina memerlukan pemeriksaan visual/re-ekstraksi sebelum pelepasan; narasi dapat kehilangan konteks di batas halaman dan tetap membutuhkan kurasi teknis. Bukti registrasi/lisensi berasal dari snapshot verifikasi W.2, tanpa API baru; ini bukan sertifikasi byte PDF penerbit atau status retraction terkini. Pencegahan duplikat berlaku pada corpus/index pilot; tidak ada jaminan idempotensi write database produksi karena jalur tersebut tidak dijalankan. Library manual existing tetap khusus manual; hasil ilmiah diekspos melalui search/exploration instance pilot. Pekerjaan berhenti pada integrasi terisolasi dan commit lokal, tanpa push/merge.
