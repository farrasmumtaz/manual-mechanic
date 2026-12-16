import { execFileSync, execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeSyntheticCorpus } from './synthetic-corpus.mjs';

const require = createRequire(import.meta.url);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..', '..');
const BACKEND_DIR = path.join(ROOT_DIR, 'backend');
const BENCH_DIR = path.join(ROOT_DIR, 'benchmarks');
const WORKER_PATH = path.join(__dirname, 'comparative-worker.mjs');
const KNOWLEDGE_DIR = path.join(BACKEND_DIR, 'knowledge');
const I2_QUERIES_PATH = path.join(ROOT_DIR, 'docs', 'testing', 'i2-datasets', 'i2a-retrieval-queries.v1.json');

const { CONFIG } = require(path.join(BACKEND_DIR, 'dist', 'config.js'));
const { RagService } = require(path.join(BACKEND_DIR, 'dist', 'rag', 'rag.service.js'));

function safeRun(cmd) {
  try { return execSync(cmd, { cwd: ROOT_DIR, encoding: 'utf8' }).trim(); } catch { return 'unknown'; }
}

const r4 = (v) => Math.round(v * 10000) / 10000;
const pctReduction = (b, n) => (b ? Math.round(((b - n) / b) * 10000) / 100 : 0);
const pctImprovement = (b, n) => (b ? Math.round(((n - b) / b) * 10000) / 100 : 0);
const mib = (bytes) => Number((bytes / 1048576).toFixed(2));

function summarizeRuns(runs) {
  const meanOf = (fn) => r4(runs.map(fn).reduce((a, b) => a + b, 0) / runs.length);
  const maxOf = (fn) => Math.max(...runs.map(fn));
  const totalCompleted = runs.reduce((a, r) => a + r.completed_queries, 0);
  const totalWall = runs.reduce((a, r) => a + r.total_wall_ms, 0);
  const all = [];
  for (const r of runs) for (const row of r.raw_rows) all.push(row.latency_ms);
  all.sort((a, b) => a - b);
  const n = all.length;
  const pct = (p) => all[Math.min(n - 1, Math.max(0, Math.ceil((p / 100) * n) - 1))];
  const mean = all.reduce((a, b) => a + b, 0) / n;
  const variance = all.reduce((acc, v) => acc + (v - mean) ** 2, 0) / n;
  const median = n % 2 === 1 ? all[(n - 1) / 2] : (all[n / 2 - 1] + all[n / 2]) / 2;
  return {
    independent_runs: runs.length,
    total_samples: n,
    cold_build_ms: meanOf((r) => r.cold_build_ms),
    rebuild_mean_ms: meanOf((r) => r.rebuild_mean_ms),
    latency: { minMs: r4(all[0]), maxMs: r4(all[n - 1]), meanMs: r4(mean), medianMs: r4(median), p50Ms: r4(pct(50)), p95Ms: r4(pct(95)), p99Ms: r4(pct(99)), stddevMs: r4(Math.sqrt(variance)) },
    qps: Math.round((totalCompleted / (totalWall / 1000)) * 100) / 100,
    cpu_ms_per_query: meanOf((r) => r.cpu_ms_per_query),
    memory: {
      initial_rss_bytes: Math.round(meanOf((r) => r.memory.initial_rss_bytes)),
      steady_state_rss_bytes: Math.round(meanOf((r) => r.memory.steady_state_rss_bytes)),
      search_peak_rss_bytes: maxOf((r) => r.memory.search_peak_rss_bytes),
      rebuild_peak_rss_bytes: maxOf((r) => r.memory.rebuild_peak_rss_bytes),
      os_peak_working_set_bytes: maxOf((r) => r.memory.os_peak_working_set_bytes || 0),
    },
    runtime: {
      gc_count_total: runs.reduce((a, r) => a + (r.runtime?.gc_count ?? 0), 0),
      event_loop_delay_p99_ms: meanOf((r) => r.runtime?.event_loop_delay_p99_ms ?? 0),
      event_loop_utilization: meanOf((r) => r.runtime?.event_loop_utilization ?? 0),
    },
    engine_info: runs[0].engine_info,
  };
}

function delta(base, next) {
  return {
    latency_speedup_x: next.latency.meanMs > 0 ? Math.round((base.latency.meanMs / next.latency.meanMs) * 100) / 100 : 0,
    latency_reduction_pct: pctReduction(base.latency.meanMs, next.latency.meanMs),
    throughput_improvement_pct: pctImprovement(base.qps, next.qps),
    index_build_improvement_pct: pctReduction(base.cold_build_ms, next.cold_build_ms),
    search_peak_rss_reduction_pct: pctReduction(base.memory.search_peak_rss_bytes, next.memory.search_peak_rss_bytes),
    cpu_reduction_pct: pctReduction(base.cpu_ms_per_query, next.cpu_ms_per_query),
  };
}

