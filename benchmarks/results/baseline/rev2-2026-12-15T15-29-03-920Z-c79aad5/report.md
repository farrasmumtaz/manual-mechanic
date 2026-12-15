# ManualMechanic RAG TypeScript Baseline Report (BASELINE - rev2)

- **Run ID:** `rev2-2026-12-15T15-29-03-920Z-c79aad5`
- **Experiment Group:** Group A (`typescript_existing_algorithm`)
- **Timestamp:** 2026-12-15T15:29:03.921Z
- **HEAD Commit:** `c79aad57899e586c7d68a435159aaed97aa8e319` (branch `farras`, dirty: true)
- **RAG Source Commit:** `c79aad57899e586c7d68a435159aaed97aa8e319`
- **Benchmark Harness Commit:** `c79aad57899e586c7d68a435159aaed97aa8e319`
- **Hardware:** 13th Gen Intel(R) Core(TM) i7-13650HX (20 vCPU), RAM 23.73 GB
- **Runtime:** Node v24.12.0 (win32 10.0.26300 x64), build mode `production-compiled (backend/dist)`

## Ringkasan Perbandingan Antarukuran Corpus

| Skenario | Klasifikasi | Chunks | Samples | Cold Build (ms) | Rebuild Mean (ms) | Mean (ms) | p50 (ms) | p95 (ms) | p99 (ms) | QPS | Search Peak RSS | CPU ms/query |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| actual | actual_manuals_plus_controlled_history_fixture | 33 | 1500 | 22.5687 | 20.5964 | 0.061 | 0.0415 | 0.1712 | 0.3807 | 14646.82 | 76.48 MB | 0.1247 |
| synthetic_100 | deterministic_synthetic_corpus | 100 | 1050 | 43.2816 | 46.3315 | 0.1806 | 0.119 | 0.5647 | 1.0601 | 5262.74 | 77.63 MB | 0.2371 |
| synthetic_1000 | deterministic_synthetic_corpus | 1000 | 450 | 283.0036 | 270.8556 | 1.7434 | 1.3378 | 5.3618 | 7.052 | 566.87 | 134.51 MB | 1.7356 |
| synthetic_5000 | deterministic_synthetic_corpus | 5000 | 300 | 1410.2556 | 1255.9836 | 12.7835 | 10.1851 | 33.5802 | 45.5598 | 78.04 | 238.82 MB | 10.9867 |
| synthetic_10000 | deterministic_synthetic_corpus | 10000 | 210 | 2835.618 | 2717.3727 | 25.1284 | 21.0946 | 61.3767 | 91.904 | 39.75 | 359.65 MB | 22.3238 |
| synthetic_50000 | deterministic_synthetic_corpus | 50000 | 120 | 14229.2896 | 14782.1268 | 103.7372 | 95.753 | 251.0927 | 333.9026 | 9.64 | 753.02 MB | 97.525 |
| synthetic_100000 | deterministic_synthetic_corpus | 100000 | 120 | 26608.6164 | 17744.2922 | 206.0435 | 201.1019 | 476.1852 | 697.8394 | 4.85 | 1586.30 MB | 212.1083 |

## Pemisahan Memori & Verifikasi OS Peak RSS

| Skenario | Initial RSS | Corpus Delta RSS | Index Delta RSS | Steady-State RSS | Search Peak RSS | Rebuild Peak RSS | OS PeakWorkingSet64 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| actual | 67.50 MB | 0.00 MB | 0.14 MB | 71.65 MB | 76.48 MB | 76.81 MB | 79.46 MB |
| synthetic_100 | 77.74 MB | 0.01 MB | -0.42 MB | 77.63 MB | 77.63 MB | 78.50 MB | 90.79 MB |
| synthetic_1000 | 91.15 MB | 2.09 MB | 12.00 MB | 134.29 MB | 134.51 MB | 146.02 MB | 213.43 MB |
| synthetic_5000 | 217.91 MB | 0.14 MB | 19.46 MB | 238.66 MB | 238.82 MB | 323.87 MB | 361.54 MB |
| synthetic_10000 | 358.89 MB | -0.28 MB | 1.71 MB | 359.55 MB | 359.65 MB | 507.20 MB | 580.35 MB |
| synthetic_50000 | 575.17 MB | 1.63 MB | 165.67 MB | 744.08 MB | 753.02 MB | 1537.62 MB | 1575.52 MB |
| synthetic_100000 | 1570.84 MB | 5.05 MB | 5.22 MB | 1586.30 MB | 1586.30 MB | 2519.77 MB | 2830.26 MB |

