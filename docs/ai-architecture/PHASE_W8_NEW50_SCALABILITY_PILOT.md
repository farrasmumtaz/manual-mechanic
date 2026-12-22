# New dataset: isolated 50-paper scalability pilot

Baseline `815ddfc`. Pipeline preprocessing, review dan TypeScript-C3 digunakan **tanpa perubahan source**. Korpus ilmiah lama tidak diekstrak, diproses, atau diindeks ulang. Pilot ini hanya membuktikan jalur fungsional pada 50 kandidat baru; bukan benchmark throughput/memori atau klaim kapasitas 5.000 paper.

## Input, metadata dan overlap

Dataset `C:/ManualMechanic-Datasets/pdf/research_oa_5000` berisi 5.000 PDF, 5.000 baris `metadata.csv`, dan 5.000 baris `metadata.jsonl`. Inventory/overlap seluruh dataset menggunakan metadata; hanya 50 PDF terpilih yang diverifikasi hash dan diproses. Sebanyak 4.950 PDF lainnya tidak diekstrak atau di-hash ulang.

Kategori dataset bukan bukti relevansi: misalnya judul quantum color codes berlabel hydraulic. Pemilihan purposif berdasarkan judul mencakup fault diagnosis/maintenance industri dan metode pendukung multi-agent, RAG, governance, serta procurement. Ini bukan sampel acak yang mewakili seluruh dataset.

Pencocokan dengan manifest 99 paper lama memakai SHA-256, DOI dan judul ternormalisasi. Ditemukan **satu overlap hash/judul**, `AX-2611_34563v1`, yang dikeluarkan dan diganti kandidat baru tentang rolling-bearing fault detection. Tidak ada duplikat hash dalam metadata dataset baru. Tepat 50 kandidat final bebas overlap dengan manifest lama; hash PDF aktual semuanya cocok dengan metadata. Cross-corpus chunk check memakai manifest hash 6.107 chunk lama, bukan membaca atau mengekstrak teks/PDF lama: tidak ditemukan hash teks identik pada 3.210 chunk baru.

Seluruh field CSV/JSONL untuk 50 record terpilih cocok. Judul, penulis dan tahun dipetakan ke kontrak input existing lalu dicocokkan dengan PDF. Kedua format metadata yang cocok bukan dua verifikasi bibliografi independen. Status lisensi/DOI/registrasi tidak memblokir kebijakan local research. Seluruh 43 paper yang akhirnya diterima tidak memiliki DOI dan memakai SHA-256 + halaman untuk sitasi.

## Hasil aktual

| Ukuran | Jumlah |
|---|---:|
| Kandidat baru diproses | 50 |
| Paper diterima/terindeks | 43 |
| Paper ditahan karena metadata inti | 7 |
| Halaman dari 43 paper diterima | 908 |
| Chunk diekstrak | 10.407 |
| Chunk ilmiah unik terindeks C3 | 3.210 |
| Chunk dikarantina | 7.197 |
| Duplikat chunk dalam pilot | 0 |
| Overlap hash chunk dengan indeks ilmiah lama | 0 |
| Ukuran teks ilmiah unik UTF-8 | 1.641.306 byte |
| Manual manufacturer pada salinan terisolasi | 49 chunk |
| Total indeks terisolasi, tanpa korpus ilmiah lama | 3.259 chunk |

Penahanan paper: **5 tahun publikasi belum terkonfirmasi** dan **2 nama penulis belum cocok**. Empat front matter PDF tidak menampilkan tahun empat digit; satu menampilkan 2022 sementara metadata menyebut 2026. Dua kasus penulis melibatkan nama lengkap versus inisial dan encoding aksen yang rusak. Informasi ini perlu resolusi bibliografi manual, bukan pelonggaran gate. Ke-7 paper tidak dilanjutkan ke chunking; kolom chunk kosong berarti belum dibentuk.

Seluruh 50 kandidat selesai diklasifikasikan, dengan coverage penerimaan 43/50. Exit 1 preprocessing menandai 7 penahanan tersebut; hasil ini tidak dinyatakan sebagai 50 paper berhasil diindeks.

