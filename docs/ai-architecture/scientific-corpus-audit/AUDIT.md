# Audit korpus ilmiah ? 22 Desember 2026

**Audit lokal selesai; belum siap ingestion.** Baseline: d2325306df69db69a07107bb0d2dac8601e45534. Sumber: C:/Papers (path /c/papers dari pengguna). Audit tidak menjalankan Phase W runtime atau mengubah korpus.

## CI sebelum pekerjaan lanjutan

[Run repository terbaru 50863448510](https://github.com/farrasmumtaz/manual-mechanic/actions/runs/50863448510) selesai **SUCCESS, 5/5 jobs**, untuk main pada SHA 020cebb7327495e4b58fc5a17e38b92d2c5647f3 (dibuat 2026-12-21 17:56:32 UTC). SHA remote main dan cabang AI diperiksa langsung.

Untuk baseline AI d232530, GitHub Actions melaporkan **0 run, seluruh jenis event**. [.github/workflows/ci.yml](../../../.github/workflows/ci.yml) hanya memicu push main/farras, PR ke main, atau workflow_dispatch. CI main yang hijau tidak membuktikan CI baseline AI hijau. Tidak ada workflow dipicu dalam audit ini.

## Manifest dan hasil

[ingestion-manifest.csv](ingestion-manifest.csv) memuat **101 baris file**: path relatif, hash SHA-256 penuh, canonical path, metadata, kandidat DOI/arXiv, lisensi yang dinyatakan PDF, relevansi, masalah ekstraksi, disposition dan alasan. [rejected-documents.csv](rejected-documents.csv) berisi 2 salinan yang ditolak. [audit-summary.json](audit-summary.json) menyimpan agregat, bukti CI, batas audit dan hasil validator. Ini manifest audit, bukan input yang siap diberikan ke CLI ingestion.

| Pemeriksaan | Hasil pada 99 dokumen unik |
|---|---:|
| File lokal / unik / salinan identik tambahan | 101 / 99 / 2 |
| Halaman PDF | 2133 |
| Bisa dibaca parser / terenkripsi / gagal parse | 99 / 0 / 0 |
| Metadata judul nonkosong dan bukan template | 86; termasuk 3 judul berakhiran artefak, sehingga 83 bersih |
| Metadata penulis nonkosong dan bukan nilai generik | 89 |
| Tahun dari tanggal Published tercetak | 68 |
| Tahun hanya dari ID arXiv, bukan tahun publikasi terverifikasi | 25 |
| Tahun belum ditetapkan | 6 |
| Venue / publisher kandidat dari front matter | 46 / 62 |
| Kandidat DOI pada dua halaman awal | 71 |
| DOI diri tidak ditemukan / termasuk DOI placeholder | 28 / 1 |
| Kandidat arXiv | 25; sebagian juga memiliki DOI |
| Lisensi tertera CC BY | 69: 50 menyebut versi 4.0; 19 versi belum dipastikan |
| Lisensi tertera CC BY-NC-ND 4.0 / tidak ditemukan izin reuse eksplisit | 1 / 29 |
| Dokumen dengan halaman <80 karakter teks | 2 dokumen / 3 halaman |
| Siap ingestion / ditahan untuk kurasi / salinan ditolak | 0 / 99 / 2 |

Venue kandidat hanya dicatat bila nama venue diikuti tahun pada front matter, atau label neonatal yang eksplisit; publisher kandidat hanya bila pemberitahuan penerbit ditemukan. Nilai kosong berarti belum ditetapkan, bukan pasti tidak ada. URL kandidat berasal dari DOI/arXiv, bukan bukti asal unduhan.

Semua DOI, penulis, judul, tahun, dan lisensi di atas adalah bukti lokal dari PDF, **bukan verifikasi bibliografi atau izin dari penerbit**. Tidak ada DOI/arXiv yang diverifikasi terhadap registry dalam audit ini. Klaim historis 7 identitas eksternal belum dapat direproduksi karena C:/Papers hanya berisi PDF, tanpa sidecar/verifikasi sumber. Dokumen tanpa DOI tidak otomatis dianggap tidak sah; preprint bisa memakai arXiv setelah identitas dan haknya diverifikasi.

## Duplikat yang ditolak

Pemilihan canonical hanya memakai urutan path; kedua pasangan identik byte demi byte. Tidak ada file dihapus.

| Salinan ditolak | Canonical dipertahankan | Alasan |
|---|---|---|
| 7/Prescriptive Agents Based on RAG for Automated Maintenance.pdf | 5/Prescriptive Agents based on Rag for Automated Maintenance (PARAM).pdf | SHA-256 sama: 4a020c5c99c91cc9c5e09ab371be4b4ba35d44c4b02772531df591f7dcbea34f |
| 6/Bearing Fault Diagnosis with Tool-Augmented LLM Agents A Rule-Verified Multi-Agent System for Collaborative Manufacturing.pdf | Nama sama dengan LLM Agent (singular), folder 6 | SHA-256 sama: aea4850e493500e883b8743cfd8951215b80b5abb80a1dad1cf81e7ff89783cb |

Tidak ditemukan benturan kandidat DOI atau judul ternormalisasi di antara file berbeda hash. Screening kemiripan judul >=0,92 juga tidak menghasilkan kandidat. Ini bukan deteksi kemiripan full-text atau jaminan tidak ada versi publikasi yang sama dengan judul berbeda.

## Relevansi dan mutu dokumen

Screening judul/abstrak memberi **33 core hydraulics**, **27 metode maintenance pendukung**, **30 AI/RAG/governance/procurement pendukung**, dan **9 background lintas domain**. Aturan dasar: kelompok folder 1?3 untuk hidrolik, 4/5/9 untuk metode maintenance, sisanya arsitektur; paper federated learning dipindahkan ke metode, dan sembilan judul jelas lintas domain ditandai background. Ini screening scope, bukan penilaian mutu ilmiah. Paper background seperti metro, penjadwalan job shop/layanan, CaseGPT medis/legal, additive manufacturing, warehouse, dan procurement model AI tidak boleh menjadi bukti teknis spesifik aset hidrolik. Paper metodologi RAG berbasis manual pesawat/kendaraan juga tidak membuktikan applicability pada mesin pengguna. Semua paper ilmiah tetap referensi penelitian umum, bukan manual pabrikan.

Alasan penahanan penting tercatat per file:

- **Improving After-sales Service...** mencetak DOI placeholder 10.1287/xxxx.0000.0000 dan nomor volume/tahun template. DOI tersebut dikeluarkan dari kandidat identitas; ID arXiv tetap kandidat belum diverifikasi. Jangan menyajikannya sebagai publikasi INFORMS terkonfirmasi.
- **IoT and Predictive Maintenance in Industrial Engineering...** mencetak Journal of Neonatal Surgery. Ketidaksesuaian venue dengan topik engineering memerlukan verifikasi editorial dan sumber; bukan vonis pemalsuan tanpa bukti lanjutan.
- **Comparative Study on Semi-supervised Learning...** memiliki judul metadata Paper Title; **Hybrid Agentic AI...** memakai Article/yaog; dua paper multimodal maintenance memakai judul Microsoft Word. Perbaikan metadata harus merujuk halaman judul dan sumber tepercaya, bukan menebak dari filename.
- **An LLM-Assisted Multi-Agent Control Framework for Roll-to-Roll Manufacturing Systems** menyatakan CC BY-NC-ND: reuse full-text dan rencana transformasi perlu ditinjau; label open access saja tidak memadai.
- **Reducing Technician Search Burden...** memiliki halaman PDF 24 dan 25 yang miskin teks; **Sequential Multi-objective Multi-agent Reinforcement Learning...** halaman 26. Perlu pemeriksaan visual/OCR sesuai kebutuhan, bukan otomatis menganggap seluruh PDF rusak. Sembilan dokumen memiliki noise glyph pada front matter. Dua PDF secara eksplisit menyatakan preprint belum peer-reviewed.

Teks tersedia secara lokal pada semua 99 PDF, tetapi kelengkapan terhadap versi penerbit, keterbacaan gambar/tabel/rumus, kualitas eksperimen, retraction, peer-review, dan kebenaran klaim tidak disertifikasi oleh ekstraksi teks. Audit ini tidak merender halaman atau melakukan verifikasi visual.

## Kompatibilitas ingestion yang ada

[ingest-knowledge-doc.mjs](../../../backend/scripts/ingest-knowledge-doc.mjs) menerima manifest JSON yang menghasilkan pasangan Markdown + sidecar JSON, bukan PDF mentah. [RagService.manualChunks](../../../backend/src/rag/rag.service.ts) memuat Markdown berbagian dan lokasi sitasi dari sidecar. DOI/authors/year bukan field yang dipertahankan secara eksplisit oleh buildOutputs saat ini.

Validator produksi validateManifest dipanggil secara **read-only terhadap 99 proyeksi metadata yang tersedia: 0 lolos**. Semua belum menyediakan sections berupa ringkasan faktual terkurasi dengan nomor bagian, halaman PDF dan halaman cetak; metadata manufacturer/source_host/document_number/revision serta rights_status yang disahkan juga belum tersedia sebagai manifest. Kandidat publisher dari PDF dipakai pada proyeksi bila ditemukan (62 dokumen); kelulusan pemeriksaan field string tetap bukan autentikasi penerbit. Ini kegagalan kesiapan input/kontrak manual-pabrikan, bukan bukti bahwa semua field bibliografi tersebut tidak ada di halaman PDF. Jangan mengisi manufacturer/revision fiktif untuk memaksa validator lolos. source_sha256 tersedia; title, URL kandidat dan scope general/applicability kosong dapat dipetakan setelah kurasi yang benar.

Urutan kerja berikutnya hanya setelah audit ini: verifikasi identitas dan sumber, tentukan hak serta jenis penggunaan per dokumen, kurasi ringkasan berlokasi halaman, lalu tinjau representasi bibliografi ilmiah dalam kontrak yang ada. Tidak ada ingestion/konversi pengetahuan atau perubahan kontrak yang dilakukan sekarang.

## Verifikasi dan batas

Menggunakan pypdf 6.15.0 yang sudah terpasang, hash SHA-256, serta standard library. Hash semua 101 sumber diperiksa ulang setelah pembacaan dan tetap sama. CSV direkonsiliasi dengan inventaris, kelompok duplikat, agregat dan hasil validator; tidak ada dependensi dipasang. Tidak ada paid API, LLM, benchmark, database, runtime, frontend, atau corpus writes. Metadata kandidat bukan penerimaan ingestion; seluruh status ready_for_ingestion tetap false. Audit berhenti di sini; tidak ada commit/push atau Phase W implementation.
