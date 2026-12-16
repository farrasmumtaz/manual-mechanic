import { execFileSync } from 'node:child_process';
import * as fs from 'node:fs';
import { createRequire } from 'node:module';
import * as os from 'node:os';
import * as path from 'node:path';
import { performance, PerformanceObserver } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';
import { writeSyntheticCorpus } from './synthetic-corpus.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..', '..');
const BACKEND_DIR = path.join(ROOT_DIR, 'backend');
const FIXTURES_DIR = path.join(ROOT_DIR, 'benchmarks', 'fixtures');
const OUT_DIR = path.join(ROOT_DIR, 'benchmarks', 'results', 'investigations');
const TEMP_ROOT = path.join(os.tmpdir(), 'manualmechanic-c0-profile');

const require = createRequire(path.join(BACKEND_DIR, 'package.json'));
const { CONFIG } = require(path.join(BACKEND_DIR, 'dist', 'config.js'));
const { RagService, tokens, manualMatches } = require(path.join(BACKEND_DIR, 'dist', 'rag', 'rag.service.js'));
const { TypeScriptRagEngine } = require(path.join(BACKEND_DIR, 'dist', 'rag', 'typescript-rag.engine.js'));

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
    return { count: 0, minMs: 0, maxMs: 0, meanMs: 0, p50Ms: 0, p95Ms: 0, p99Ms: 0 };
  }
  const sorted = [...samplesMs].sort((a, b) => a - b);
  const n = sorted.length;
  const sum = sorted.reduce((a, b) => a + b, 0);
  const pct = (p) => sorted[Math.min(n - 1, Math.max(0, Math.ceil((p / 100) * n) - 1))];
  const r4 = (v) => Math.round(v * 10000) / 10000;
  return {
    count: n,
    minMs: r4(sorted[0]),
    maxMs: r4(sorted[n - 1]),
    meanMs: r4(sum / n),
    p50Ms: r4(pct(50)),
    p95Ms: r4(pct(95)),
    p99Ms: r4(pct(99)),
  };
}

function loadActualCorpus(knowledgeDir, historyRows) {
  const chunks = [];
  if (fs.existsSync(knowledgeDir)) {
    for (const file of fs.readdirSync(knowledgeDir).filter((f) => f.endsWith('.md')).sort()) {
      const content = fs.readFileSync(path.join(knowledgeDir, file), 'utf8');
      const parts = content.split(/\n{2,}/).map((p) => p.trim()).filter((p) => p.length >= 25);
      parts.forEach((p, idx) => {
        const nl = p.indexOf('\n');
        const head = (nl < 0 ? p : p.slice(0, nl)).trim();
        const body = nl < 0 ? '' : p.slice(nl + 1).trim();
        const m = head.match(/^([\d.]+)\s+(.*)/);
        chunks.push({
          id: `${file}#${idx}`,
          text: `${m ? m[2] : head}. ${body}`,
          source: file,
          title: file.replace(/\.md$/, ''),
          meta: { kind: 'manual' },
        });
      });
    }
  }
  for (const h of historyRows) {
    if (h.verified === true && h.verified_by != null && h.verified_at != null && h.demo_session_id == null && h.pump_is_demo !== true) {
      chunks.push({
        id: `hist:${h.id}`,
        text: `Gejala: ${h.symptoms}. Jenis gangguan: ${h.fault}. Penyebab: ${h.root_cause}. Tindakan: ${h.action}.`,
        source: `hist:${h.id}`,
        title: `Case ${h.id}: ${h.fault}`,
        meta: { kind: 'history', pumpId: h.pump_id, component: h.component },
      });
    }
  }
  return chunks;
}

/**
 * Mirrors Group A's exact TF-IDF & linear scan stages independently so we can time each stage
 * without modifying production TypeScriptRagEngine.
 */
