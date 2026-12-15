import { execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { monitorEventLoopDelay, performance, PerformanceObserver } from 'node:perf_hooks';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { writeSyntheticCorpus } from './synthetic-corpus.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..', '..');
const BACKEND_DIR = path.join(ROOT_DIR, 'backend');
const BENCH_DIR = path.join(ROOT_DIR, 'benchmarks');

const require = createRequire(path.join(BACKEND_DIR, 'package.json'));
const { CONFIG } = require(path.join(BACKEND_DIR, 'dist', 'config.js'));
const { RagService, tokens, manualMatches } = require(path.join(BACKEND_DIR, 'dist', 'rag', 'rag.service.js'));

function parseArgs(argv) {
  const opts = { mode: 'quick', maxChunks: Infinity };
  for (const arg of argv) {
    if (arg.startsWith('--mode=')) opts.mode = arg.slice(7);
    else if (arg.startsWith('--max-chunks=')) opts.maxChunks = Number(arg.slice(13)) || Infinity;
  }
  return opts;
}

function gitInfo() {
  try {
    const sha = execSync('git rev-parse --short HEAD', { cwd: ROOT_DIR, encoding: 'utf8' }).trim();
    const fullSha = execSync('git rev-parse HEAD', { cwd: ROOT_DIR, encoding: 'utf8' }).trim();
    const branch = execSync('git branch --show-current', { cwd: ROOT_DIR, encoding: 'utf8' }).trim();
    const status = execSync('git status --short', { cwd: ROOT_DIR, encoding: 'utf8' }).trim();
    return { sha, fullSha, branch, dirty: status.length > 0, workingTreeFiles: status ? status.split(/\r?\n/).length : 0 };
  } catch {
    return { sha: 'unknown', fullSha: 'unknown', branch: 'unknown', dirty: true, workingTreeFiles: -1 };
  }
}

function percentile(sorted, p) {
  if (!sorted.length) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[idx];
}

