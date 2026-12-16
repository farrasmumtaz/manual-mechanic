import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import { createRequire } from 'node:module';
import * as os from 'node:os';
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
const { RagService, manualMatches, tokens: tsTokens } = require(
  path.join(BACKEND_DIR, 'dist', 'rag', 'rag.service.js'),
);

const EPSILON = 1e-12;

function tsRawSearch(rag, query, k, kind, component, idForChunk) {
  const qt = new Map();
  for (const t of tsTokens(query)) qt.set(t, (qt.get(t) || 0) + 1);
  let qn = 0;
  const qw = new Map();
  for (const [t, f] of qt) {
    const w = (1 + Math.log(f)) * (rag.idf.get(t) || 0);
    if (w) {
      qw.set(t, w);
      qn += w * w;
    }
  }
  qn = Math.sqrt(qn) || 1;
  const scored = [];
  const eligibleIds = [];
  for (let i = 0; i < rag.chunks.length; i++) {
    const c = rag.chunks[i];
    if (kind && c.kind !== kind) continue;
    if (c.manual && !manualMatches(c.manual, component)) continue;
    if (c.kind === 'history' && component && c.component_id !== component.id) continue;
    const id = idForChunk(c, i);
    eligibleIds.push(id);
    let dot = 0;
    for (const [t, w] of qw) {
      const f = c.tf.get(t);
      if (f) dot += w * (1 + Math.log(f)) * (rag.idf.get(t) || 0);
    }
    const s = dot / (qn * c.norm);
    if (s > 0.01) scored.push({ id, rawScore: s, roundedScore: Math.round(s * 1000) / 1000 });
  }
  scored.sort((a, b) => b.rawScore - a.rawScore);
  return { eligibleIds, hits: scored.slice(0, k) };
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

  const prevDir = CONFIG.KNOWLEDGE_DIR;
  let maxRawScoreDiff = 0;
  let totalHitsCompared = 0;
  let edgeCasesChecked = 0;

  try {
    // Suite 1: Actual corpus (33 chunks) + 30 golden queries
    CONFIG.KNOWLEDGE_DIR = path.join(BACKEND_DIR, 'knowledge');
    const rag = new RagService(mockDb, { engine: 'typescript' });
    await rag.build();

    const idForChunk = (c, i) => `${c.kind}:${i}:${c.locator}`;
    const nativeIndex = new native.NativeRagIndex();
    nativeIndex.buildIndex(rag.chunks.map((c, i) => ({ id: idForChunk(c, i), text: c.text })));

    for (const q of queries) {
      const k = q.k || 3;
      const kind = q.kind || undefined;
      const component = q.component || undefined;

      const tsHits = await rag.search(q.query, k, kind, component);
      const ref = tsRawSearch(rag, q.query, k, kind, component, idForChunk);
      const rustHits = nativeIndex.search(q.query, ref.eligibleIds, k);

      assert.equal(rustHits.length, tsHits.length, `Hit count mismatch on ${q.id}`);
      assert.equal(rustHits.length, ref.hits.length, `Ref hit count mismatch on ${q.id}`);

      for (let idx = 0; idx < rustHits.length; idx++) {
        assert.equal(rustHits[idx].id, ref.hits[idx].id, `Ranking ID mismatch at #${idx} on ${q.id}`);
        assert.equal(
          Math.round(rustHits[idx].score * 1000) / 1000,
          tsHits[idx].score,
          `Rounded score mismatch at #${idx} on ${q.id}`,
        );
        const rawDiff = Math.abs(rustHits[idx].score - ref.hits[idx].rawScore);
        if (rawDiff > maxRawScoreDiff) maxRawScoreDiff = rawDiff;
        assert.ok(rawDiff <= EPSILON, `Raw score diff ${rawDiff} > ${EPSILON} on ${q.id}`);
        totalHitsCompared++;
      }
    }

    // Suite 2: Controlled edge cases (ties, near-ties, threshold boundary, empty, rebuild, errors)
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-ret-parity-'));
    try {
      const filler = Array.from({ length: 10000 }, (_, i) => `tok${i}`).join(' ');
      fs.writeFileSync(
        path.join(tmpDir, 'edge.md'),
        [
          '# Edge Cases',
          '',
          '## 1.1 Tie First',
          'pompa hidrolik tekanan oli',
          '',
          '## 1.2 Tie Second',
          'pompa hidrolik tekanan oli',
          '',
          '## 1.3 Slightly Weaker',
          'pompa hidrolik tekanan oli ekstra',
          '',
          '## 1.4 Below Threshold',
          `pompa ${filler}`,
        ].join('\n'),
        'utf8',
      );
      fs.writeFileSync(path.join(tmpDir, 'edge.json'), JSON.stringify({ scope: 'general' }), 'utf8');

      CONFIG.KNOWLEDGE_DIR = tmpDir;
      const edgeRag = new RagService({ q: async () => [] }, { engine: 'typescript' });
      await edgeRag.build();

      const edgeIdx = new native.NativeRagIndex();
      edgeIdx.buildIndex(edgeRag.chunks.map((c, i) => ({ id: idForChunk(c, i), text: c.text })));
      const allIds = edgeRag.chunks.map((c, i) => idForChunk(c, i));

      // Tie-breaking & near-tie & threshold filtering (even when eligible IDs passed in reverse order)
      const tsTie = tsRawSearch(edgeRag, 'pompa hidrolik tekanan oli', 5, undefined, undefined, idForChunk);
      const rustTie = edgeIdx.search('pompa hidrolik tekanan oli', [...allIds].reverse(), 5);
      assert.deepEqual(
        rustTie.map((h) => h.id),
        tsTie.hits.map((h) => h.id),
      );
      assert.equal(rustTie.length, 3);
      edgeCasesChecked++;

      // Empty query, unknown term, empty eligibility, topK = 0
      assert.deepEqual(edgeIdx.search('', allIds, 3), []);
      assert.deepEqual(edgeIdx.search('nonexistenttoken999', allIds, 3), []);
      assert.deepEqual(edgeIdx.search('pompa', [], 3), []);
      assert.deepEqual(edgeIdx.search('pompa', allIds, 0), []);
      edgeCasesChecked += 4;

      // Error propagation on invalid/duplicate IDs and duplicate build IDs
      assert.throws(() => edgeIdx.search('pompa', ['missing-id'], 3), /Invalid eligible chunk ID/);
      assert.throws(() => edgeIdx.search('pompa', [allIds[0], allIds[0]], 3), /Duplicate eligible chunk ID/);
      assert.throws(
        () =>
          edgeIdx.buildIndex([
            { id: 'dup', text: 'a' },
            { id: 'dup', text: 'b' },
          ]),
        /Duplicate chunk ID/,
      );
      // Failed rebuild preserves old snapshot
      assert.equal(edgeIdx.stats().chunkCount, 4);
      edgeCasesChecked += 3;

      // Empty corpus
      edgeIdx.buildIndex([]);
      assert.deepEqual(edgeIdx.search('pompa', [], 3), []);
      edgeCasesChecked++;
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }

    console.log(
      JSON.stringify({
        status: 'PASS',
        golden_queries_checked: queries.length,
        total_hits_compared: totalHitsCompared,
        edge_cases_checked: edgeCasesChecked,
        tolerance: EPSILON,
        max_raw_score_diff: maxRawScoreDiff,
        ranking_mismatches: 0,
        threshold_mismatches: 0,
        eligibility_mismatches: 0,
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
