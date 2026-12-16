import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import * as fs from 'node:fs';
import { createRequire } from 'node:module';
import * as path from 'node:path';
import { monitorEventLoopDelay, performance, PerformanceObserver } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..', '..');
const BACKEND_DIR = path.join(ROOT_DIR, 'backend');

const require = createRequire(path.join(BACKEND_DIR, 'package.json'));
const { CONFIG } = require(path.join(BACKEND_DIR, 'dist', 'config.js'));
const { RagService, tokens, manualMatches } = require(path.join(BACKEND_DIR, 'dist', 'rag', 'rag.service.js'));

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

function summarize(samplesMs) {
  if (!samplesMs.length) {
    return { count: 0, minMs: 0, maxMs: 0, meanMs: 0, medianMs: 0, p50Ms: 0, p95Ms: 0, p99Ms: 0, stddevMs: 0 };
  }
  const sorted = [...samplesMs].sort((a, b) => a - b);
  const n = sorted.length;
  const sum = sorted.reduce((a, b) => a + b, 0);
  const mean = sum / n;
  const variance = sorted.reduce((acc, v) => acc + (v - mean) ** 2, 0) / n;
  const median = n % 2 === 1 ? sorted[(n - 1) / 2] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2;
  const pct = (p) => sorted[Math.min(n - 1, Math.max(0, Math.ceil((p / 100) * n) - 1))];
  const r4 = (v) => Math.round(v * 10000) / 10000;
  return {
    count: n,
    minMs: r4(sorted[0]),
    maxMs: r4(sorted[n - 1]),
    meanMs: r4(mean),
    medianMs: r4(median),
    p50Ms: r4(pct(50)),
    p95Ms: r4(pct(95)),
    p99Ms: r4(pct(99)),
    stddevMs: r4(Math.sqrt(variance)),
  };
}

function sampleOsMemory() {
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
      };
    } catch {
      return { method: 'windows_get_process_PeakWorkingSet64', working_set_bytes: null, peak_working_set_bytes: null, private_memory_bytes: null };
    }
  }
  try {
    const status = fs.readFileSync('/proc/self/status', 'utf8');
    const vmRssKb = Number(status.match(/VmRSS:\s+(\d+)/)?.[1] || 0);
    const vmHwmKb = Number(status.match(/VmHWM:\s+(\d+)/)?.[1] || 0);
    return { method: 'linux_proc_self_status_VmHWM', working_set_bytes: vmRssKb * 1024, peak_working_set_bytes: vmHwmKb * 1024, private_memory_bytes: null };
  } catch {
    return { method: 'unavailable', working_set_bytes: null, peak_working_set_bytes: null, private_memory_bytes: null };
  }
}