## Event Loop Contention & Timer Drift (Async Interleaved Probe)

| Skenario | EL Delay p50 (ms) | EL Delay p95 (ms) | EL Delay p99 (ms) | EL Delay Max (ms) | ELU | Timer Drift p95 (ms) | GC Count |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| actual | 9.929 | 22.659 | 22.659 | 22.659 | 0.424 | 3.139 | 0 |
| synthetic_100 | 11.084 | 15.655 | 15.655 | 15.655 | 0.6883 | 5.6512 | 0 |
| synthetic_1000 | 20.136 | 34.636 | 37.454 | 37.454 | 0.9659 | 27.4548 | 0 |
| synthetic_5000 | 16.531 | 30.032 | 31.506 | 31.506 | 0.8824 | 21.4949 | 0 |
| synthetic_10000 | 31.982 | 55.083 | 82.969 | 82.969 | 0.9613 | 72.9345 | 0 |
| synthetic_50000 | 127.533 | 265.552 | 380.109 | 380.109 | 0.9898 | 290.6497 | 0 |
| synthetic_100000 | 217.58 | 546.832 | 796.918 | 796.918 | 0.9948 | 588.117 | 0 |

## Breakdown Tahapan (Mean ms per Query)

| Skenario | Tokenize (ms) | Query Vec (ms) | Filter (ms) | Cosine (ms) | Rank (ms) | Citation (ms) | TF-IDF Compute Only (ms) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| actual | 0.0044 | 0.0227 | 0.0083 | 0.1306 | 0.0091 | 0.0216 | 4.6057 |
| synthetic_100 | 0.0045 | 0.0479 | 0.0278 | 0.3451 | 0.035 | 0.0222 | 23.3556 |
| synthetic_1000 | 0.0039 | 0.0338 | 0.1173 | 1.8424 | 0.4056 | 0.0212 | 219.6224 |
| synthetic_5000 | 0.0039 | 0.0311 | 0.3031 | 7.2432 | 1.0711 | 0.0246 | 643.9055 |
| synthetic_10000 | 0.0037 | 0.0396 | 0.614 | 16.6214 | 2.8617 | 0.0352 | 1192.0434 |
| synthetic_50000 | 0.0096 | 0.0482 | 3.8174 | 101.567 | 18.8449 | 0.041 | 6209.9611 |
| synthetic_100000 | 0.0057 | 0.0464 | 8.7325 | 205.9361 | 46.4237 | 0.0409 | 12660.8988 |

## Verifikasi Overhead Instrumentasi (A/B pada synthetic_1000)

- **Queries per pass:** 300
- **Uninstrumented wall:** 501.292 ms
- **Instrumented wall:** 468.472 ms
- **Overhead:** -32.82 ms (-6.55%) — **moderate (> 5%)**

## Keterbatasan Pengujian

- Corpus aktual menggunakan manual lokal (backend/knowledge) + fixture maintenance history terkontrol (benchmarks/fixtures/history-fixture.json); tidak mengakses database production Supabase.
- Synthetic corpus dibuat deterministik (seed=20261215) untuk menguji skalabilitas TF-IDF; distribusi istilah merupakan simulasi domain hidrolik.
- Pada Windows, process.cpuUsage() menggunakan GetProcessTimes dengan resolusi tick ~15.625 ms sehingga workload total <15 ms dapat terbaca 0 ms.
- process.resourceUsage().maxRSS dan Windows PeakWorkingSet64 merupakan high-water mark sepanjang umur proses Node, sedangkan search_peak_rss_bytes mengukur peak per fase skenario.
