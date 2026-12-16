# ManualMechanic RAG Performance Benchmarks

Direktori ini berisi skrip, fixture deterministik, dan hasil baseline performa implementasi RAG TypeScript sebelum semi-refactoring menggunakan Rust + NAPI-RS.

## Prasyarat & Working Directory

- **Node.js:** v22+ / v24 (menggunakan modul `node:perf_hooks`, `node:crypto`, dan compiled output `backend/dist`).
- **Build Backend:** Jalankan `npm run build` di `c:\manual-mechanic\backend` terlebih dahulu sebelum menjalankan benchmark.
- **Working Directory:** Jalankan perintah npm dari `c:\manual-mechanic\backend`.

## Perintah Benchmark

```bash
# Quick benchmark (actual + 100 + 1.000 chunks, cocok untuk cek rutin dev)
npm run benchmark:rag:quick

# Full benchmark (actual + 100 + 1.000 + 5.000 + 10.000 + 50.000 + 100.000 chunks)
npm run benchmark:rag:full

# Simpan hasil resmi baseline TypeScript original ke benchmarks/results/baseline/
npm run benchmark:rag:baseline
```

## Struktur Output (Rev2 — Schema v2.0.0)

Setiap run menghasilkan folder unik `<revision>-<timestamp>-<commit-sha>` tanpa menimpa baseline v1 (`2026-12-15T15-10-20-733Z-7fba5f5/`), berisi:
- `environment.json`: detail hardware, OS, Node.js, `source_commit_sha`, `benchmark_harness_commit_sha`, `head_commit_sha`, `working_tree_status`, serta hash fixture.
- `corpus.json`: statistik corpus dengan klasifikasi eksplisit (`actual_manuals_plus_controlled_history_fixture` vs `deterministic_synthetic_corpus`, bukan `production_corpus`).
- `metrics.json`: metrik latency (`min`, `max`, `mean`, `p50`, `p95`, `p99`, `stddev`), throughput, pemisahan memori per fase (`initial`, `corpus_delta`, `index_delta`, `steady_state`, `search_peak`, `rebuild_peak`) beserta verifikasi OS (`PeakWorkingSet64` / `resourceUsage().maxRSS`), CPU, event loop contention (`setImmediate` + 10ms timer probe), GC, stage micro-benchmarks, dan verifikasi overhead instrumentasi (A/B).
- `raw-results.csv`: latency mentah tiap query per repetisi.
- `correctness.json`: snapshot hasil tokenisasi, skor, ranking, sitasi, dan filter (30 golden queries & 9 history records) untuk uji paritas Rust kelak.
- `report.md`: ringkasan tabel Markdown.

## Empat Kelompok Eksperimen

1. **Group A:** TypeScript existing dengan algoritma existing (`typescript_existing_algorithm`).
2. **Group B:** Rust + NAPI-RS dengan algoritma **setara** TypeScript existing (`rust_napi_equivalent_algorithm`).
3. **Group C:** TypeScript optimized (inverted index, compact vectors, partial sort).
4. **Group D:** Rust + NAPI-RS optimized setara Group C.

## Keterbatasan Diketahui

- **Resolusi CPU Time Windows:** `process.cpuUsage()` pada Windows memakai `GetProcessTimes` (~15.625 ms tick), sehingga workload total <15 ms bisa terbaca `0 ms`.
- **High-Water Mark OS:** `PeakWorkingSet64` dan `process.resourceUsage().maxRSS` bersifat kumulatif sepanjang umur proses Node; gunakan `search_peak_rss_bytes` untuk peak per skenario.

## Strategi Penyimpanan Artifact

- Fixture aman (`benchmarks/fixtures/`), skrip, `README.md`, dan hasil baseline (`benchmarks/results/baseline/`) disimpan ke Git.
- Hasil run ad-hoc (`quick` / `full`) dapat diarsipkan atau diabaikan sesuai kebutuhan agar ukuran repo tetap ringkas.
