# Comparative Benchmark: Group A (TypeScript Retest) vs Group B (Rust + NAPI-RS)

- **Run ID:** `group-a-vs-b-2026-12-15T18-31-18-541Z-11b62c4`
- **Commit:** `11b62c4677b5fb468c2584fa53b4430ba3aee79d` (branch `farras`, dirty: true)
- **Hardware:** 13th Gen Intel(R) Core(TM) i7-13650HX (20 vCPU), RAM 23.73 GB
- **Runtime:** Node v24.12.0, Native Binary Size: 559616 bytes, Native Init: 15.6213 ms

## Perbandingan Utama (TypeScript Retest vs Rust Group B)

| Skenario | Chunks | Samples | TS Mean (ms) | Rust Mean (ms) | Speedup | TS p95 (ms) | Rust p95 (ms) | TS QPS | Rust QPS | TS Build (ms) | Rust Build (ms) | TS Peak RSS | Rust Peak RSS | Parity |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| actual | 33 | 1800 | 0.0829 | 0.0833 | 1x (-0.48%) | 0.2303 | 0.1922 | 11441.43 | 11440.41 | 21.637 | 22.5215 | 68.97 MB | 68.20 MB | PASS |
| synthetic_100 | 100 | 1350 | 0.2109 | 0.1739 | 1.21x (17.54%) | 0.6405 | 0.4106 | 4614.97 | 5586.48 | 51.5783 | 40.419 | 76.45 MB | 70.40 MB | PASS |
| synthetic_1000 | 1000 | 900 | 1.7797 | 1.3581 | 1.31x (23.69%) | 4.9129 | 2.9874 | 558.11 | 730.37 | 311.1118 | 332.2202 | 102.68 MB | 96.63 MB | PASS |
| synthetic_5000 | 5000 | 540 | 5.5868 | 3.7582 | 1.49x (32.73%) | 23.5529 | 12.6517 | 178.68 | 265.58 | 728.1513 | 724.3585 | 269.03 MB | 189.55 MB | PASS |
| synthetic_10000 | 10000 | 360 | 4.9574 | 4.3235 | 1.15x (12.79%) | 10.6793 | 9.7786 | 201.48 | 231.06 | 671.7073 | 744.1461 | 333.40 MB | 320.98 MB | PASS |
| synthetic_50000 | 50000 | 180 | 26.6918 | 26.8344 | 0.99x (-0.53%) | 58.1939 | 54.9326 | 37.45 | 37.25 | 3273.7032 | 3794.2536 | 763.17 MB | 1171.09 MB | PASS |
| synthetic_100000 | 100000 | 120 | 54.6006 | 56.3096 | 0.97x (-3.13%) | 107.2931 | 113.7506 | 18.31 | 17.75 | 7636.1645 | 7579.8788 | 1465.00 MB | 2120.71 MB | PASS |

## Breakdown NAPI Overhead (Tier A / B / C)

| Skenario | Tier A: Full Adapter (ms) | Tier B: Direct NAPI (ms) | Tier C: Internal Rust (ms) | TS Eligibility+Citation (ms) | NAPI Boundary (ms) |
| --- | ---: | ---: | ---: | ---: | ---: |
| actual | 0.0884 | 0.0628 | 0.0295 | 0.0256 | 0.0333 |
| synthetic_1000 | 1.4116 | 1.2248 | 0.644 | 0.1868 | 0.5808 |
| synthetic_10000 | 4.895 | 4.1368 | 3.3067 | 0.7582 | 0.8301 |
