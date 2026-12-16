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
const WORKER_PATH = path.join(__dirname, 'group-c1-worker.mjs');
const TEMP_ROOT = path.join(os.tmpdir(), 'manualmechanic-c1-bench');

function gitMeta() {
  const run = (cmd) => execSync(cmd, { cwd: ROOT_DIR, encoding: 'utf8' }).trim();
  try {
    return {
      sha: run('git rev-parse --short HEAD'),
      fullSha: run('git rev-parse HEAD'),
      branch: run('git branch --show-current'),
      dirty: run('git status --short').length > 0,
    };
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
  for (const r of runs) {
    for (const row of r.raw_rows) allLatencies.push(row.latency_ms);
  }
  allLatencies.sort((a, b) => a - b);
  const n = allLatencies.length;
  const pct = (p) => allLatencies[Math.min(n - 1, Math.max(0, Math.ceil((p / 100) * n) - 1))];
  const sum = allLatencies.reduce((a, b) => a + b, 0);
  const mean = sum / n;
  const variance = allLatencies.reduce((acc, v) => acc + (v - mean) ** 2, 0) / n;
  const r4 = (v) => Math.round(v * 10000) / 10000;

  return {
    independent_runs: runs.length,
    total_samples: n,
    chunk_count: runs[0].chunk_count,
    cold_build_ms: meanOf((r) => r.cold_build_ms),
    rebuild_mean_ms: meanOf((r) => r.rebuild_mean_ms),
    latency: {
      minMs: r4(allLatencies[0]),
      maxMs: r4(allLatencies[n - 1]),
      meanMs: r4(mean),
      p50Ms: r4(pct(50)),
      p95Ms: r4(pct(95)),
      p99Ms: r4(pct(99)),
      stddevMs: r4(Math.sqrt(variance)),
    },
    qps: Math.round((totalCompleted / (totalWall / 1000)) * 100) / 100,
    cpu_ms_per_query: meanOf((r) => r.cpu_ms_per_query),
    memory: {
      initial_rss_bytes: Math.round(meanOf((r) => r.memory.initial_rss_bytes)),
      steady_state_rss_bytes: Math.round(meanOf((r) => r.memory.steady_state_rss_bytes)),
      search_peak_rss_bytes: maxOf((r) => r.memory.search_peak_rss_bytes),
      os_peak_working_set_bytes: maxOf((r) => r.memory.os_peak_working_set_bytes || 0),
    },
    inverted_index: {
      vocabulary_size: runs[0].inverted_index.vocabulary_size,
      total_posting_entries: runs[0].inverted_index.total_posting_entries,
      avg_posting_length: runs[0].inverted_index.avg_posting_length,
      max_posting_length: runs[0].inverted_index.max_posting_length,
      mean_candidates: meanOf((r) => r.inverted_index.mean_candidates),
      max_candidates: maxOf((r) => r.inverted_index.max_candidates),
      candidate_reduction_pct: meanOf((r) => r.inverted_index.candidate_reduction_pct),
    },
  };
}

function pctReduction(base, next) {
  if (!base) return 0;
  return Math.round(((base - next) / base) * 10000) / 100;
}

function pctChange(base, next) {
  if (!base) return 0;
  return Math.round(((next - base) / base) * 10000) / 100;
}

function runWorkerProcess({ engine, knowledgeDir, historyPath, queriesPath, warmup, reps, outPath }) {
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
      `--out=${outPath}`,
    ],
    { cwd: ROOT_DIR, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 },
  );
  return JSON.parse(fs.readFileSync(outPath, 'utf8'));
}

