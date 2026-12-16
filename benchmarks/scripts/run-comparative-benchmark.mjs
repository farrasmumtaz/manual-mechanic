import { execFileSync, execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeSyntheticCorpus } from './synthetic-corpus.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..', '..');
const BACKEND_DIR = path.join(ROOT_DIR, 'backend');
const BENCH_DIR = path.join(ROOT_DIR, 'benchmarks');
const WORKER_PATH = path.join(__dirname, 'comparative-worker.mjs');

function gitMeta() {
  const run = (cmd) => execSync(cmd, { cwd: ROOT_DIR, encoding: 'utf8' }).trim();
  try {
    const sha = run('git rev-parse --short HEAD');
    const fullSha = run('git rev-parse HEAD');
    const branch = run('git branch --show-current');
    const status = run('git status --short');
    return { sha, fullSha, branch, dirty: status.length > 0 };
  } catch {
    return { sha: 'unknown', fullSha: 'unknown', branch: 'unknown', dirty: true };
  }
}

function summarizeRuns(runs) {
  const meanOf = (fn) => {
    const vals = runs.map(fn);
    return Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10000) / 10000;
  };
  const maxOf = (fn) => Math.max(...runs.map(fn));
  const totalCompleted = runs.reduce((a, r) => a + r.completed_queries, 0);
  const totalWall = runs.reduce((a, r) => a + r.total_wall_ms, 0);
  const allLatencies = [];
  // Reconstruct summary from run raw_rows for exact pooled percentiles
  for (const r of runs) {
    for (const row of r.raw_rows) allLatencies.push(row.latency_ms);
  }
  allLatencies.sort((a, b) => a - b);
  const n = allLatencies.length;
  const pct = (p) => allLatencies[Math.min(n - 1, Math.max(0, Math.ceil((p / 100) * n) - 1))];
  const sum = allLatencies.reduce((a, b) => a + b, 0);
  const mean = sum / n;
  const variance = allLatencies.reduce((acc, v) => acc + (v - mean) ** 2, 0) / n;
  const median = n % 2 === 1 ? allLatencies[(n - 1) / 2] : (allLatencies[n / 2 - 1] + allLatencies[n / 2]) / 2;
  const r4 = (v) => Math.round(v * 10000) / 10000;

  return {
    independent_runs: runs.length,
    total_samples: n,
    cold_build_ms: meanOf((r) => r.cold_build_ms),
    rebuild_mean_ms: meanOf((r) => r.rebuild_mean_ms),
    latency: {
      minMs: r4(allLatencies[0]),
      maxMs: r4(allLatencies[n - 1]),
      meanMs: r4(mean),
      medianMs: r4(median),
      p50Ms: r4(pct(50)),
      p95Ms: r4(pct(95)),
      p99Ms: r4(pct(99)),
      stddevMs: r4(Math.sqrt(variance)),
    },
    qps: Math.round((totalCompleted / (totalWall / 1000)) * 100) / 100,
    cpu_ms_per_query: meanOf((r) => r.cpu_ms_per_query),
    memory: {
      initial_rss_bytes: Math.round(meanOf((r) => r.memory.initial_rss_bytes)),
      corpus_delta_rss_bytes: Math.round(meanOf((r) => r.memory.corpus_delta_rss_bytes)),
      index_delta_rss_bytes: Math.round(meanOf((r) => r.memory.index_delta_rss_bytes)),
      steady_state_rss_bytes: Math.round(meanOf((r) => r.memory.steady_state_rss_bytes)),
      search_peak_rss_bytes: maxOf((r) => r.memory.search_peak_rss_bytes),
      rebuild_peak_rss_bytes: maxOf((r) => r.memory.rebuild_peak_rss_bytes),
      os_peak_working_set_bytes: maxOf((r) => r.memory.os_peak_working_set_bytes || 0),
    },
    runtime: {
      event_loop_delay_p95_ms: meanOf((r) => r.runtime.event_loop_delay_p95_ms),
      timer_drift_p95_ms: meanOf((r) => r.runtime.timer_drift_p95_ms),
      elu: meanOf((r) => r.runtime.event_loop_utilization),
    },
    napi_overhead: runs.find((r) => r.napi_overhead)?.napi_overhead ?? null,
    engine_info: runs[0].engine_info,
  };
}