function computeCorpusStats(knowledgeDir, historyRows) {
  const mdFiles = fs.existsSync(knowledgeDir) ? fs.readdirSync(knowledgeDir).filter((f) => f.endsWith('.md')).sort() : [];
  let totalUtf8Bytes = 0;
  let totalTokens = 0;
  const vocab = new Set();
  const chunkLengths = [];
  let manualChunks = 0;
  const hash = createHash('sha256');

  for (const f of mdFiles) {
    const text = fs.readFileSync(path.join(knowledgeDir, f), 'utf8');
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
      manualChunks++;
      chunkLengths.push(chunkText.length);
      const toks = tokens(chunkText);
      totalTokens += toks.length;
      for (const t of toks) vocab.add(t);
    }
  }

  const eligibleHist = historyRows.filter(
    (h) => h.verified === true && h.verified_by != null && h.verified_at != null && h.demo_session_id == null && h.pump_is_demo !== true,
  );
  for (const h of eligibleHist) {
    const chunkText = `Gejala: ${h.symptoms}. Jenis gangguan: ${h.fault}. Penyebab: ${h.root_cause}. Tindakan: ${h.action}.`;
    totalUtf8Bytes += Buffer.byteLength(chunkText, 'utf8');
    hash.update(h.id);
    hash.update(chunkText);
    chunkLengths.push(chunkText.length);
    const toks = tokens(chunkText);
    totalTokens += toks.length;
    for (const t of toks) vocab.add(t);
  }

  const totalChunks = manualChunks + eligibleHist.length;
  const sumLen = chunkLengths.reduce((a, b) => a + b, 0);
  return {
    source_files: mdFiles.length,
    searchable_chunks: totalChunks,
    manual_chunks: manualChunks,
    maintenance_history_chunks: eligibleHist.length,
    total_utf8_bytes: totalUtf8Bytes,
    total_tokens: totalTokens,
    unique_vocabulary: vocab.size,
    avg_chunk_length_chars: totalChunks ? Math.round((sumLen / totalChunks) * 100) / 100 : 0,
    corpus_sha256: hash.digest('hex'),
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
    drifts.push(Math.max(0, now - lastTick - intervalMs));
    lastTick = now;
  }, intervalMs);

  const ticks = chunkCount >= 5000 ? 20 : 35;
  const queriesPerTick = chunkCount >= 5000 ? 1 : 8;
  let qIdx = 0;

  try {
    for (let t = 0; t < ticks; t++) {
      for (let j = 0; j < queriesPerTick; j++) {
        const q = queries[qIdx % queries.length];
        qIdx++;
        await rag.search(q.query, q.k || 3, q.kind || undefined, q.component || undefined);
      }
      await new Promise((r) => setImmediate(r));
    }
    await new Promise((r) => setTimeout(r, 25));
  } finally {
    clearInterval(timer);
    elMonitor.disable();
  }

  const eluDelta = performance.eventLoopUtilization(eluStart);
  const driftSummary = summarize(drifts);
  return {
    event_loop_delay_p50_ms: Math.round((elMonitor.percentile(50) / 1e6) * 1000) / 1000,
    event_loop_delay_p95_ms: Math.round((elMonitor.percentile(95) / 1e6) * 1000) / 1000,
    event_loop_delay_p99_ms: Math.round((elMonitor.percentile(99) / 1e6) * 1000) / 1000,
    event_loop_delay_max_ms: Math.round((elMonitor.max / 1e6) * 1000) / 1000,
    event_loop_utilization: Math.round(eluDelta.utilization * 10000) / 10000,
    timer_drift_p95_ms: driftSummary.p95Ms,
    timer_drift_max_ms: driftSummary.maxMs,
  };
}

async function measureNapiOverheadBreakdown(rag, queries) {
  const chunks = rag.chunks;
  // Precompute eligible IDs per query (not timed as NAPI-direct, since eligibility is TS)
  const prepared = queries.map((q) => {
    const eligibleIds = [];
    for (const c of chunks) {
      if (q.kind && c.kind !== q.kind) continue;
      if (c.manual && !manualMatches(c.manual, q.component)) continue;
      if (c.kind === 'history' && q.component && c.component_id !== q.component.id) continue;
      eligibleIds.push(c.id);
    }
    return { q, eligibleIds };
  });

  const adapterSamples = [];
  const directNapiSamples = [];
  const internalRustSamples = [];
  const nativeAddon = require(path.join(BACKEND_DIR, 'native', 'rag-engine', 'index.js'));
  const directIdx = new nativeAddon.NativeRagIndex();
  directIdx.buildIndex(chunks.map((c) => ({ id: c.id, text: c.text })));

  // Warm-up
  for (const item of prepared) {
    await rag.search(item.q.query, item.q.k || 3, item.q.kind || undefined, item.q.component || undefined);
    directIdx.search(item.q.query, item.eligibleIds, item.q.k || 3);
    directIdx.searchTimed(item.q.query, item.eligibleIds, item.q.k || 3);
  }

  for (let rep = 0; rep < 3; rep++) {
    for (const item of prepared) {
      const tA0 = performance.now();
      await rag.search(item.q.query, item.q.k || 3, item.q.kind || undefined, item.q.component || undefined);
      adapterSamples.push(performance.now() - tA0);

      const tB0 = performance.now();
      directIdx.search(item.q.query, item.eligibleIds, item.q.k || 3);
      directNapiSamples.push(performance.now() - tB0);

      const timed = directIdx.searchTimed(item.q.query, item.eligibleIds, item.q.k || 3);
      internalRustSamples.push(timed.internalUs / 1000);
    }
  }

  const a = summarize(adapterSamples);
  const b = summarize(directNapiSamples);
  const c = summarize(internalRustSamples);
  return {
    samples_per_tier: adapterSamples.length,
    tier_a_full_adapter_mean_ms: a.meanMs,
    tier_b_direct_napi_mean_ms: b.meanMs,
    tier_c_internal_rust_mean_ms: c.meanMs,
    ts_eligibility_and_citation_overhead_ms: Math.round((a.meanMs - b.meanMs) * 10000) / 10000,
    napi_boundary_marshaling_overhead_ms: Math.round((b.meanMs - c.meanMs) * 10000) / 10000,
  };
}

