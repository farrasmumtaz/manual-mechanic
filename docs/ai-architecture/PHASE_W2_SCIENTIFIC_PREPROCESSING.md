# Phase W.2 ? Scientific preprocessing pilot

**PASS untuk preprocessing teks pilot; belum diizinkan ingestion produksi.** Baseline aplikasi d2325306df69db69a07107bb0d2dac8601e45534. Input memakai manifest audit Phase W.1 yang dipertahankan tanpa perubahan. Semua keluaran berada di output/scientific-pilot, bukan backend/knowledge.

## Pipeline yang dapat dipakai ulang

- [preprocess-scientific-papers.py](../../backend/scripts/preprocess-scientific-papers.py) membaca CSV audit dan memakai pypdf 6.15.0 yang sudah terpasang. Standard library menangani hash, Crossref HTTPS, pembersihan dan ledger. Node tetap dipakai untuk kontrak backend; tidak ada dependensi/package/lockfile baru.
- [scientific-rag-export.mjs](../../backend/scripts/scientific-rag-export.mjs) memanggil validateManifest dan buildOutputs yang sudah ada. Tidak memanggil ingest(), service, database, embedding, LLM atau retrieval produksi.
- Sebelum ekstraksi isi, hash harus sama dengan audit dan input harus merupakan file canonical core_hydraulics. Identitas DOI, judul, seluruh nama penulis, tahun Published dan izin VOR CC BY 4.0 Crossref dicocokkan dengan PDF. Cache menyimpan endpoint, waktu, respons registrasi dan hash integritas. Mode online mengambil bukti baru; mode offline hanya mereplay snapshot tepercaya yang sudah diverifikasi. Snapshot lokal bukan attestation bertanda tangan.
- Input salah/unverified, lisensi tidak didukung, metadata tidak cocok, hash berubah, PDF terenkripsi, batas abstract/reference hilang, halaman isi sangat miskin teks, atau kontrak tidak valid masuk quarantine.jsonl, tanpa menghasilkan dokumen RAG untuk input tersebut. PDF asli tidak dipindahkan. Pilot hanya memilih lima DOI; 94 dokumen unik lain tetap pending pada audit, tidak diekstrak dalam pekerjaan ini.
- Isi dipotong mulai Abstract; References dan seluruh materi setelahnya dibuang. Header/footer berulang hanya dikenali pada tiga baris tepi; nomor halaman, soft hyphen, noise glyph, karakter rusak dan whitespace dinormalisasi. Tidak ada perbaikan isi menggunakan LLM. Bagian appendix yang diletakkan setelah References ikut terpotong dan perlu review bila penting.
- Chunk mengikuti halaman fisik tunggal dan target lunak 1500 karakter, tidak memotong satu baris sumber. Setiap chunk membawa DOI, hash PDF/teks, halaman, heading literal dan offset Unicode beserta hash setiap span teks pypdf. Nomor section manifest adalah ordinal chunk buatan, bukan nomor section asli; heading sumber dipertahankan terpisah. Printed-page yang tidak terbaca dinyatakan tidak terdeteksi, bukan dikarang.
- Ledger DOI + SHA-256, nama keluaran stabil dan lock staging menolak konflik identitas/isi, mencegah staging ulang, serta memeriksa hash artefak sebelum skip. Ini pencegahan duplikat pada batas preprocessing/export, bukan klaim idempotensi database produksi atau deduplikasi semantik lintas korpus. File artefak pilot memakai .gitattributes lokal untuk menjaga byte/hash saat checkout Windows.

## Kompatibilitas dan atribusi

Keluaran per paper: manifest.json, pages.jsonl, chunks.jsonl, serta pasangan Markdown/sidecar yang dibuat kontrak existing. Semua memakai scope general dan applicability kosong; tidak menyatakan kecocokan komponen atau otoritas manual pabrikan. Manufacturer secara eksplisit Not applicable: scientific research dan revision Not stated, bukan nama/revisi pabrikan fiktif. document_number memakai DOI terdaftar. source_host menjelaskan DOI resolver; asal unduhan PDF asli belum diketahui.

Field summary kontrak memuat teks sumber berlisensi yang dibersihkan, **bukan ringkasan AI atau kesimpulan terverifikasi**; content_type menyatakan hal itu. Atribusi penulis, DOI, lisensi dan pemberitahuan perubahan dipertahankan pada Markdown, manifest dan sidecar. Adapter hanya menambah bibliografi/provenance pada sidecar; parser/validator/service produksi tidak diubah. Lisensi pilot ditetapkan dari registrasi penerbit pada Crossref dan pernyataan PDF, bukan hanya nama file atau klaim open access.

