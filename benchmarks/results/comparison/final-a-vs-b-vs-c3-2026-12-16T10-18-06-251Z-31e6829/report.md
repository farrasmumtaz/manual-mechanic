# Final Verification: Group A vs Group B vs Group C3

- **Run ID:** `final-a-vs-b-vs-c3-2026-12-16T10-18-06-251Z-31e6829`
- **Commit:** `31e682986606b3046d9e01d4ae5aca98cfca8f51` (branch `farras`, dirty: true)
- **Hardware:** 13th Gen Intel(R) Core(TM) i7-13650HX (20 vCPU), Node v24.12.0
- **Query hash:** `553ed180a69ad31d252e78cc44f20743e5ca73d4b81b5287de52e92d41b1e8e3`; corpus hash: MATCH untuk semua skenario
- **Memori:** MiB (bytes / 1048576)

| Skenario | Chunks | A mean | B mean | C3 mean | A p95 | B p95 | C3 p95 | A CPU/q | B CPU/q | C3 CPU/q | A RSS | B RSS | C3 RSS | A build | B build | C3 build | Parity A=B / A=C3 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| actual | 33 | 0.1145 | 0.0935 | 0.0783 | 0.3237 | 0.2153 | 0.2007 | 0.1317 | 0.105 | 0.155 | 75.45 | 67.37 | 69.88 | 26.6988 | 27.5345 | 25.7901 | PASS / PASS |
| synthetic_1000 | 1000 | 1.771 | 1.4922 | 1.0389 | 5.1404 | 3.3574 | 2.8264 | 1.7733 | 1.4067 | 1.56 | 102.04 | 95.48 | 101.60 | 328.8075 | 361.314 | 291.4913 | PASS / PASS |
| synthetic_10000 | 10000 | 14.1883 | 4.6599 | 2.6513 | 50.8317 | 10.6502 | 6.5078 | 13.0222 | 4.6889 | 2.7778 | 315.04 | 320.28 | 264.91 | 1726.2161 | 738.3022 | 586.2592 | PASS / PASS |
| synthetic_100000 | 100000 | 54.6073 | 57.0289 | 38.8309 | 107.6318 | 114.1963 | 90.37 | 54.4333 | 56.25 | 39.0667 | 1478.31 | 2120.42 | 952.40 | 6414.1758 | 7287.0742 | 5863.138 | PASS / PASS |
