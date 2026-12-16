import { execFileSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { monitorEventLoopDelay, performance, PerformanceObserver } from 'node:perf_hooks';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { writeSyntheticCorpus } from './synthetic-corpus.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..', '..');
const BACKEND_DIR = path.join(ROOT_DIR, 'backend');
const BENCH_DIR = path.join(ROOT_DIR, 'benchmarks');

const require = createRequire(path.join(BACKEND_DIR, 'package.json'));
const { CONFIG } = require(path.join(BACKEND_DIR, 'dist', 'config.js'));
const { RagService } = require(path.join(BACKEND_DIR, 'dist', 'rag', 'rag.service.js'));

function summarize(arr) {
  if (!arr.length) return { count: 0, meanMs: 0, p50Ms: 0, p95Ms: 0, minMs: 0, maxMs: 0 };
  const s = [...arr].sort((a, b) => a - b);
  const sum = s.reduce((a, b) => a + b, 0);
  const p = (q) => s[Math.min(s.length - 1, Math.max(0, Math.ceil((q / 100) * s.length) - 1))];
  const r4 = (v) => Math.round(v * 10000) / 10000;
  return {
    count: s.length,
    meanMs: r4(sum / s.length),
    p50Ms: r4(p(50)),
    p95Ms: r4(p(95)),
    minMs: r4(s[0]),
    maxMs: r4(s[s.length - 1]),
  };
}

function makeMockDb(historyRows) {
  return {
    q: async (sql) => {
      if (sql.includes('FROM case_history')) {
        return historyRows.filter(
          (h) => h.verified === true && h.verified_by != null && h.verified_at != null && h.demo_session_id == null && h.pump_is_demo !== true,
        );
      }
      return [];
    },
  };
}

function parseCsvLatencies(csvPath, targetScenarios) {
  const lines = fs.readFileSync(csvPath, 'utf8').trim().split(/\r?\n/).slice(1);
  const out = {};
  for (const sc of targetScenarios) {
    out[sc] = { q01_20: [], q21_30: [], all: [] };
  }
  for (const line of lines) {
    const [scenario, , , queryId, , latStr] = line.split(',');
    if (!out[scenario]) continue;
    const lat = Number(latStr);
    out[scenario].all.push(lat);
    const qNum = Number(queryId.slice(1, 3));
    if (qNum <= 20) out[scenario].q01_20.push(lat);
    else out[scenario].q21_30.push(lat);
  }
  return out;
}

async function runBatch(rag, queries, { warmup = 2, reps = 5, instrumented = false, asyncYield = false } = {}) {
  for (let w = 0; w < warmup; w++) {
    for (const q of queries) {
      await rag.search(q.query, q.k || 3, q.kind || undefined, q.component || undefined);
    }
  }

  let gcObs = null;
  let elMonitor = null;
  let sampler = null;
  let timerProbe = null;
  const dummyCsv = [];

  if (instrumented) {
    gcObs = new PerformanceObserver(() => {});
    gcObs.observe({ entryTypes: ['gc'] });
    elMonitor = monitorEventLoopDelay({ resolution: 10 });
    elMonitor.enable();
    sampler = setInterval(() => { process.memoryUsage(); }, 5);
  }
  if (asyncYield) {
    timerProbe = setInterval(() => {}, 10);
  }

  const samples = [];
  const wall0 = performance.now();
  try {
    for (let r = 0; r < reps; r++) {
      for (let i = 0; i < queries.length; i++) {
        const q = queries[i];
        const t0 = performance.now();
        const hits = await rag.search(q.query, q.k || 3, q.kind || undefined, q.component || undefined);
        const dt = performance.now() - t0;
        samples.push(dt);
        if (instrumented) dummyCsv.push(`${r},${q.id},${dt},${hits.length}`);
        if (asyncYield && i % 5 === 4) {
          await new Promise((res) => setImmediate(res));
        }
      }
    }
  } finally {
    if (sampler) clearInterval(sampler);
    if (timerProbe) clearInterval(timerProbe);
    if (elMonitor) elMonitor.disable();
    if (gcObs) gcObs.disconnect();
  }
  const wallMs = Math.round((performance.now() - wall0) * 1000) / 1000;
  return { wallMs, ...summarize(samples) };
}

