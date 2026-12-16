# ManualMechanic RAG TypeScript Baseline Report (BASELINE)

- **Run ID:** `2026-12-15T15-10-20-733Z-7fba5f5`
- **Timestamp:** 2026-12-15T15:10:20.734Z
- **Git Commit:** `7fba5f5` (branch `farras`, dirty: true)
- **Hardware:** 13th Gen Intel(R) Core(TM) i7-13650HX (20 vCPU), RAM 23.73 GB
- **Runtime:** Node v24.12.0 (win32 10.0.26300 x64), build mode `production-compiled (backend/dist)`

## Ringkasan Perbandingan Antarukuran Corpus

| Skenario | Chunks | Cold Build (ms) | Rebuild Mean (ms) | Search Mean (ms) | Search p50 (ms) | Search p95 (ms) | Search p99 (ms) | QPS | Peak RSS | CPU ms/query |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| actual | 32 | 6.5021 | 4.8384 | 0.0217 | 0.0139 | 0.0596 | 0.1266 | 39853.34 | 72.63 MB | 0 |
| synthetic_100 | 100 | 8.9319 | 9.0402 | 0.0531 | 0.0401 | 0.1401 | 0.367 | 18080.57 | 80.75 MB | 0 |
| synthetic_1000 | 1000 | 64.7099 | 65.892 | 0.3718 | 0.3421 | 0.9938 | 1.1896 | 2664.27 | 155.41 MB | 0.32 |
| synthetic_5000 | 5000 | 317.6933 | 352.2649 | 2.5634 | 2.7791 | 4.9321 | 6.7992 | 389.43 | 349.91 MB | 2.5 |
| synthetic_10000 | 10000 | 666.2211 | 695.5985 | 6.4695 | 6.7873 | 12.0868 | 15.9551 | 154.4 | 494.88 MB | 6.87 |
| synthetic_50000 | 50000 | 3396.3365 | 3202.3341 | 33.4297 | 35.983 | 58.0672 | 82.5039 | 29.9 | 1515.28 MB | 34.375 |
| synthetic_100000 | 100000 | 6660.9828 | 6353.6766 | 72.0187 | 76.3121 | 127.4453 | 186.8648 | 13.88 | 2653.50 MB | 78.9 |

## Breakdown Tahapan (Mean ms per Query)

| Skenario | Tokenize (ms) | Query Vec (ms) | Filter (ms) | Cosine (ms) | Rank (ms) | Citation (ms) | TF-IDF Compute Only (ms) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| actual | 0.0014 | 0.0065 | 0.0037 | 0.0267 | 0.0028 | 0.0058 | 1.2978 |
| synthetic_100 | 0.0014 | 0.0063 | 0.0065 | 0.1212 | 0.0058 | 0.0025 | 4.2919 |
| synthetic_1000 | 0.0013 | 0.0084 | 0.019 | 0.4764 | 0.0642 | 0.0043 | 42.021 |
| synthetic_5000 | 0.0013 | 0.0117 | 0.0801 | 2.7289 | 0.3395 | 0.0078 | 148.1383 |
| synthetic_10000 | 0.0014 | 0.0122 | 0.1459 | 5.0623 | 0.649 | 0.0086 | 264.046 |
| synthetic_50000 | 0.0018 | 0.0282 | 1.2645 | 34.149 | 6.3495 | 0.0263 | 1519.6092 |
| synthetic_100000 | 0.0018 | 0.0195 | 2.3361 | 55.5468 | 10.0286 | 0.0173 | 2941.3226 |

## Keterbatasan Pengujian

- Maintenance history pada corpus aktual menggunakan fixture terkontrol (benchmarks/fixtures/history-fixture.json), tidak mengakses database production Supabase.
- Synthetic corpus dibuat deterministik (seed=20261215) untuk menguji skalabilitas TF-IDF; distribusi istilah merupakan simulasi domain hidrolik.
