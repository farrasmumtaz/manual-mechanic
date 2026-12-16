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
const REF_CORPUS_PATH = path.join(
  BENCH_DIR,
  'results',
  'comparison',
  'group-a-vs-b-2026-12-15T18-31-18-541Z-11b62c4',
  'corpus.json',
);
const TEMP_ROOT = path.join(os.tmpdir(), 'manualmechanic-c3-bench');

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
    chunk_count: runs[0].corpus.searchable_chunks,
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
      rebuild_peak_rss_bytes: maxOf((r) => r.memory.rebuild_peak_rss_bytes),
      os_peak_working_set_bytes: maxOf((r) => r.memory.os_peak_working_set_bytes || 0),
      steady_heap_used_bytes: Math.round(meanOf((r) => r.memory.steady_heap_used_bytes || 0)),
      steady_external_bytes: Math.round(meanOf((r) => r.memory.steady_external_bytes || 0)),
      steady_array_buffers_bytes: Math.round(meanOf((r) => r.memory.steady_array_buffers_bytes || 0)),
      post_search_heap_used_bytes: Math.round(meanOf((r) => r.memory.post_search_heap_used_bytes || 0)),
      post_search_external_bytes: Math.round(meanOf((r) => r.memory.post_search_external_bytes || 0)),
      post_search_array_buffers_bytes: Math.round(meanOf((r) => r.memory.post_search_array_buffers_bytes || 0)),
    },
    stage_breakdown: runs.find((r) => r.stage_breakdown)?.stage_breakdown ?? null,
    inverted_index: runs[0].inverted_index ?? null,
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

function runWorkerProcess({ engine, knowledgeDir, historyPath, queriesPath, warmup, reps, measureBreakdown, outPath }) {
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
      `--measure-breakdown=${measureBreakdown ? '1' : '0'}`,
      `--out=${outPath}`,
    ],
    { cwd: ROOT_DIR, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 },
  );
  return JSON.parse(fs.readFileSync(outPath, 'utf8'));
}

