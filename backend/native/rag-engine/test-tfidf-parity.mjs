import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import { createRequire } from 'node:module';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..', '..', '..');
const BACKEND_DIR = path.join(ROOT_DIR, 'backend');

const require = createRequire(import.meta.url);
// Direct native module load without silent fallback
const native = require('./index.js');
const { CONFIG } = require(path.join(BACKEND_DIR, 'dist', 'config.js'));
const { RagService, tokens: tsTokens } = require(path.join(BACKEND_DIR, 'dist', 'rag', 'rag.service.js'));

const EPSILON = 1e-12;

function buildTsQueryVector(query, tsIdf) {
  const qt = new Map();
  for (const t of tsTokens(query)) qt.set(t, (qt.get(t) || 0) + 1);
  let qn = 0;
  const weights = [];
  for (const [t, f] of qt) {
    const w = (1 + Math.log(f)) * (tsIdf.get(t) || 0);
    if (w) {
      weights.push({ term: t, weight: w });
      qn += w * w;
    }
  }
  return { weights, norm: Math.sqrt(qn) || 1 };
}

async function main() {
  const historyFixture = JSON.parse(
    fs.readFileSync(path.join(ROOT_DIR, 'benchmarks', 'fixtures', 'history-fixture.json'), 'utf8'),
  );
  const queries = JSON.parse(
    fs.readFileSync(path.join(ROOT_DIR, 'benchmarks', 'fixtures', 'queries.json'), 'utf8'),
  );

  const mockDb = {
    q: async (sql) => {
      if (sql.includes('FROM case_history')) {
        return historyFixture.records.filter(
          (h) => h.verified === true && h.verified_by != null && h.verified_at != null && h.demo_session_id == null && h.pump_is_demo !== true,
        );
      }
      return [];
    },
  };

  const prevDir = CONFIG.KNOWLEDGE_DIR;
  CONFIG.KNOWLEDGE_DIR = path.join(BACKEND_DIR, 'knowledge');

  let maxIdfDiff = 0;
  let maxWeightDiff = 0;
  let maxDocNormDiff = 0;
  let maxQueryNormDiff = 0;

  try {
    const rag = new RagService(mockDb, { engine: 'typescript' });
    await rag.build();
    const tsChunks = rag.chunks;
    const tsIdf = rag.idf;

    // Compute reference DF and total tokens from TS chunks
    const tsDf = new Map();
    let tsTotalTokens = 0;
    for (const c of tsChunks) {
      tsTotalTokens += tsTokens(c.text).length;
      for (const t of c.tf.keys()) tsDf.set(t, (tsDf.get(t) || 0) + 1);
    }

    const nativeIndex = new native.NativeRagIndex();
    const chunkInputs = tsChunks.map((c, i) => ({
      id: `${c.kind}:${i}:${c.locator}`,
      text: c.text,
    }));
    const stats = nativeIndex.buildIndex(chunkInputs);

    assert.equal(stats.chunkCount, tsChunks.length);
    assert.equal(stats.vocabularySize, tsIdf.size);
    assert.equal(stats.totalTokens, tsTotalTokens);

    // Compare DF & IDF for entire vocabulary
    for (const [term, expectedIdf] of tsIdf.entries()) {
      assert.equal(nativeIndex.docFrequency(term), tsDf.get(term), `DF mismatch for term "${term}"`);
      const actualIdf = nativeIndex.idfValue(term);
      assert.ok(actualIdf != null, `Missing IDF for term "${term}"`);
      const diff = Math.abs(actualIdf - expectedIdf);
      if (diff > maxIdfDiff) maxIdfDiff = diff;
      assert.ok(diff <= EPSILON, `IDF diff ${diff} > ${EPSILON} for term "${term}"`);
    }

    // Compare TF, TF-IDF weights, and doc norms for every chunk
    for (let i = 0; i < tsChunks.length; i++) {
      const c = tsChunks[i];
      const id = chunkInputs[i].id;

      const normDiff = Math.abs(nativeIndex.docNorm(id) - c.norm);
      if (normDiff > maxDocNormDiff) maxDocNormDiff = normDiff;
      assert.ok(normDiff <= EPSILON, `Doc norm diff ${normDiff} > ${EPSILON} for ${id}`);

      const nativeTf = nativeIndex.docTf(id);
      assert.equal(nativeTf.length, c.tf.size, `TF map size mismatch for ${id}`);
      for (const { term, count } of nativeTf) {
        assert.equal(count, c.tf.get(term), `TF count mismatch for ${id} term ${term}`);
      }

      const nativeWeights = nativeIndex.docTfidfWeights(id);
      assert.equal(nativeWeights.length, c.tf.size);
      for (const { term, weight } of nativeWeights) {
        const expectedWeight = (1 + Math.log(c.tf.get(term))) * (tsIdf.get(term) || 0);
        const wDiff = Math.abs(weight - expectedWeight);
        if (wDiff > maxWeightDiff) maxWeightDiff = wDiff;
        assert.ok(wDiff <= EPSILON, `Weight diff ${wDiff} > ${EPSILON} for ${id} term ${term}`);
      }
    }

    // Compare query vectors & norms across all 30 golden queries
    for (const q of queries) {
      const tsQv = buildTsQueryVector(q.query, tsIdf);
      const nativeQv = nativeIndex.queryVector(q.query);

      assert.equal(nativeQv.weights.length, tsQv.weights.length, `Query weight count mismatch on ${q.id}`);
      for (let j = 0; j < tsQv.weights.length; j++) {
        assert.equal(nativeQv.weights[j].term, tsQv.weights[j].term, `Query term order mismatch on ${q.id}`);
        const wDiff = Math.abs(nativeQv.weights[j].weight - tsQv.weights[j].weight);
        if (wDiff > maxWeightDiff) maxWeightDiff = wDiff;
        assert.ok(wDiff <= EPSILON, `Query weight diff ${wDiff} > ${EPSILON} on ${q.id}`);
      }

      const qnDiff = Math.abs(nativeQv.norm - tsQv.norm);
      if (qnDiff > maxQueryNormDiff) maxQueryNormDiff = qnDiff;
      assert.ok(qnDiff <= EPSILON, `Query norm diff ${qnDiff} > ${EPSILON} on ${q.id}`);
    }

    // Edge cases: rebuild, empty doc, duplicate terms, unknown query, empty corpus
    const rebuildStats = nativeIndex.buildIndex([
      { id: 'dup', text: 'pompa pompa tekanan' },
      { id: 'empty', text: '   ' },
    ]);
    assert.equal(rebuildStats.chunkCount, 2);
    assert.equal(nativeIndex.docNorm(chunkInputs[0].id), null);
    assert.equal(nativeIndex.docNorm('empty'), 1.0);
    assert.equal(nativeIndex.queryVector('unknowntermxyz').norm, 1.0);

    const emptyCorpus = nativeIndex.buildIndex([]);
    assert.equal(emptyCorpus.chunkCount, 0);
    assert.equal(emptyCorpus.vocabularySize, 0);
    assert.equal(nativeIndex.queryVector('pompa').norm, 1.0);

    console.log(
      JSON.stringify({
        status: 'PASS',
        chunks_checked: tsChunks.length,
        vocabulary_checked: tsIdf.size,
        queries_checked: queries.length,
        tolerance: EPSILON,
        max_idf_diff: maxIdfDiff,
        max_weight_diff: maxWeightDiff,
        max_doc_norm_diff: maxDocNormDiff,
        max_query_norm_diff: maxQueryNormDiff,
        mismatches: 0,
      }),
    );
  } finally {
    CONFIG.KNOWLEDGE_DIR = prevDir;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
