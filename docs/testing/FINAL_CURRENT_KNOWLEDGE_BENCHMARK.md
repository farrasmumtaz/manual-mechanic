# Final Current Knowledge Benchmark (Group A vs Group B vs Group C3)

**Run ID:** `final-current-kb-2026-12-16T17-23-42-038Z-79c3a86`  
**Baseline Commit:** `79c3a86` (branch `farras`, feature freeze aktif)  
**Artefak:** [`benchmarks/results/comparison/final-current-kb-2026-12-16T17-23-42-038Z-79c3a86/`](../../benchmarks/results/comparison/final-current-kb-2026-12-16T17-23-42-038Z-79c3a86/report.md)  
**Environment:** 13th Gen Intel(R) Core(TM) i7-13650HX (20 logical CPUs), Windows, Node `v24.12.0`, `rustc 1.88.0 (6b00bc388 2025-06-23)`, `--expose-gc`, 3 round rotasi (`A→B→C3`, `B→C3→A`, `C3→A→B`).

---

## 1. Kondisi Awal vs Kondisi Terbaru

- **Corpus Historis (`545f941`):** 8 dokumen umum (28 chunks) + 5 verified history = **33 chunks**.
- **Corpus Terbaru (`79c3a86`):** 8 dokumen umum (28 chunks) + HAB `RE 50170-B` (8) + PGH `RE 10227-B` (7) + ABUKG `RE 50125` (6) + 5 verified history = **11 dokumen, 54 chunks** (SHA-256: `426e3bf51bb311a1d2e68d37f80ed48b0b8c2b99f8cf596f12132f6748e010f1`).
- **Synthetic Corpus:** Tetap menggunakan generator & seed historis (`20261215`) pada `100` s.d. `100.000` chunks.

---

## 2. Perbandingan Ketiga Engine (Group A vs B vs C3)

*(Latensi dalam `ms`, memori dalam `MiB = bytes / 1048576`. QPS adalah throughput retrieval terisolasi, bukan kapasitas HTTP production.)*

| Skenario | Chunks | Samples/Eng | A mean | B mean | C3 mean | A p95 | B p95 | C3 p95 | A RSS | B RSS | C3 RSS | A Build | B Build | C3 Build |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `actual` | 54 | 900 | 0.1217 | 0.0916 | **0.0787** | 0.3329 | 0.1993 | **0.1829** | 89.59 | **82.73** | 86.43 | 35.35 | 33.21 | **32.89** |
| `synthetic_100` | 100 | 900 | 0.2875 | 0.1937 | **0.1544** | 0.8330 | 0.4394 | **0.4322** | 91.67 | **85.86** | 90.62 | 50.13 | **36.35** | 46.86 |
| `synthetic_1000` | 1000 | 900 | 2.1045 | 1.6669 | **1.1005** | 5.9501 | 3.9635 | **3.1621** | 116.05 | **109.56** | 116.78 | **277.87** | 339.32 | 280.27 |
| `synthetic_5000` | 5000 | 450 | 12.3199 | 7.6283 | **5.1531** | 30.6272 | 17.1004 | **15.0608** | 251.17 | 200.41 | **174.52** | 1349.96 | 1592.48 | **1008.30** |
| `synthetic_10000` | 10000 | 450 | 9.5803 | 4.3392 | **2.8851** | 38.1714 | 10.0898 | **7.1938** | 346.02 | 338.62 | **278.57** | 1331.35 | 851.22 | **645.06** |
| `synthetic_50000` | 50000 | 180 | 26.1885 | 26.8691 | **18.2404** | 52.1096 | 55.3535 | **42.1229** | 801.93 | 1199.41 | **635.47** | 3353.91 | 3830.55 | **3167.84** |
| `synthetic_100000` | 100000 | 180 | 54.1304 | 55.5816 | **40.6834** | 109.7987 | 114.0433 | **94.8128** | 1490.01 | 2133.96 | **958.52** | 6878.67 | 7683.39 | **6170.20** |

### Persentase Perubahan terhadap Group A (`typescript`)