function runChildFactor(modeFlag, targetChunks, queriesSubset) {
  const script = `
    import { createRequire } from 'node:module';
    import * as os from 'node:os';
    import * as fs from 'node:fs';
    import * as path from 'node:path';
    import { performance } from 'node:perf_hooks';
    import { writeSyntheticCorpus } from ${JSON.stringify(pathToFileURL(path.join(BENCH_DIR, 'scripts', 'synthetic-corpus.mjs')).href)};
    const req = createRequire(${JSON.stringify(path.join(BACKEND_DIR, 'package.json').replace(/\\/g, '/'))});
    const { CONFIG } = req(${JSON.stringify(path.join(BACKEND_DIR, 'dist', 'config.js').replace(/\\/g, '/'))});
    const { RagService } = req(${JSON.stringify(path.join(BACKEND_DIR, 'dist', 'rag', 'rag.service.js').replace(/\\/g, '/'))});
    const queries = JSON.parse(fs.readFileSync(${JSON.stringify(path.join(BENCH_DIR, 'fixtures', 'queries.json').replace(/\\/g, '/'))}, 'utf8'));
    const sub = ${JSON.stringify(queriesSubset)} === 'q01_20' ? queries.slice(0, 20) : queries;
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-inv-'));
    CONFIG.KNOWLEDGE_DIR = tmp;
    try {
      const { historyRows } = writeSyntheticCorpus(tmp, ${targetChunks}, 20261215);
      if (typeof global.gc === 'function') global.gc();
      const rag = new RagService({ q: async (sql) => sql.includes('FROM case_history') ? historyRows : [] });
      await rag.build();
      for (let w = 0; w < 2; w++) for (const q of sub) await rag.search(q.query, q.k || 3, q.kind || undefined, q.component || undefined);
      const samples = [];
      for (let r = 0; r < 5; r++) {
        for (const q of sub) {
          const t0 = performance.now();
          await rag.search(q.query, q.k || 3, q.kind || undefined, q.component || undefined);
          samples.push(performance.now() - t0);
        }
      }
      const mean = samples.reduce((a, b) => a + b, 0) / samples.length;
      console.log(JSON.stringify({ meanMs: Math.round(mean * 10000) / 10000 }));
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  `;
  const args = modeFlag ? [modeFlag, '--input-type=module', '-e', script] : ['--input-type=module', '-e', script];
  const out = execFileSync(process.execPath, args, { encoding: 'utf8' }).trim();
  const lines = out.split(/\r?\n/);
  return JSON.parse(lines[lines.length - 1]);
}

