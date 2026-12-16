# Investigasi Terkontrol Latency Baseline Rev1 vs Rev2 (1.000 & 5.000 Chunks)

- **Timestamp:** 2026-12-15T15:46:54.611Z
- **Runtime:** Node v24.12.0 on 13th Gen Intel(R) Core(TM) i7-13650HX

## 1. Perbandingan Raw CSV Historis (Rev1 vs Rev2)

| Skenario | Rev1 q01..q20 Mean (ms) | Rev2 q01..q20 Mean (ms) | Rev2 q21..q30 Mean (ms) | Rev2 All Mean (ms) |
| --- | ---: | ---: | ---: | ---: |
| synthetic_1000 | 0.3718 | 2.0913 | 1.0477 | 1.7434 |
| synthetic_5000 | 2.5634 | 15.1407 | 8.0691 | 12.7835 |

## 2. Eksperimen Terkontrol (3 Independent Runs)

| Faktor | synthetic_1000 Mean (ms) | synthetic_5000 Mean (ms) |
| --- | ---: | ---: |
| Query fixture q01..q20 (Rev1) | 0.358 | 2.5674 |
| Query fixture q01..q30 (Rev2) | 0.2931 | 2.1672 |
| Query baru q21..q30 saja | 0.171 | 1.3159 |
| Dengan instrumentasi Rev2 | 0.2891 | 2.1707 |
| Async-interleaved (setImmediate) | 0.2912 | 2.1556 |
| Warm-up 0 | 0.2862 | 2.208 |
| Warm-up 5 | 0.278 | 2.2299 |
| Child process tanpa --expose-gc | 0.3523 | 2.2794 |
| Child process dengan --expose-gc | 0.3416 | 2.4258 |

## 3. Kesimpulan & Protokol Comparative Benchmark

- Perlambatan Rev2 tidak berhasil direproduksi pada pengujian terkontrol. Kondisi host sementara merupakan kemungkinan penyebab, tetapi CPU throttling, background workload, dan penyebab spesifik lainnya belum terkonfirmasi.
- Untuk comparative benchmark final, gunakan corpus dan query hash yang sama, independent process runs, release build, serta urutan pengujian TypeScript dan Rust yang bergantian.