| Cakupan yang dipilih | Kandidat | Diterima | Ditahan | Chunk terindeks |
|---|---:|---:|---:|---:|
| Core hydraulics | 1 | 0 | 1 | 0 |
| Supporting maintenance methods | 23 | 18 | 5 | 1.558 |
| Supporting AI/RAG/governance/procurement | 26 | 25 | 1 | 1.652 |

Dengan demikian pilot ini belum memberi cakupan core hydraulics baru yang lolos. Hasil keseluruhan tidak boleh dipresentasikan sebagai 43 paper hidraulik.

Alasan karantina konten tumpang tindih: fragmen/kualitas teks 5.869; matematika 3.922; baris numerik 1.710; tabel/gambar/persamaan 789. Jumlah chunk unik yang ditahan tetap 7.197. Prosa valid dari paper yang sama tetap diterima. Pypdf mengeluarkan warning malformed object/hex/font; pencocokan provenance memakai teks ekstraksi halaman, bukan sertifikasi tampilan visual atau kebenaran ilmiah.

## Verifikasi

- Hash seluruh 50 PDF baru diperiksa sebelum dan sesudah pemrosesan; kedua sumber metadata serta field 50 record dipertautkan melalui hash file dan nomor baris.
- Reviewer existing memvalidasi ulang metadata, hash artefak dan seluruh span 10.407 chunk terhadap halaman PDF baru. Review lengkap serta rekonsiliasi `10.407 = 3.210 + 7.197` tersimpan.
- RagService/TypeScript-C3 existing menjalankan retrieval aktual, technical abstention tanpa manual asset-specific, unsupported-query abstention, dan rebuild idempotent. Hash manual manufacturer asli serta staging tetap sama. History adapter kosong tidak membuka koneksi database.
- Dua bukti ilmiah hasil retrieval aktual lolos validasi exact quote, SHA-256/page citation dan referensi kasus; referensi lintas kasus ditolak. Tidak ada LLM/provider call.
- Source pipeline identik dengan baseline. **55 tes baseline tidak diulang**, begitu pula backend build karena source tidak berubah. Verifikasi saat ini adalah pemeriksaan data/provenance dan jalur C3 aktual di atas, bukan klaim 55 tes baru.

Tidak ada frontend, dependency baru, produksi, database migration, benchmark A/B/C/D, deployment, raw PDF dalam commit, atau push. Korpus lama tetap terpisah dan tidak digabungkan ke indeks pilot.

## Artefak dan reproduksi

- [Selection/overlap](../../output/scientific-new50/selection-and-overlap.json), [50 input manifest](../../output/scientific-new50/pilot-manifest.csv), dan [metadata terpilih dengan nomor baris sumber](../../output/scientific-new50/supplied-metadata-selected.jsonl).
- [Results manifest](../../output/scientific-new50/results-manifest.csv), [43 paper diterima](../../output/scientific-new50/accepted-papers.csv), [7 paper ditahan](../../output/scientific-new50/held-papers.csv), dan [coverage](../../output/scientific-new50/coverage.csv).
- [Ringkasan pilot](../../output/scientific-new50/pilot-summary.json), [layout/provenance review](../../output/scientific-new50/review/review.json), [manifest indeks](../../output/scientific-new50/review/indexed-corpus.json), [C3 actual results](../../output/scientific-new50/review/integration-results.json), dan [citation checks](../../output/scientific-new50/review/citation-checks.json).

```powershell
python backend/scripts/preprocess-scientific-papers.py --audit output/scientific-new50/pilot-manifest.csv --corpus C:/ManualMechanic-Datasets/pdf --out-dir output/scientific-new50/staging --all-candidates --offline --local-research
python backend/scripts/review-scientific-pilot.py --source output/scientific-new50/staging --corpus C:/ManualMechanic-Datasets/pdf --out-dir output/scientific-new50/review --local-research
node backend/scripts/run-scientific-rag-pilot.mjs --source=output/scientific-new50/staging --review=output/scientific-new50/review/review.json --out-dir=output/scientific-new50/review --local-research=true
```

Pilot berhenti pada 50 kandidat. Tidak ada klaim kesiapan korpus 5.000 paper; 7 bibliografi dan konten karantina tetap memerlukan review.