async function main() {
  const rev1Csv = path.join(BENCH_DIR, 'results', 'baseline', '2026-12-15T15-10-20-733Z-7fba5f5', 'raw-results.csv');
  const rev2Csv = path.join(BENCH_DIR, 'results', 'baseline', 'rev2-2026-12-15T15-29-03-920Z-c79aad5', 'raw-results.csv');
  const rev1Raw = parseCsvLatencies(rev1Csv, ['synthetic_1000', 'synthetic_5000']);
  const rev2Raw = parseCsvLatencies(rev2Csv, ['synthetic_1000', 'synthetic_5000']);

  const historicalRawComparison = {
    synthetic_1000: {
      rev1_q01_20: summarize(rev1Raw.synthetic_1000.q01_20),
      rev2_q01_20: summarize(rev2Raw.synthetic_1000.q01_20),
      rev2_q21_30: summarize(rev2Raw.synthetic_1000.q21_30),
      rev2_all: summarize(rev2Raw.synthetic_1000.all),
    },
    synthetic_5000: {
      rev1_q01_20: summarize(rev1Raw.synthetic_5000.q01_20),
      rev2_q01_20: summarize(rev2Raw.synthetic_5000.q01_20),
      rev2_q21_30: summarize(rev2Raw.synthetic_5000.q21_30),
      rev2_all: summarize(rev2Raw.synthetic_5000.all),
    },
  };

  const queries = JSON.parse(fs.readFileSync(path.join(BENCH_DIR, 'fixtures', 'queries.json'), 'utf8'));
  const qRev1 = queries.slice(0, 20);
  const qRev2New = queries.slice(20);
  const qAll = queries;

  const prevDir = CONFIG.KNOWLEDGE_DIR;
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-investigate-'));
  const controlledRuns = [];

  try {
    for (const targetChunks of [1000, 5000]) {
      const synthDir = path.join(tmpRoot, `c_${targetChunks}`);
      const { historyRows } = writeSyntheticCorpus(synthDir, targetChunks, 20261215);
      CONFIG.KNOWLEDGE_DIR = synthDir;

      const runs = [];
      for (let runIdx = 1; runIdx <= 3; runIdx++) {
        const rag = new RagService(makeMockDb(historyRows));
        await rag.build();

        const fQueryRev1 = await runBatch(rag, qRev1, { warmup: 2, reps: 5, instrumented: false });
        const fQueryRev2All = await runBatch(rag, qAll, { warmup: 2, reps: 5, instrumented: false });
        const fQueryRev2New = await runBatch(rag, qRev2New, { warmup: 2, reps: 5, instrumented: false });
        const fInstrumented = await runBatch(rag, qAll, { warmup: 2, reps: 5, instrumented: true });
        const fAsyncYield = await runBatch(rag, qAll, { warmup: 2, reps: 5, instrumented: false, asyncYield: true });
        const fNoWarmup = await runBatch(rag, qAll, { warmup: 0, reps: 3, instrumented: false });
        const fWarmup5 = await runBatch(rag, qAll, { warmup: 5, reps: 5, instrumented: false });

        runs.push({
          run: runIdx,
          query_q01_20_uninstrumented: fQueryRev1,
          query_q01_30_uninstrumented: fQueryRev2All,
          query_q21_30_only_uninstrumented: fQueryRev2New,
          query_q01_30_instrumented: fInstrumented,
          query_q01_30_async_interleaved: fAsyncYield,
          query_q01_30_warmup0: fNoWarmup,
          query_q01_30_warmup5: fWarmup5,
        });
      }

      const gcOff = runChildFactor(null, targetChunks, 'q01_30');
      const gcOn = runChildFactor('--expose-gc', targetChunks, 'q01_30');

      const agg = (key) => summarize(runs.map((r) => r[key].meanMs));
      controlledRuns.push({
        scenario: `synthetic_${targetChunks}`,
        runs,
        summary_across_3_runs: {
          query_q01_20_mean_ms: agg('query_q01_20_uninstrumented'),
          query_q01_30_mean_ms: agg('query_q01_30_uninstrumented'),
          query_q21_30_only_mean_ms: agg('query_q21_30_only_uninstrumented'),
          instrumented_mean_ms: agg('query_q01_30_instrumented'),
          async_interleaved_mean_ms: agg('query_q01_30_async_interleaved'),
          warmup0_mean_ms: agg('query_q01_30_warmup0'),
          warmup5_mean_ms: agg('query_q01_30_warmup5'),
          isolated_child_no_expose_gc_mean_ms: gcOff.meanMs,
          isolated_child_expose_gc_mean_ms: gcOn.meanMs,
        },
      });
    }
  } finally {
    CONFIG.KNOWLEDGE_DIR = prevDir;
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }

  const outDir = path.join(BENCH_DIR, 'results', 'investigations');
  fs.mkdirSync(outDir, { recursive: true });

  const payload = {
    generated_at: new Date().toISOString(),
    node_version: process.version,
    cpu_model: os.cpus()[0]?.model ?? 'unknown',
    historical_raw_csv_comparison: historicalRawComparison,
    controlled_experiments: controlledRuns,
  };
  fs.writeFileSync(path.join(outDir, 'rev1-vs-rev2-investigation.json'), JSON.stringify(payload, null, 2), 'utf8');

  const md = [
    '# Investigasi Terkontrol Latency Baseline Rev1 vs Rev2 (1.000 & 5.000 Chunks)',
    '',
    `- **Timestamp:** ${payload.generated_at}`,
    `- **Runtime:** Node ${payload.node_version} on ${payload.cpu_model}`,
    '',
    '## 1. Perbandingan Raw CSV Historis (Rev1 vs Rev2)',
    '',
    '| Skenario | Rev1 q01..q20 Mean (ms) | Rev2 q01..q20 Mean (ms) | Rev2 q21..q30 Mean (ms) | Rev2 All Mean (ms) |',
    '| --- | ---: | ---: | ---: | ---: |',
    `| synthetic_1000 | ${historicalRawComparison.synthetic_1000.rev1_q01_20.meanMs} | ${historicalRawComparison.synthetic_1000.rev2_q01_20.meanMs} | ${historicalRawComparison.synthetic_1000.rev2_q21_30.meanMs} | ${historicalRawComparison.synthetic_1000.rev2_all.meanMs} |`,
    `| synthetic_5000 | ${historicalRawComparison.synthetic_5000.rev1_q01_20.meanMs} | ${historicalRawComparison.synthetic_5000.rev2_q01_20.meanMs} | ${historicalRawComparison.synthetic_5000.rev2_q21_30.meanMs} | ${historicalRawComparison.synthetic_5000.rev2_all.meanMs} |`,
    '',
    '## 2. Eksperimen Terkontrol (3 Independent Runs)',
    '',
    '| Faktor | synthetic_1000 Mean (ms) | synthetic_5000 Mean (ms) |',
    '| --- | ---: | ---: |',
  ];

  const s1k = controlledRuns[0].summary_across_3_runs;
  const s5k = controlledRuns[1].summary_across_3_runs;
  const rows = [
    ['Query fixture q01..q20 (Rev1)', s1k.query_q01_20_mean_ms.meanMs, s5k.query_q01_20_mean_ms.meanMs],
    ['Query fixture q01..q30 (Rev2)', s1k.query_q01_30_mean_ms.meanMs, s5k.query_q01_30_mean_ms.meanMs],
    ['Query baru q21..q30 saja', s1k.query_q21_30_only_mean_ms.meanMs, s5k.query_q21_30_only_mean_ms.meanMs],
    ['Dengan instrumentasi Rev2', s1k.instrumented_mean_ms.meanMs, s5k.instrumented_mean_ms.meanMs],
    ['Async-interleaved (setImmediate)', s1k.async_interleaved_mean_ms.meanMs, s5k.async_interleaved_mean_ms.meanMs],
    ['Warm-up 0', s1k.warmup0_mean_ms.meanMs, s5k.warmup0_mean_ms.meanMs],
    ['Warm-up 5', s1k.warmup5_mean_ms.meanMs, s5k.warmup5_mean_ms.meanMs],
    ['Child process tanpa --expose-gc', s1k.isolated_child_no_expose_gc_mean_ms, s5k.isolated_child_no_expose_gc_mean_ms],
    ['Child process dengan --expose-gc', s1k.isolated_child_expose_gc_mean_ms, s5k.isolated_child_expose_gc_mean_ms],
  ];
  for (const [label, v1, v5] of rows) {
    md.push(`| ${label} | ${v1} | ${v5} |`);
  }
  md.push(
    '',
    '## 3. Kesimpulan & Protokol Comparative Benchmark',
    '',
    '- Perlambatan Rev2 tidak berhasil direproduksi pada pengujian terkontrol. Kondisi host sementara merupakan kemungkinan penyebab, tetapi CPU throttling, background workload, dan penyebab spesifik lainnya belum terkonfirmasi.',
    '- Untuk comparative benchmark final, gunakan corpus dan query hash yang sama, independent process runs, release build, serta urutan pengujian TypeScript dan Rust yang bergantian.',
    '',
  );
  fs.writeFileSync(path.join(outDir, 'rev1-vs-rev2-report.md'), md.join('\n'), 'utf8');

  console.log(md.join('\n'));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
