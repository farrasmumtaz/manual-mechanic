import { execFileSync } from 'node:child_process';
import * as fs from 'node:fs';
import { createRequire } from 'node:module';
import * as path from 'node:path';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..', '..');
const BACKEND_DIR = path.join(ROOT_DIR, 'backend');

const require = createRequire(path.join(BACKEND_DIR, 'package.json'));
const { CONFIG } = require(path.join(BACKEND_DIR, 'dist', 'config.js'));
const { RagService } = require(path.join(BACKEND_DIR, 'dist', 'rag', 'rag.service.js'));

function parseArgs(argv) {
  const opts = {};
  for (const arg of argv) {
    const idx = arg.indexOf('=');
    if (arg.startsWith('--') && idx > 2) {
      opts[arg.slice(2, idx)] = arg.slice(idx + 1);
    }
  }
  return opts;
}

function makeMockDb(historyRows) {
  return {
    q: async (sql) => {
      if (sql.includes('FROM case_history')) {
        return historyRows.filter(
          (h) =>
            h.verified === true &&
            h.verified_by != null &&
            h.verified_at != null &&
            h.demo_session_id == null &&
            h.pump_is_demo !== true,
        );
      }
      return [];
    },
  };
}

function sampleOsPeakWorkingSetBytes() {
  if (process.platform === 'win32') {
    try {
      const out = execFileSync(
        'powershell.exe',
        ['-NoProfile', '-Command', `(Get-Process -Id ${process.pid}).PeakWorkingSet64`],
        { encoding: 'utf8', timeout: 4000 },
      ).trim();
      const val = Number(out);
      return Number.isFinite(val) ? val : 0;
    } catch {
      return 0;
    }
  }
  return 0;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const engine = opts.engine === 'typescript-optimized' ? 'typescript-optimized' : 'typescript';
  const knowledgeDir = opts['knowledge-dir'];
  const historyPath = opts['history-path'];
  const queriesPath = opts['queries-path'];
  const warmupRuns = Number(opts.warmup || 2);
  const repetitions = Number(opts.reps || 5);
  const outPath = opts.out;

  const histRaw = JSON.parse(fs.readFileSync(historyPath, 'utf8'));
  const historyRows = Array.isArray(histRaw) ? histRaw : histRaw.records;
  const queries = JSON.parse(fs.readFileSync(queriesPath, 'utf8'));
  CONFIG.KNOWLEDGE_DIR = knowledgeDir;

  if (typeof global.gc === 'function') global.gc();
  const initialRss = process.memoryUsage().rss;

  const rag = new RagService(makeMockDb(historyRows), { engine, allowFallback: false });
  const tBuild0 = performance.now();
  const chunkCount = await rag.build();
  const coldBuildMs = performance.now() - tBuild0;

  if (typeof global.gc === 'function') global.gc();
  const steadyStateRss = process.memoryUsage().rss;

  // Rebuild timing (1 warm rebuild)
  const tReb0 = performance.now();
  await rag.build();
  const rebuildMeanMs = performance.now() - tReb0;

  // Warm-up
  for (let w = 0; w < warmupRuns; w++) {
    for (const q of queries) {
      await rag.search(q.query, q.k || 3, q.kind || undefined, q.component || undefined);
    }
  }
  if (typeof global.gc === 'function') global.gc();

  let searchPeakRss = process.memoryUsage().rss;
  const cpuStart = process.cpuUsage();
  const wallStart = performance.now();
  const rawRows = [];
  const candidateCounts = [];
  const paritySignatures = [];

  for (let rep = 0; rep < repetitions; rep++) {
    for (let qi = 0; qi < queries.length; qi++) {
      const q = queries[qi];
      const t0 = performance.now();
      const hits = await rag.search(q.query, q.k || 3, q.kind || undefined, q.component || undefined);
      const dt = performance.now() - t0;
      rawRows.push({ rep, query_id: q.id || `q${qi}`, latency_ms: Math.round(dt * 10000) / 10000 });

      const diag = rag.getOptimizedDiagnostics();
      if (diag) {
        candidateCounts.push(diag.lastCandidateCount);
      } else {
        candidateCounts.push(chunkCount);
      }

      if (rep === 0) {
        paritySignatures.push(hits.map((h) => `${h.id}:${h.score}:${h.source}:${h.locator}`).join('|'));
      }
    }
    const rssNow = process.memoryUsage().rss;
    if (rssNow > searchPeakRss) searchPeakRss = rssNow;
  }

  const totalWallMs = performance.now() - wallStart;
  const cpuDelta = process.cpuUsage(cpuStart);
  const cpuMsPerQuery = (cpuDelta.user + cpuDelta.system) / 1000 / Math.max(1, rawRows.length);
  const osPeakWorkingSetBytes = sampleOsPeakWorkingSetBytes() || searchPeakRss;
  const diagEnd = rag.getOptimizedDiagnostics();

  const meanCandidates =
    candidateCounts.reduce((a, b) => a + b, 0) / Math.max(1, candidateCounts.length);
  const maxCandidates = candidateCounts.length ? Math.max(...candidateCounts) : 0;
  const candidateReductionPct =
    chunkCount > 0 ? Math.round((1 - meanCandidates / chunkCount) * 10000) / 100 : 0;

  const result = {
    engine,
    chunk_count: chunkCount,
    completed_queries: rawRows.length,
    total_wall_ms: Math.round(totalWallMs * 1000) / 1000,
    cold_build_ms: Math.round(coldBuildMs * 1000) / 1000,
    rebuild_mean_ms: Math.round(rebuildMeanMs * 1000) / 1000,
    cpu_ms_per_query: Math.round(cpuMsPerQuery * 10000) / 10000,
    memory: {
      initial_rss_bytes: initialRss,
      steady_state_rss_bytes: steadyStateRss,
      search_peak_rss_bytes: searchPeakRss,
      os_peak_working_set_bytes: osPeakWorkingSetBytes,
    },
    inverted_index: {
      vocabulary_size: diagEnd?.vocabularySize ?? rag.idf.size,
      total_posting_entries: diagEnd?.totalPostingEntries ?? null,
      avg_posting_length: diagEnd?.avgPostingLength ?? null,
      max_posting_length: diagEnd?.maxPostingLength ?? null,
      mean_candidates: Math.round(meanCandidates * 100) / 100,
      max_candidates: maxCandidates,
      candidate_reduction_pct: candidateReductionPct,
    },
    raw_rows: rawRows,
    parity_signatures: paritySignatures,
  };

  fs.writeFileSync(outPath, JSON.stringify(result));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