function summarizeLatencies(samplesMs) {
  if (!samplesMs.length) {
    return { count: 0, minMs: 0, maxMs: 0, meanMs: 0, medianMs: 0, p50Ms: 0, p95Ms: 0, p99Ms: 0, stddevMs: 0 };
  }
  const sorted = [...samplesMs].sort((a, b) => a - b);
  const n = sorted.length;
  const sum = sorted.reduce((a, b) => a + b, 0);
  const mean = sum / n;
  const variance = sorted.reduce((acc, v) => acc + (v - mean) ** 2, 0) / n;
  const median = n % 2 === 1 ? sorted[(n - 1) / 2] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2;
  const round4 = (v) => Math.round(v * 10000) / 10000;
  return {
    count: n,
    minMs: round4(sorted[0]),
    maxMs: round4(sorted[n - 1]),
    meanMs: round4(mean),
    medianMs: round4(median),
    p50Ms: round4(percentile(sorted, 50)),
    p95Ms: round4(percentile(sorted, 95)),
    p99Ms: round4(percentile(sorted, 99)),
    stddevMs: round4(Math.sqrt(variance)),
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

function computeCorpusStats(knowledgeDir, historyRows) {
  const mdFiles = fs.existsSync(knowledgeDir) ? fs.readdirSync(knowledgeDir).filter((f) => f.endsWith('.md')).sort() : [];
  let totalUtf8Bytes = 0;
  let totalTokens = 0;
  const vocab = new Set();
  const chunkLengths = [];
  const chunkTokenCounts = [];
  let manualChunkCount = 0;
  const hash = createHash('sha256');

  for (const f of mdFiles) {
    const filePath = path.join(knowledgeDir, f);
    const text = fs.readFileSync(filePath, 'utf8');
    totalUtf8Bytes += Buffer.byteLength(text, 'utf8');
    hash.update(f);
    hash.update(text);

    const parts = text.split(/^## /m).slice(1);
    for (const p of parts) {
      const nl = p.indexOf('\n');
      const head = (nl < 0 ? p : p.slice(0, nl)).trim();
      const body = nl < 0 ? '' : p.slice(nl + 1).trim();
      const m = head.match(/^([\d.]+)\s+(.*)/);
      const chunkText = `${m ? m[2] : head}. ${body}`;
      manualChunkCount++;
      chunkLengths.push(chunkText.length);
      const toks = tokens(chunkText);
      chunkTokenCounts.push(toks.length);
      totalTokens += toks.length;
      for (const t of toks) vocab.add(t);
    }
  }

  const eligibleHistory = historyRows.filter(
    (h) => h.verified === true && h.verified_by != null && h.verified_at != null && h.demo_session_id == null && h.pump_is_demo !== true,
  );
  for (const h of eligibleHistory) {
    const chunkText = `Gejala: ${h.symptoms}. Jenis gangguan: ${h.fault}. Penyebab: ${h.root_cause}. Tindakan: ${h.action}.`;
    totalUtf8Bytes += Buffer.byteLength(chunkText, 'utf8');
    hash.update(h.id);
    hash.update(chunkText);
    chunkLengths.push(chunkText.length);
    const toks = tokens(chunkText);
    chunkTokenCounts.push(toks.length);
    totalTokens += toks.length;
    for (const t of toks) vocab.add(t);
  }

  const totalChunks = manualChunkCount + eligibleHistory.length;
  const sumLen = chunkLengths.reduce((a, b) => a + b, 0);
  const minLen = chunkLengths.length ? Math.min(...chunkLengths) : 0;
  const maxLen = chunkLengths.length ? Math.max(...chunkLengths) : 0;

  return {
    source_files: mdFiles.length,
    searchable_chunks: totalChunks,
    manual_chunks: manualChunkCount,
    maintenance_history_chunks: eligibleHistory.length,
    history_fixture_total_rows: historyRows.length,
    total_utf8_bytes: totalUtf8Bytes,
    total_tokens: totalTokens,
    unique_vocabulary: vocab.size,
    avg_chunk_length_chars: totalChunks ? Math.round((sumLen / totalChunks) * 100) / 100 : 0,
    min_chunk_length_chars: minLen,
    max_chunk_length_chars: maxLen,
    avg_chunk_length_tokens: totalChunks ? Math.round((totalTokens / totalChunks) * 100) / 100 : 0,
    corpus_sha256: hash.digest('hex'),
  };
}

function measureStageBreakdown(rag, queries) {
  const chunks = rag.chunks;
  const idf = rag.idf;

  // 1. Tokenization micro-benchmark
  const tokSamples = [];
  for (const q of queries) {
    const t0 = performance.now();
    tokens(q.query);
    tokSamples.push(performance.now() - t0);
  }

  // 2. Index TF-IDF math micro-benchmark (isolated from file/DB I/O)
  const tIdx0 = performance.now();
  const df = new Map();
  const docTfs = new Array(chunks.length);
  for (let i = 0; i < chunks.length; i++) {
    const tf = new Map();
    for (const t of tokens(chunks[i].text)) tf.set(t, (tf.get(t) || 0) + 1);
    for (const t of tf.keys()) df.set(t, (df.get(t) || 0) + 1);
    docTfs[i] = tf;
  }
  const N = chunks.length;
  const localIdf = new Map();
  for (const [t, d] of df) localIdf.set(t, Math.log((1 + N) / (1 + d)) + 1);
  for (let i = 0; i < chunks.length; i++) {
    let s = 0;
    for (const [t, f] of docTfs[i]) {
      const w = (1 + Math.log(f)) * (localIdf.get(t) || 0);
      s += w * w;
    }
    Math.sqrt(s);
  }
  const indexComputeOnlyMs = Math.round((performance.now() - tIdx0) * 10000) / 10000;

  // 3. Query vector, eligibility filtering, cosine similarity, ranking, citation
  const qvSamples = [];
  const filterSamples = [];
  const cosineSamples = [];
  const rankSamples = [];
  const citationSamples = [];

  for (const q of queries) {
    // Query vector construction
    const tQv0 = performance.now();
    const qt = new Map();
    for (const t of tokens(q.query)) qt.set(t, (qt.get(t) || 0) + 1);
    let qn = 0;
    const qw = new Map();
    for (const [t, f] of qt) {
      const w = (1 + Math.log(f)) * (idf.get(t) || 0);
      if (w) {
        qw.set(t, w);
        qn += w * w;
      }
    }
    qn = Math.sqrt(qn) || 1;
    qvSamples.push(performance.now() - tQv0);

    // Eligibility filtering
    const tF0 = performance.now();
    const eligible = [];
    for (let i = 0; i < chunks.length; i++) {
      const c = chunks[i];
      if (q.kind && c.kind !== q.kind) continue;
      if (c.manual && !manualMatches(c.manual, q.component)) continue;
      if (c.kind === 'history' && q.component && c.component_id !== q.component.id) continue;
      eligible.push(c);
    }
    filterSamples.push(performance.now() - tF0);

    // Cosine similarity
    const tC0 = performance.now();
    const scored = [];
    for (let i = 0; i < eligible.length; i++) {
      const c = eligible[i];
      let dot = 0;
      for (const [t, w] of qw) {
        const f = c.tf.get(t);
        if (f) dot += w * (1 + Math.log(f)) * (idf.get(t) || 0);
      }
      const s = dot / (qn * c.norm);
      if (s > 0.01) scored.push([s, c]);
    }
    cosineSamples.push(performance.now() - tC0);

    // Ranking
    const tR0 = performance.now();
    scored.sort((a, b) => b[0] - a[0]);
    const topK = scored.slice(0, q.k || 3);
    rankSamples.push(performance.now() - tR0);

    // Citation construction
    const tCit0 = performance.now();
    topK.map(([s, c]) => {
      const document = c.manual && {
        scope: c.manual.scope,
        manufacturer: c.manual.manufacturer,
        document_number: c.manual.document_number,
        revision: c.manual.revision,
        url: c.manual.url,
      };
      const citation = [
        c.source,
        document?.document_number,
        document?.revision && `rev. ${document.revision}`,
        c.locator,
        c.location?.pdf_page && `halaman PDF ${c.location.pdf_page}`,
        c.location?.printed_page && `halaman cetak ${c.location.printed_page}`,
        document?.scope === 'general' && 'referensi umum',
      ].filter(Boolean).join(', ');
      return { source: c.source, score: Math.round(s * 1000) / 1000, citation };
    });
    citationSamples.push(performance.now() - tCit0);
  }

  return {
    tokenization: summarizeLatencies(tokSamples),
    tfidf_index_compute_only_ms: indexComputeOnlyMs,
    query_vector_construction: summarizeLatencies(qvSamples),
    eligibility_filtering: summarizeLatencies(filterSamples),
    cosine_similarity: summarizeLatencies(cosineSamples),
    ranking: summarizeLatencies(rankSamples),
    citation_construction: summarizeLatencies(citationSamples),
  };
}

async function runScenario({ name, knowledgeDir, historyRows, queries, warmupRuns, repetitions, rawRowsOut }) {
  const prevDir = CONFIG.KNOWLEDGE_DIR;
  CONFIG.KNOWLEDGE_DIR = knowledgeDir;

  // GC & Event Loop Observers
  let gcCount = 0;
  let gcTotalDurationMs = 0;
  const gcObs = new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      gcCount++;
      gcTotalDurationMs += entry.duration;
    }
  });
  gcObs.observe({ entryTypes: ['gc'] });

  const elMonitor = monitorEventLoopDelay({ resolution: 10 });
  elMonitor.enable();

  const initialMem = process.memoryUsage();
  let peakRss = initialMem.rss;
  const memSampler = setInterval(() => {
    const r = process.memoryUsage().rss;
    if (r > peakRss) peakRss = r;
  }, 5);

  try {
    const corpusStats = computeCorpusStats(knowledgeDir, historyRows);
    const rag = new RagService(makeMockDb(historyRows));

    // Cold build (includes disk + mock DB loading + TF-IDF construction)
    const tBuild0 = performance.now();
    const builtChunks = await rag.build();
    const coldBuildMs = Math.round((performance.now() - tBuild0) * 10000) / 10000;
    const postIndexMem = process.memoryUsage();
    if (postIndexMem.rss > peakRss) peakRss = postIndexMem.rss;

    // Warm index rebuild
    const rebuildTimes = [];
    for (let r = 0; r < 2; r++) {
      const tRb0 = performance.now();
      await rag.build();
      rebuildTimes.push(Math.round((performance.now() - tRb0) * 10000) / 10000);
    }

    // Warm-up queries (JIT compilation)
    for (let w = 0; w < warmupRuns; w++) {
      for (const q of queries) {
        await rag.search(q.query, q.k || 3, q.kind || undefined, q.component || undefined);
      }
    }

    // Measured complete RAG retrieval runs
    const cpuStart = process.cpuUsage();
    const eluStart = performance.eventLoopUtilization();
    const wallStart = performance.now();

    const allSamplesMs = [];
    const perRepSummary = [];
    let completedQueries = 0;
    let errorCount = 0;

    for (let rep = 1; rep <= repetitions; rep++) {
      const repSamples = [];
      const repT0 = performance.now();
      for (const q of queries) {
        const t0 = performance.now();
        try {
          const hits = await rag.search(q.query, q.k || 3, q.kind || undefined, q.component || undefined);
          const dt = performance.now() - t0;
          allSamplesMs.push(dt);
          repSamples.push(dt);
          completedQueries++;
          rawRowsOut.push([
            name,
            corpusStats.searchable_chunks,
            rep,
            q.id,
            q.category,
            Math.round(dt * 10000) / 10000,
            hits.length,
            hits[0]?.score ?? 0,
          ].join(','));
        } catch {
          errorCount++;
        }
      }
      const repWallMs = performance.now() - repT0;
      perRepSummary.push({
        repetition: rep,
        wallMs: Math.round(repWallMs * 1000) / 1000,
        qps: Math.round((repSamples.length / (repWallMs / 1000)) * 100) / 100,
        latency: summarizeLatencies(repSamples),
      });
    }

    const totalWallMs = performance.now() - wallStart;
    const cpuDelta = process.cpuUsage(cpuStart);
    const eluDelta = performance.eventLoopUtilization(eluStart);
    const postBenchMem = process.memoryUsage();
    if (postBenchMem.rss > peakRss) peakRss = postBenchMem.rss;
    const resUsage = process.resourceUsage();

    const stageBreakdown = measureStageBreakdown(rag, queries);

    elMonitor.disable();
    gcObs.disconnect();
    clearInterval(memSampler);

    const cpuUserMs = Math.round((cpuDelta.user / 1000) * 1000) / 1000;
    const cpuSystemMs = Math.round((cpuDelta.system / 1000) * 1000) / 1000;
    const cpuTotalMs = Math.round((cpuUserMs + cpuSystemMs) * 1000) / 1000;

    return {
      scenario: name,
      skipped: false,
      built_chunks: builtChunks,
      corpus: corpusStats,
      index: {
        cold_build_ms: coldBuildMs,
        rebuild_times_ms: rebuildTimes,
        rebuild_mean_ms: Math.round((rebuildTimes.reduce((a, b) => a + b, 0) / rebuildTimes.length) * 10000) / 10000,
      },
      latency: summarizeLatencies(allSamplesMs),
      throughput: {
        total_completed_queries: completedQueries,
        total_errors: errorCount,
        error_rate: completedQueries + errorCount > 0 ? errorCount / (completedQueries + errorCount) : 0,
        total_wall_ms: Math.round(totalWallMs * 1000) / 1000,
        queries_per_second: Math.round((completedQueries / (totalWallMs / 1000)) * 100) / 100,
      },
      repetitions: perRepSummary,
      stages: stageBreakdown,
      memory: {
        measurement_method: '5ms interval sampler on process.memoryUsage().rss plus process.resourceUsage().maxRSS',
        initial_rss_bytes: initialMem.rss,
        after_index_rss_bytes: postIndexMem.rss,
        peak_rss_bytes: peakRss,
        process_max_rss_kb: resUsage.maxRSS,
        after_benchmark_rss_bytes: postBenchMem.rss,
        heap_used_bytes: postBenchMem.heapUsed,
        heap_total_bytes: postBenchMem.heapTotal,
        external_bytes: postBenchMem.external,
        memory_growth_bytes: postBenchMem.rss - initialMem.rss,
      },
      cpu: {
        user_ms: cpuUserMs,
        system_ms: cpuSystemMs,
        total_ms: cpuTotalMs,
        cpu_ms_per_query: completedQueries ? Math.round((cpuTotalMs / completedQueries) * 10000) / 10000 : 0,
      },
      runtime: {
        event_loop_delay_p50_ms: Math.round((elMonitor.percentile(50) / 1e6) * 1000) / 1000,
        event_loop_delay_p95_ms: Math.round((elMonitor.percentile(95) / 1e6) * 1000) / 1000,
        event_loop_delay_p99_ms: Math.round((elMonitor.percentile(99) / 1e6) * 1000) / 1000,
        event_loop_delay_max_ms: Math.round((elMonitor.max / 1e6) * 1000) / 1000,
        event_loop_utilization: Math.round(eluDelta.utilization * 10000) / 10000,
        gc_count: gcCount,
        gc_total_duration_ms: Math.round(gcTotalDurationMs * 1000) / 1000,
        gc_avg_duration_ms: gcCount ? Math.round((gcTotalDurationMs / gcCount) * 1000) / 1000 : 0,
      },
    };
  } finally {
    clearInterval(memSampler);
    CONFIG.KNOWLEDGE_DIR = prevDir;
  }
}