function runWorker({ engine, knowledgeDir, historyPath, queriesPath, warmup, reps, outPath }) {
  execFileSync(
    process.execPath,
    ['--expose-gc', WORKER_PATH, `--engine=${engine}`, `--knowledge-dir=${knowledgeDir}`, `--history-path=${historyPath}`, `--queries-path=${queriesPath}`, `--warmup=${warmup}`, `--reps=${reps}`, '--measure-overhead=0', '--measure-breakdown=0', `--out=${outPath}`],
    { cwd: BACKEND_DIR, stdio: 'inherit' },
  );
  return JSON.parse(fs.readFileSync(outPath, 'utf8'));
}

async function evaluateI2QualityForEngine(engine, historyPath) {
  CONFIG.KNOWLEDGE_DIR = KNOWLEDGE_DIR;
  const raw = JSON.parse(fs.readFileSync(historyPath, 'utf8'));
  const rows = Array.isArray(raw) ? raw : raw.records;
  const db = {
    q: async (sql) =>
      sql.includes('FROM case_history')
        ? rows.filter((h) => h.verified === true && h.verified_by != null && h.verified_at != null && h.demo_session_id == null && h.pump_is_demo !== true)
        : [],
  };
  const rag = new RagService(db, { engine, allowFallback: false });
  const chunks = await rag.build();
  const qData = JSON.parse(fs.readFileSync(I2_QUERIES_PATH, 'utf8'));

  let relTotal = 0; let relRecalled = 0; let pAt3Sum = 0; let mrrSum = 0;
  let appTotal = 0; let appPass = 0;
  let noRelTotal = 0; let noRelAbstain = 0;
  let citValid = 0; let citDenom = 0;
  const digests = {};

  for (const q of qData.queries) {
    let hits = [];
    if (q.context === 'asset_diagnosis') {
      hits = await rag.search(q.query, 3, 'manual', q.filters?.component);
    } else {
      const exp = await rag.exploreKnowledge(q.query, q.filters || {});
      hits = exp.hits;
    }
    digests[q.id] = hits.map((h) => ({ citation: h.citation, score: h.score }));

    if (q.category === 'applicability') {
      appTotal++;
      const ok = q.expect_specific_blocked ? !hits.some((h) => h.scope === 'specific') : hits.length === 0;
      if (ok) appPass++;
    } else if (q.expect_relevant) {
      relTotal++;
      const matchFn = (h) =>
        (!q.expected_locator || h.locator === q.expected_locator) &&
        (!q.expected_doc_number || h.document?.document_number === q.expected_doc_number);
      const idx = hits.findIndex(matchFn);
      if (idx >= 0) { relRecalled++; mrrSum += 1 / (idx + 1); }
      pAt3Sum += hits.length > 0 ? hits.filter(matchFn).length / Math.min(3, hits.length) : 0;
      if (q.context === 'knowledge_exploration') {
        citDenom++;
        if (hits.length > 0 && hits.every((h) => Boolean(h.citation && h.locator && h.source))) citValid++;
      }
    } else {
      noRelTotal++;
      if (!hits.length || hits[0].score < 0.08) noRelAbstain++;
    }
  }

  return {
    engine,
    chunks,
    recall_at_3: r4(relRecalled / relTotal),
    precision_at_3: r4(pAt3Sum / relTotal),
    mrr: r4(mrrSum / relTotal),
    applicability_compliance: r4(appPass / appTotal),
    no_relevant_abstention: r4(noRelAbstain / noRelTotal),
    citation_validity: r4(citValid / citDenom),
    denominators: { relevant: relTotal, applicability: appTotal, no_relevant: noRelTotal, citation: citDenom },
    digests,
  };
}

