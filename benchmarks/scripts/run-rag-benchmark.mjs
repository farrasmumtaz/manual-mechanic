import { execFileSync, execSync } from 'node:child_process';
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
  const opts = { mode: 'quick', maxChunks: Infinity, revision: null };
  for (const arg of argv) {
    if (arg.startsWith('--mode=')) opts.mode = arg.slice(7);
    else if (arg.startsWith('--max-chunks=')) opts.maxChunks = Number(arg.slice(13)) || Infinity;
    else if (arg.startsWith('--revision=')) opts.revision = arg.slice(11) || null;
  }
  return opts;
}

function gitInfo() {
  const runGit = (cmd) => execSync(cmd, { cwd: ROOT_DIR, encoding: 'utf8' }).trim();
  try {
    const sha = runGit('git rev-parse --short HEAD');
    const fullSha = runGit('git rev-parse HEAD');
    const branch = runGit('git branch --show-current');
    const status = runGit('git status --short');
    let sourceCommitSha = fullSha;
    let harnessCommitSha = fullSha;
    try {
      sourceCommitSha = runGit('git log -n 1 --format=%H -- backend/src/rag') || fullSha;
    } catch { /* fallback */ }
    try {
      harnessCommitSha = runGit('git log -n 1 --format=%H -- benchmarks') || fullSha;
    } catch { /* fallback */ }
    const changedFiles = status ? status.split(/\r?\n/) : [];
    return {
      sha,
      fullSha,
      branch,
      sourceCommitSha,
      harnessCommitSha,
      dirty: changedFiles.length > 0,
      workingTreeFiles: changedFiles.length,
      workingTreeStatusSummary: changedFiles.slice(0, 30),
    };
  } catch {
    return {
      sha: 'unknown',
      fullSha: 'unknown',
      branch: 'unknown',
      sourceCommitSha: 'unknown',
      harnessCommitSha: 'unknown',
      dirty: true,
      workingTreeFiles: -1,
      workingTreeStatusSummary: [],
    };
  }
}