async function buildCorrectnessSnapshot(knowledgeDir, historyRows, queries) {
  const prevDir = CONFIG.KNOWLEDGE_DIR;
  CONFIG.KNOWLEDGE_DIR = knowledgeDir;
  try {
    const rag = new RagService(makeMockDb(historyRows));
    await rag.build();
    const queryResults = [];
    for (const q of queries) {
      const hits = await rag.search(q.query, q.k || 3, q.kind || undefined, q.component || undefined);
      queryResults.push({
        id: q.id,
        category: q.category,
        tokens: tokens(q.query),
        hit_count: hits.length,
        hits: hits.map((h) => ({
          source: h.source,
          locator: h.locator,
          heading: h.heading,
          kind: h.kind,
          score: h.score,
          citation: h.citation,
          scope: h.scope ?? null,
          pump_id: h.pump_id ?? null,
        })),
      });
    }
    return {
      generated_at: new Date().toISOString(),
      history_filter_check: {
        fixture_total: historyRows.length,
        indexed_verified_non_demo: rag.chunks.filter((c) => c.kind === 'history').length,
        unverified_excluded: !rag.chunks.some((c) => c.locator === 'HIST-FIX-UNVERIFIED'),
        demo_excluded: !rag.chunks.some((c) => c.locator === 'HIST-FIX-DEMO'),
      },
      queries: queryResults,
    };
  } finally {
    CONFIG.KNOWLEDGE_DIR = prevDir;
  }
}

