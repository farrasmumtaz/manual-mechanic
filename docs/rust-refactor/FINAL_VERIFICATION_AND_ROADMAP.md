# Final Verification & Revised Roadmap (Rust/RAG Performance Engineering)

Status: **performance engineering frozen** (branch `farras`). Next: **Phase G — Expanded Knowledge Base** (awaiting instruction).

## Decision

- Production tetap `RAG_ENGINE=typescript` (Group A). Rust (Group B) dan C3 **tidak** diaktifkan di production.
- Optimasi retrieval lanjutan dihentikan setelah C3 karena prioritas lomba/produk.
- C7 dan C8 digabung menjadi satu fase verifikasi final (dokumen ini).

## Verifikasi

- Correctness: `backend/test/rag-final-a-b-c3-parity.spec.ts` — output `RagService` Group A, B, dan C3 identik pada 30 golden query (33 chunk: 28 manual + 5 riwayat terverifikasi), eligibilitas per komponen, riwayat terverifikasi, dan demo isolation. Hasil lokal: 4 suite / 16 tes lulus (Group B dimuat dari native addon Windows lokal; test melewati Rust dengan peringatan bila addon tidak tersedia, mis. di CI tanpa binary).
- Benchmark: `benchmarks/results/comparison/final-a-vs-b-vs-c3-2026-12-16T10-18-06-251Z-31e6829/` (harness `comparative-worker.mjs`, korpus beku seed 20261215, hash korpus 4/4 MATCH terhadap `group-a-vs-b-2026-12-15T18-31-18-541Z-11b62c4`, query hash `553ed180a69ad31d252e78cc44f20743e5ca73d4b81b5287de52e92d41b1e8e3`). Proses independen, urutan engine dirotasi per run. Memori dalam MiB (bytes / 1048576).

| Skenario | Chunks | A mean (ms) | B mean (ms) | C3 mean (ms) | A CPU/q | B CPU/q | C3 CPU/q | A RSS | B RSS | C3 RSS | A build (ms) | B build (ms) | C3 build (ms) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| actual | 33 | 0.1145 | 0.0935 | 0.0783 | 0.1317 | 0.1050 | 0.1550 | 75.45 | 67.37 | 69.88 | 26.70 | 27.53 | 25.79 |
| 1k | 1000 | 1.7710 | 1.4922 | 1.0389 | 1.7733 | 1.4067 | 1.5600 | 102.04 | 95.48 | 101.60 | 328.81 | 361.31 | 291.49 |
| 10k | 10000 | 14.1883 | 4.6599 | 2.6513 | 13.0222 | 4.6889 | 2.7778 | 315.04 | 320.28 | 264.91 | 1726.22 | 738.30 | 586.26 |
| 100k | 100000 | 54.6073 | 57.0289 | 38.8309 | 54.4333 | 56.2500 | 39.0667 | 1478.31 | 2120.42 | 952.40 | 6414.18 | 7287.07 | 5863.14 |

Parity A=B dan A=C3: PASS pada keempat skenario.

## Keterbatasan

- Hanya 4 skenario; 100k hanya 1 run per engine; run 1k/10k memakai 2 run. Satu host.
- Latensi Group A pada 10k (14.19 ms) jauh lebih tinggi daripada pengukuran A sebelumnya (~4.8 ms pada run lain di mesin yang sama). **Penyebabnya tidak diketahui**; tidak ada bukti untuk mengklaim throttling atau penyebab lain. Perbandingan antar-engine di dalam satu run yang sama lebih dapat diandalkan daripada antar-run.
- Anomali C2/C3 pada benchmark C3 sebelumnya (mis. 100k, 5k) **tidak diinvestigasi** (C3.1 ditunda).
- CPU/query untuk query sangat singkat memiliki resolusi terbatas.
- Frontend Performance Lab belum menampilkan kolom C3; data `typescript_c3` dan `delta_c3_vs_a` hanya ada di `comparison.json`/`report.md` run final. Run default di Performance Lab tetap run historis A vs B.
- Eligibility filtering di `RagService` tidak dioptimalkan (lihat audit C1.1).

## Roadmap revisi

| Item | Status |
| --- | --- |
| A, B, C1, C2, C3 + verifikasi final | Selesai |
| **Phase G — Expanded Knowledge Base** | **Berikutnya** (menunggu instruksi) |
| C3.1 investigasi anomali benchmark | Deferred backlog |
| C4 precomputed document weights | Deferred backlog |
| C5 Top-K heap | Deferred backlog |
| C6 eligibility optimization | Deferred backlog |
| Group D (Rust optimized) | Deferred backlog |
| Group E | Deferred backlog |
| Group F | Deferred backlog |
| P5 | Deferred backlog |

Aturan: tidak ada optimasi baru, tidak ada perubahan benchmark historis, tidak ada dependency baru, tidak ada merge ke `main` tanpa persetujuan.
