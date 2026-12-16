import { execFileSync } from 'node:child_process';
import * as fs from 'node:fs';
import { createRequire } from 'node:module';
import * as os from 'node:os';
import * as path from 'node:path';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';
import { writeSyntheticCorpus } from './synthetic-corpus.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..', '..');
const BACKEND_DIR = path.join(ROOT_DIR, 'backend');
const FIXTURES_DIR = path.join(ROOT_DIR, 'benchmarks', 'fixtures');
const OUT_DIR = path.join(ROOT_DIR, 'benchmarks', 'results', 'investigations');
const TEMP_ROOT = path.join(os.tmpdir(), 'manualmechanic-c3-audit');

const require = createRequire(path.join(BACKEND_DIR, 'package.json'));
const { tokens } = require(path.join(BACKEND_DIR, 'dist', 'rag', 'typescript-rag.engine.js'));

function parseArgs(argv) {
  const opts = {};
  for (const arg of argv) {
    const idx = arg.indexOf('=');
    if (arg.startsWith('--') && idx > 2) opts[arg.slice(2, idx)] = arg.slice(idx + 1);
  }
  return opts;
}

function loadChunks(knowledgeDir, historyRows) {
  const chunks = [];
  for (const f of fs.readdirSync(knowledgeDir).filter((x) => x.endsWith('.md')).sort()) {
    const text = fs.readFileSync(path.join(knowledgeDir, f), 'utf8');
    const parts = text.split(/^## /m).slice(1);
    for (const p of parts) {
      const nl = p.indexOf('\n');
      const head = (nl < 0 ? p : p.slice(0, nl)).trim();
      const body = nl < 0 ? '' : p.slice(nl + 1).trim();
      const m = head.match(/^([\d.]+)\s+(.*)/);
      chunks.push({ id: `manual:${chunks.length}:${f}`, text: `${m ? m[2] : head}. ${body}` });
    }
  }
  for (const h of historyRows) {
    if (h.verified && h.verified_by && h.verified_at && !h.demo_session_id && !h.pump_is_demo) {
      chunks.push({
        id: `history:${chunks.length}:${h.id}`,
        text: `Gejala: ${h.symptoms}. Jenis gangguan: ${h.fault}. Penyebab: ${h.root_cause}. Tindakan: ${h.action}.`,
      });
    }
  }
  return chunks;
}

function buildTokenizedBase(inputs) {
  const termToId = new Map();
  const df = [];
  const rawTfs = new Array(inputs.length);
  for (let i = 0; i < inputs.length; i++) {
    const toks = tokens(inputs[i].text);
    const tf = new Map();
    for (let k = 0; k < toks.length; k++) {
      const t = toks[k];
      let tid = termToId.get(t);
      if (tid === undefined) {
        tid = termToId.size;
        termToId.set(t, tid);
        df.push(0);
      }
      tf.set(tid, (tf.get(tid) || 0) + 1);
    }
    for (const tid of tf.keys()) df[tid] += 1;
    rawTfs[i] = tf;
  }
  return { termToId, df, rawTfs };
}

function runVariant(variant, size) {
  const dir = path.join(TEMP_ROOT, `corpus_${size}`);
  const syn = writeSyntheticCorpus(dir, size, 20261215);
  const chunks = loadChunks(dir, syn.historyRows);
  const queries = JSON.parse(fs.readFileSync(path.join(FIXTURES_DIR, 'queries.json'), 'utf8'));

  if (global.gc) global.gc();
  const memBefore = process.memoryUsage();
  const t0 = performance.now();

  const { termToId, df, rawTfs } = buildTokenizedBase(chunks);
  const vocabSize = termToId.size;
  let totalEntries = 0;
  for (let t = 0; t < vocabSize; t++) totalEntries += df[t];

  let postings = null;
  let postingData = null;
  let postingOffsets = null;
  let payloadBytes = 0;

  if (variant === 'c2_number_arrays') {
    postings = Array.from({ length: vocabSize }, () => []);
    for (let i = 0; i < rawTfs.length; i++) {
      for (const tid of rawTfs[i].keys()) postings[tid].push(i);
    }
    payloadBytes = totalEntries * 8; // approximate 64-bit V8 SMI/HeapNumber slots
  } else if (variant === 'optA_uint32_per_term') {
    postings = new Array(vocabSize);
    const cursors = new Uint32Array(vocabSize);
    for (let t = 0; t < vocabSize; t++) postings[t] = new Uint32Array(df[t]);
    for (let i = 0; i < rawTfs.length; i++) {
      for (const tid of rawTfs[i].keys()) postings[tid][cursors[tid]++] = i;
    }
    payloadBytes = totalEntries * 4;
  } else if (variant === 'optB_csr_uint32') {
    postingOffsets = new Uint32Array(vocabSize + 1);
    for (let t = 0; t < vocabSize; t++) postingOffsets[t + 1] = postingOffsets[t] + df[t];
    postingData = new Uint32Array(totalEntries);
    const cursors = new Uint32Array(postingOffsets.subarray(0, vocabSize));
    for (let i = 0; i < rawTfs.length; i++) {
      for (const tid of rawTfs[i].keys()) postingData[cursors[tid]++] = i;
    }
    payloadBytes = postingData.byteLength + postingOffsets.byteLength;
  }

  const buildMs = performance.now() - t0;
  if (global.gc) global.gc();
  const memAfter = process.memoryUsage();

  // Warm-up & measure candidate generation across queries
  const queryTermIds = queries.map((q) => {
    const tids = [];
    for (const t of tokens(q.query)) {
      const tid = termToId.get(t);
      if (tid !== undefined && !tids.includes(tid)) tids.push(tid);
    }
    return tids;
  });

  const seen = new Uint8Array(chunks.length);
  const runCandPass = () => {
    let totalCand = 0;
    for (const tids of queryTermIds) {
      seen.fill(0);
      const candidates = [];
      for (let j = 0; j < tids.length; j++) {
        const tid = tids[j];
        if (variant === 'optB_csr_uint32') {
          const start = postingOffsets[tid];
          const end = postingOffsets[tid + 1];
          for (let k = start; k < end; k++) {
            const pos = postingData[k];
            if (seen[pos] === 0) {
              seen[pos] = 1;
              candidates.push(pos);
            }
          }
        } else {
          const list = postings[tid];
          for (let k = 0; k < list.length; k++) {
            const pos = list[k];
            if (seen[pos] === 0) {
              seen[pos] = 1;
              candidates.push(pos);
            }
          }
        }
      }
      totalCand += candidates.length;
    }
    return totalCand;
  };

  for (let w = 0; w < 3; w++) runCandPass();
  const reps = size >= 50000 ? 5 : 15;
  const tc0 = performance.now();
  let lastTotalCand = 0;
  for (let r = 0; r < reps; r++) lastTotalCand = runCandPass();
  const candGenMs = (performance.now() - tc0) / (reps * queryTermIds.length);

  const mb = (b) => Math.round((b / 1048576) * 100) / 100;
  return {
    variant,
    chunks: chunks.length,
    vocabSize,
    totalPostingEntries: totalEntries,
    buildMs: Math.round(buildMs * 100) / 100,
    candGenMeanMs: Math.round(candGenMs * 10000) / 10000,
    lastTotalCand,
    postingPayloadMb: mb(payloadBytes),
    deltaRssMb: mb(memAfter.rss - memBefore.rss),
    rssMb: mb(memAfter.rss),
    heapUsedMb: mb(memAfter.heapUsed),
    externalMb: mb(memAfter.external),
    arrayBuffersMb: mb(memAfter.arrayBuffers),
  };
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.variant && args.size) {
    const res = runVariant(args.variant, Number(args.size));
    process.stdout.write(`__C3_AUDIT__${JSON.stringify(res)}\n`);
    return;
  }

  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.mkdirSync(TEMP_ROOT, { recursive: true });

  const variants = ['c2_number_arrays', 'optA_uint32_per_term', 'optB_csr_uint32'];
  const sizes = [10000, 100000];
  const results = [];

  for (const size of sizes) {
    for (const variant of variants) {
      const out = execFileSync(
        process.execPath,
        ['--expose-gc', __filename, `--variant=${variant}`, `--size=${size}`],
        { cwd: ROOT_DIR, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 },
      );
      const marker = '__C3_AUDIT__';
      const line = out.split('\n').find((l) => l.includes(marker));
      results.push(JSON.parse(line.slice(line.indexOf(marker) + marker.length)));
    }
  }

  fs.writeFileSync(path.join(OUT_DIR, 'phase-c3-posting-audit.json'), JSON.stringify(results, null, 2));
  const md = [
    '# Phase C3 — Posting Lists Memory & Microbenchmark Audit',
    '',
    `- Generated: ${new Date().toISOString()}`,
    `- Node.js: ${process.version} (${os.platform()} ${os.arch()})`,
    '',
    '| Size | Variant | Vocab | Entries | Build (ms) | CandGen (ms) | Payload (MB) | RSS (MB) | HeapUsed (MB) | External (MB) | ArrayBuffers (MB) |',
    '|---:|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|',
    ...results.map(
      (r) =>
        `| ${r.chunks} | ${r.variant} | ${r.vocabSize} | ${r.totalPostingEntries} | ${r.buildMs} | ${r.candGenMeanMs} | ${r.postingPayloadMb} | ${r.rssMb} | ${r.heapUsedMb} | ${r.externalMb} | ${r.arrayBuffersMb} |`,
    ),
    '',
  ].join('\n');
  fs.writeFileSync(path.join(OUT_DIR, 'phase-c3-posting-audit.md'), md);
  fs.rmSync(TEMP_ROOT, { recursive: true, force: true });
  process.stdout.write(md);
}

main();
