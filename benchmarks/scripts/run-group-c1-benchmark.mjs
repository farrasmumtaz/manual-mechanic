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
const TEMP_ROOT = path.join(os.tmpdir(), 'manualmechanic-c1-corrected-bench');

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
  const median = n % 2 === 1 ? allLatencies[(n - 1) / 2] : (allLatencies[n / 2 - 1] + allLatencies[n / 2]) / 2;
  const r4 = (v) => Math.round(v * 10000) / 10000;

  const invRuns = runs.filter((r) => r.inverted_index);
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
      steady_state_rss_bytes: Math.round(meanOf((r) => r.memory.steady_state_rss_bytes)),
      search_peak_rss_bytes: maxOf((r) => r.memory.search_peak_rss_bytes),
      os_peak_working_set_bytes: maxOf((r) => r.memory.os_peak_working_set_bytes || 0),
    },
    stage_breakdown: runs.find((r) => r.stage_breakdown)?.stage_breakdown ?? null,
    inverted_index: invRuns.length
      ? {
          vocabulary_size: invRuns[0].inverted_index.vocabulary_size,
          total_posting_entries: invRuns[0].inverted_index.total_posting_entries,
          avg_posting_length: invRuns[0].inverted_index.avg_posting_length,
          max_posting_length: invRuns[0].inverted_index.max_posting_length,
          mean_candidates: Math.round((invRuns.reduce((a, r) => a + r.inverted_index.mean_candidates, 0) / invRuns.length) * 100) / 100,
          max_candidates: Math.max(...invRuns.map((r) => r.inverted_index.max_candidates)),
          candidate_reduction_pct:
            Math.round((invRuns.reduce((a, r) => a + r.inverted_index.candidate_reduction_pct, 0) / invRuns.length) * 100) / 100,
        }
      : null,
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
  const runId = `c1-corrected-${ts}-${git.sha}`;
  const outDir = path.join(BENCH_DIR, 'results', 'group-c', runId);
  const invDir = path.join(BENCH_DIR, 'results', 'investigations');
  fs.mkdirSync(outDir, { recursive: true });
  fs.mkdirSync(invDir, { recursive: true });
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
  const eligibilityAudit = {};
  const csvRows = [
    'dataset,chunks,corpus_hash_match,a_mean_ms,c1_mean_ms,speedup_x,latency_reduction_pct,a_p50_ms,c1_p50_ms,a_p95_ms,c1_p95_ms,a_p99_ms,c1_p99_ms,a_cpu_ms,c1_cpu_ms,a_peak_rss_mb,c1_peak_rss_mb,a_build_ms,c1_build_ms,a_elig_ms,c1_elig_ms,a_engine_ms,c1_engine_ms,c1_mean_candidates,candidate_reduction_pct,parity_ok',
  ];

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

    const runsA = [];
    const runsC1 = [];

    for (let r = 0; r < ds.runs; r++) {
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
          measureBreakdown: r === 0,
          outPath: tmpOut,
        });
        if (eng === 'typescript') runsA.push(res);
        else runsC1.push(res);
      }
    }

    const sumA = summarizeRuns(runsA);
    const sumC1 = summarizeRuns(runsC1);

    const ref = refByScenario[ds.key];
    const hashMatchesRef =
      !!ref &&
      runsA[0].corpus.corpus_sha256 === ref.corpus_sha256 &&
      runsA[0].corpus.searchable_chunks === ref.searchable_chunks;

    const parityOk = JSON.stringify(runsA[0].hit_digests) === JSON.stringify(runsC1[0].hit_digests);
    const speedup = sumC1.latency.meanMs > 0 ? Math.round((sumA.latency.meanMs / sumC1.latency.meanMs) * 100) / 100 : 0;
    const latRedPct = pctReduction(sumA.latency.meanMs, sumC1.latency.meanMs);
    const cpuRedPct = pctReduction(sumA.cpu_ms_per_query, sumC1.cpu_ms_per_query);
    const buildDeltaPct = pctChange(sumA.cold_build_ms, sumC1.cold_build_ms);
    const rssDeltaPct = pctChange(sumA.memory.search_peak_rss_bytes, sumC1.memory.search_peak_rss_bytes);

    metrics[ds.key] = { group_a: sumA, group_c1: sumC1 };
    correctness[ds.key] = {
      query_count: Object.keys(runsA[0].hit_digests).length,
      parity_ok: parityOk,
    };
    corpusMeta[ds.key] = {
      ...runsA[0].corpus,
      reference_corpus_sha256: ref?.corpus_sha256 ?? null,
      reference_searchable_chunks: ref?.searchable_chunks ?? null,
      corpus_hash_matches_reference: hashMatchesRef,
      vocabulary_size_c1: sumC1.inverted_index?.vocabulary_size ?? null,
      total_posting_entries: sumC1.inverted_index?.total_posting_entries ?? null,
      avg_posting_length: sumC1.inverted_index?.avg_posting_length ?? null,
      max_posting_length: sumC1.inverted_index?.max_posting_length ?? null,
    };

    const bdA = sumA.stage_breakdown;
    const bdC1 = sumC1.stage_breakdown;
    eligibilityAudit[ds.key] = {
      chunks: sumA.chunk_count,
      group_a: bdA,
      group_c1: bdC1,
    };

    comparison[ds.key] = {
      chunk_count: sumA.chunk_count,
      corpus_hash_matches_reference: hashMatchesRef,
      a_mean_ms: sumA.latency.meanMs,
      c1_mean_ms: sumC1.latency.meanMs,
      speedup_x: speedup,
      latency_reduction_pct: latRedPct,
      a_p50_ms: sumA.latency.p50Ms,
      c1_p50_ms: sumC1.latency.p50Ms,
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
      a_eligibility_ms: bdA?.eligibility_filtering_mean_ms ?? null,
      c1_eligibility_ms: bdC1?.eligibility_filtering_mean_ms ?? null,
      a_engine_search_ms: bdA?.engine_search_mean_ms ?? null,
      c1_engine_search_ms: bdC1?.engine_search_mean_ms ?? null,
      engine_speedup_x:
        bdA?.engine_search_mean_ms && bdC1?.engine_search_mean_ms
          ? Math.round((bdA.engine_search_mean_ms / bdC1.engine_search_mean_ms) * 100) / 100
          : null,
      mean_candidates: sumC1.inverted_index?.mean_candidates ?? null,
      max_candidates: sumC1.inverted_index?.max_candidates ?? null,
      candidate_reduction_pct: sumC1.inverted_index?.candidate_reduction_pct ?? null,
      parity_ok: parityOk,
    };

    csvRows.push(
      [
        ds.key,
        sumA.chunk_count,
        hashMatchesRef,
        sumA.latency.meanMs,
        sumC1.latency.meanMs,
        speedup,
        latRedPct,
        sumA.latency.p50Ms,
        sumC1.latency.p50Ms,
        sumA.latency.p95Ms,
        sumC1.latency.p95Ms,
        sumA.latency.p99Ms,
        sumC1.latency.p99Ms,
        sumA.cpu_ms_per_query,
        sumC1.cpu_ms_per_query,
        comparison[ds.key].a_peak_rss_mb,
        comparison[ds.key].c1_peak_rss_mb,
        sumA.cold_build_ms,
        sumC1.cold_build_ms,
        comparison[ds.key].a_eligibility_ms,
        comparison[ds.key].c1_eligibility_ms,
        comparison[ds.key].a_engine_search_ms,
        comparison[ds.key].c1_engine_search_ms,
        comparison[ds.key].mean_candidates,
        comparison[ds.key].candidate_reduction_pct,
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
    `# Group C Phase C1.1 — Corrected Benchmark (Group A vs Group C1 Inverted Index)`,
    '',
    `- Run ID: \`${runId}\``,
    `- Commit: \`${git.sha}\` (branch \`${git.branch}\`)`,
    `- Node.js: ${envInfo.node_version} (${envInfo.platform})`,
    `- Harness: shared \`benchmarks/scripts/comparative-worker.mjs\``,
    `- Reference Frozen Corpus: \`group-a-vs-b-2026-12-15T18-31-18-541Z-11b62c4\``,
    '',
    '| Dataset | Chunks | Hash Match | A Mean (ms) | C1 Mean (ms) | Speedup | A Elig (ms) | A Engine (ms) | C1 Engine (ms) | Engine Speedup | Mean Cand. | Cand. Red | Parity |',
    '|---|---:|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|',
    ...Object.entries(comparison).map(
      ([k, c]) =>
        `| ${k} | ${c.chunk_count} | ${c.corpus_hash_matches_reference ? 'MATCH' : 'DIFF'} | ${c.a_mean_ms} | ${c.c1_mean_ms} | ${c.speedup_x}x | ${c.a_eligibility_ms} | ${c.a_engine_search_ms} | ${c.c1_engine_search_ms} | ${c.engine_speedup_x}x | ${c.mean_candidates} | ${c.candidate_reduction_pct}% | ${c.parity_ok ? 'PASS' : 'FAIL'} |`,
    ),
    '',
  ].join('\n');

  fs.writeFileSync(path.join(outDir, 'report.md'), md);

  // Save Phase C1.1 Eligibility Optimization Investigation (audit-only, no code change)
  fs.writeFileSync(path.join(invDir, 'phase-c1-1-eligibility-audit.json'), JSON.stringify(eligibilityAudit, null, 2));
  const eligMd = [
    '# Phase C1.1 — Eligibility Filtering Bottleneck Audit',
    '',
    `- Generated: ${envInfo.generated_at}`,
    `- Purpose: Memisahkan biaya eligibility filtering di \`RagService\` vs pencarian di internal engine sebelum C2+.`,
    '',
    '| Dataset | Chunks | C1 Elig Total (ms) | `manualMatches` (ms) | Metadata Check (ms) | Alloc `ids`/`Set` (ms) | C1 Engine Search (ms) | Citation Build (ms) | Engine Mask (ms) |',
    '|---|---:|---:|---:|---:|---:|---:|---:|---:|',
    ...Object.entries(eligibilityAudit).map(([k, v]) => {
      const b = v.group_c1;
      const int = b?.engine_internal;
      return `| ${k} | ${v.chunks} | ${b?.eligibility_filtering_mean_ms} | ${b?.manual_matches_mean_ms} | ${b?.metadata_check_mean_ms} | ${b?.eligible_alloc_mean_ms} | ${b?.engine_search_mean_ms} | ${b?.citation_construction_mean_ms} | ${int?.mask_mean_ms ?? '-'} |`;
    }),
    '',
    '## Evaluasi Konseptual (Belum Diimplementasikan)',
    '',
    '1. **Metadata Eligibility Index**: Pre-index `kind` (`manual` vs `history`), `scope`, dan `component_id` saat `build()` sehingga subset `eligibleIds` dapat diambil dalam $O(|E|)$ atau langsung sebagai bitmask tanpa iterasi string/object semua `N` chunk setiap query.',
    '2. **Candidate-First Eligibility Validation**: Pada inverted index, skor hanya dihitung untuk $|C|$ kandidat, lalu validasi `manualMatches` + `identity_status === "verified"` + demo isolation dijalankan pada kandidat (atau via bitmask yang di-cache per `(kind, component.id, identity_status)`).',
    '3. **Kepatuhan Kebijakan**: Seluruh aturan `manualMatches` (manufacturer, model, series, document_number, revision, url, `identity_status === "verified"`, `verified_by`, `demo_session_id IS NULL`, `pump.is_demo IS DISTINCT FROM true`) harus tetap 100% identik.',
    '',
  ].join('\n');
  fs.writeFileSync(path.join(invDir, 'phase-c1-1-eligibility-audit.md'), eligMd);

  fs.rmSync(TEMP_ROOT, { recursive: true, force: true });
  process.stdout.write(`${md}\nSaved to: ${outDir}\n`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
