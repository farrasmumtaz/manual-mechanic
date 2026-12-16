import { execFileSync, execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeSyntheticCorpus } from './synthetic-corpus.mjs';

/**
 * Final verification benchmark: Group A (typescript) vs Group B (rust) vs Group C3 (typescript-c3).
 * Reuses the shared comparative-worker.mjs, the frozen corpus generator (seed 20261215), and the
 * same query fixture. Output follows the Performance Lab `comparison/` schema (3.0.0) with an extra
 * `typescript_c3` + `delta_c3_vs_a` field per scenario. No new optimization is introduced here.
 */
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..', '..');
const BACKEND_DIR = path.join(ROOT_DIR, 'backend');
const BENCH_DIR = path.join(ROOT_DIR, 'benchmarks');
const WORKER_PATH = path.join(__dirname, 'comparative-worker.mjs');
const REF_CORPUS_PATH = path.join(BENCH_DIR, 'results', 'comparison', 'group-a-vs-b-2026-12-15T18-31-18-541Z-11b62c4', 'corpus.json');

function gitMeta() {
  const run = (cmd) => execSync(cmd, { cwd: ROOT_DIR, encoding: 'utf8' }).trim();
  try {
    return { sha: run('git rev-parse --short HEAD'), fullSha: run('git rev-parse HEAD'), branch: run('git branch --show-current'), dirty: run('git status --short').length > 0 };
  } catch {
    return { sha: 'unknown', fullSha: 'unknown', branch: 'unknown', dirty: true };
  }
}

const r4 = (v) => Math.round(v * 10000) / 10000;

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
    runtime: { gc_count_total: runs.reduce((a, r) => a + (r.runtime?.gc_count ?? 0), 0) },
    engine_info: runs[0].engine_info,
  };
}

const pctReduction = (b, n) => (b ? Math.round(((b - n) / b) * 10000) / 100 : 0);
const pctImprovement = (b, n) => (b ? Math.round(((n - b) / b) * 10000) / 100 : 0);
const mib = (bytes) => (bytes / 1048576).toFixed(2);