| Skenario | B Speedup | B Lat Red. | B RSS Red. | C3 Speedup | C3 Lat Red. | C3 QPS Imp. | C3 CPU Red. | C3 RSS Red. | C3 Build Red. |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `actual` (54) | 1.33x | +24.73% | +7.66% | **1.55x** | +35.33% | +46.94% | +11.98% | +3.53% | +6.97% |
| `synthetic_1000` | 1.26x | +20.79% | +5.59% | **1.91x** | +47.71% | +89.45% | +48.26% | -0.63% | -0.86% |
| `synthetic_10000` | 2.21x | +54.71% | +2.14% | **3.32x** | +69.89% | +231.61% | +70.25% | +19.49% | +51.55% |
| `synthetic_100000` | 0.97x | **-2.68%** | **-43.22%** | **1.33x** | +24.84% | +33.03% | +23.13% | **+35.67%** | +10.30% |

---

## 3. Perbandingan Historis (Berbeda Corpus & Metodologi)

| Eksperimen | Corpus Aktual | A mean (`actual`) | C3 mean (`actual`) | A mean (`100k`) | B mean (`100k`) | C3 mean (`100k`) | Catatan Metodologi |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| **Baseline Rev1 (`7fba5f5`)** | 33 chunks | ~0.07 ms | — | — | — | — | Single-engine TypeScript baseline awal |
| **Final Verification (`545f941`)** | 33 chunks | 0.08 ms | 0.06 ms | 54.02 ms | 55.90 ms | 41.08 ms | 2 rounds (`<=10k`), 1 round (`100k`) |
| **Final Current KB (`79c3a86`)** | **54 chunks** | **0.1217 ms** | **0.0787 ms** | **54.1304 ms** | **55.5816 ms** | **40.6834 ms** | 3 round rotasi penuh untuk seluruh 7 ukuran |

---

## 4. Correctness & I2 Quality Parity (40 Query)

- **Benchmark Query Parity:** **100% PASS** (`A = B = C3`) pada seluruh 7 ukuran corpus.
- **I2 40-Query Evaluation (`actual` 54 chunks):** **100% identik** pada Group A, Group B, dan Group C3:
  - `Recall@3`: **0.9677** (`30/31`) | `Precision@3`: **0.3441** | `MRR`: **0.9677**
  - `Applicability Compliance`: **1.0000** (`4/4`)
  - `No-Relevant Abstention`: **0.4000** (`2/5`)
  - `Citation Validity`: **1.0000** (`21/21`)

---

## 5. Keterbatasan & Rekomendasi Engine Default

- **Keterbatasan:** Skenario `50.000` dan `100.000` menggunakan `180` total sampel per engine (p99 kurang representatif dibanding `<=10.000` yang memakai `450–900` sampel). QPS merupakan throughput fungsi retrieval terisolasi, bukan kapasitas endpoint HTTP.
- **Rekomendasi Engine:**
  1. **Untuk Deployment Production & Skala Menengah-Besar (`typescript-c3`):** Group C3 unggul di seluruh metrik utama — `1.55x` lebih cepat pada corpus aktual (`0.0787 ms`), `3.32x` lebih cepat pada `10k` (`2.8851 ms`), `1.33x` lebih cepat pada `100k` (`40.6834 ms`), **35.67% lebih hemat RSS** pada `100k` (`958.52 MiB` vs `1490.01 MiB`), **100% parity** dengan Group A, dan **nol kompleksitas native binary / cross-compilation** di Docker maupun Vercel.
  2. **Group B (`rust`):** Tidak direkomendasikan sebagai default saat ini karena pada `50k–100k` masih menggunakan linear scan yang lebih lambat (`0.97x`) dan lebih boros memori (`2133.96 MiB`, `+43.22%` RSS) serta menambah kompleksitas distribusi `.node`.
  3. **Keputusan Default:** Sesuai batasan feature freeze, default production tetap **`RAG_ENGINE=typescript`** sampai Anda menyetujui perpindahan ke `typescript-c3` (jika diinginkan).
