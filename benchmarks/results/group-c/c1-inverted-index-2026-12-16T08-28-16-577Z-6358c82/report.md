# Group C Phase C1 — Incremental Benchmark (Group A vs Group C1 Inverted Index)

- Run ID: `c1-inverted-index-2026-12-16T08-28-16-577Z-6358c82`
- Commit: `6358c82` (branch `farras`)
- Node.js: v24.12.0 (win32 x64)
- CPU: 13th Gen Intel(R) Core(TM) i7-13650HX (20 logical cores)

| Dataset | Chunks | Group A Mean (ms) | Group C1 Mean (ms) | Speedup | Lat Red | Group A Peak RSS (MB) | Group C1 Peak RSS (MB) | Build A -> C1 (ms) | Mean Candidates | Cand. Red | Parity |
|---|---:|---:|---:|---:|---:|---:|---:|---|---:|---:|---|
| actual | 5 | 0.0055 | 0.0056 | 0.98x | -1.82% | 67.53 | 67.18 | 0.875 -> 0.902 | 0.8 | 84% | PASS |
| synthetic_100 | 100 | 0.0482 | 0.0502 | 0.96x | -4.15% | 78.43 | 77.22 | 14.5423 -> 16.5963 | 41.77 | 58.23% | PASS |
| synthetic_1000 | 1000 | 0.3038 | 0.2963 | 1.03x | 2.47% | 143.89 | 147.25 | 69.9977 -> 79.798 | 353.77 | 64.62% | PASS |
| synthetic_5000 | 5000 | 2.256 | 2.1406 | 1.05x | 5.12% | 279.63 | 295.23 | 320.9597 -> 361.556 | 1723.43 | 65.53% | PASS |
| synthetic_10000 | 10000 | 4.9422 | 4.6733 | 1.06x | 5.44% | 383.04 | 400.79 | 609.3767 -> 677.342 | 3444.8 | 65.55% | PASS |
| synthetic_50000 | 50000 | 28.7826 | 25.8759 | 1.11x | 10.1% | 1127.62 | 1322.79 | 3241.2765 -> 3179.0375 | 17240.77 | 65.52% | PASS |
| synthetic_100000 | 100000 | 61.1261 | 59.6145 | 1.03x | 2.47% | 2192.08 | 2433.62 | 6124.475 -> 6362.2005 | 34452.73 | 65.55% | PASS |
