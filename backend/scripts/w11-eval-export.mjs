import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { CSV_COLUMNS, mergeResumableRows, parseCsv, serializeCsv } from './w11-eval-lib.mjs';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..', '..');

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && i + 1 < process.argv.length ? process.argv[i + 1] : fallback;
}

const indexDir = path.resolve(arg('index', 'C:\\ManualMechanic-Datasets\\processed\\scientific-index-w102-full'));
const queriesPath = path.resolve(arg('queries', path.join(ROOT_DIR, 'docs', 'ai-architecture', 'w11-eval', 'pilot-queries.v1.json')));
const outPath = path.resolve(arg('out', path.join(ROOT_DIR, 'docs', 'ai-architecture', 'w11-eval', 'w11-retrieval-results.csv')));
const topK = Math.max(1, Number(arg('top-k', '5')));
const limitRaw = arg('limit', '');
const limit = limitRaw ? Math.max(1, Number(limitRaw)) : null;

const { RagService } = require('../dist/rag/rag.service.js');

function loadQueries(file) {
  const raw = fs.readFileSync(file, 'utf8');
  if (file.endsWith('.csv')) return parseCsv(raw);
  return JSON.parse(raw);
}

async function main() {
  if (!fs.existsSync(indexDir)) {
    throw new Error(`Persisted W.10 index not found: ${indexDir}`);
  }
  const allQueries = loadQueries(queriesPath);
  const queries = limit ? allQueries.slice(0, limit) : allQueries;

  const db = { q: async () => [], client: { assetComponent: { findFirst: async () => null } } };
  const rag = new RagService(db, { engine: 'typescript-c3', isolatedIndexDirectory: indexDir });
  const loadStart = performance.now();
  const totalChunks = await rag.build();
  const loadMs = Math.round((performance.now() - loadStart) * 100) / 100;

  const newRows = [];
  for (const q of queries) {
    const qStart = performance.now();
    const hits = await rag.search(q.query_text, topK);
    const latencyMs = Math.round((performance.now() - qStart) * 1000) / 1000;

    if (!hits.length) {
      newRows.push({
        query_id: q.query_id,
        query_text: q.query_text,
        category: q.category,
        agent_role: q.agent_role,
        rank: 0,
        document_id: '',
        chunk_id: '',
        document_title: '',
        source_reference: '',
        domain: '',
        chunk_text: '',
        retrieval_score: '',
        retrieval_latency_ms: latencyMs,
        human_relevance: '',
        human_citation_validity: '',
        human_applicability: '',
        human_notes: '',
      });
      continue;
    }

    hits.forEach((h, i) => {
      const docId = h.scientific?.doi || h.scientific?.source_id || h.document?.document_number || '';
      const chunkId = h.scientific?.chunk_id || `${h.kind}:${h.source}:${h.locator}`;
      const domain = h.scientific?.evidence_role || h.kind;
      newRows.push({
        query_id: q.query_id,
        query_text: q.query_text,
        category: q.category,
        agent_role: q.agent_role,
        rank: i + 1,
        document_id: docId,
        chunk_id: chunkId,
        document_title: h.source ?? '',
        source_reference: h.citation ?? '',
        domain,
        chunk_text: (h.text ?? '').replaceAll('\r\n', ' ').replaceAll('\n', ' ').slice(0, 1200),
        retrieval_score: h.score ?? '',
        retrieval_latency_ms: latencyMs,
        human_relevance: '',
        human_citation_validity: '',
        human_applicability: '',
        human_notes: '',
      });
    });
  }

  let finalRows = newRows;
  let preservedCount = 0;
  if (fs.existsSync(outPath)) {
    const existingRows = parseCsv(fs.readFileSync(outPath, 'utf8'));
    const merged = mergeResumableRows(newRows, existingRows);
    finalRows = merged.rows;
    preservedCount = merged.preservedCount;
  }

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, serializeCsv(finalRows, CSV_COLUMNS), 'utf8');

  console.log(JSON.stringify({
    index_dir: indexDir,
    chunks_loaded: totalChunks,
    load_ms: loadMs,
    queries_executed: queries.length,
    top_k: topK,
    rows_written: finalRows.length,
    preserved_human_judgments: preservedCount,
    out_csv: outPath,
    external_llm_calls: 0,
  }, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
