# Phase C0 — Group A Profiling & 5k vs 10k Anomaly Investigation

- Generated: 2026-12-16T08:26:06.647Z
- Node.js: v24.12.0 (win32 x64)
- CPU: 13th Gen Intel(R) Core(TM) i7-13650HX

## 1. Per-Stage Profiling Breakdown (TypeScript Group A)

| Corpus | Chunks | Vocab | Build (ms) | Engine Mean (ms) | Service Mean (ms) | Tokenize (ms) | QueryVec (ms) | EligMask (ms) | LinearScan+Cosine (ms) | Sort+TopK (ms) | LinearScan Share |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| actual | 13 | 1770 | 1.459 | 0.004 | 0.0292 | 0.0013 | 0.0039 | 0.0009 | 0.0015 | 0.0003 | 18.99% |
| synthetic_1000 | 1034 | 6331 | 27.566 | 0.0326 | 0.3502 | 0.0012 | 0.0062 | 0.0643 | 0.0314 | 0.0034 | 29.48% |
| synthetic_5000 | 5170 | 12820 | 149.162 | 0.15 | 2.2646 | 0.0021 | 0.0079 | 0.3185 | 0.1573 | 0.0185 | 31.19% |
| synthetic_10000 | 10340 | 18201 | 271.335 | 0.344 | 4.8165 | 0.0024 | 0.0105 | 0.7221 | 0.4295 | 0.0386 | 35.7% |

## 2. Anomaly Investigation: 5,000 vs 10,000 Chunks (6 Alternating Runs)

| Run | Size | Engine Mean (ms) | Engine p95 (ms) | LinearScan (ms) | Service Mean (ms) | GC Count | GC Total (ms) |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | 5000 | 0.1487 | 0.7966 | 0.1767 | 2.2082 | 0 | 0 |
| 2 | 10000 | 0.3772 | 2.0011 | 0.4102 | 5.024 | 0 | 0 |
| 3 | 10000 | 0.4051 | 1.9413 | 0.5016 | 5.0461 | 0 | 0 |
| 4 | 5000 | 0.1796 | 0.8995 | 0.1555 | 2.2361 | 0 | 0 |
| 5 | 5000 | 0.1501 | 0.7636 | 0.161 | 2.1777 | 0 | 0 |
| 6 | 10000 | 0.3364 | 1.7732 | 0.4172 | 4.6848 | 0 | 0 |

- **Mean 5k Engine**: 0.1595 ms vs **Mean 10k Engine**: 0.3729 ms
- **Mean 5k RagService**: 2.2073 ms vs **Mean 10k RagService**: 4.9183 ms
- **Kesimpulan**: Anomali historis 5k > 10k TIDAK tereproduksi pada independent alternating runs; pada eksekusi terkontrol, latensi 10k (~2x corpus) skalanya linear lebih tinggi dari 5k, menunjukkan bahwa anomali historis kemungkinan disebabkan jitter JIT/GC sementara atau beban latar belakang host saat itu.