function sampleExternalOsMemory() {
  if (process.platform === 'win32') {
    try {
      const out = execFileSync(
        'powershell.exe',
        [
          '-NoProfile',
          '-Command',
          `(Get-Process -Id ${process.pid}) | Select-Object WorkingSet64,PeakWorkingSet64,PrivateMemorySize64 | ConvertTo-Json -Compress`,
        ],
        { encoding: 'utf8', timeout: 5000 },
      ).trim();
      const parsed = JSON.parse(out);
      return {
        method: 'windows_get_process_PeakWorkingSet64',
        working_set_bytes: parsed.WorkingSet64 ?? null,
        peak_working_set_bytes: parsed.PeakWorkingSet64 ?? null,
        private_memory_bytes: parsed.PrivateMemorySize64 ?? null,
        note: 'PeakWorkingSet64 is the OS process-lifetime high-water mark across all scenarios in this Node process.',
      };
    } catch (err) {
      return {
        method: 'windows_get_process_PeakWorkingSet64',
        error: String(err?.message || err),
        working_set_bytes: null,
        peak_working_set_bytes: null,
        private_memory_bytes: null,
      };
    }
  }
  try {
    const status = fs.readFileSync('/proc/self/status', 'utf8');
    const vmRssKb = Number(status.match(/VmRSS:\s+(\d+)/)?.[1] || 0);
    const vmHwmKb = Number(status.match(/VmHWM:\s+(\d+)/)?.[1] || 0);
    return {
      method: 'linux_proc_self_status_VmHWM',
      working_set_bytes: vmRssKb * 1024,
      peak_working_set_bytes: vmHwmKb * 1024,
      private_memory_bytes: null,
      note: 'VmHWM is the OS process-lifetime high-water mark across all scenarios in this Node process.',
    };
  } catch {
    return {
      method: 'unavailable',
      working_set_bytes: null,
      peak_working_set_bytes: null,
      private_memory_bytes: null,
    };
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

  const tokSamples = [];
  for (const q of queries) {
    const t0 = performance.now();
    tokens(q.query);
    tokSamples.push(performance.now() - t0);
  }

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

  const qvSamples = [];
  const filterSamples = [];
  const cosineSamples = [];
  const rankSamples = [];
  const citationSamples = [];

  for (const q of queries) {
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

    const tR0 = performance.now();
    scored.sort((a, b) => b[0] - a[0]);
    const topK = scored.slice(0, q.k || 3);
    rankSamples.push(performance.now() - tR0);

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

async function measureEventLoopContention(rag, queries, chunkCount) {
  const elMonitor = monitorEventLoopDelay({ resolution: 10 });
  elMonitor.enable();
  const eluStart = performance.eventLoopUtilization();

  const intervalMs = 10;
  let lastTick = performance.now();
  const drifts = [];
  const timer = setInterval(() => {
    const now = performance.now();
    const drift = Math.max(0, now - lastTick - intervalMs);
    drifts.push(drift);
    lastTick = now;
  }, intervalMs);

  const ticks = chunkCount >= 5000 ? 25 : 40;
  const queriesPerTick = chunkCount >= 5000 ? 1 : 10;
  let qIdx = 0;

  try {
    for (let t = 0; t < ticks; t++) {
      for (let j = 0; j < queriesPerTick; j++) {
        const q = queries[qIdx % queries.length];
        qIdx++;
        await rag.search(q.query, q.k || 3, q.kind || undefined, q.component || undefined);
      }
      await new Promise((resolve) => setImmediate(resolve));
    }
    await new Promise((resolve) => setTimeout(resolve, 25));
  } finally {
    clearInterval(timer);
    elMonitor.disable();
  }

  const eluDelta = performance.eventLoopUtilization(eluStart);
  const driftSummary = summarizeLatencies(drifts);
  return {
    workload: 'async_interleaved_setImmediate_with_10ms_timer_probe',
    ticks_executed: ticks,
    queries_per_tick: queriesPerTick,
    event_loop_delay_p50_ms: Math.round((elMonitor.percentile(50) / 1e6) * 1000) / 1000,
    event_loop_delay_p95_ms: Math.round((elMonitor.percentile(95) / 1e6) * 1000) / 1000,
    event_loop_delay_p99_ms: Math.round((elMonitor.percentile(99) / 1e6) * 1000) / 1000,
    event_loop_delay_max_ms: Math.round((elMonitor.max / 1e6) * 1000) / 1000,
    event_loop_utilization: Math.round(eluDelta.utilization * 10000) / 10000,
    elu_active_ms: Math.round(eluDelta.active * 1000) / 1000,
    elu_idle_ms: Math.round(eluDelta.idle * 1000) / 1000,
    timer_probe: {
      interval_ms: intervalMs,
      ticks_observed: drifts.length,
      drift_p50_ms: driftSummary.p50Ms,
      drift_p95_ms: driftSummary.p95Ms,
      drift_max_ms: driftSummary.maxMs,
    },
  };
}

async function measureInstrumentationOverhead(knowledgeDir, historyRows, queries) {
  const prevDir = CONFIG.KNOWLEDGE_DIR;
  CONFIG.KNOWLEDGE_DIR = knowledgeDir;
  const reps = 10;
  try {
    const rag = new RagService(makeMockDb(historyRows));
    await rag.build();
    // Warm-up
    for (let w = 0; w < 2; w++) {
      for (const q of queries) {
        await rag.search(q.query, q.k || 3, q.kind || undefined, q.component || undefined);
      }
    }

    // 1. Uninstrumented control pass (only outer performance.now)
    const u0 = performance.now();
    for (let rep = 0; rep < reps; rep++) {
      for (const q of queries) {
        await rag.search(q.query, q.k || 3, q.kind || undefined, q.component || undefined);
      }
    }
    const uninstrumentedMs = performance.now() - u0;

    // 2. Instrumented treatment pass (GC observer, EL delay, 5ms RSS sampler, per-query timing, CSV formatting)
    let gcEvents = 0;
    const gcObs = new PerformanceObserver((list) => {
      gcEvents += list.getEntries().length;
    });
    gcObs.observe({ entryTypes: ['gc'] });
    const elMonitor = monitorEventLoopDelay({ resolution: 10 });
    elMonitor.enable();
    let peak = 0;
    const sampler = setInterval(() => {
      const r = process.memoryUsage().rss;
      if (r > peak) peak = r;
    }, 5);
    const dummyCsv = [];

    const i0 = performance.now();
    for (let rep = 0; rep < reps; rep++) {
      for (const q of queries) {
        const t0 = performance.now();
        const hits = await rag.search(q.query, q.k || 3, q.kind || undefined, q.component || undefined);
        const dt = performance.now() - t0;
        dummyCsv.push(`${rep},${q.id},${Math.round(dt * 10000) / 10000},${hits.length}`);
      }
    }
    const instrumentedMs = performance.now() - i0;

    clearInterval(sampler);
    elMonitor.disable();
    gcObs.disconnect();

    const overheadMs = instrumentedMs - uninstrumentedMs;
    const overheadPct = uninstrumentedMs > 0 ? (overheadMs / uninstrumentedMs) * 100 : 0;
    return {
      scenario: 'synthetic_1000',
      queries_per_pass: reps * queries.length,
      uninstrumented_wall_ms: Math.round(uninstrumentedMs * 1000) / 1000,
      instrumented_wall_ms: Math.round(instrumentedMs * 1000) / 1000,
      overhead_ms: Math.round(overheadMs * 1000) / 1000,
      overhead_pct: Math.round(overheadPct * 100) / 100,
      gc_events_during_treatment: gcEvents,
      verdict: Math.abs(overheadPct) <= 5 ? 'negligible (<= 5%)' : 'moderate (> 5%)',
    };
  } finally {
    CONFIG.KNOWLEDGE_DIR = prevDir;
  }
}

async function runScenario({
  name,
  corpusClassification,
  knowledgeDir,
  historyRows,
  queries,
  warmupRuns,
  repetitions,
  rawRowsOut,
}) {
  const prevDir = CONFIG.KNOWLEDGE_DIR;
  CONFIG.KNOWLEDGE_DIR = knowledgeDir;

  if (typeof global.gc === 'function') global.gc();

  let gcCount = 0;
  let gcTotalDurationMs = 0;
  const gcObs = new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      gcCount++;
      gcTotalDurationMs += entry.duration;
    }
  });
  gcObs.observe({ entryTypes: ['gc'] });

  const initialMem = process.memoryUsage();
  let overallPeakRss = initialMem.rss;
  let activePhase = 'init';
  let buildPeakRss = initialMem.rss;
  let searchPeakRss = 0;
  let rebuildPeakRss = 0;

  const memSampler = setInterval(() => {
    const r = process.memoryUsage().rss;
    if (r > overallPeakRss) overallPeakRss = r;
    if (activePhase === 'build' && r > buildPeakRss) buildPeakRss = r;
    else if (activePhase === 'search' && r > searchPeakRss) searchPeakRss = r;
    else if (activePhase === 'rebuild' && r > rebuildPeakRss) rebuildPeakRss = r;
  }, 5);

  try {
    const corpusStats = computeCorpusStats(knowledgeDir, historyRows);

    // Phase 1: Isolated corpus file + history load memory delta (before TF-IDF)
    let tempCorpusHold = [];
    const mdFiles = fs.existsSync(knowledgeDir) ? fs.readdirSync(knowledgeDir).filter((f) => f.endsWith('.md')).sort() : [];
    for (const f of mdFiles) {
      tempCorpusHold.push(fs.readFileSync(path.join(knowledgeDir, f), 'utf8'));
    }
    tempCorpusHold.push(...historyRows);
    const afterCorpusMem = process.memoryUsage();
    tempCorpusHold = null;

    const rag = new RagService(makeMockDb(historyRows));

    // Phase 2: Cold Index Build
    activePhase = 'build';
    const tBuild0 = performance.now();
    const builtChunks = await rag.build();
    const coldBuildMs = Math.round((performance.now() - tBuild0) * 10000) / 10000;
    const afterIndexMem = process.memoryUsage();
    if (afterIndexMem.rss > buildPeakRss) buildPeakRss = afterIndexMem.rss;
    if (afterIndexMem.rss > overallPeakRss) overallPeakRss = afterIndexMem.rss;

    // Phase 3: Warm-up (JIT compilation) -> Steady-state snapshot
    activePhase = 'warmup';
    for (let w = 0; w < warmupRuns; w++) {
      for (const q of queries) {
        await rag.search(q.query, q.k || 3, q.kind || undefined, q.component || undefined);
      }
    }
    const steadyStateMem = process.memoryUsage();
    searchPeakRss = steadyStateMem.rss;

    // Phase 4: Measured Search Loop
    activePhase = 'search';
    const gcCountBeforeSearch = gcCount;
    const gcDurationBeforeSearch = gcTotalDurationMs;
    const cpuStart = process.cpuUsage();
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
    const searchGcCount = gcCount - gcCountBeforeSearch;
    const searchGcDurationMs = gcTotalDurationMs - gcDurationBeforeSearch;
    const postSearchMem = process.memoryUsage();
    if (postSearchMem.rss > searchPeakRss) searchPeakRss = postSearchMem.rss;
    if (postSearchMem.rss > overallPeakRss) overallPeakRss = postSearchMem.rss;

    // Phase 5: Warm Index Rebuild (isolated peak RSS)
    activePhase = 'rebuild';
    rebuildPeakRss = postSearchMem.rss;
    const rebuildTimes = [];
    for (let r = 0; r < 2; r++) {
      const tRb0 = performance.now();
      await rag.build();
      rebuildTimes.push(Math.round((performance.now() - tRb0) * 10000) / 10000);
    }
    const postRebuildMem = process.memoryUsage();
    if (postRebuildMem.rss > rebuildPeakRss) rebuildPeakRss = postRebuildMem.rss;
    if (postRebuildMem.rss > overallPeakRss) overallPeakRss = postRebuildMem.rss;

    activePhase = 'done';
    clearInterval(memSampler);
    gcObs.disconnect();

    // Phase 6: Stage Breakdown + Async Event Loop Contention Probe
    const stageBreakdown = measureStageBreakdown(rag, queries);
    const runtimeContention = await measureEventLoopContention(rag, queries, corpusStats.searchable_chunks);

    const resUsage = process.resourceUsage();
    const externalOsMem = sampleExternalOsMemory();

    const cpuUserMs = Math.round((cpuDelta.user / 1000) * 1000) / 1000;
    const cpuSystemMs = Math.round((cpuDelta.system / 1000) * 1000) / 1000;
    const cpuTotalMs = Math.round((cpuUserMs + cpuSystemMs) * 1000) / 1000;

    return {
      scenario: name,
      corpus_classification: corpusClassification,
      is_production_corpus: false,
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
        measurement_method: '5ms interval sampler on process.memoryUsage().rss + phase snapshots + external OS PeakWorkingSet64 + process.resourceUsage().maxRSS',
        initial_rss_bytes: initialMem.rss,
        initial_heap_used_bytes: initialMem.heapUsed,
        after_corpus_load_rss_bytes: afterCorpusMem.rss,
        after_corpus_load_heap_used_bytes: afterCorpusMem.heapUsed,
        corpus_memory_delta_rss_bytes: afterCorpusMem.rss - initialMem.rss,
        corpus_memory_delta_heap_bytes: afterCorpusMem.heapUsed - initialMem.heapUsed,
        after_index_rss_bytes: afterIndexMem.rss,
        after_index_heap_used_bytes: afterIndexMem.heapUsed,
        index_memory_delta_rss_bytes: afterIndexMem.rss - initialMem.rss,
        index_memory_delta_heap_bytes: afterIndexMem.heapUsed - initialMem.heapUsed,
        build_peak_rss_bytes: buildPeakRss,
        steady_state_rss_bytes: steadyStateMem.rss,
        steady_state_heap_used_bytes: steadyStateMem.heapUsed,
        search_peak_rss_bytes: searchPeakRss,
        rebuild_peak_rss_bytes: rebuildPeakRss,
        peak_rss_bytes: overallPeakRss,
        after_benchmark_rss_bytes: postRebuildMem.rss,
        heap_used_bytes: postRebuildMem.heapUsed,
        heap_total_bytes: postRebuildMem.heapTotal,
        external_bytes: postRebuildMem.external,
        memory_growth_bytes: postRebuildMem.rss - initialMem.rss,
        process_resource_usage_max_rss_bytes: resUsage.maxRSS * 1024,
        external_os_verification: externalOsMem,
      },
      cpu: {
        user_ms: cpuUserMs,
        system_ms: cpuSystemMs,
        total_ms: cpuTotalMs,
        cpu_ms_per_query: completedQueries ? Math.round((cpuTotalMs / completedQueries) * 10000) / 10000 : 0,
        measurement_note: 'On Windows, process.cpuUsage() uses GetProcessTimes with ~15.625ms clock tick resolution; sub-15ms total workloads may report 0ms.',
      },
      runtime: {
        ...runtimeContention,
        gc_count: searchGcCount,
        gc_total_duration_ms: Math.round(searchGcDurationMs * 1000) / 1000,
        gc_avg_duration_ms: searchGcCount ? Math.round((searchGcDurationMs / searchGcCount) * 1000) / 1000 : 0,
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
        missing_verifier_excluded: !rag.chunks.some((c) => c.locator === 'HIST-FIX-NO-VERIFIER'),
        pump_is_demo_excluded: !rag.chunks.some((c) => c.locator === 'HIST-FIX-PUMP-IS-DEMO'),
      },
      queries: queryResults,
    };
  } finally {
    CONFIG.KNOWLEDGE_DIR = prevDir;
  }
}