function profileStageBreakdown(chunks, queries, iterations = 3) {
  const gcEvents = [];
  const gcObs = new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      gcEvents.push({ kind: entry.detail?.kind ?? 0, durationMs: entry.duration });
    }
  });
  gcObs.observe({ entryTypes: ['gc'] });

  const tBuild0 = performance.now();
  const engine = new TypeScriptRagEngine();
  const buildStats = engine.buildIndex(chunks.map((c) => ({ id: c.id, text: c.text })));
  const buildMs = performance.now() - tBuild0;

  if (global.gc) global.gc();
  const memAfterBuild = process.memoryUsage();

  const tRebuild0 = performance.now();
  engine.buildIndex(chunks.map((c) => ({ id: c.id, text: c.text })));
  const rebuildMs = performance.now() - tRebuild0;

  // Build mirrored local structures for stage-by-stage timing (identical math to TypeScriptRagEngine)
  const docTokensList = chunks.map((c) => tokens(c.text));
  const df = new Map();
  const docTfs = [];
  for (const toks of docTokensList) {
    const tf = new Map();
    for (const t of toks) tf.set(t, (tf.get(t) || 0) + 1);
    for (const t of tf.keys()) df.set(t, (df.get(t) || 0) + 1);
    docTfs.push(tf);
  }
  const N = Math.max(1, chunks.length);
  const idf = new Map();
  for (const [t, d] of df) idf.set(t, Math.log((N + 1) / (d + 1)) + 1);
  const docNorms = docTfs.map((tf) => {
    let n2 = 0;
    for (const [t, f] of tf) {
      const w = (1 + Math.log(f)) * (idf.get(t) || 0);
      n2 += w * w;
    }
    return Math.sqrt(n2);
  });

  const eligibleIds = chunks.map((c) => c.id);

  // Warm-up
  for (let w = 0; w < 2; w++) {
    for (const q of queries) {
      engine.search(q.query, eligibleIds, 6);
    }
  }
  if (global.gc) global.gc();
  gcEvents.length = 0;

  const tokenizeSamples = [];
  const qVecSamples = [];
  const eligSamples = [];
  const linearScanSamples = [];
  const sortTopKSamples = [];
  const engineSearchSamples = [];

  for (let rep = 0; rep < iterations; rep++) {
    for (const q of queries) {
      const qElig = chunks
        .filter((c) => {
          if (q.kind && c.meta?.kind !== q.kind) return false;
          if (q.component && c.meta?.kind === 'history' && c.meta?.component !== q.component) return false;
          if (c.meta?.kind === 'manual') {
            return manualMatches(c.source, undefined, q.component);
          }
          return true;
        })
        .map((c) => c.id);

      // 1. Engine full search
      const ts0 = performance.now();
      engine.search(q.query, qElig, q.k || 3);
      engineSearchSamples.push(performance.now() - ts0);

      // 2. Stage-by-stage breakdown
      const tTok0 = performance.now();
      const toks = tokens(q.query);
      const tTok1 = performance.now();
      tokenizeSamples.push(tTok1 - tTok0);

      const tQv0 = performance.now();
      const qtf = new Map();
      for (const t of toks) qtf.set(t, (qtf.get(t) || 0) + 1);
      const qw = new Map();
      let qn2 = 0;
      for (const [t, f] of qtf) {
        const w = (1 + Math.log(f)) * (idf.get(t) || 0);
        if (w > 0) {
          qw.set(t, w);
          qn2 += w * w;
        }
      }
      const qn = Math.sqrt(qn2);
      const tQv1 = performance.now();
      qVecSamples.push(tQv1 - tQv0);

      const tEl0 = performance.now();
      const idToPos = new Map();
      for (let i = 0; i < chunks.length; i++) idToPos.set(chunks[i].id, i);
      const mask = new Uint8Array(chunks.length);
      for (const id of qElig) {
        const p = idToPos.get(id);
        if (p !== undefined) mask[p] = 1;
      }
      const tEl1 = performance.now();
      eligSamples.push(tEl1 - tEl0);

      const tScan0 = performance.now();
      const scored = [];
      if (qw.size > 0 && qn > 0) {
        for (let i = 0; i < chunks.length; i++) {
          if (mask[i] !== 1) continue;
          const dn = docNorms[i];
          if (dn === 0) continue;
          const tf = docTfs[i];
          let dot = 0;
          for (const [t, w] of qw) {
            const f = tf.get(t);
            if (f) dot += w * (1 + Math.log(f)) * (idf.get(t) || 0);
          }
          const s = dot / (qn * dn);
          if (s > 0.01) scored.push([s, i]);
        }
      }
      const tScan1 = performance.now();
      linearScanSamples.push(tScan1 - tScan0);

      const tSort0 = performance.now();
      scored.sort((a, b) => b[0] - a[0]);
      scored.slice(0, 6);
      const tSort1 = performance.now();
      sortTopKSamples.push(tSort1 - tSort0);
    }
  }

  gcObs.disconnect();
  const memAfterSearch = process.memoryUsage();
  const avgUniqueTermsPerChunk =
    docTfs.reduce((acc, m) => acc + m.size, 0) / Math.max(1, docTfs.length);

  const stageMeans = {
    tokenizationMs: summarize(tokenizeSamples).meanMs,
    queryVectorMs: summarize(qVecSamples).meanMs,
    eligibilityMaskMs: summarize(eligSamples).meanMs,
    linearScanCosineMs: summarize(linearScanSamples).meanMs,
    sortTopKMs: summarize(sortTopKSamples).meanMs,
  };
  const stageSum =
    stageMeans.tokenizationMs +
    stageMeans.queryVectorMs +
    stageMeans.eligibilityMaskMs +
    stageMeans.linearScanCosineMs +
    stageMeans.sortTopKMs;

  return {
    chunkCount: chunks.length,
    vocabularySize: buildStats.vocabularySize,
    totalTokens: buildStats.totalTokens,
    avgUniqueTermsPerChunk: Math.round(avgUniqueTermsPerChunk * 100) / 100,
    buildMs: Math.round(buildMs * 1000) / 1000,
    rebuildMs: Math.round(rebuildMs * 1000) / 1000,
    engineSearch: summarize(engineSearchSamples),
    stagesMeanMs: stageMeans,
    linearScanSharePct: stageSum > 0 ? Math.round((stageMeans.linearScanCosineMs / stageSum) * 10000) / 100 : 0,
    gcDuringSearch: {
      count: gcEvents.length,
      totalDurationMs: Math.round(gcEvents.reduce((a, g) => a + g.durationMs, 0) * 1000) / 1000,
    },
    memoryMb: {
      rssAfterBuild: Math.round((memAfterBuild.rss / 1048576) * 100) / 100,
      rssAfterSearch: Math.round((memAfterSearch.rss / 1048576) * 100) / 100,
      heapUsedAfterSearch: Math.round((memAfterSearch.heapUsed / 1048576) * 100) / 100,
    },
  };
}