function fmtBytes(bytes) {
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function buildMarkdownReport({ runId, mode, envMeta, scenarios, knownLimitations }) {
  const lines = [
    `# ManualMechanic RAG TypeScript Baseline Report (${mode.toUpperCase()})`,
    '',
    `- **Run ID:** \`${runId}\``,
    `- **Timestamp:** ${envMeta.timestamp}`,
    `- **Git Commit:** \`${envMeta.git.sha}\` (branch \`${envMeta.git.branch}\`, dirty: ${envMeta.git.dirty})`,
    `- **Hardware:** ${envMeta.hardware.cpu_model} (${envMeta.hardware.logical_cpus} vCPU), RAM ${(envMeta.hardware.total_ram_bytes / 1024 ** 3).toFixed(2)} GB`,
    `- **Runtime:** Node ${envMeta.node_version} (${envMeta.os.platform} ${envMeta.os.release} ${envMeta.os.arch}), build mode \`${envMeta.build_mode}\``,
    '',
    '## Ringkasan Perbandingan Antarukuran Corpus',
    '',
    '| Skenario | Chunks | Cold Build (ms) | Rebuild Mean (ms) | Search Mean (ms) | Search p50 (ms) | Search p95 (ms) | Search p99 (ms) | QPS | Peak RSS | CPU ms/query |',
    '| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |',
  ];

  for (const s of scenarios) {
    if (s.skipped) {
      lines.push(`| ${s.scenario} | ${s.target_chunks} | SKIPPED | - | - | - | - | - | - | - | ${s.skipped_reason} |`);
      continue;
    }
    lines.push(
      `| ${s.scenario} | ${s.corpus.searchable_chunks} | ${s.index.cold_build_ms} | ${s.index.rebuild_mean_ms} | ${s.latency.meanMs} | ${s.latency.p50Ms} | ${s.latency.p95Ms} | ${s.latency.p99Ms} | ${s.throughput.queries_per_second} | ${fmtBytes(s.memory.peak_rss_bytes)} | ${s.cpu.cpu_ms_per_query} |`,
    );
  }

  lines.push('', '## Breakdown Tahapan (Mean ms per Query)', '');
  lines.push('| Skenario | Tokenize (ms) | Query Vec (ms) | Filter (ms) | Cosine (ms) | Rank (ms) | Citation (ms) | TF-IDF Compute Only (ms) |');
  lines.push('| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |');
  for (const s of scenarios.filter((x) => !x.skipped)) {
    lines.push(
      `| ${s.scenario} | ${s.stages.tokenization.meanMs} | ${s.stages.query_vector_construction.meanMs} | ${s.stages.eligibility_filtering.meanMs} | ${s.stages.cosine_similarity.meanMs} | ${s.stages.ranking.meanMs} | ${s.stages.citation_construction.meanMs} | ${s.stages.tfidf_index_compute_only_ms} |`,
    );
  }

  lines.push('', '## Keterbatasan Pengujian', '');
  for (const lim of knownLimitations) {
    lines.push(`- ${lim}`);
  }
  lines.push('');
  return lines.join('\n');
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const mode = opts.mode === 'full' ? 'full' : opts.mode === 'baseline' ? 'baseline' : 'quick';

  const queriesPath = path.join(BENCH_DIR, 'fixtures', 'queries.json');
  const historyPath = path.join(BENCH_DIR, 'fixtures', 'history-fixture.json');
  const queriesRaw = fs.readFileSync(queriesPath, 'utf8');
  const queries = JSON.parse(queriesRaw);
  const historyFixture = JSON.parse(fs.readFileSync(historyPath, 'utf8'));
  const queryFixtureHash = createHash('sha256').update(queriesRaw).digest('hex');

  const backendPkg = JSON.parse(fs.readFileSync(path.join(BACKEND_DIR, 'package.json'), 'utf8'));
  const git = gitInfo();
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const runId = `${timestamp}-${git.sha}`;
  const subFolder = mode === 'baseline' ? 'baseline' : mode;
  const runDir = path.join(BENCH_DIR, 'results', subFolder, runId);
  fs.mkdirSync(runDir, { recursive: true });

  const envMeta = {
    schema_version: '1.0.0',
    engine: 'typescript-original',
    group: 'A',
    run_id: runId,
    mode,
    timestamp: new Date().toISOString(),
    git,
    hardware: {
      cpu_model: os.cpus()[0]?.model ?? 'unknown',
      logical_cpus: os.cpus().length,
      total_ram_bytes: os.totalmem(),
      free_ram_at_start_bytes: os.freemem(),
    },
    os: { platform: os.platform(), release: os.release(), arch: os.arch() },
    node_version: process.version,
    build_mode: 'production-compiled (backend/dist)',
    package_versions: {
      backend: backendPkg.version,
      nestjs_common: backendPkg.dependencies['@nestjs/common'],
      prisma_client: backendPkg.dependencies['@prisma/client'],
    },
    query_fixture_hash_sha256: queryFixtureHash,
    query_count: queries.length,
  };

  const warmupRuns = mode === 'quick' ? 1 : 2;
  const repetitions = mode === 'quick' ? 3 : 5;
  const syntheticSizes = mode === 'quick' ? [100, 1000] : [100, 1000, 5000, 10000, 50000, 100000];
  const knownLimitations = [
    'Maintenance history pada corpus aktual menggunakan fixture terkontrol (benchmarks/fixtures/history-fixture.json), tidak mengakses database production Supabase.',
    'Synthetic corpus dibuat deterministik (seed=20261215) untuk menguji skalabilitas TF-IDF; distribusi istilah merupakan simulasi domain hidrolik.',
  ];

  const rawRowsOut = ['scenario,chunks,repetition,query_id,category,latency_ms,hit_count,top_score'];
  const results = [];

  // 1. Actual corpus
  const actualKnowledgeDir = path.join(BACKEND_DIR, 'knowledge');
  const actualResult = await runScenario({
    name: 'actual',
    knowledgeDir: actualKnowledgeDir,
    historyRows: historyFixture.records,
    queries,
    warmupRuns,
    repetitions,
    rawRowsOut,
  });
  results.push(actualResult);

  // Correctness snapshot on actual corpus
  const correctness = await buildCorrectnessSnapshot(actualKnowledgeDir, historyFixture.records, queries);

  // 2. Synthetic corpora
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-bench-synth-'));
  try {
    for (const targetChunks of syntheticSizes) {
      if (targetChunks > opts.maxChunks) {
        results.push({ scenario: `synthetic_${targetChunks}`, target_chunks: targetChunks, skipped: true, skipped_reason: 'Melebihi --max-chunks' });
        continue;
      }
      const freeMemMb = os.freemem() / (1024 * 1024);
      if (targetChunks >= 50000 && freeMemMb < 1536) {
        const reason = `Free RAM terlalu rendah (${freeMemMb.toFixed(0)} MB < 1536 MB) untuk workload ${targetChunks} chunks`;
        knownLimitations.push(reason);
        results.push({ scenario: `synthetic_${targetChunks}`, target_chunks: targetChunks, skipped: true, skipped_reason: reason });
        continue;
      }

      const synthDir = path.join(tmpRoot, `c_${targetChunks}`);
      const { historyRows } = writeSyntheticCorpus(synthDir, targetChunks, 20261215);
      const repsForSize = targetChunks >= 50000 ? 2 : repetitions;
      const warmForSize = targetChunks >= 50000 ? 1 : warmupRuns;
      const res = await runScenario({
        name: `synthetic_${targetChunks}`,
        knowledgeDir: synthDir,
        historyRows,
        queries,
        warmupRuns: warmForSize,
        repetitions: repsForSize,
        rawRowsOut,
      });
      results.push(res);
      fs.rmSync(synthDir, { recursive: true, force: true });
    }
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }

  const metricsPayload = {
    schema_version: '1.0.0',
    run_id: runId,
    engine: 'typescript-original',
    group: 'A',
    mode,
    config: { warmup_runs: warmupRuns, repetitions, synthetic_sizes: syntheticSizes },
    scenarios: results,
    known_limitations: knownLimitations,
  };

  const corpusPayload = {
    actual: actualResult.corpus,
    synthetic: results.filter((r) => r.scenario.startsWith('synthetic_') && !r.skipped).map((r) => ({
      scenario: r.scenario,
      ...r.corpus,
    })),
  };

  const reportMd = buildMarkdownReport({ runId, mode, envMeta, scenarios: results, knownLimitations });

  fs.writeFileSync(path.join(runDir, 'environment.json'), JSON.stringify(envMeta, null, 2), 'utf8');
  fs.writeFileSync(path.join(runDir, 'corpus.json'), JSON.stringify(corpusPayload, null, 2), 'utf8');
  fs.writeFileSync(path.join(runDir, 'metrics.json'), JSON.stringify(metricsPayload, null, 2), 'utf8');
  fs.writeFileSync(path.join(runDir, 'correctness.json'), JSON.stringify(correctness, null, 2), 'utf8');
  fs.writeFileSync(path.join(runDir, 'raw-results.csv'), rawRowsOut.join('\n'), 'utf8');
  fs.writeFileSync(path.join(runDir, 'report.md'), reportMd, 'utf8');

  console.log(`\n=== ManualMechanic RAG Benchmark (${mode}) ===`);
  console.log(`Output directory: ${runDir}`);
  for (const s of results) {
    if (s.skipped) {
      console.log(`- ${s.scenario}: SKIPPED (${s.skipped_reason})`);
    } else {
      console.log(
        `- ${s.scenario} (${s.corpus.searchable_chunks} chunks): build=${s.index.cold_build_ms}ms, mean=${s.latency.meanMs}ms, p95=${s.latency.p95Ms}ms, QPS=${s.throughput.queries_per_second}, peakRSS=${fmtBytes(s.memory.peak_rss_bytes)}`,
      );
    }
  }
}

main().catch((err) => {
  console.error('Benchmark failed:', err);
  process.exit(1);
});