async function main() {
  const git = gitMeta();
  const ts = new Date().toISOString().replace(/[:.]/g, '-');
  const runId = `c1-inverted-index-${ts}-${git.sha}`;
  const outDir = path.join(BENCH_DIR, 'results', 'group-c', runId);
  fs.mkdirSync(outDir, { recursive: true });
  fs.mkdirSync(TEMP_ROOT, { recursive: true });

  const queriesPath = path.join(BENCH_DIR, 'fixtures', 'queries.json');
  const actualHistoryPath = path.join(BENCH_DIR, 'fixtures', 'history-fixture.json');
  const queryHash = createHash('sha256').update(fs.readFileSync(queriesPath)).digest('hex');

  const datasets = [
    { key: 'actual', label: 'Actual (33 chunks)', size: 0, runs: 3, reps: 5, warmup: 2 },
    { key: 'synthetic_100', label: 'Synthetic 100', size: 100, runs: 3, reps: 4, warmup: 2 },
    { key: 'synthetic_1000', label: 'Synthetic 1,000', size: 1000, runs: 3, reps: 4, warmup: 2 },
    { key: 'synthetic_5000', label: 'Synthetic 5,000', size: 5000, runs: 3, reps: 3, warmup: 2 },
    { key: 'synthetic_10000', label: 'Synthetic 10,000', size: 10000, runs: 3, reps: 3, warmup: 2 },
    { key: 'synthetic_50000', label: 'Synthetic 50,000', size: 50000, runs: 2, reps: 2, warmup: 1 },
    { key: 'synthetic_100000', label: 'Synthetic 100,000', size: 100000, runs: 2, reps: 2, warmup: 1 },
  ];

  const metrics = {};
  const comparison = {};
  const correctness = {};
  const corpusMeta = {};
  const csvRows = [
    'dataset,chunks,a_mean_ms,c1_mean_ms,speedup_x,latency_reduction_pct,a_p95_ms,c1_p95_ms,a_cpu_ms,c1_cpu_ms,a_peak_rss_mb,c1_peak_rss_mb,a_build_ms,c1_build_ms,c1_mean_candidates,candidate_reduction_pct,parity_ok',
  ];

  for (const ds of datasets) {
    let knowledgeDir = path.join(ROOT_DIR, 'knowledge');
    let historyPath = actualHistoryPath;
    if (ds.size > 0) {
      const dsDir = path.join(TEMP_ROOT, ds.key);
      const syn = writeSyntheticCorpus(dsDir, ds.size, 20261215);
      knowledgeDir = dsDir;
      historyPath = path.join(TEMP_ROOT, `${ds.key}-history.json`);
      fs.writeFileSync(historyPath, JSON.stringify({ records: syn.historyRows }));
    }

    const runsA = [];
    const runsC1 = [];

    for (let r = 0; r < ds.runs; r++) {
      // Alternate execution order across runs to reduce thermal/JIT ordering bias
      const order = r % 2 === 0 ? ['typescript', 'typescript-optimized'] : ['typescript-optimized', 'typescript'];
      for (const eng of order) {
        const tmpOut = path.join(TEMP_ROOT, `${ds.key}-${eng}-run${r}.json`);
        const res = runWorkerProcess({
          engine: eng,
          knowledgeDir,
          historyPath,
          queriesPath,
          warmup: ds.warmup,
          reps: ds.reps,
          outPath: tmpOut,
        });
        if (eng === 'typescript') runsA.push(res);
        else runsC1.push(res);
      }
    }

    const sumA = summarizeRuns(runsA);
    const sumC1 = summarizeRuns(runsC1);

    const sigA = runsA[0].parity_signatures;
    const sigC1 = runsC1[0].parity_signatures;
    const mismatches = [];
    for (let i = 0; i < sigA.length; i++) {
      if (sigA[i] !== sigC1[i]) mismatches.push({ index: i, a: sigA[i], c1: sigC1[i] });
    }
    const parityOk = mismatches.length === 0;

    const speedup = sumC1.latency.meanMs > 0 ? Math.round((sumA.latency.meanMs / sumC1.latency.meanMs) * 100) / 100 : 0;
    const latRedPct = pctReduction(sumA.latency.meanMs, sumC1.latency.meanMs);
    const cpuRedPct = pctReduction(sumA.cpu_ms_per_query, sumC1.cpu_ms_per_query);
    const buildDeltaPct = pctChange(sumA.cold_build_ms, sumC1.cold_build_ms);
    const rssDeltaPct = pctChange(sumA.memory.search_peak_rss_bytes, sumC1.memory.search_peak_rss_bytes);

    metrics[ds.key] = { group_a: sumA, group_c1: sumC1 };
    correctness[ds.key] = { query_count: sigA.length, parity_ok: parityOk, mismatch_count: mismatches.length, mismatches };
    corpusMeta[ds.key] = {
      label: ds.label,
      chunk_count: sumA.chunk_count,
      vocabulary_size: sumC1.inverted_index.vocabulary_size,
      total_posting_entries: sumC1.inverted_index.total_posting_entries,
      avg_posting_length: sumC1.inverted_index.avg_posting_length,
      max_posting_length: sumC1.inverted_index.max_posting_length,
    };
    comparison[ds.key] = {
      chunk_count: sumA.chunk_count,
      a_mean_ms: sumA.latency.meanMs,
      c1_mean_ms: sumC1.latency.meanMs,
      speedup_x: speedup,
      latency_reduction_pct: latRedPct,
      a_p95_ms: sumA.latency.p95Ms,
      c1_p95_ms: sumC1.latency.p95Ms,
      a_p99_ms: sumA.latency.p99Ms,
      c1_p99_ms: sumC1.latency.p99Ms,
      a_cpu_ms_per_query: sumA.cpu_ms_per_query,
      c1_cpu_ms_per_query: sumC1.cpu_ms_per_query,
      cpu_reduction_pct: cpuRedPct,
      a_peak_rss_mb: Math.round((sumA.memory.search_peak_rss_bytes / 1048576) * 100) / 100,
      c1_peak_rss_mb: Math.round((sumC1.memory.search_peak_rss_bytes / 1048576) * 100) / 100,
      peak_rss_change_pct: rssDeltaPct,
      a_build_ms: sumA.cold_build_ms,
      c1_build_ms: sumC1.cold_build_ms,
      build_time_change_pct: buildDeltaPct,
      a_rebuild_ms: sumA.rebuild_mean_ms,
      c1_rebuild_ms: sumC1.rebuild_mean_ms,
      mean_candidates: sumC1.inverted_index.mean_candidates,
      max_candidates: sumC1.inverted_index.max_candidates,
      candidate_reduction_pct: sumC1.inverted_index.candidate_reduction_pct,
      parity_ok: parityOk,
    };

    csvRows.push(
      [
        ds.key,
        sumA.chunk_count,
        sumA.latency.meanMs,
        sumC1.latency.meanMs,
        speedup,
        latRedPct,
        sumA.latency.p95Ms,
        sumC1.latency.p95Ms,
        sumA.cpu_ms_per_query,
        sumC1.cpu_ms_per_query,
        comparison[ds.key].a_peak_rss_mb,
        comparison[ds.key].c1_peak_rss_mb,
        sumA.cold_build_ms,
        sumC1.cold_build_ms,
        sumC1.inverted_index.mean_candidates,
        sumC1.inverted_index.candidate_reduction_pct,
        parityOk,
      ].join(','),
    );
  }

  const envInfo = {
    run_id: runId,
    generated_at: new Date().toISOString(),
    git,
    node_version: process.version,
    platform: `${os.platform()} ${os.arch()}`,
    cpu_model: os.cpus()[0]?.model ?? 'unknown',
    logical_cpus: os.cpus().length,
    total_ram_gb: Math.round((os.totalmem() / 1073741824) * 100) / 100,
    query_fixture_sha256: queryHash,
  };

  fs.writeFileSync(path.join(outDir, 'environment.json'), JSON.stringify(envInfo, null, 2));
  fs.writeFileSync(path.join(outDir, 'corpus.json'), JSON.stringify(corpusMeta, null, 2));
  fs.writeFileSync(path.join(outDir, 'metrics.json'), JSON.stringify(metrics, null, 2));
  fs.writeFileSync(path.join(outDir, 'comparison.json'), JSON.stringify(comparison, null, 2));
  fs.writeFileSync(path.join(outDir, 'correctness.json'), JSON.stringify(correctness, null, 2));
  fs.writeFileSync(path.join(outDir, 'comparison.csv'), `${csvRows.join('\n')}\n`);

  const md = [
    `# Group C Phase C1 — Incremental Benchmark (Group A vs Group C1 Inverted Index)`,
    '',
    `- Run ID: \`${runId}\``,
    `- Commit: \`${git.sha}\` (branch \`${git.branch}\`)`,
    `- Node.js: ${envInfo.node_version} (${envInfo.platform})`,
    `- CPU: ${envInfo.cpu_model} (${envInfo.logical_cpus} logical cores)`,
    '',
    '| Dataset | Chunks | Group A Mean (ms) | Group C1 Mean (ms) | Speedup | Lat Red | Group A Peak RSS (MB) | Group C1 Peak RSS (MB) | Build A -> C1 (ms) | Mean Candidates | Cand. Red | Parity |',
    '|---|---:|---:|---:|---:|---:|---:|---:|---|---:|---:|---|',
    ...Object.entries(comparison).map(
      ([k, c]) =>
        `| ${k} | ${c.chunk_count} | ${c.a_mean_ms} | ${c.c1_mean_ms} | ${c.speedup_x}x | ${c.latency_reduction_pct}% | ${c.a_peak_rss_mb} | ${c.c1_peak_rss_mb} | ${c.a_build_ms} -> ${c.c1_build_ms} | ${c.mean_candidates} | ${c.candidate_reduction_pct}% | ${c.parity_ok ? 'PASS' : 'FAIL'} |`,
    ),
    '',
  ].join('\n');

  fs.writeFileSync(path.join(outDir, 'report.md'), md);
  fs.rmSync(TEMP_ROOT, { recursive: true, force: true });
  process.stdout.write(`${md}\nSaved to: ${outDir}\n`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