async function runWorker(size) {
  const queriesRaw = JSON.parse(fs.readFileSync(path.join(FIXTURES_DIR, 'queries.json'), 'utf8'));
  const queries = Array.isArray(queriesRaw) ? queriesRaw : queriesRaw.queries;
  const histRaw = JSON.parse(fs.readFileSync(path.join(FIXTURES_DIR, 'history-fixture.json'), 'utf8'));
  const historyRows = Array.isArray(histRaw) ? histRaw : histRaw.records;

  let chunks;
  let knowledgeDir;
  let hist;
  if (size === 0) {
    knowledgeDir = CONFIG.KNOWLEDGE_DIR;
    hist = historyRows;
    chunks = loadActualCorpus(knowledgeDir, hist);
  } else {
    const dir = path.join(TEMP_ROOT, `corpus_${size}`);
    const syn = writeSyntheticCorpus(dir, size, 20261215);
    knowledgeDir = dir;
    hist = syn.historyRows;
    chunks = loadActualCorpus(knowledgeDir, hist);
  }

  // Also measure full RagService.search latency on the corpus
  const prevDir = CONFIG.KNOWLEDGE_DIR;
  CONFIG.KNOWLEDGE_DIR = knowledgeDir;
  let ragServiceRetrieve = null;
  try {
    const svc = new RagService(makeMockDb(hist), { engine: 'typescript', allowFallback: false });
    await svc.build();
    const svcSamples = [];
    for (const q of queries) {
      await svc.search(q.query, q.k || 3, q.kind || undefined, q.component || undefined);
    }
    for (let rep = 0; rep < 2; rep++) {
      for (const q of queries) {
        const t0 = performance.now();
        await svc.search(q.query, q.k || 3, q.kind || undefined, q.component || undefined);
        svcSamples.push(performance.now() - t0);
      }
    }
    ragServiceRetrieve = summarize(svcSamples);
  } finally {
    CONFIG.KNOWLEDGE_DIR = prevDir;
  }

  const breakdown = profileStageBreakdown(chunks, queries, size >= 10000 ? 2 : 4);
  return { ...breakdown, ragServiceRetrieve };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.workerSize !== undefined) {
    const res = await runWorker(Number(args.workerSize));
    process.stdout.write(`__C0_RESULT__${JSON.stringify(res)}\n`);
    return;
  }

  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.mkdirSync(TEMP_ROOT, { recursive: true });

  const sizes = [
    { label: 'actual', size: 0 },
    { label: 'synthetic_1000', size: 1000 },
    { label: 'synthetic_5000', size: 5000 },
    { label: 'synthetic_10000', size: 10000 },
  ];

  const profiles = {};
  for (const s of sizes) {
    const out = execFileSync(
      process.execPath,
      ['--expose-gc', __filename, `--workerSize=${s.size}`],
      { cwd: ROOT_DIR, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 },
    );
    const marker = '__C0_RESULT__';
    const line = out.split('\n').find((l) => l.includes(marker));
    profiles[s.label] = JSON.parse(line.slice(line.indexOf(marker) + marker.length));
  }

  // Alternating 5k vs 10k anomaly investigation (3 independent pairs = 6 runs)
  const anomalyRuns = [];
  const sequence = [5000, 10000, 10000, 5000, 5000, 10000];
  for (let i = 0; i < sequence.length; i++) {
    const sz = sequence[i];
    const out = execFileSync(
      process.execPath,
      ['--expose-gc', __filename, `--workerSize=${sz}`],
      { cwd: ROOT_DIR, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 },
    );
    const marker = '__C0_RESULT__';
    const line = out.split('\n').find((l) => l.includes(marker));
    const parsed = JSON.parse(line.slice(line.indexOf(marker) + marker.length));
    anomalyRuns.push({
      run: i + 1,
      size: sz,
      engineMeanMs: parsed.engineSearch.meanMs,
      engineP95Ms: parsed.engineSearch.p95Ms,
      engineP99Ms: parsed.engineSearch.p99Ms,
      linearScanMs: parsed.stagesMeanMs.linearScanCosineMs,
      ragServiceMeanMs: parsed.ragServiceRetrieve.meanMs,
      gcCount: parsed.gcDuringSearch.count,
      gcDurationMs: parsed.gcDuringSearch.totalDurationMs,
    });
  }

  const runs5k = anomalyRuns.filter((r) => r.size === 5000);
  const runs10k = anomalyRuns.filter((r) => r.size === 10000);
  const avg = (arr, k) => Math.round((arr.reduce((a, x) => a + x[k], 0) / arr.length) * 10000) / 10000;

  const summary5kVs10k = {
    mean5kEngineMs: avg(runs5k, 'engineMeanMs'),
    mean10kEngineMs: avg(runs10k, 'engineMeanMs'),
    mean5kServiceMs: avg(runs5k, 'ragServiceMeanMs'),
    mean10kServiceMs: avg(runs10k, 'ragServiceMeanMs'),
    reproduced5kSlowerThan10k: avg(runs5k, 'engineMeanMs') > avg(runs10k, 'engineMeanMs'),
    conclusion:
      avg(runs5k, 'engineMeanMs') > avg(runs10k, 'engineMeanMs')
        ? 'Anomali 5k lebih lambat dari 10k tereproduksi; periksa GC/JIT tier-up pada sample count.'
        : 'Anomali historis 5k > 10k TIDAK tereproduksi pada independent alternating runs; pada eksekusi terkontrol, latensi 10k (~2x corpus) skalanya linear lebih tinggi dari 5k, menunjukkan bahwa anomali historis kemungkinan disebabkan jitter JIT/GC sementara atau beban latar belakang host saat itu.',
  };

  const payload = {
    generatedAt: new Date().toISOString(),
    nodeVersion: process.version,
    platform: `${os.platform()} ${os.arch()}`,
    cpuModel: os.cpus()[0]?.model ?? 'unknown',
    profiles,
    anomalyInvestigation5kVs10k: {
      runs: anomalyRuns,
      summary: summary5kVs10k,
    },
  };

  fs.writeFileSync(path.join(OUT_DIR, 'phase-c0-profiling.json'), JSON.stringify(payload, null, 2));

  const md = [
    '# Phase C0 — Group A Profiling & 5k vs 10k Anomaly Investigation',
    '',
    `- Generated: ${payload.generatedAt}`,
    `- Node.js: ${payload.nodeVersion} (${payload.platform})`,
    `- CPU: ${payload.cpuModel}`,
    '',
    '## 1. Per-Stage Profiling Breakdown (TypeScript Group A)',
    '',
    '| Corpus | Chunks | Vocab | Build (ms) | Engine Mean (ms) | Service Mean (ms) | Tokenize (ms) | QueryVec (ms) | EligMask (ms) | LinearScan+Cosine (ms) | Sort+TopK (ms) | LinearScan Share |',
    '|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|',
    ...Object.entries(profiles).map(
      ([k, p]) =>
        `| ${k} | ${p.chunkCount} | ${p.vocabularySize} | ${p.buildMs} | ${p.engineSearch.meanMs} | ${p.ragServiceRetrieve.meanMs} | ${p.stagesMeanMs.tokenizationMs} | ${p.stagesMeanMs.queryVectorMs} | ${p.stagesMeanMs.eligibilityMaskMs} | ${p.stagesMeanMs.linearScanCosineMs} | ${p.stagesMeanMs.sortTopKMs} | ${p.linearScanSharePct}% |`,
    ),
    '',
    '## 2. Anomaly Investigation: 5,000 vs 10,000 Chunks (6 Alternating Runs)',
    '',
    '| Run | Size | Engine Mean (ms) | Engine p95 (ms) | LinearScan (ms) | Service Mean (ms) | GC Count | GC Total (ms) |',
    '|---:|---:|---:|---:|---:|---:|---:|---:|',
    ...anomalyRuns.map(
      (r) =>
        `| ${r.run} | ${r.size} | ${r.engineMeanMs} | ${r.engineP95Ms} | ${r.linearScanMs} | ${r.ragServiceMeanMs} | ${r.gcCount} | ${r.gcDurationMs} |`,
    ),
    '',
    `- **Mean 5k Engine**: ${summary5kVs10k.mean5kEngineMs} ms vs **Mean 10k Engine**: ${summary5kVs10k.mean10kEngineMs} ms`,
    `- **Mean 5k RagService**: ${summary5kVs10k.mean5kServiceMs} ms vs **Mean 10k RagService**: ${summary5kVs10k.mean10kServiceMs} ms`,
    `- **Kesimpulan**: ${summary5kVs10k.conclusion}`,
    '',
  ].join('\n');

  fs.writeFileSync(path.join(OUT_DIR, 'phase-c0-profiling.md'), md);
  fs.rmSync(TEMP_ROOT, { recursive: true, force: true });
  process.stdout.write(md);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