async function measureStageBreakdown(rag, queries) {
  const eligTotal = [];
  const manualMm = [];
  const metaCheck = [];
  const eligAlloc = [];
  const engSearch = [];
  const citation = [];
  const maskMs = [];
  const qVecMs = [];
  const termLookupMs = [];
  const candGenMs = [];
  const cosineMs = [];

  for (const q of queries) {
    const b = await rag.searchBreakdownForBenchmark(q.query, q.k || 3, q.kind || undefined, q.component || undefined);
    eligTotal.push(b.eligibilityTotalMs);
    manualMm.push(b.manualMatchesMs);
    metaCheck.push(b.metadataCheckMs);
    eligAlloc.push(b.eligibleAllocMs);
    engSearch.push(b.engineSearchMs);
    citation.push(b.citationMs);
    if (b.engineBreakdown) {
      maskMs.push(b.engineBreakdown.maskMs);
      qVecMs.push(b.engineBreakdown.queryVectorMs);
      termLookupMs.push(b.engineBreakdown.termLookupMs);
      candGenMs.push(b.engineBreakdown.candidateGenMs);
      cosineMs.push(b.engineBreakdown.cosineScoreMs);
    }
  }
  const mean = (arr) =>
    arr.length ? Math.round((arr.reduce((a, v) => a + v, 0) / arr.length) * 10000) / 10000 : null;

  return {
    eligibility_filtering_mean_ms: mean(eligTotal),
    manual_matches_mean_ms: mean(manualMm),
    metadata_check_mean_ms: mean(metaCheck),
    eligible_alloc_mean_ms: mean(eligAlloc),
    engine_search_mean_ms: mean(engSearch),
    citation_construction_mean_ms: mean(citation),
    engine_internal: maskMs.length
      ? {
          mask_mean_ms: mean(maskMs),
          query_vector_mean_ms: mean(qVecMs),
          term_lookup_mean_ms: mean(termLookupMs),
          candidate_gen_mean_ms: mean(candGenMs),
          cosine_score_mean_ms: mean(cosineMs),
        }
      : null,
  };
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const allowedEngines = ['typescript', 'rust', 'typescript-optimized', 'typescript-c2', 'typescript-c3'];
  const engine = allowedEngines.includes(opts.engine) ? opts.engine : 'typescript';
  const knowledgeDir = opts['knowledge-dir'];
  const historyPath = opts['history-path'];
  const queriesPath = opts['queries-path'];
  const warmupRuns = Number(opts.warmup || 2);
  const repetitions = Number(opts.reps || 5);
  const measureOverhead = opts['measure-overhead'] === '1';
  const measureBreakdown = opts['measure-breakdown'] === '1';
  const outPath = opts.out;

  const historyRows = JSON.parse(fs.readFileSync(historyPath, 'utf8')).records ?? JSON.parse(fs.readFileSync(historyPath, 'utf8'));
  const queries = JSON.parse(fs.readFileSync(queriesPath, 'utf8'));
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
  let activePhase = 'init';
  let buildPeakRss = initialMem.rss;
  let searchPeakRss = 0;
  let rebuildPeakRss = 0;
  let overallPeakRss = initialMem.rss;

  const sampler = setInterval(() => {
    const r = process.memoryUsage().rss;
    if (r > overallPeakRss) overallPeakRss = r;
    if (activePhase === 'build' && r > buildPeakRss) buildPeakRss = r;
    else if (activePhase === 'search' && r > searchPeakRss) searchPeakRss = r;
    else if (activePhase === 'rebuild' && r > rebuildPeakRss) rebuildPeakRss = r;
  }, 5);

  try {
    const corpusStats = computeCorpusStats(knowledgeDir, historyRows);

    // Corpus load memory delta
    let tempHold = [];
    for (const f of fs.readdirSync(knowledgeDir).filter((x) => x.endsWith('.md')).sort()) {
      tempHold.push(fs.readFileSync(path.join(knowledgeDir, f), 'utf8'));
    }
    tempHold.push(...historyRows);
    const afterCorpusMem = process.memoryUsage();
    tempHold = null;

    // Instantiate RagService (NO silent fallback for Rust!)
    const rag = new RagService(makeMockDb(historyRows), { engine, allowFallback: false });
    const engineInfo = rag.getEngineInfo();
    if (engineInfo.activeEngine !== engine) {
      throw new Error(`Expected engine ${engine}, got ${engineInfo.activeEngine}`);
    }

    // Cold build
    activePhase = 'build';
    const tBuild0 = performance.now();
    const builtChunks = await rag.build();
    const coldBuildMs = Math.round((performance.now() - tBuild0) * 10000) / 10000;
    const afterIndexMem = process.memoryUsage();
    if (afterIndexMem.rss > buildPeakRss) buildPeakRss = afterIndexMem.rss;
    if (afterIndexMem.rss > overallPeakRss) overallPeakRss = afterIndexMem.rss;

    // Warm-up
    activePhase = 'warmup';
    for (let w = 0; w < warmupRuns; w++) {
      for (const q of queries) {
        await rag.search(q.query, q.k || 3, q.kind || undefined, q.component || undefined);
      }
    }
    const steadyMem = process.memoryUsage();
    searchPeakRss = steadyMem.rss;

    // Search loop
    activePhase = 'search';
    const gcBefore = gcCount;
    const gcDurBefore = gcTotalDurationMs;
    const cpuStart = process.cpuUsage();
    const wallStart = performance.now();

    const samplesMs = [];
    const rawRows = [];
    const hitDigests = {};
    const candidateCounts = [];
    let errors = 0;

    for (let rep = 1; rep <= repetitions; rep++) {
      for (const q of queries) {
        const t0 = performance.now();
        try {
          const hits = await rag.search(q.query, q.k || 3, q.kind || undefined, q.component || undefined);
          const dt = performance.now() - t0;
          samplesMs.push(dt);
          rawRows.push({ rep, query_id: q.id, category: q.category, latency_ms: Math.round(dt * 10000) / 10000, hit_count: hits.length, top_score: hits[0]?.score ?? 0 });
          const diag = typeof rag.getOptimizedDiagnostics === 'function' ? rag.getOptimizedDiagnostics() : null;
          if (diag) candidateCounts.push(diag.lastCandidateCount);
          if (rep === 1) {
            hitDigests[q.id] = hits.map((h) => ({ locator: h.locator, score: h.score, kind: h.kind }));
          }
        } catch {
          errors++;
        }
      }
    }

    const totalWallMs = performance.now() - wallStart;
    const cpuDelta = process.cpuUsage(cpuStart);
    const searchGcCount = gcCount - gcBefore;
    const searchGcMs = gcTotalDurationMs - gcDurBefore;
    const postSearchMem = process.memoryUsage();
    if (postSearchMem.rss > searchPeakRss) searchPeakRss = postSearchMem.rss;
    if (postSearchMem.rss > overallPeakRss) overallPeakRss = postSearchMem.rss;

    // Warm rebuilds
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
    clearInterval(sampler);
    gcObs.disconnect();

    const runtimeContention = await measureEventLoopContention(rag, queries, corpusStats.searchable_chunks);
    const napiOverhead = measureOverhead && engine === 'rust' ? await measureNapiOverheadBreakdown(rag, queries) : null;
    const stageBreakdown = measureBreakdown ? await measureStageBreakdown(rag, queries) : null;
    const diagEnd = typeof rag.getOptimizedDiagnostics === 'function' ? rag.getOptimizedDiagnostics() : null;
    const meanCandidates = candidateCounts.length
      ? Math.round((candidateCounts.reduce((a, b) => a + b, 0) / candidateCounts.length) * 100) / 100
      : null;
    const maxCandidates = candidateCounts.length ? Math.max(...candidateCounts) : null;
    const candidateReductionPct =
      meanCandidates !== null && corpusStats.searchable_chunks > 0
        ? Math.round((1 - meanCandidates / corpusStats.searchable_chunks) * 10000) / 100
        : null;
    const resUsage = process.resourceUsage();
    const osMem = sampleOsMemory();

    const cpuTotalMs = Math.round(((cpuDelta.user + cpuDelta.system) / 1000) * 1000) / 1000;
    const completed = samplesMs.length;

    const result = {
      engine,
      engine_info: engineInfo,
      built_chunks: builtChunks,
      corpus: corpusStats,
      cold_build_ms: coldBuildMs,
      rebuild_mean_ms: Math.round((rebuildTimes.reduce((a, b) => a + b, 0) / rebuildTimes.length) * 10000) / 10000,
      latency: summarize(samplesMs),
      completed_queries: completed,
      errors,
      total_wall_ms: Math.round(totalWallMs * 1000) / 1000,
      qps: Math.round((completed / (totalWallMs / 1000)) * 100) / 100,
      cpu_total_ms: cpuTotalMs,
      cpu_ms_per_query: completed ? Math.round((cpuTotalMs / completed) * 10000) / 10000 : 0,
      memory: {
        initial_rss_bytes: initialMem.rss,
        corpus_delta_rss_bytes: afterCorpusMem.rss - initialMem.rss,
        index_delta_rss_bytes: afterIndexMem.rss - initialMem.rss,
        steady_state_rss_bytes: steadyMem.rss,
        steady_heap_used_bytes: steadyMem.heapUsed,
        steady_external_bytes: steadyMem.external,
        steady_array_buffers_bytes: steadyMem.arrayBuffers,
        search_peak_rss_bytes: searchPeakRss,
        post_search_heap_used_bytes: postSearchMem.heapUsed,
        post_search_external_bytes: postSearchMem.external,
        post_search_array_buffers_bytes: postSearchMem.arrayBuffers,
        rebuild_peak_rss_bytes: rebuildPeakRss,
        overall_peak_rss_bytes: overallPeakRss,
        process_max_rss_bytes: resUsage.maxRSS * 1024,
        os_peak_working_set_bytes: osMem.peak_working_set_bytes,
      },
      runtime: {
        ...runtimeContention,
        gc_count: searchGcCount,
        gc_total_duration_ms: Math.round(searchGcMs * 1000) / 1000,
      },
      napi_overhead: napiOverhead,
      stage_breakdown: stageBreakdown,
      inverted_index: diagEnd
        ? {
            vocabulary_size: diagEnd.vocabularySize,
            total_posting_entries: diagEnd.totalPostingEntries,
            avg_posting_length: diagEnd.avgPostingLength,
            max_posting_length: diagEnd.maxPostingLength,
            mean_candidates: meanCandidates,
            max_candidates: maxCandidates,
            candidate_reduction_pct: candidateReductionPct,
            posting_payload_bytes: diagEnd.postingPayloadBytes ?? null,
            posting_representation: diagEnd.postingRepresentation ?? null,
          }
        : null,
      hit_digests: hitDigests,
      raw_rows: rawRows,
    };

    fs.writeFileSync(outPath, JSON.stringify(result), 'utf8');
  } finally {
    clearInterval(sampler);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
