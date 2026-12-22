# Phase W.7 - Local research corpus acceptance

Baseline `5102b75`. Satu batch offline memeriksa seluruh **99 kandidat unik**; dua salinan duplikat audit dikecualikan. Hasil dipakai dalam staging dan indeks demo lokal, tanpa aktivasi produksi.

## Kebijakan dan implementasi

Pipeline existing menerima `--all-candidates --offline --local-research`; reviewer menerima `--local-research`, dan loader C3 menerima `localResearch: true`. Lisensi, DOI, registrasi Crossref/OpenAlex, serta kelengkapan publisher/venue tidak menjadi acceptance gate. Lisensi disimpan hanya sebagai observasi yang tidak diverifikasi. Rights status lokal adalah `local_research_unverified`, bukan klaim izin reuse terverifikasi.

Judul, penulis, dan tahun publikasi wajib cocok dengan front matter PDF; domain mengikuti audit relevansi existing. Tahun yang hanya berasal dari ID arXiv tidak dinyatakan sebagai tahun publikasi terkonfirmasi. Penolakan bibliografi ini menunjukkan keterbatasan metadata audit/pencocokan lokal, bukan klaim bahwa publikasinya tidak valid.

Preprocessing, validator/export contract, reviewer, RagService dan TypeScript-C3 existing digunakan kembali. Tidak ada index atau ingestion path alternatif. Mode lisensi lama dan generic production ingestion tetap default; kebijakan lokal harus dipilih eksplisit. Tanpa DOI, identitas sumber menggunakan SHA-256 dan halaman, bukan DOI rekaan. Tes sintetis membuktikan jalur tersebut; seluruh 60 paper aktual yang lolos kebetulan mempunyai DOI.

Baris layout berisiko diisolasi saat chunking. Reviewer menahan chunk terdampak, sehingga prosa valid dari halaman/paper sama tetap diterima. Teks badan sumber digunakan langsung, bukan ringkasan LLM; pembersihan front matter, references/trailing matter, header berulang dan extraction noise tetap berlaku. Deduplikasi hash dokumen dan teks chunk, hash artefak, page/offset provenance, exact-quote scientific validation serta referensi terikat kasus dipertahankan. Bukti ilmiah tetap general dan tidak mengesahkan applicability aset atau menggantikan human approval.

## Hasil aktual

| Ukuran | Jumlah |
|---|---:|
| Kandidat unik diperiksa | 99 |
| Paper diterima dan memiliki prosa terindeks | 60 |
| Paper ditolak karena metadata inti | 39 |
| Chunk diekstrak dari paper lolos | 17.713 |
| Chunk lolos kualitas sebelum dedup | 6.345 |
| Chunk unik diterima dan terindeks C3 | 6.107 |
| Chunk dikarantina | 11.368 |
| Duplikat chunk dilewati | 238 |
| Ukuran teks ilmiah unik UTF-8 | 3.550.209 byte |
| Chunk manual original | 49 |
| Total indeks terisolasi | 6.156 |

Penolakan paper: **21 tahun publikasi belum terkonfirmasi, 14 penulis belum cocok, 4 judul belum cocok**. Tidak ada penolakan karena lisensi, DOI atau registrasi. Ke-39 paper diperiksa dari PDF, tetapi tidak dilanjutkan ke pembentukan chunk karena metadata inti belum lolos; kolom chunk kosong berarti belum dibentuk, bukan nol konten.

Alasan karantina konten berikut tumpang tindih; jumlah chunk unik dikarantina tetap 11.368:

| Alasan | Chunk terpengaruh |
|---|---:|
| Kualitas rendah atau teks fragmentaris | 8.178 |
| Layout matematis belum diverifikasi | 3.662 |
| Tabel/gambar/persamaan belum diverifikasi visual | 3.112 |
| Layout baris numerik belum diverifikasi | 2.674 |

## Cakupan topik

