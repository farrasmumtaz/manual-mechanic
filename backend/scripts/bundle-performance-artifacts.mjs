import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const BACKEND_DIR = path.resolve(__dirname, '..');
const RESULTS_ROOT = path.resolve(BACKEND_DIR, '..', 'benchmarks', 'results');
const OUT_FILE = path.join(BACKEND_DIR, 'assets', 'performance-lab-snapshot.json');

function readJsonIfExists(filePath) {
  if (!fs.existsSync(filePath)) return null;
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function sanitizeComparison(comparison, environment) {
  if (environment && typeof environment === 'object') {
    delete environment.env;
  }
  if (Array.isArray(comparison?.comparisons)) {
    for (const row of comparison.comparisons) {
      if (row?.rust_group_b?.engine_info?.nativeBinaryPath) {
        row.rust_group_b.engine_info.nativeBinaryPath =
          row.rust_group_b.engine_info.nativeBinaryPath.split(/[\\/]/).pop() ??
          row.rust_group_b.engine_info.nativeBinaryPath;
      }
      const tsRss = row?.typescript_retest?.memory?.search_peak_rss_bytes;
      const rustRss = row?.rust_group_b?.memory?.search_peak_rss_bytes;
      if (row?.delta && typeof tsRss === 'number' && tsRss > 0 && typeof rustRss === 'number') {
        row.delta.memory_reduction_pct = Math.round(((tsRss - rustRss) / tsRss) * 10000) / 100;
        row.delta.memory_usage_change_pct = Math.round(((rustRss - tsRss) / tsRss) * 10000) / 100;
      }
    }
  }
  return { comparison, environment };
}

const comparisonDir = path.join(RESULTS_ROOT, 'comparison');
if (!fs.existsSync(comparisonDir)) {
  if (fs.existsSync(OUT_FILE)) {
    console.log('benchmarks/results not present; keeping existing performance-lab-snapshot.json');
    process.exit(0);
  }
  console.log('benchmarks/results not present; skipping snapshot bundle');
  process.exit(0);
}

const runIds = fs
  .readdirSync(comparisonDir, { withFileTypes: true })
  .filter((d) => !d.isSymbolicLink() && d.isDirectory() && /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/.test(d.name))
  .map((d) => d.name)
  .sort()
  .reverse();

const availableRuns = [];
const runs = {};
for (const id of runIds) {
  const runPath = path.join(comparisonDir, id);
  const rawComparison = readJsonIfExists(path.join(runPath, 'comparison.json'));
  const rawEnv = readJsonIfExists(path.join(runPath, 'environment.json'));
  const corpus = readJsonIfExists(path.join(runPath, 'corpus.json'));
  const correctness = readJsonIfExists(path.join(runPath, 'correctness.json'));
  const { comparison, environment } = sanitizeComparison(rawComparison, rawEnv);
  availableRuns.push({
    run_id: id,
    timestamp: environment?.timestamp ?? null,
    experiment: environment?.experiment ?? 'Comparative Benchmark',
    commit_sha: environment?.git?.sha ?? null,
  });
  runs[id] = {
    run_id: id,
    environment,
    corpus,
    correctness,
    comparisons: comparison?.comparisons ?? [],
  };
}

const rev1Dir = path.join(RESULTS_ROOT, 'baseline', '2026-12-15T15-10-20-733Z-7fba5f5');
const rev2Dir = path.join(RESULTS_ROOT, 'baseline', 'rev2-2026-12-15T15-29-03-920Z-c79aad5');
const rev1Metrics = readJsonIfExists(path.join(rev1Dir, 'metrics.json'));
const rev1Env = readJsonIfExists(path.join(rev1Dir, 'environment.json'));
const rev2Metrics = readJsonIfExists(path.join(rev2Dir, 'metrics.json'));
const rev2Env = readJsonIfExists(path.join(rev2Dir, 'environment.json'));
const investigation = readJsonIfExists(path.join(RESULTS_ROOT, 'investigations', 'rev1-vs-rev2-investigation.json'));

const payload = {
  schema_version: '3.0.0',
  default_run_id: runIds[0] ?? null,
  base: {
    schema_version: '3.0.0',
    supported_groups: ['A', 'B', 'C', 'D'],
    available_runs: availableRuns,
    historical_baselines: {
      rev1: rev1Metrics ? { run_id: rev1Metrics.run_id, environment: rev1Env, scenarios: rev1Metrics.scenarios } : null,
      rev2: rev2Metrics
        ? {
            run_id: rev2Metrics.run_id,
            environment: rev2Env,
            scenarios: rev2Metrics.scenarios,
            instrumentation_overhead: rev2Metrics.instrumentation_overhead ?? null,
            known_limitations: rev2Metrics.known_limitations ?? [],
          }
        : null,
    },
    investigation: investigation
      ? {
          ...investigation,
          conclusion: [
            'Perlambatan Rev2 tidak berhasil direproduksi pada pengujian terkontrol. Kondisi host sementara merupakan kemungkinan penyebab, tetapi CPU throttling, background workload, dan penyebab spesifik lainnya belum terkonfirmasi.',
            'Untuk comparative benchmark final, gunakan corpus dan query hash yang sama, independent process runs, release build, serta urutan pengujian TypeScript dan Rust yang bergantian.',
          ],
        }
      : null,
  },
  runs,
};

fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
fs.writeFileSync(OUT_FILE, JSON.stringify(payload), 'utf8');
console.log(`Bundled sanitized Performance Lab snapshot (${runIds.length} runs) -> ${OUT_FILE}`);
