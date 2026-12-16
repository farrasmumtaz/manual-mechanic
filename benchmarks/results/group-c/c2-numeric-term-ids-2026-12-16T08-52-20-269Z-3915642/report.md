# Group C Phase C2 — Incremental Benchmark (Group C1 vs Group C2 Numeric Term IDs)

- Run ID: `c2-numeric-term-ids-2026-12-16T08-52-20-269Z-3915642`
- Commit: `3915642` (branch `farras`)
- Node.js: v24.12.0 (win32 x64)

| Dataset | Chunks | Hash | C1 Mean (ms) | C2 Mean (ms) | Speedup | C1 Engine (ms) | C2 Engine (ms) | Eng Speedup | C1→C2 RSS (MB) | C1→C2 Build (ms) | Parity |
|---|---:|---|---:|---:|---:|---:|---:|---:|---|---|---|
| actual | 33 | MATCH | 0.0193 | 0.0138 | 1.4x | 0.0156 | 0.0116 | 1.34x | 75.35→69.42 | 6.6569→5.7519 | PASS |
| synthetic_100 | 100 | MATCH | 0.0503 | 0.0371 | 1.36x | 0.033 | 0.0263 | 1.25x | 78.7→76.14 | 12.1629→10.0478 | PASS |
| synthetic_1000 | 1000 | MATCH | 0.3084 | 0.22 | 1.4x | 0.3245 | 0.1953 | 1.66x | 106.04→102.3 | 83.114→69.8994 | PASS |
| synthetic_5000 | 5000 | MATCH | 2.0186 | 1.1967 | 1.69x | 1.9961 | 1.1644 | 1.71x | 250.37→235.18 | 366.4565→316.1681 | PASS |
| synthetic_10000 | 10000 | MATCH | 4.5915 | 2.7522 | 1.67x | 4.5056 | 2.5063 | 1.8x | 334.24→304.09 | 719.6725→625.2092 | PASS |
| synthetic_50000 | 50000 | MATCH | 24.586 | 18.4943 | 1.33x | 23.3569 | 13.8899 | 1.68x | 844.71→637.92 | 3624.324→3094.2018 | PASS |
| synthetic_100000 | 100000 | MATCH | 54.3311 | 41.0789 | 1.32x | 50.1277 | 30.6607 | 1.63x | 1625.05→1149.36 | 6988.1647→6154.6171 | PASS |