| Topik | Kandidat | Paper diterima | Ditolak | Chunk unik diterima |
|---|---:|---:|---:|---:|
| Hydraulic fault diagnosis | 15 | 15 | 0 | 1.545 |
| Sensors and condition monitoring | 10 | 5 | 5 | 362 |
| Component degradation and physical failure | 10 | 9 | 1 | 898 |
| ML predictive maintenance | 10 | 4 | 6 | 286 |
| Explainable AI | 10 | 5 | 5 | 646 |
| Multi-agent and agentic AI | 10 | 6 | 4 | 728 |
| RAG | 9 | 5 | 4 | 406 |
| Case-based reasoning | 5 | 2 | 3 | 154 |
| RL maintenance/scheduling | 10 | 4 | 6 | 609 |
| Procurement/supply chain | 5 | 3 | 2 | 281 |
| Human-AI collaboration/governance | 5 | 2 | 3 | 192 |
| **Total** | **99** | **60** | **39** | **6.107** |

## Verifikasi dan batas

**55 tes unik lulus:** 20 Python preprocessing, 6 Python layout, 29 Jest RAG/agent. Eksekusi subset ulang tidak dihitung dua kali. Build backend PASS. Invocation Jest awal tanpa flag VM gagal memuat ESM Nest dan tidak menjalankan tes; invocation memakai flag proyek `--experimental-vm-modules` lulus.

Actual `run-scientific-rag-pilot.mjs` menggunakan RagService/TypeScript-C3 dengan salinan manual sementara dan history kosong tanpa koneksi database. Research retrieval berhasil; keputusan teknis tanpa manual asset-specific tetap abstain, query tanpa dukungan tetap abstain, rebuild idempotent, dan hash manual/staging tidak berubah. Seluruh 99 hash PDF diperiksa ulang. Span seluruh 17.713 chunk diperiksa terhadap teks halaman sebelum C3. Loader memeriksa integritas artefak/review dan mengecualikan konten karantina. Tidak ada provider/registry request, frontend, dependency baru, production ingestion, deployment, PDF mentah di commit, atau benchmark.

Review manual tersisa: metadata inti 39 paper dan layout/kualitas 11.368 chunk. Pemeriksaan heuristik dan pencocokan teks/provenance tidak menyertifikasi kebenaran ilmiah atau rekonstruksi visual tabel/persamaan. Review lisensi/DOI/registrasi tidak diperlukan sebagai acceptance gate kebijakan lokal ini.

## Artefak dan penggunaan ulang

- [Manifest 99 kandidat](../../output/scientific-local-research/manifest.csv)
- [Paper diterima](../../output/scientific-local-research/accepted-papers.csv) dan [paper ditolak beserta alasan](../../output/scientific-local-research/rejected-papers.csv)
- [Cakupan topik](../../output/scientific-local-research/topic-coverage.csv) dan [ringkasan mesin](../../output/scientific-local-research/corpus-summary.json)
- [Review chunk](../../output/scientific-local-research-review/review.json), [manifest indeks](../../output/scientific-local-research-review/indexed-corpus.json), dan [hasil C3 aktual](../../output/scientific-local-research-review/integration-results.json)

Artefak historis W.2-W.6 tidak ditimpa. Indeks C3 dibangun di memori dari staging yang direview; artefak menyimpan teks dan lokasi untuk rebuild, tanpa indeks/database produksi baru.

```powershell
python backend/scripts/preprocess-scientific-papers.py --audit docs/ai-architecture/scientific-corpus-audit/ingestion-manifest.csv --corpus C:/Papers --out-dir output/scientific-local-research --all-candidates --offline --local-research
python backend/scripts/review-scientific-pilot.py --source output/scientific-local-research --corpus C:/Papers --out-dir output/scientific-local-research-review --local-research
node backend/scripts/run-scientific-rag-pilot.mjs --source=output/scientific-local-research --review=output/scientific-local-research-review/review.json --out-dir=output/scientific-local-research-review --local-research=true
```

CLI preprocessing exit 1 menunjukkan kandidat ditahan dan tercatat, bukan batch belum selesai. Replay melewati artefak identik dan menolak perubahan hash atau konflik identitas/policy. Setelah batch, penanganan replay DOI placeholder dan guard nama yang kosong setelah normalisasi diperketat serta dites; reviewer memvalidasi ulang metadata dokumen yang diterima.