function fmtBytes(bytes) {
  if (bytes == null) return '-';
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function buildMarkdownReport({ runId, revision, mode, envMeta, scenarios, overheadResult, knownLimitations }) {
  const lines = [
    `# ManualMechanic RAG TypeScript Baseline Report (${mode.toUpperCase()} - ${revision})`,
    '',
    `- **Run ID:** \`${runId}\``,
    `- **Experiment Group:** Group A (\`typescript_existing_algorithm\`)`,
    `- **Timestamp:** ${envMeta.timestamp}`,
    `- **HEAD Commit:** \`${envMeta.git.fullSha}\` (branch \`${envMeta.git.branch}\`, dirty: ${envMeta.git.dirty})`,
    `- **RAG Source Commit:** \`${envMeta.git.sourceCommitSha}\``,
    `- **Benchmark Harness Commit:** \`${envMeta.git.harnessCommitSha}\``,
    `- **Hardware:** ${envMeta.hardware.cpu_model} (${envMeta.hardware.logical_cpus} vCPU), RAM ${(envMeta.hardware.total_ram_bytes / 1024 ** 3).toFixed(2)} GB`,
    `- **Runtime:** Node ${envMeta.node_version} (${envMeta.os.platform} ${envMeta.os.release} ${envMeta.os.arch}), build mode \`${envMeta.build_mode}\``,
    '',
    '## Ringkasan Perbandingan Antarukuran Corpus',
    '',
    '| Skenario | Klasifikasi | Chunks | Samples | Cold Build (ms) | Rebuild Mean (ms) | Mean (ms) | p50 (ms) | p95 (ms) | p99 (ms) | QPS | Search Peak RSS | CPU ms/query |',
    '| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |',
  ];

  for (const s of scenarios) {
    if (s.skipped) {
      lines.push(`| ${s.scenario} | ${s.corpus_classification || '-'} | ${s.target_chunks} | 0 | SKIPPED | - | - | - | - | - | - | - | ${s.skipped_reason} |`);
      continue;
    }
    lines.push(
      `| ${s.scenario} | ${s.corpus_classification} | ${s.corpus.searchable_chunks} | ${s.throughput.total_completed_queries} | ${s.index.cold_build_ms} | ${s.index.rebuild_mean_ms} | ${s.latency.meanMs} | ${s.latency.p50Ms} | ${s.latency.p95Ms} | ${s.latency.p99Ms} | ${s.throughput.queries_per_second} | ${fmtBytes(s.memory.search_peak_rss_bytes)} | ${s.cpu.cpu_ms_per_query} |`,
    );
  }

  lines.push('', '## Pemisahan Memori & Verifikasi OS Peak RSS', '');
  lines.push('| Skenario | Initial RSS | Corpus Delta RSS | Index Delta RSS | Steady-State RSS | Search Peak RSS | Rebuild Peak RSS | OS PeakWorkingSet64 |');
  lines.push('| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |');
  for (const s of scenarios.filter((x) => !x.skipped)) {
    lines.push(
      `| ${s.scenario} | ${fmtBytes(s.memory.initial_rss_bytes)} | ${fmtBytes(s.memory.corpus_memory_delta_rss_bytes)} | ${fmtBytes(s.memory.index_memory_delta_rss_bytes)} | ${fmtBytes(s.memory.steady_state_rss_bytes)} | ${fmtBytes(s.memory.search_peak_rss_bytes)} | ${fmtBytes(s.memory.rebuild_peak_rss_bytes)} | ${fmtBytes(s.memory.external_os_verification?.peak_working_set_bytes)} |`,
    );
  }

  lines.push('', '## Event Loop Contention & Timer Drift (Async Interleaved Probe)', '');
  lines.push('| Skenario | EL Delay p50 (ms) | EL Delay p95 (ms) | EL Delay p99 (ms) | EL Delay Max (ms) | ELU | Timer Drift p95 (ms) | GC Count |');
  lines.push('| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |');
  for (const s of scenarios.filter((x) => !x.skipped)) {
    lines.push(
      `| ${s.scenario} | ${s.runtime.event_loop_delay_p50_ms} | ${s.runtime.event_loop_delay_p95_ms} | ${s.runtime.event_loop_delay_p99_ms} | ${s.runtime.event_loop_delay_max_ms} | ${s.runtime.event_loop_utilization} | ${s.runtime.timer_probe.drift_p95_ms} | ${s.runtime.gc_count} |`,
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

  if (overheadResult) {
    lines.push('', '## Verifikasi Overhead Instrumentasi (A/B pada synthetic_1000)', '');
    lines.push(`- **Queries per pass:** ${overheadResult.queries_per_pass}`);
    lines.push(`- **Uninstrumented wall:** ${overheadResult.uninstrumented_wall_ms} ms`);
    lines.push(`- **Instrumented wall:** ${overheadResult.instrumented_wall_ms} ms`);
    lines.push(`- **Overhead:** ${overheadResult.overhead_ms} ms (${overheadResult.overhead_pct}%) — **${overheadResult.verdict}**`);
  }

  lines.push('', '## Keterbatasan Pengujian', '');
  for (const lim of knownLimitations) {
    lines.push(`- ${lim}`);
  }
  lines.push('');
  return lines.join('\n');
}

function getScenarioSamplingConfig(mode, sizeKey) {
  if (mode === 'quick') {
    const table = {
      actual: { warmup: 2, reps: 10 },
      100: { warmup: 2, reps: 8 },
      1000: { warmup: 1, reps: 5 },
    };
    return table[sizeKey] || { warmup: 1, reps: 3 };
  }
  const table = {
    actual: { warmup: 5, reps: 50 },
    100: { warmup: 4, reps: 35 },
    1000: { warmup: 3, reps: 15 },
    5000: { warmup: 2, reps: 10 },
    10000: { warmup: 2, reps: 7 },
    50000: { warmup: 1, reps: 4 },
    100000: { warmup: 1, reps: 4 },
  };
  return table[sizeKey] || { warmup: 1, reps: 4 };
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const mode = opts.mode === 'full' ? 'full' : opts.mode === 'baseline' ? 'baseline' : 'quick';
  const revision = opts.revision || (mode === 'baseline' ? 'rev2' : 'run');

  const queriesPath = path.join(BENCH_DIR, 'fixtures', 'queries.json');
  const historyPath = path.join(BENCH_DIR, 'fixtures', 'history-fixture.json');
  const queriesRaw = fs.readFileSync(queriesPath, 'utf8');
  const historyRaw = fs.readFileSync(historyPath, 'utf8');
  const queries = JSON.parse(queriesRaw);
  const historyFixture = JSON.parse(historyRaw);
  const queryFixtureHash = createHash('sha256').update(queriesRaw).digest('hex');
  const historyFixtureHash = createHash('sha256').update(historyRaw).digest('hex');

  const backendPkg = JSON.parse(fs.readFileSync(path.join(BACKEND_DIR, 'package.json'), 'utf8'));
  const git = gitInfo();
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const runId = `${revision}-${timestamp}-${git.sha}`;
  const subFolder = mode === 'baseline' ? 'baseline' : mode;
  const runDir = path.join(BENCH_DIR, 'results', subFolder, runId);
  fs.mkdirSync(runDir, { recursive: true });

  const envMeta = {
    schema_version: '2.0.0',
    revision,
    engine: 'typescript-original',
    group: 'A',
    experiment_groups: {
      A: 'typescript_existing_algorithm',
      B: 'rust_napi_equivalent_algorithm',
      C: 'typescript_optimized_algorithm',
      D: 'rust_napi_optimized_algorithm',
    },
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
    gc_exposed: typeof global.gc === 'function',
    package_versions: {
      backend: backendPkg.version,
      nestjs_common: backendPkg.dependencies['@nestjs/common'],
      prisma_client: backendPkg.dependencies['@prisma/client'],
    },
    query_fixture_hash_sha256: queryFixtureHash,
    history_fixture_hash_sha256: historyFixtureHash,
    query_count: queries.length,
  };

  const syntheticSizes = mode === 'quick' ? [100, 1000] : [100, 1000, 5000, 10000, 50000, 100000];
  const knownLimitations = [
    'Corpus aktual menggunakan manual lokal (backend/knowledge) + fixture maintenance history terkontrol (benchmarks/fixtures/history-fixture.json); tidak mengakses database production Supabase.',
    'Synthetic corpus dibuat deterministik (seed=20261215) untuk menguji skalabilitas TF-IDF; distribusi istilah merupakan simulasi domain hidrolik.',
    'Pada Windows, process.cpuUsage() menggunakan GetProcessTimes dengan resolusi tick ~15.625 ms sehingga workload total <15 ms dapat terbaca 0 ms.',
    'process.resourceUsage().maxRSS dan Windows PeakWorkingSet64 merupakan high-water mark sepanjang umur proses Node, sedangkan search_peak_rss_bytes mengukur peak per fase skenario.',
  ];

  const rawRowsOut = ['scenario,chunks,repetition,query_id,category,latency_ms,hit_count,top_score'];
  const results = [];

  // 1. Actual manuals + controlled history fixture
  const actualKnowledgeDir = path.join(BACKEND_DIR, 'knowledge');
  const actualCfg = getScenarioSamplingConfig(mode, 'actual');
  const actualResult = await runScenario({
    name: 'actual',
    corpusClassification: 'actual_manuals_plus_controlled_history_fixture',
    knowledgeDir: actualKnowledgeDir,
    historyRows: historyFixture.records,
    queries,
    warmupRuns: actualCfg.warmup,
    repetitions: actualCfg.reps,
    rawRowsOut,
  });
  results.push(actualResult);

  const correctness = await buildCorrectnessSnapshot(actualKnowledgeDir, historyFixture.records, queries);

  // 2. Synthetic corpora + instrumentation overhead check on synthetic_1000
  let overheadResult = null;
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-bench-synth-'));
  try {
    for (const targetChunks of syntheticSizes) {
      if (targetChunks > opts.maxChunks) {
        results.push({
          scenario: `synthetic_${targetChunks}`,
          corpus_classification: 'deterministic_synthetic_corpus',
          target_chunks: targetChunks,
          skipped: true,
          skipped_reason: 'Melebihi --max-chunks',
        });
        continue;
      }
      const freeMemMb = os.freemem() / (1024 * 1024);
      if (targetChunks >= 50000 && freeMemMb < 1536) {
        const reason = `Free RAM terlalu rendah (${freeMemMb.toFixed(0)} MB < 1536 MB) untuk workload ${targetChunks} chunks`;
        knownLimitations.push(reason);
        results.push({
          scenario: `synthetic_${targetChunks}`,
          corpus_classification: 'deterministic_synthetic_corpus',
          target_chunks: targetChunks,
          skipped: true,
          skipped_reason: reason,
        });
        continue;
      }

      const synthDir = path.join(tmpRoot, `c_${targetChunks}`);
      const { historyRows } = writeSyntheticCorpus(synthDir, targetChunks, 20261215);
      const cfg = getScenarioSamplingConfig(mode, targetChunks);
      const res = await runScenario({
        name: `synthetic_${targetChunks}`,
        corpusClassification: 'deterministic_synthetic_corpus',
        knowledgeDir: synthDir,
        historyRows,
        queries,
        warmupRuns: cfg.warmup,
        repetitions: cfg.reps,
        rawRowsOut,
      });
      results.push(res);

      if (targetChunks === 1000) {
        overheadResult = await measureInstrumentationOverhead(synthDir, historyRows, queries);
      }

      fs.rmSync(synthDir, { recursive: true, force: true });
    }
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }

  const metricsPayload = {
    schema_version: '2.0.0',
    revision,
    run_id: runId,
    engine: 'typescript-original',
    group: 'A',
    experiment_groups: envMeta.experiment_groups,
    mode,
    provenance: {
      head_commit_sha: git.fullSha,
      source_commit_sha: git.sourceCommitSha,
      benchmark_harness_commit_sha: git.harnessCommitSha,
      query_fixture_hash_sha256: queryFixtureHash,
      history_fixture_hash_sha256: historyFixtureHash,
      working_tree_dirty: git.dirty,
      production_database_accessed: false,
    },
    instrumentation_overhead: overheadResult,
    scenarios: results,
    known_limitations: knownLimitations,
  };

  const corpusPayload = {
    actual: {
      corpus_classification: 'actual_manuals_plus_controlled_history_fixture',
      is_production_corpus: false,
      ...actualResult.corpus,
    },
    synthetic: results
      .filter((r) => r.scenario.startsWith('synthetic_') && !r.skipped)
      .map((r) => ({
        scenario: r.scenario,
        corpus_classification: r.corpus_classification,
        is_production_corpus: false,
        ...r.corpus,
      })),
  };

  const reportMd = buildMarkdownReport({
    runId,
    revision,
    mode,
    envMeta,
    scenarios: results,
    overheadResult,
    knownLimitations,
  });

  fs.writeFileSync(path.join(runDir, 'environment.json'), JSON.stringify(envMeta, null, 2), 'utf8');
  fs.writeFileSync(path.join(runDir, 'corpus.json'), JSON.stringify(corpusPayload, null, 2), 'utf8');
  fs.writeFileSync(path.join(runDir, 'metrics.json'), JSON.stringify(metricsPayload, null, 2), 'utf8');
  fs.writeFileSync(path.join(runDir, 'correctness.json'), JSON.stringify(correctness, null, 2), 'utf8');
  fs.writeFileSync(path.join(runDir, 'raw-results.csv'), rawRowsOut.join('\n'), 'utf8');
  fs.writeFileSync(path.join(runDir, 'report.md'), reportMd, 'utf8');

  console.log(`\n=== ManualMechanic RAG Benchmark (${mode} / ${revision}) ===`);
  console.log(`Output directory: ${runDir}`);
  for (const s of results) {
    if (s.skipped) {
      console.log(`- ${s.scenario}: SKIPPED (${s.skipped_reason})`);
    } else {
      console.log(
        `- ${s.scenario} (${s.corpus.searchable_chunks} chunks, ${s.throughput.total_completed_queries} samples): build=${s.index.cold_build_ms}ms, mean=${s.latency.meanMs}ms, p95=${s.latency.p95Ms}ms, p99=${s.latency.p99Ms}ms, QPS=${s.throughput.queries_per_second}, searchPeakRSS=${fmtBytes(s.memory.search_peak_rss_bytes)}, elDelayP95=${s.runtime.event_loop_delay_p95_ms}ms`,
      );
    }
  }
  if (overheadResult) {
    console.log(
      `- Instrumentation overhead (${overheadResult.scenario}, ${overheadResult.queries_per_pass} queries): ${overheadResult.overhead_ms}ms (${overheadResult.overhead_pct}%) -> ${overheadResult.verdict}`,
    );
  }
}

main().catch((err) => {
  console.error('Benchmark failed:', err);
  process.exit(1);
});
