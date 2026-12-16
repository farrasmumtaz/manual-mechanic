# Final Current Knowledge Benchmark (Group A vs Group B vs Group C3)

- **Run ID:** `final-current-kb-2026-12-16T17-23-42-038Z-79c3a86`
- **Commit:** `79c3a86d859416f610b966440209ddcc5f5733b7` (branch `farras`)
- **Actual Corpus:** 54 chunks (SHA-256: `426e3bf51bb311a1d2e68d37f80ed48b0b8c2b99f8cf596f12132f6748e010f1`)
- **Hardware:** 13th Gen Intel(R) Core(TM) i7-13650HX (20 logical CPUs), Node v24.12.0, unknown

| Scenario | Chunks | A mean (ms) | B mean (ms) | C3 mean (ms) | C3 Speedup vs A | A RSS (MiB) | B RSS (MiB) | C3 RSS (MiB) | Parity A=B / A=C3 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| actual | 54 | 0.1217 | 0.0916 | 0.0787 | 1.55x | 89.59 | 82.73 | 86.43 | PASS |
| synthetic_100 | 100 | 0.2875 | 0.1937 | 0.1544 | 1.86x | 91.67 | 85.86 | 90.62 | PASS |
| synthetic_1000 | 1000 | 2.1045 | 1.6669 | 1.1005 | 1.91x | 116.05 | 109.56 | 116.78 | PASS |
| synthetic_5000 | 5000 | 12.3199 | 7.6283 | 5.1531 | 2.39x | 251.17 | 200.41 | 174.52 | PASS |
| synthetic_10000 | 10000 | 9.5803 | 4.3392 | 2.8851 | 3.32x | 346.02 | 338.62 | 278.57 | PASS |
| synthetic_50000 | 50000 | 26.1885 | 26.8691 | 18.2404 | 1.44x | 801.93 | 1199.41 | 635.47 | PASS |
| synthetic_100000 | 100000 | 54.1304 | 55.5816 | 40.6834 | 1.33x | 1490.01 | 2133.96 | 958.52 | PASS |

I2 40-query parity: A=B (true), A=C3 (true).