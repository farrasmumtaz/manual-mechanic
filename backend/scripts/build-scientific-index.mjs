// Local isolated index compiler. Inputs are previously verified staging/reviews, never PDFs.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { performance } from 'node:perf_hooks';
import { getHeapStatistics } from 'node:v8';
const require = createRequire(import.meta.url);
const { TypeScriptC3RagEngine } = require('../dist/rag/typescript-c3-rag.engine.js');
const { loadScientificPilot } = require('../dist/rag/scientific-pilot.js');
const { readJsonLines, fileHash } = require('../dist/rag/index-files.js');
const { RagService } = require('../dist/rag/rag.service.js');
const args = Object.fromEntries(process.argv.slice(2).map(a => { const i = a.indexOf('='); return [a.slice(2, i), a.slice(i + 1)]; }));
if (!args.plan || !args.out) throw Error('Required --plan=... --out=...');
const out = path.resolve(args.out);
for (let p = out; ; p = path.dirname(p)) {
  if (fs.existsSync(path.join(p, '.git'))) throw Error('INDEX_OUTPUT_MUST_BE_OUTSIDE_GIT');
  if (p === path.dirname(p)) break;
}
const budget = 2 * 1024 ** 3, reserve = 5 * 1024 ** 3;
const check = () => {
  if (process.memoryUsage().rss > budget) throw Error('INDEX_MEMORY_BUDGET_EXHAUSTED');
  if (process.memoryUsage().heapUsed > getHeapStatistics().heap_size_limit * 0.8) throw Error('INDEX_HEAP_BUDGET_EXHAUSTED');
  const disk = fs.statfsSync(path.dirname(out));
  if (disk.bavail * disk.bsize < reserve) throw Error('INDEX_DISK_RESERVE_EXHAUSTED');
};
check();
if (fs.existsSync(out)) throw Error('INDEX_DESTINATION_EXISTS');
const pending = out + '.pending-' + process.pid;
fs.mkdirSync(pending);
const started = performance.now();
const corpus = path.join(pending, 'corpus.jsonl');
const fd = fs.openSync(corpus, 'wx');
let scientific = 0, manuals = 0, duplicates = 0;
const documents = new Set(), textHashes = new Set(), ids = new Set();
try {
  const manual = new RagService({ q: async () => [] }, { engine: 'typescript-c3' });
  await manual.build();
  for (const { tf, norm, ...c } of manual.chunks) {
    fs.writeSync(fd, JSON.stringify(c) + '\n'); manuals++; ids.add(c.id);
  }
  for (const source of readJsonLines(args.plan)) {
    check();
    const data = loadScientificPilot(source.options);
    if (data.chunks.length !== source.expected_chunks) throw Error('CHECKPOINT_ACCEPTED_COUNT_MISMATCH');
    if (data.report.quarantined.some(q => q.chunk_id.startsWith('paper_'))) throw Error('DOCUMENT_VALIDATOR_REJECTED_SOURCE');
    for (const c of data.chunks) {
      if (textHashes.has(c.scientific.text_sha256)) { duplicates++; continue; }
      if (ids.has(c.id)) throw Error('DUPLICATE_CORPUS_ID');
      const role = source.roles?.[c.scientific.source_sha256] ?? source.role;
      if (!['technical_diagnosis', 'maintenance', 'procurement_economics', 'safety', 'ai_research'].includes(role)) throw Error('EXPLICIT_RESEARCH_ROLE_REQUIRED');
      c.scientific.evidence_role = role;
      fs.writeSync(fd, JSON.stringify({ ...c, research_scope: 'general' }) + '\n');
      ids.add(c.id); textHashes.add(c.scientific.text_sha256); documents.add(c.scientific.source_sha256); scientific++;
    }
  }
  fs.fsyncSync(fd);
} finally { fs.closeSync(fd); }
check();
const engine = new TypeScriptC3RagEngine();
const buildStarted = performance.now();
const stats = engine.buildFrom(() => readJsonLines(corpus), budget);
check();
engine.saveIndex(path.join(pending, 'engine'));
check();
const manifest = { version: 1, chunks: stats.chunkCount, scientific_chunks: scientific, manual_chunks: manuals,
  scientific_documents: documents.size, duplicates_skipped: duplicates, memory_budget_bytes: budget,
  corpus_sha256: fileHash(corpus), engine_manifest_sha256: fileHash(path.join(pending, 'engine/manifest.json')),
  build_ms: performance.now() - buildStarted, total_ms: performance.now() - started,
  peak_rss_bytes: process.resourceUsage().maxRSS * 1024, engine: engine.getDiagnostics() };
fs.writeFileSync(path.join(pending, 'corpus-manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
fs.renameSync(pending, out);
console.log(JSON.stringify(manifest));