async function main() {
  const gitSha = safeRun('git rev-parse --short HEAD');
  const fullSha = safeRun('git rev-parse HEAD');
  const gitBranch = safeRun('git branch --show-current');
  const gitDirty = safeRun('git status --short').length > 0;
  const rustcVersion = safeRun('rustc --version');
  const runId = `final-current-kb-${new Date().toISOString().replace(/[:.]/g, '-')}-${gitSha}`;
  const outDir = path.join(BENCH_DIR, 'results', 'comparison', runId);
  fs.mkdirSync(outDir, { recursive: true });

  const queriesPath = path.join(BENCH_DIR, 'fixtures', 'queries.json');
  const queriesHash = createHash('sha256').update(fs.readFileSync(queriesPath)).digest('hex');
  const actualHistoryPath = path.join(BENCH_DIR, 'fixtures', 'history-fixture.json');

  const plan = [
    { name: 'actual', size: 0, warmup: 2, reps: 10, runs: 3 },
    { name: 'synthetic_100', size: 100, warmup: 2, reps: 10, runs: 3 },
    { name: 'synthetic_1000', size: 1000, warmup: 2, reps: 10, runs: 3 },
    { name: 'synthetic_5000', size: 5000, warmup: 1, reps: 5, runs: 3 },
    { name: 'synthetic_10000', size: 10000, warmup: 1, reps: 5, runs: 3 },
    { name: 'synthetic_50000', size: 50000, warmup: 1, reps: 2, runs: 3 },
    { name: 'synthetic_100000', size: 100000, warmup: 1, reps: 2, runs: 3 },
  ];
  const engines = ['typescript', 'rust', 'typescript-c3'];
  const roundOrders = [
    ['typescript', 'rust', 'typescript-c3'],
    ['rust', 'typescript-c3', 'typescript'],
    ['typescript-c3', 'typescript', 'rust'],
  ];

  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-final-kb-'));
  const comparisons = [];
  const corpusManifest = { actual: null, synthetic: [] };
  const correctnessScenarios = [];
  const csvRows = ['scenario,round_orders,chunks,samples_per_engine,a_mean_ms,b_mean_ms,c3_mean_ms,a_p50_ms,b_p50_ms,c3_p50_ms,a_p95_ms,b_p95_ms,c3_p95_ms,a_p99_ms,b_p99_ms,c3_p99_ms,a_qps,b_qps,c3_qps,a_cpu_ms_q,b_cpu_ms_q,c3_cpu_ms_q,a_rss_mib,b_rss_mib,c3_rss_mib,a_build_ms,b_build_ms,c3_build_ms,a_rebuild_ms,b_rebuild_ms,c3_rebuild_ms,parity_a_b,parity_a_c3'];

  try {
    for (const sc of plan) {
      let knowledgeDir = KNOWLEDGE_DIR;
      let historyPath = actualHistoryPath;
      if (sc.size > 0) {
        knowledgeDir = path.join(tmpRoot, sc.name);
        const { historyRows } = writeSyntheticCorpus(knowledgeDir, sc.size, 20261215);
        historyPath = path.join(tmpRoot, `${sc.name}-history.json`);
        fs.writeFileSync(historyPath, JSON.stringify({ records: historyRows }), 'utf8');
      }

      const byEngine = { typescript: [], rust: [], 'typescript-c3': [] };
      for (let r = 0; r < sc.runs; r++) {
        for (const eng of roundOrders[r]) {
          console.log(`[final-kb] ${sc.name} round=${r + 1}/3 engine=${eng}`);
          byEngine[eng].push(runWorker({ engine: eng, knowledgeDir, historyPath, queriesPath, warmup: sc.warmup, reps: sc.reps, outPath: path.join(tmpRoot, `${sc.name}-${eng}-${r}.json`) }));
        }
      }

      const A = summarizeRuns(byEngine.typescript);
      const B = summarizeRuns(byEngine.rust);
      const C3 = summarizeRuns(byEngine['typescript-c3']);
      const corpus = byEngine.typescript[0].corpus;
      const dig = (e) => JSON.stringify(byEngine[e][0].hit_digests);
      const parityAB = dig('typescript') === dig('rust');
      const parityAC3 = dig('typescript') === dig('typescript-c3');

      if (sc.name === 'actual') corpusManifest.actual = corpus;
      else corpusManifest.synthetic.push({ scenario: sc.name, ...corpus });

      correctnessScenarios.push({
        scenario: sc.name,
        chunks: corpus.searchable_chunks,
        parity_a_vs_b: parityAB,
        parity_a_vs_c3: parityAC3,
        queries_compared: Object.keys(byEngine.typescript[0].hit_digests).length,
      });

      comparisons.push({
        scenario: sc.name,
        chunks: corpus.searchable_chunks,
        samples_per_engine: A.total_samples,
        p99_representative: A.total_samples >= 100,
        parity_ok: parityAB && parityAC3,
        typescript_retest: A,
        rust_group_b: B,
        typescript_c3: C3,
        delta: delta(A, B),
        delta_c3_vs_a: delta(A, C3),
      });

      csvRows.push([
        sc.name, 'R1:A-B-C3|R2:B-C3-A|R3:C3-A-B', corpus.searchable_chunks, A.total_samples,
        A.latency.meanMs, B.latency.meanMs, C3.latency.meanMs,
        A.latency.p50Ms, B.latency.p50Ms, C3.latency.p50Ms,
        A.latency.p95Ms, B.latency.p95Ms, C3.latency.p95Ms,
        A.latency.p99Ms, B.latency.p99Ms, C3.latency.p99Ms,
        A.qps, B.qps, C3.qps,
        A.cpu_ms_per_query, B.cpu_ms_per_query, C3.cpu_ms_per_query,
        mib(A.memory.search_peak_rss_bytes), mib(B.memory.search_peak_rss_bytes), mib(C3.memory.search_peak_rss_bytes),
        A.cold_build_ms, B.cold_build_ms, C3.cold_build_ms,
        A.rebuild_mean_ms, B.rebuild_mean_ms, C3.rebuild_mean_ms,
        parityAB, parityAC3,
      ].join(','));
    }
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }

  // I2 40-query quality evaluation across A, B, C3
  const qA = await evaluateI2QualityForEngine('typescript', actualHistoryPath);
  const qB = await evaluateI2QualityForEngine('rust', actualHistoryPath);
  const qC3 = await evaluateI2QualityForEngine('typescript-c3', actualHistoryPath);
  const i2ParityAB = JSON.stringify(qA.digests) === JSON.stringify(qB.digests);
  const i2ParityAC3 = JSON.stringify(qA.digests) === JSON.stringify(qC3.digests);

  const qualityMetrics = {
    schema_version: '1.0',
    evaluated_at: new Date().toISOString(),
    i2_parity_a_vs_b: i2ParityAB,
    i2_parity_a_vs_c3: i2ParityAC3,
    engines: {
      typescript: { ...qA, digests: undefined },
      rust: { ...qB, digests: undefined },
      'typescript-c3': { ...qC3, digests: undefined },
    },
  };

  const metadata = {
    schema_version: '3.0.0',
    run_id: runId,
    timestamp: new Date().toISOString(),
    git: { sha: gitSha, fullSha, branch: gitBranch, dirty: gitDirty },
    hardware: { cpu_model: os.cpus()[0]?.model ?? 'unknown', logical_cpus: os.cpus().length, total_ram_bytes: os.totalmem() },
    os: { platform: os.platform(), release: os.release(), arch: os.arch() },
    node_version: process.version,
    rust_version: rustcVersion,
    native_target: comparisons[0]?.rust_group_b?.engine_info ?? null,
    gc_config: '--expose-gc (independent processes per engine per round)',
    execution_order: ['Round 1: A -> B -> C3', 'Round 2: B -> C3 -> A', 'Round 3: C3 -> A -> B'],
    corpus_hash_actual: corpusManifest.actual?.corpus_sha256 ?? null,
    query_fixture_hash_sha256: queriesHash,
    sample_plan: plan,
    limitations: [
      '50k and 100k scenarios use 60 total samples per engine (p99 less representative than <=10k).',
      'QPS is isolated retrieval benchmark throughput, not production HTTP capacity.',
    ],
  };

  const md = [
    '# Final Current Knowledge Benchmark (Group A vs Group B vs Group C3)',
    '',
    `- **Run ID:** \`${runId}\``,
    `- **Commit:** \`${fullSha}\` (branch \`${gitBranch}\`)`,
    `- **Actual Corpus:** ${corpusManifest.actual?.searchable_chunks} chunks (SHA-256: \`${corpusManifest.actual?.corpus_sha256}\`)`,
    `- **Hardware:** ${metadata.hardware.cpu_model} (${metadata.hardware.logical_cpus} logical CPUs), Node ${metadata.node_version}, ${rustcVersion}`,
    '',
    '| Scenario | Chunks | A mean (ms) | B mean (ms) | C3 mean (ms) | C3 Speedup vs A | A RSS (MiB) | B RSS (MiB) | C3 RSS (MiB) | Parity A=B / A=C3 |',
    '| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |',
    ...comparisons.map((c) => `| ${c.scenario} | ${c.chunks} | ${c.typescript_retest.latency.meanMs} | ${c.rust_group_b.latency.meanMs} | ${c.typescript_c3.latency.meanMs} | ${c.delta_c3_vs_a.latency_speedup_x}x | ${mib(c.typescript_retest.memory.search_peak_rss_bytes)} | ${mib(c.rust_group_b.memory.search_peak_rss_bytes)} | ${mib(c.typescript_c3.memory.search_peak_rss_bytes)} | ${c.parity_ok ? 'PASS' : 'FAIL'} |`),
    '',
    `I2 40-query parity: A=B (${i2ParityAB}), A=C3 (${i2ParityAC3}).`,
  ];

  const w = (f, d) => fs.writeFileSync(path.join(outDir, f), typeof d === 'string' ? d : JSON.stringify(d, null, 2), 'utf8');
  w('metadata.json', metadata);
  w('corpus-manifest.json', corpusManifest);
  w('raw-results.csv', csvRows.join('\n'));
  w('comparison.json', { schema_version: '3.0.0', run_id: runId, comparisons });
  w('correctness-results.json', { scenarios: correctnessScenarios, i2_parity_a_vs_b: i2ParityAB, i2_parity_a_vs_c3: i2ParityAC3 });
  w('quality-metrics.json', qualityMetrics);
  w('report.md', md.join('\n'));
  console.log(`\nSaved final current-KB benchmark to: ${outDir}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