function pctReduction(baseVal, newVal) {
  if (!baseVal) return 0;
  return Math.round(((baseVal - newVal) / baseVal) * 10000) / 100;
}

function pctImprovement(baseVal, newVal) {
  if (!baseVal) return 0;
  return Math.round(((newVal - baseVal) / baseVal) * 10000) / 100;
}

function fmtMb(bytes) {
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function runWorker({ engine, knowledgeDir, historyPath, queriesPath, warmup, reps, measureOverhead, outPath }) {
  execFileSync(
    process.execPath,
    [
      '--expose-gc',
      WORKER_PATH,
      `--engine=${engine}`,
      `--knowledge-dir=${knowledgeDir}`,
      `--history-path=${historyPath}`,
      `--queries-path=${queriesPath}`,
      `--warmup=${warmup}`,
      `--reps=${reps}`,
      `--measure-overhead=${measureOverhead ? '1' : '0'}`,
      `--out=${outPath}`,
    ],
    { cwd: BACKEND_DIR, stdio: 'inherit' },
  );
  return JSON.parse(fs.readFileSync(outPath, 'utf8'));
}

async function main() {
  const git = gitMeta();
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const runId = `group-a-vs-b-${timestamp}-${git.sha}`;
  const outDir = path.join(BENCH_DIR, 'results', 'comparison', runId);
  fs.mkdirSync(outDir, { recursive: true });

  const queriesPath = path.join(BENCH_DIR, 'fixtures', 'queries.json');
  const actualHistoryPath = path.join(BENCH_DIR, 'fixtures', 'history-fixture.json');
  const queriesRaw = fs.readFileSync(queriesPath, 'utf8');
  const queriesHash = createHash('sha256').update(queriesRaw).digest('hex');

  const rev1Metrics = JSON.parse(
    fs.readFileSync(path.join(BENCH_DIR, 'results', 'baseline', '2026-12-15T15-10-20-733Z-7fba5f5', 'metrics.json'), 'utf8'),
  );
  const rev2Metrics = JSON.parse(
    fs.readFileSync(path.join(BENCH_DIR, 'results', 'baseline', 'rev2-2026-12-15T15-29-03-920Z-c79aad5', 'metrics.json'), 'utf8'),
  );

  const scenariosPlan = [
    { name: 'actual', targetChunks: 33, warmup: 3, reps: 20, runs: 3, measureOverhead: true },
    { name: 'synthetic_100', targetChunks: 100, warmup: 3, reps: 15, runs: 3, measureOverhead: false },
    { name: 'synthetic_1000', targetChunks: 1000, warmup: 2, reps: 10, runs: 3, measureOverhead: true },
    { name: 'synthetic_5000', targetChunks: 5000, warmup: 2, reps: 6, runs: 3, measureOverhead: false },
    { name: 'synthetic_10000', targetChunks: 10000, warmup: 2, reps: 4, runs: 3, measureOverhead: true },
    { name: 'synthetic_50000', targetChunks: 50000, warmup: 1, reps: 3, runs: 2, measureOverhead: false },
    { name: 'synthetic_100000', targetChunks: 100000, warmup: 1, reps: 2, runs: 2, measureOverhead: false },
  ];

  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-compare-'));
  const rawCsv = ['scenario,chunks,engine,run,repetition,query_id,category,latency_ms,hit_count,top_score'];
  const comparisonRows = [];
  const comparisonCsv = [
    'scenario,chunks,samples_per_engine,ts_mean_ms,rust_mean_ms,speedup_x,latency_reduction_pct,ts_p95_ms,rust_p95_ms,ts_qps,rust_qps,qps_improvement_pct,ts_build_ms,rust_build_ms,build_improvement_pct,ts_search_peak_rss_mb,rust_search_peak_rss_mb,rss_reduction_pct,ts_cpu_ms_q,rust_cpu_ms_q,cpu_reduction_pct,parity_ok',
  ];
  const metricsScenarios = [];
  const corpusRecord = { actual: null, synthetic: [] };
  const correctnessRecord = { scenarios: [] };

  try {
    for (const sc of scenariosPlan) {
      let knowledgeDir = path.join(BACKEND_DIR, 'knowledge');
      let historyPath = actualHistoryPath;
      let synthDir = null;

      if (sc.name !== 'actual') {
        const freeMemMb = os.freemem() / (1024 * 1024);
        if (sc.targetChunks >= 50000 && freeMemMb < 1536) {
          comparisonRows.push({ scenario: sc.name, target_chunks: sc.targetChunks, skipped: true, reason: `Free RAM ${freeMemMb.toFixed(0)} MB < 1536 MB` });
          continue;
        }
        synthDir = path.join(tmpRoot, sc.name);
        const { historyRows } = writeSyntheticCorpus(synthDir, sc.targetChunks, 20261215);
        knowledgeDir = synthDir;
        historyPath = path.join(tmpRoot, `${sc.name}-history.json`);
        fs.writeFileSync(historyPath, JSON.stringify({ records: historyRows }), 'utf8');
      }

      const tsRuns = [];
      const rustRuns = [];

      for (let runIdx = 1; runIdx <= sc.runs; runIdx++) {
        // Alternating order across independent child processes:
        // Run 1: TS -> Rust, Run 2: Rust -> TS, Run 3: TS -> Rust
        const order = runIdx % 2 === 1 ? ['typescript', 'rust'] : ['rust', 'typescript'];
        for (const engine of order) {
          const outFile = path.join(tmpRoot, `${sc.name}-r${runIdx}-${engine}.json`);
          console.log(`[compare] ${sc.name} run=${runIdx}/${sc.runs} engine=${engine} (independent process)`);
          const res = runWorker({
            engine,
            knowledgeDir,
            historyPath,
            queriesPath,
            warmup: sc.warmup,
            reps: sc.reps,
            measureOverhead: sc.measureOverhead && runIdx === 1,
            outPath: outFile,
          });
          for (const row of res.raw_rows) {
            rawCsv.push([sc.name, res.corpus.searchable_chunks, engine, runIdx, row.rep, row.query_id, row.category, row.latency_ms, row.hit_count, row.top_score].join(','));
          }
          if (engine === 'typescript') tsRuns.push(res);
          else rustRuns.push(res);
        }
      }

      const parityOk = JSON.stringify(tsRuns[0].hit_digests) === JSON.stringify(rustRuns[0].hit_digests);
      correctnessRecord.scenarios.push({ scenario: sc.name, parity_ok: parityOk, queries_compared: Object.keys(tsRuns[0].hit_digests).length });

      const tsSummary = summarizeRuns(tsRuns);
      const rustSummary = summarizeRuns(rustRuns);
      const chunks = tsRuns[0].corpus.searchable_chunks;

      if (sc.name === 'actual') corpusRecord.actual = tsRuns[0].corpus;
      else corpusRecord.synthetic.push({ scenario: sc.name, ...tsRuns[0].corpus });

      const rev1Ref = rev1Metrics.scenarios.find((x) => x.scenario === sc.name && !x.skipped);
      const rev2Ref = rev2Metrics.scenarios.find((x) => x.scenario === sc.name && !x.skipped);

      const speedup = rustSummary.latency.meanMs > 0 ? Math.round((tsSummary.latency.meanMs / rustSummary.latency.meanMs) * 100) / 100 : 0;
      const latRedPct = pctReduction(tsSummary.latency.meanMs, rustSummary.latency.meanMs);
      const qpsImpPct = pctImprovement(tsSummary.qps, rustSummary.qps);
      const buildImpPct = pctReduction(tsSummary.cold_build_ms, rustSummary.cold_build_ms);
      const rssRedPct = pctReduction(tsSummary.memory.search_peak_rss_bytes, rustSummary.memory.search_peak_rss_bytes);
      const cpuRedPct = pctReduction(tsSummary.cpu_ms_per_query, rustSummary.cpu_ms_per_query);

      const cmp = {
        scenario: sc.name,
        chunks,
        samples_per_engine: tsSummary.total_samples,
        parity_ok: parityOk,
        historical_reference: {
          rev1_mean_ms: rev1Ref?.latency?.meanMs ?? null,
          rev2_mean_ms: rev2Ref?.latency?.meanMs ?? null,
        },
        typescript_retest: tsSummary,
        rust_group_b: rustSummary,
        delta: {
          latency_speedup_x: speedup,
          latency_reduction_pct: latRedPct,
          throughput_improvement_pct: qpsImpPct,
          index_build_improvement_pct: buildImpPct,
          search_peak_rss_reduction_pct: rssRedPct,
          cpu_reduction_pct: cpuRedPct,
        },
      };
      comparisonRows.push(cmp);
      metricsScenarios.push({ scenario: sc.name, chunks, typescript_retest: tsSummary, rust_group_b: rustSummary });

      comparisonCsv.push(
        [
          sc.name,
          chunks,
          tsSummary.total_samples,
          tsSummary.latency.meanMs,
          rustSummary.latency.meanMs,
          speedup,
          latRedPct,
          tsSummary.latency.p95Ms,
          rustSummary.latency.p95Ms,
          tsSummary.qps,
          rustSummary.qps,
          qpsImpPct,
          tsSummary.cold_build_ms,
          rustSummary.cold_build_ms,
          buildImpPct,
          (tsSummary.memory.search_peak_rss_bytes / 1024 ** 2).toFixed(2),
          (rustSummary.memory.search_peak_rss_bytes / 1024 ** 2).toFixed(2),
          rssRedPct,
          tsSummary.cpu_ms_per_query,
          rustSummary.cpu_ms_per_query,
          cpuRedPct,
          parityOk,
        ].join(','),
      );

      if (synthDir) fs.rmSync(synthDir, { recursive: true, force: true });
    }
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }

  const rustInfo = comparisonRows.find((r) => !r.skipped)?.rust_group_b?.engine_info ?? null;
  const envMeta = {
    schema_version: '3.0.0',
    experiment: 'Group A (TypeScript Retest) vs Group B (Rust + NAPI-RS Equivalent)',
    run_id: runId,
    timestamp: new Date().toISOString(),
    git,
    hardware: {
      cpu_model: os.cpus()[0]?.model ?? 'unknown',
      logical_cpus: os.cpus().length,
      total_ram_bytes: os.totalmem(),
    },
    os: { platform: os.platform(), release: os.release(), arch: os.arch() },
    node_version: process.version,
    build_mode: 'release (backend/dist + release .node)',
    native_binary_size_bytes: rustInfo?.nativeBinarySizeBytes ?? null,
    native_init_ms: rustInfo?.nativeInitMs ?? null,
    query_fixture_hash_sha256: queriesHash,
    historical_references: {
      rev1: rev1Metrics.run_id,
      rev2: rev2Metrics.run_id,
    },
  };

  const md = [
    `# Comparative Benchmark: Group A (TypeScript Retest) vs Group B (Rust + NAPI-RS)`,
    '',
    `- **Run ID:** \`${runId}\``,
    `- **Commit:** \`${git.fullSha}\` (branch \`${git.branch}\`, dirty: ${git.dirty})`,
    `- **Hardware:** ${envMeta.hardware.cpu_model} (${envMeta.hardware.logical_cpus} vCPU), RAM ${(envMeta.hardware.total_ram_bytes / 1024 ** 3).toFixed(2)} GB`,
    `- **Runtime:** Node ${envMeta.node_version}, Native Binary Size: ${rustInfo?.nativeBinarySizeBytes ?? '-'} bytes, Native Init: ${rustInfo?.nativeInitMs ?? '-'} ms`,
    '',
    '## Perbandingan Utama (TypeScript Retest vs Rust Group B)',
    '',
    '| Skenario | Chunks | Samples | TS Mean (ms) | Rust Mean (ms) | Speedup | TS p95 (ms) | Rust p95 (ms) | TS QPS | Rust QPS | TS Build (ms) | Rust Build (ms) | TS Peak RSS | Rust Peak RSS | Parity |',
    '| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |',
  ];
  for (const c of comparisonRows) {
    if (c.skipped) {
      md.push(`| ${c.scenario} | ${c.target_chunks} | 0 | SKIPPED | - | - | - | - | - | - | - | - | - | - | ${c.reason} |`);
      continue;
    }
    md.push(
      `| ${c.scenario} | ${c.chunks} | ${c.samples_per_engine} | ${c.typescript_retest.latency.meanMs} | ${c.rust_group_b.latency.meanMs} | ${c.delta.latency_speedup_x}x (${c.delta.latency_reduction_pct}%) | ${c.typescript_retest.latency.p95Ms} | ${c.rust_group_b.latency.p95Ms} | ${c.typescript_retest.qps} | ${c.rust_group_b.qps} | ${c.typescript_retest.cold_build_ms} | ${c.rust_group_b.cold_build_ms} | ${fmtMb(c.typescript_retest.memory.search_peak_rss_bytes)} | ${fmtMb(c.rust_group_b.memory.search_peak_rss_bytes)} | ${c.parity_ok ? 'PASS' : 'FAIL'} |`,
    );
  }

  md.push('', '## Breakdown NAPI Overhead (Tier A / B / C)', '');
  md.push('| Skenario | Tier A: Full Adapter (ms) | Tier B: Direct NAPI (ms) | Tier C: Internal Rust (ms) | TS Eligibility+Citation (ms) | NAPI Boundary (ms) |');
  md.push('| --- | ---: | ---: | ---: | ---: | ---: |');
  for (const c of comparisonRows.filter((x) => !x.skipped && x.rust_group_b.napi_overhead)) {
    const o = c.rust_group_b.napi_overhead;
    md.push(
      `| ${c.scenario} | ${o.tier_a_full_adapter_mean_ms} | ${o.tier_b_direct_napi_mean_ms} | ${o.tier_c_internal_rust_mean_ms} | ${o.ts_eligibility_and_citation_overhead_ms} | ${o.napi_boundary_marshaling_overhead_ms} |`,
    );
  }
  md.push('');

  fs.writeFileSync(path.join(outDir, 'environment.json'), JSON.stringify(envMeta, null, 2), 'utf8');
  fs.writeFileSync(path.join(outDir, 'corpus.json'), JSON.stringify(corpusRecord, null, 2), 'utf8');
  fs.writeFileSync(path.join(outDir, 'metrics.json'), JSON.stringify({ schema_version: '3.0.0', run_id: runId, scenarios: metricsScenarios }, null, 2), 'utf8');
  fs.writeFileSync(path.join(outDir, 'correctness.json'), JSON.stringify(correctnessRecord, null, 2), 'utf8');
  fs.writeFileSync(path.join(outDir, 'raw-results.csv'), rawCsv.join('\n'), 'utf8');
  fs.writeFileSync(path.join(outDir, 'comparison.json'), JSON.stringify({ schema_version: '3.0.0', run_id: runId, comparisons: comparisonRows }, null, 2), 'utf8');
  fs.writeFileSync(path.join(outDir, 'comparison.csv'), comparisonCsv.join('\n'), 'utf8');
  fs.writeFileSync(path.join(outDir, 'report.md'), md.join('\n'), 'utf8');

  console.log(`\nSaved comparative artifacts to: ${outDir}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