## Hasil aktual pilot

| DOI | Tahun | Halaman | Chunk | Span sitasi dicek |
|---|---:|---:|---:|---:|
| 10.3390/s21020433 | 2021 | 22 | 77 | 1153 |
| 10.3390/s22072479 | 2022 | 24 | 71 | 1139 |
| 10.3390/app10175933 | 2020 | 19 | 56 | 1025 |
| 10.3390/s20113307 | 2020 | 19 | 46 | 669 |
| 10.3390/s23167152 | 2023 | 16 | 51 | 779 |
| **Total** | | **100** | **301** | **4765** |

Kelima DOI terdaftar dan cocok dengan judul, penulis, tahun serta izin VOR CC BY 4.0 pada PDF lokal. Lima manifest lolos validator yang sama; jumlah section Markdown, chunk dan lokasi sidecar cocok. Tidak ada pilot yang dikarantina. Tidak ada noise /gid atau replacement character tersisa dalam chunk yang diperiksa. Pemeriksaan awal/tengah/akhir (15 sampel) mengekstrak ulang halaman sumber dan mencocokkan offset/hash/teks. Pemeriksaan mutu menemukan heading tabel/angka keliru (10 Hz dan 100 Full efficiency); aturan heading diperbaiki dan lima keluaran dibuat ulang offline dengan cache yang sama, tanpa mengambil paper tambahan.

[Quality report](../../output/scientific-pilot/quality-report.json), [hasil pilot](../../output/scientific-pilot/pilot-summary.json), [replay deduplikasi](../../output/scientific-pilot/run-summary.json), [ledger](../../output/scientific-pilot/ledger.json), dan folder verification menyimpan bukti aktual. Replay offline: 0 staged baru, 5 skipped, 0 quarantined. Hash PDF sumber tetap sama.

## Menjalankan

Dari root worktree, gunakan interpreter Python yang sudah memiliki pypdf dan Node yang tersedia:

~~~powershell
python backend/scripts/preprocess-scientific-papers.py --audit docs/ai-architecture/scientific-corpus-audit/ingestion-manifest.csv --corpus C:/Papers --out-dir output/scientific-pilot --offline --doi 10.3390/s21020433 --doi 10.3390/s22072479 --doi 10.3390/app10175933 --doi 10.3390/s20113307 --doi 10.3390/s23167152
python -m unittest discover -s backend/test -p test_scientific_preprocessing.py -v
~~~

Untuk staging baru dengan verifikasi Crossref HTTPS, gunakan direktori terisolasi baru dan hilangkan --offline. Untuk replay baru tanpa jaringan, sediakan hanya folder verification tepercaya dari bukti tersimpan. CLI dibatasi lima DOI per invocation. Root output yang berada di korpus atau backend/knowledge ditolak. Tidak ada perintah ingestion yang dijalankan.

## Verifikasi dan batas

**14 tes unik offline lulus**, tanpa menggandakan hitungan eksekusi ulang: metadata/DOI/lisensi salah, bukti hilang/berubah, batas References, header/noise, heading tabel, sitasi salah, kontrak asli/atribusi, scope/applicability, deduplikasi rerun, konflik hash/DOI, artefak berubah dan proteksi output. Node adapter dieksekusi nyata melalui tes. Build backend/full regression tidak diulang karena hanya tool staging dan tes yang ditambahkan, tanpa perubahan runtime.

Pemeriksaan ini membuktikan provenance teks dan integrasi format, bukan keterbacaan visual tabel/rumus/gambar, semantic entailment, mutu ilmiah, status retraction global atau validitas keselamatan rekomendasi. Tidak ada OCR/rendering atau sertifikasi bahwa byte PDF identik dengan PDF penerbit. Registrasi dan lisensi perlu direfresh bila bukti berubah; tipe publikasi/lisensi di luar journal VOR CC BY 4.0 tetap ditolak sampai didukung secara eksplisit. Review teknis/visual dan persetujuan ingestion produksi masih diperlukan. Tidak ada frontend, runtime, konfigurasi produksi, database, paid LLM, dependensi baru, benchmark, push atau merge.