function runWorker({ engine, knowledgeDir, historyPath, queriesPath, warmup, reps, outPath }) {
  execFileSync(
    process.execPath,
    ['--expose-gc', WORKER_PATH, `--engine=${engine}`, `--knowledge-dir=${knowledgeDir}`, `--history-path=${historyPath}`, `--queries-path=${queriesPath}`, `--warmup=${warmup}`, `--reps=${reps}`, '--measure-overhead=0', '--measure-breakdown=0', `--out=${outPath}`],
    { cwd: BACKEND_DIR, stdio: 'inherit' },
  );
  return JSON.parse(fs.readFileSync(outPath, 'utf8'));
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

async function main() {
  const git = gitMeta();
  const runId = `final-a-vs-b-vs-c3-${new Date().toISOString().replace(/[:.]/g, '-')}-${git.sha}`;
  const outDir = path.join(BENCH_DIR, 'results', 'comparison', runId);
  fs.mkdirSync(outDir, { recursive: true });

  const queriesPath = path.join(BENCH_DIR, 'fixtures', 'queries.json');
  const queriesHash = createHash('sha256').update(fs.readFileSync(queriesPath)).digest('hex');
  const actualHistoryPath = path.join(BENCH_DIR, 'fixtures', 'history-fixture.json');
  const refCorpus = JSON.parse(fs.readFileSync(REF_CORPUS_PATH, 'utf8'));
  const refBy = { actual: refCorpus.actual };
  for (const s of refCorpus.synthetic) refBy[s.scenario] = s;

  const plan = [
    { name: 'actual', size: 0, warmup: 2, reps: 10, runs: 2 },
    { name: 'synthetic_1000', size: 1000, warmup: 2, reps: 5, runs: 2 },
    { name: 'synthetic_10000', size: 10000, warmup: 1, reps: 3, runs: 2 },
    { name: 'synthetic_100000', size: 100000, warmup: 1, reps: 2, runs: 1 },
  ];
  const engines = ['typescript', 'rust', 'typescript-c3'];

  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-final-'));
  const rows = [];
  const metricsScenarios = [];
  const corpusRecord = { actual: null, synthetic: [] };
  const correctness = { scenarios: [] };
  const csv = ['scenario,chunks,hash_match,a_mean_ms,b_mean_ms,c3_mean_ms,a_p95_ms,b_p95_ms,c3_p95_ms,a_cpu_ms_q,b_cpu_ms_q,c3_cpu_ms_q,a_peak_rss_mib,b_peak_rss_mib,c3_peak_rss_mib,a_build_ms,b_build_ms,c3_build_ms,parity_a_b,parity_a_c3'];

  try {
    for (const sc of plan) {
      let knowledgeDir = path.join(BACKEND_DIR, 'knowledge');
      let historyPath = actualHistoryPath;
      if (sc.size > 0) {
        knowledgeDir = path.join(tmpRoot, sc.name);
        const { historyRows } = writeSyntheticCorpus(knowledgeDir, sc.size, 20261215);
        historyPath = path.join(tmpRoot, `${sc.name}-history.json`);
        fs.writeFileSync(historyPath, JSON.stringify({ records: historyRows }), 'utf8');
      }
      const byEngine = { typescript: [], rust: [], 'typescript-c3': [] };
      for (let r = 0; r < sc.runs; r++) {
        const order = engines.map((_, i) => engines[(i + r) % engines.length]); // rotating order
        for (const eng of order) {
          console.log(`[final] ${sc.name} run=${r + 1}/${sc.runs} engine=${eng}`);
          byEngine[eng].push(runWorker({ engine: eng, knowledgeDir, historyPath, queriesPath, warmup: sc.warmup, reps: sc.reps, outPath: path.join(tmpRoot, `${sc.name}-${eng}-${r}.json`) }));
        }
      }
      const A = summarizeRuns(byEngine.typescript);
      const B = summarizeRuns(byEngine.rust);
      const C3 = summarizeRuns(byEngine['typescript-c3']);
      const corpus = byEngine.typescript[0].corpus;
      const ref = refBy[sc.name];
      const hashMatch = !!ref && corpus.corpus_sha256 === ref.corpus_sha256 && corpus.searchable_chunks === ref.searchable_chunks;
      if (!hashMatch) throw new Error(`Frozen corpus hash mismatch for ${sc.name}`);
      const dig = (e) => JSON.stringify(byEngine[e][0].hit_digests);
      const parityAB = dig('typescript') === dig('rust');
      const parityAC3 = dig('typescript') === dig('typescript-c3');
      if (sc.name === 'actual') corpusRecord.actual = corpus;
      else corpusRecord.synthetic.push({ scenario: sc.name, ...corpus });
      correctness.scenarios.push({ scenario: sc.name, corpus_hash_matches_reference: hashMatch, parity_a_vs_b: parityAB, parity_a_vs_c3: parityAC3, queries_compared: Object.keys(byEngine.typescript[0].hit_digests).length });

      const chunks = corpus.searchable_chunks;
      rows.push({
        scenario: sc.name, chunks, samples_per_engine: A.total_samples, parity_ok: parityAB && parityAC3,
        typescript_retest: A, rust_group_b: B, typescript_c3: C3,
        delta: delta(A, B), delta_c3_vs_a: delta(A, C3),
      });
      metricsScenarios.push({ scenario: sc.name, chunks, typescript_retest: A, rust_group_b: B, typescript_c3: C3 });
      csv.push([sc.name, chunks, hashMatch, A.latency.meanMs, B.latency.meanMs, C3.latency.meanMs, A.latency.p95Ms, B.latency.p95Ms, C3.latency.p95Ms, A.cpu_ms_per_query, B.cpu_ms_per_query, C3.cpu_ms_per_query, mib(A.memory.search_peak_rss_bytes), mib(B.memory.search_peak_rss_bytes), mib(C3.memory.search_peak_rss_bytes), A.cold_build_ms, B.cold_build_ms, C3.cold_build_ms, parityAB, parityAC3].join(','));
    }
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }

  const rustInfo = rows[0]?.rust_group_b?.engine_info ?? null;
  const env = {
    schema_version: '3.0.0',
    experiment: 'Final Verification: Group A (TypeScript) vs Group B (Rust + NAPI-RS) vs Group C3 (TypeScript compact postings)',
    run_id: runId, timestamp: new Date().toISOString(), git,
    hardware: { cpu_model: os.cpus()[0]?.model ?? 'unknown', logical_cpus: os.cpus().length, total_ram_bytes: os.totalmem() },
    os: { platform: os.platform(), release: os.release(), arch: os.arch() },
    node_version: process.version,
    build_mode: 'release (backend/dist + release .node)',
    native_binary_size_bytes: rustInfo?.nativeBinarySizeBytes ?? null,
    native_init_ms: rustInfo?.nativeInitMs ?? null,
    query_fixture_hash_sha256: queriesHash,
    reference_corpus: 'group-a-vs-b-2026-12-15T18-31-18-541Z-11b62c4/corpus.json',
    memory_unit: 'MiB = bytes / 1048576',
    limitations: ['Bounded scenarios (actual, 1k, 10k, 100k); 100k uses a single run per engine.', 'Single host; no cause is claimed for run-to-run variance.', 'Production engine remains TypeScript (Group A).'],
  };

  const md = [
    '# Final Verification: Group A vs Group B vs Group C3', '',
    `- **Run ID:** \`${runId}\``, `- **Commit:** \`${git.fullSha}\` (branch \`${git.branch}\`, dirty: ${git.dirty})`,
    `- **Hardware:** ${env.hardware.cpu_model} (${env.hardware.logical_cpus} vCPU), Node ${env.node_version}`,
    `- **Query hash:** \`${queriesHash}\`; corpus hash: MATCH untuk semua skenario`, '- **Memori:** MiB (bytes / 1048576)', '',
    '| Skenario | Chunks | A mean | B mean | C3 mean | A p95 | B p95 | C3 p95 | A CPU/q | B CPU/q | C3 CPU/q | A RSS | B RSS | C3 RSS | A build | B build | C3 build | Parity A=B / A=C3 |',
    '| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |',
    ...rows.map((c) => `| ${c.scenario} | ${c.chunks} | ${c.typescript_retest.latency.meanMs} | ${c.rust_group_b.latency.meanMs} | ${c.typescript_c3.latency.meanMs} | ${c.typescript_retest.latency.p95Ms} | ${c.rust_group_b.latency.p95Ms} | ${c.typescript_c3.latency.p95Ms} | ${c.typescript_retest.cpu_ms_per_query} | ${c.rust_group_b.cpu_ms_per_query} | ${c.typescript_c3.cpu_ms_per_query} | ${mib(c.typescript_retest.memory.search_peak_rss_bytes)} | ${mib(c.rust_group_b.memory.search_peak_rss_bytes)} | ${mib(c.typescript_c3.memory.search_peak_rss_bytes)} | ${c.typescript_retest.cold_build_ms} | ${c.rust_group_b.cold_build_ms} | ${c.typescript_c3.cold_build_ms} | ${correctness.scenarios.find((s) => s.scenario === c.scenario).parity_a_vs_b ? 'PASS' : 'FAIL'} / ${correctness.scenarios.find((s) => s.scenario === c.scenario).parity_a_vs_c3 ? 'PASS' : 'FAIL'} |`),
    '',
  ];

  const w = (f, d) => fs.writeFileSync(path.join(outDir, f), typeof d === 'string' ? d : JSON.stringify(d, null, 2), 'utf8');
  w('environment.json', env);
  w('corpus.json', corpusRecord);
  w('metrics.json', { schema_version: '3.0.0', run_id: runId, scenarios: metricsScenarios });
  w('correctness.json', correctness);
  w('comparison.json', { schema_version: '3.0.0', run_id: runId, comparisons: rows });
  w('comparison.csv', csv.join('\n'));
  w('report.md', md.join('\n'));
  console.log(`\nSaved final verification artifacts to: ${outDir}\n${md.join('\n')}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