async function main() {
  const git = gitMeta();
  const ts = new Date().toISOString().replace(/[:.]/g, '-');
  const runId = `c3-compact-postings-${ts}-${git.sha}`;
  const outDir = path.join(BENCH_DIR, 'results', 'group-c', runId);
  fs.mkdirSync(outDir, { recursive: true });
  fs.mkdirSync(TEMP_ROOT, { recursive: true });

  const refCorpus = JSON.parse(fs.readFileSync(REF_CORPUS_PATH, 'utf8'));
  const refByScenario = { actual: refCorpus.actual };
  for (const s of refCorpus.synthetic) refByScenario[s.scenario] = s;

  const queriesPath = path.join(BENCH_DIR, 'fixtures', 'queries.json');
  const actualHistoryPath = path.join(BENCH_DIR, 'fixtures', 'history-fixture.json');
  const queryHash = createHash('sha256').update(fs.readFileSync(queriesPath)).digest('hex');

  const datasets = [
    { key: 'actual', label: 'Actual (33 chunks)', size: 0, runs: 3, reps: 10, warmup: 3 },
    { key: 'synthetic_100', label: 'Synthetic 100', size: 100, runs: 3, reps: 8, warmup: 2 },
    { key: 'synthetic_1000', label: 'Synthetic 1,000', size: 1000, runs: 3, reps: 6, warmup: 2 },
    { key: 'synthetic_5000', label: 'Synthetic 5,000', size: 5000, runs: 3, reps: 4, warmup: 2 },
    { key: 'synthetic_10000', label: 'Synthetic 10,000', size: 10000, runs: 3, reps: 3, warmup: 2 },
    { key: 'synthetic_50000', label: 'Synthetic 50,000', size: 50000, runs: 2, reps: 2, warmup: 1 },
    { key: 'synthetic_100000', label: 'Synthetic 100,000', size: 100000, runs: 2, reps: 2, warmup: 1 },
  ];

  const metrics = {};
  const comparison = {};
  const correctness = {};
  const corpusMeta = {};
  const csvRows = [
    'dataset,chunks,hash_match,c2_mean_ms,c3_mean_ms,speedup_x,latency_reduction_pct,c2_engine_ms,c3_engine_ms,engine_speedup_x,c2_cand_gen_ms,c3_cand_gen_ms,c2_peak_rss_mb,c3_peak_rss_mb,c2_heap_mb,c3_heap_mb,c3_external_mb,c3_array_buffers_mb,c3_payload_mb,c2_build_ms,c3_build_ms,parity_ok',
  ];

  const mb = (b) => Math.round((b / 1048576) * 100) / 100;

  for (const ds of datasets) {
    let knowledgeDir = path.join(BACKEND_DIR, 'knowledge');
    let historyPath = actualHistoryPath;
    if (ds.size > 0) {
      const dsDir = path.join(TEMP_ROOT, ds.key);
      const syn = writeSyntheticCorpus(dsDir, ds.size, 20261215);
      knowledgeDir = dsDir;
      historyPath = path.join(TEMP_ROOT, `${ds.key}-history.json`);
      fs.writeFileSync(historyPath, JSON.stringify({ records: syn.historyRows }));
    }

    const runsC2 = [];
    const runsC3 = [];

    for (let r = 0; r < ds.runs; r++) {
      const order = r % 2 === 0 ? ['typescript-c2', 'typescript-c3'] : ['typescript-c3', 'typescript-c2'];
      for (const eng of order) {
        const tmpOut = path.join(TEMP_ROOT, `${ds.key}-${eng}-run${r}.json`);
        const res = runWorkerProcess({
          engine: eng,
          knowledgeDir,
          historyPath,
          queriesPath,
          warmup: ds.warmup,
          reps: ds.reps,
          measureBreakdown: r === 0,
          outPath: tmpOut,
        });
        if (eng === 'typescript-c2') runsC2.push(res);
        else runsC3.push(res);
      }
    }

    const sumC2 = summarizeRuns(runsC2);
    const sumC3 = summarizeRuns(runsC3);

    const ref = refByScenario[ds.key];
    const hashMatchesRef =
      !!ref &&
      runsC2[0].corpus.corpus_sha256 === ref.corpus_sha256 &&
      runsC2[0].corpus.searchable_chunks === ref.searchable_chunks;

    const parityOk = JSON.stringify(runsC2[0].hit_digests) === JSON.stringify(runsC3[0].hit_digests);
    const speedup = sumC3.latency.meanMs > 0 ? Math.round((sumC2.latency.meanMs / sumC3.latency.meanMs) * 100) / 100 : 0;
    const bdC2 = sumC2.stage_breakdown;
    const bdC3 = sumC3.stage_breakdown;

    metrics[ds.key] = { group_c2: sumC2, group_c3: sumC3 };
    correctness[ds.key] = { query_count: Object.keys(runsC2[0].hit_digests).length, parity_ok: parityOk };
    corpusMeta[ds.key] = {
      ...runsC2[0].corpus,
      corpus_hash_matches_reference: hashMatchesRef,
      posting_payload_bytes_c3: sumC3.inverted_index?.posting_payload_bytes ?? null,
      posting_representation_c3: sumC3.inverted_index?.posting_representation ?? null,
    };

    comparison[ds.key] = {
      chunk_count: sumC2.chunk_count,
      corpus_hash_matches_reference: hashMatchesRef,
      c2_mean_ms: sumC2.latency.meanMs,
      c3_mean_ms: sumC3.latency.meanMs,
      speedup_x: speedup,
      latency_reduction_pct: pctReduction(sumC2.latency.meanMs, sumC3.latency.meanMs),
      c2_p50_ms: sumC2.latency.p50Ms,
      c3_p50_ms: sumC3.latency.p50Ms,
      c2_p95_ms: sumC2.latency.p95Ms,
      c3_p95_ms: sumC3.latency.p95Ms,
      c2_p99_ms: sumC2.latency.p99Ms,
      c3_p99_ms: sumC3.latency.p99Ms,
      c2_qps: sumC2.qps,
      c3_qps: sumC3.qps,
      c2_cpu_ms_per_query: sumC2.cpu_ms_per_query,
      c3_cpu_ms_per_query: sumC3.cpu_ms_per_query,
      cpu_reduction_pct: pctReduction(sumC2.cpu_ms_per_query, sumC3.cpu_ms_per_query),
      c2_peak_rss_mb: mb(sumC2.memory.search_peak_rss_bytes),
      c3_peak_rss_mb: mb(sumC3.memory.search_peak_rss_bytes),
      peak_rss_change_pct: pctChange(sumC2.memory.search_peak_rss_bytes, sumC3.memory.search_peak_rss_bytes),
      c2_steady_rss_mb: mb(sumC2.memory.steady_state_rss_bytes),
      c3_steady_rss_mb: mb(sumC3.memory.steady_state_rss_bytes),
      c2_rebuild_peak_rss_mb: mb(sumC2.memory.rebuild_peak_rss_bytes),
      c3_rebuild_peak_rss_mb: mb(sumC3.memory.rebuild_peak_rss_bytes),
      c2_heap_used_mb: mb(sumC2.memory.post_search_heap_used_bytes),
      c3_heap_used_mb: mb(sumC3.memory.post_search_heap_used_bytes),
      c2_external_mb: mb(sumC2.memory.post_search_external_bytes),
      c3_external_mb: mb(sumC3.memory.post_search_external_bytes),
      c3_array_buffers_mb: mb(sumC3.memory.post_search_array_buffers_bytes),
      c3_posting_payload_mb: mb(sumC3.inverted_index?.posting_payload_bytes || 0),
      c2_build_ms: sumC2.cold_build_ms,
      c3_build_ms: sumC3.cold_build_ms,
      build_time_change_pct: pctChange(sumC2.cold_build_ms, sumC3.cold_build_ms),
      c2_rebuild_ms: sumC2.rebuild_mean_ms,
      c3_rebuild_ms: sumC3.rebuild_mean_ms,
      c2_engine_search_ms: bdC2?.engine_search_mean_ms ?? null,
      c3_engine_search_ms: bdC3?.engine_search_mean_ms ?? null,
      engine_speedup_x:
        bdC2?.engine_search_mean_ms && bdC3?.engine_search_mean_ms
          ? Math.round((bdC2.engine_search_mean_ms / bdC3.engine_search_mean_ms) * 100) / 100
          : null,
      c2_cand_gen_ms: bdC2?.engine_internal?.candidate_gen_mean_ms ?? null,
      c3_cand_gen_ms: bdC3?.engine_internal?.candidate_gen_mean_ms ?? null,
      mean_candidates: sumC3.inverted_index?.mean_candidates ?? null,
      candidate_reduction_pct: sumC3.inverted_index?.candidate_reduction_pct ?? null,
      parity_ok: parityOk,
    };

    csvRows.push(
      [
        ds.key,
        sumC2.chunk_count,
        hashMatchesRef,
        sumC2.latency.meanMs,
        sumC3.latency.meanMs,
        speedup,
        comparison[ds.key].latency_reduction_pct,
        comparison[ds.key].c2_engine_search_ms,
        comparison[ds.key].c3_engine_search_ms,
        comparison[ds.key].engine_speedup_x,
        comparison[ds.key].c2_cand_gen_ms ?? '',
        comparison[ds.key].c3_cand_gen_ms ?? '',
        comparison[ds.key].c2_peak_rss_mb,
        comparison[ds.key].c3_peak_rss_mb,
        comparison[ds.key].c2_heap_used_mb,
        comparison[ds.key].c3_heap_used_mb,
        comparison[ds.key].c3_external_mb,
        comparison[ds.key].c3_array_buffers_mb,
        comparison[ds.key].c3_posting_payload_mb,
        sumC2.cold_build_ms,
        sumC3.cold_build_ms,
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
    reference_corpus: 'group-a-vs-b-2026-12-15T18-31-18-541Z-11b62c4/corpus.json',
  };

  fs.writeFileSync(path.join(outDir, 'environment.json'), JSON.stringify(envInfo, null, 2));
  fs.writeFileSync(path.join(outDir, 'corpus.json'), JSON.stringify(corpusMeta, null, 2));
  fs.writeFileSync(path.join(outDir, 'metrics.json'), JSON.stringify(metrics, null, 2));
  fs.writeFileSync(path.join(outDir, 'comparison.json'), JSON.stringify(comparison, null, 2));
  fs.writeFileSync(path.join(outDir, 'correctness.json'), JSON.stringify(correctness, null, 2));
  fs.writeFileSync(path.join(outDir, 'comparison.csv'), `${csvRows.join('\n')}\n`);

  const md = [
    `# Group C Phase C3 — Incremental Benchmark (Group C2 vs Group C3 Compact Uint32Array Posting Lists)`,
    '',
    `- Run ID: \`${runId}\``,
    `- Commit: \`${git.sha}\` (branch \`${git.branch}\`)`,
    `- Node.js: ${envInfo.node_version} (${envInfo.platform})`,
    `- Query Fixture SHA-256: \`${queryHash}\``,
    '',
    '| Dataset | Chunks | Hash | C2 Mean (ms) | C3 Mean (ms) | Speedup | C2→C3 Engine (ms) | C2→C3 RSS (MB) | C2→C3 Heap (MB) | C3 Ext / AB (MB) | C2→C3 Build (ms) | Parity |',
    '|---|---:|---|---:|---:|---:|---|---|---|---|---|---|',
    ...Object.entries(comparison).map(
      ([k, c]) =>
        `| ${k} | ${c.chunk_count} | ${c.corpus_hash_matches_reference ? 'MATCH' : 'DIFF'} | ${c.c2_mean_ms} | ${c.c3_mean_ms} | ${c.speedup_x}x | ${c.c2_engine_search_ms}→${c.c3_engine_search_ms} | ${c.c2_peak_rss_mb}→${c.c3_peak_rss_mb} | ${c.c2_heap_used_mb}→${c.c3_heap_used_mb} | ${c.c3_external_mb} / ${c.c3_array_buffers_mb} | ${c.c2_build_ms}→${c.c3_build_ms} | ${c.parity_ok ? 'PASS' : 'FAIL'} |`,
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
