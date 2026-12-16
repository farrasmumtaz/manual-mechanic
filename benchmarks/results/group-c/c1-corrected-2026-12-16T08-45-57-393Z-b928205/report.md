# Group C Phase C1.1 — Corrected Benchmark (Group A vs Group C1 Inverted Index)

- Run ID: `c1-corrected-2026-12-16T08-45-57-393Z-b928205`
- Commit: `b928205` (branch `farras`)
- Node.js: v24.12.0 (win32 x64)
- Harness: shared `benchmarks/scripts/comparative-worker.mjs`
- Reference Frozen Corpus: `group-a-vs-b-2026-12-15T18-31-18-541Z-11b62c4`

| Dataset | Chunks | Hash Match | A Mean (ms) | C1 Mean (ms) | Speedup | A Elig (ms) | A Engine (ms) | C1 Engine (ms) | Engine Speedup | Mean Cand. | Cand. Red | Parity |
|---|---:|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| actual | 33 | MATCH | 0.0204 | 0.0183 | 1.11x | 0.0135 | 0.0107 | 0.0126 | 0.85x | 9.33 | 71.73% | PASS |
| synthetic_100 | 100 | MATCH | 0.0505 | 0.0485 | 1.04x | 0.0455 | 0.0408 | 0.045 | 0.91x | 41.77 | 58.23% | PASS |
| synthetic_1000 | 1000 | MATCH | 0.3187 | 0.3101 | 1.03x | 0.2601 | 0.297 | 0.3032 | 0.98x | 353.77 | 64.62% | PASS |
| synthetic_5000 | 5000 | MATCH | 2.1017 | 1.9514 | 1.08x | 1.0291 | 2.2694 | 1.8378 | 1.23x | 1723.43 | 65.53% | PASS |
| synthetic_10000 | 10000 | MATCH | 4.8268 | 4.5663 | 1.06x | 2.0801 | 4.3718 | 4.4232 | 0.99x | 3444.8 | 65.55% | PASS |
| synthetic_50000 | 50000 | MATCH | 27.112 | 24.2922 | 1.12x | 11.0168 | 25.4578 | 23.5491 | 1.08x | 17240.77 | 65.52% | PASS |
| synthetic_100000 | 100000 | MATCH | 53.5665 | 52.4095 | 1.02x | 23.8002 | 51.4232 | 51.1622 | 1.01x | 34452.73 | 65.55% | PASS |
