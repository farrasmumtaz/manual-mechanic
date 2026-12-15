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

## Struktur Output

Setiap run menghasilkan folder unik `<timestamp>-<commit-sha>` berisi:
- `environment.json`: detail hardware, OS, Node.js, Git SHA, dan hash fixture.
- `corpus.json`: statistik corpus aktual dan sintetis (file, chunk, byte UTF-8, token, vocabulary).
- `metrics.json`: metrik latency, throughput, memory (termasuk peak RSS), CPU, event loop delay/utilization, GC, dan stage micro-benchmarks (siap dipakai untuk perbandingan Group A/B/C dan dashboard `/developer/performance` nanti).
- `raw-results.csv`: latency mentah tiap query per repetisi.
- `correctness.json`: snapshot hasil tokenisasi, skor, ranking, sitasi, dan filter untuk uji paritas Rust kelak.
- `report.md`: ringkasan tabel Markdown.

## Strategi Penyimpanan Artifact

- Fixture aman (`benchmarks/fixtures/`), skrip, `README.md`, dan hasil baseline (`benchmarks/results/baseline/`) disimpan ke Git.
- Hasil run ad-hoc (`quick` / `full`) dapat diarsipkan atau diabaikan sesuai kebutuhan agar ukuran repo tetap ringkas.
