import * as fs from 'node:fs';
import * as path from 'node:path';
import { CONFIG } from '../src/config';
import { RagService } from '../src/rag/rag.service';
import { TypeScriptOptimizedRagEngine } from '../src/rag/typescript-optimized-rag.engine';
import { TypeScriptRagEngine } from '../src/rag/typescript-rag.engine';

const ROOT_DIR = path.resolve(__dirname, '..', '..');
const FIXTURES_DIR = path.join(ROOT_DIR, 'benchmarks', 'fixtures');

function loadFixtures() {
  const queries = JSON.parse(fs.readFileSync(path.join(FIXTURES_DIR, 'queries.json'), 'utf8'));
  const histRaw = JSON.parse(fs.readFileSync(path.join(FIXTURES_DIR, 'history-fixture.json'), 'utf8'));
  const historyRows = Array.isArray(histRaw) ? histRaw : histRaw.records;
  return { queries, historyRows };
}

function makeMockDb(historyRows: any[]) {
  return {
    q: async (sql: string) => {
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
  } as any;
}

describe('Group C1 (Inverted Index) vs Group A (TypeScript Linear Scan) Parity', () => {
  it('matches Group A identically across all golden queries on actual corpus + controlled history', async () => {
    const { queries, historyRows } = loadFixtures();
    const prevDir = CONFIG.KNOWLEDGE_DIR;
    CONFIG.KNOWLEDGE_DIR = path.join(ROOT_DIR, 'backend', 'knowledge');
    try {
      const db = makeMockDb(historyRows);
      const groupA = new RagService(db, { engine: 'typescript', allowFallback: false });
      const groupC1 = new RagService(db, { engine: 'typescript-optimized', allowFallback: false });

      const countA = await groupA.build();
      const countC1 = await groupC1.build();
      expect(countA).toBeGreaterThanOrEqual(33);
      expect(countC1).toBe(countA);
      expect(groupC1.getEngineInfo().activeEngine).toBe('typescript-optimized');
      expect(groupC1.getOptimizedDiagnostics()?.chunkCount).toBe(countA);

      for (const q of queries) {
        const resA = await groupA.search(q.query, q.k || 3, q.kind || undefined, q.component || undefined);
        const resC1 = await groupC1.search(q.query, q.k || 3, q.kind || undefined, q.component || undefined);
        expect(resC1).toEqual(resA);
      }
    } finally {
      CONFIG.KNOWLEDGE_DIR = prevDir;
    }
  });

  it('matches Group A on common terms, rare terms, multi-term deduplication, and tie-breaking', () => {
    const corpus = [
      { id: 'c0', text: 'pompa hidrolik tekanan oli normal stabil' },
      { id: 'c1', text: 'pompa hidrolik tekanan oli normal stabil' }, // identical to c0
      { id: 'c2', text: 'pompa hidrolik tekanan oli tinggi kavitasi' },
      { id: 'c3', text: 'katup proporsional solenoid coil rusak' },
      { id: 'c4', text: 'akumulator bladder nitrogen precharge rendah' },
      { id: 'c5', text: 'pendingin oli sirip tersumbat suhu naik' },
    ];
    const ids = corpus.map((c) => c.id);

    const a = new TypeScriptRagEngine();
    const c1 = new TypeScriptOptimizedRagEngine();
    expect(c1.buildIndex(corpus)).toEqual(a.buildIndex(corpus));

    const testQueries = [
      'pompa hidrolik tekanan oli', // common term + multi-term duplicate candidate
      'nitrogen precharge', // rare term
      'pompa', // single common term with identical tie c0 vs c1
      'kavitasi solenoid', // union of disjoint posting lists
      'istilah_tidak_ada_xyz', // unknown term
      'dan atau yang untuk', // stopword-only
      '', // empty query
    ];

    for (const q of testQueries) {
      const hitsA = a.search(q, ids, 6);
      const hitsC1 = c1.search(q, ids, 6);
      expect(hitsC1).toEqual(hitsA);
    }

    // Eligibility restriction + duplicate/invalid ID error parity
    const restricted = ['c2', 'c4'];
    expect(c1.search('pompa nitrogen', restricted, 6)).toEqual(a.search('pompa nitrogen', restricted, 6));
    expect(() => c1.search('pompa', ['c2', 'c2'], 6)).toThrow('Duplicate eligible chunk ID: c2');
    expect(() => c1.search('pompa', ['non-existent-id'], 6)).toThrow('Invalid eligible chunk ID: non-existent-id');

    // Empty eligibility list & topK <= 0
    expect(c1.search('pompa', [], 6)).toEqual([]);
    expect(c1.search('pompa', ids, 0)).toEqual([]);
  });

  it('handles threshold boundaries (> 0.01), empty corpus, and snapshot rebuild consistently', () => {
    const a = new TypeScriptRagEngine();
    const c1 = new TypeScriptOptimizedRagEngine();

    // Empty corpus
    expect(c1.buildIndex([])).toEqual(a.buildIndex([]));
    expect(c1.search('pompa', [], 3)).toEqual([]);

    // Threshold boundary: build a long chunk with 1 matching rare term vs many non-matching terms
    const padding = Array.from({ length: 12000 }, (_, i) => `fillerterm${i}`).join(' ');
    const boundaryCorpus = [
      { id: 'low', text: `targettoken ${padding}` },
      { id: 'high', text: 'targettoken hidrolik pompa' },
    ];
    a.buildIndex(boundaryCorpus);
    c1.buildIndex(boundaryCorpus);
    expect(c1.search('targettoken', ['low', 'high'], 5)).toEqual(a.search('targettoken', ['low', 'high'], 5));

    // Rebuild with new corpus replaces postings cleanly
    const rebuiltCorpus = [{ id: 'new-1', text: 'filter oli hisap tersumbat' }];
    a.buildIndex(rebuiltCorpus);
    c1.buildIndex(rebuiltCorpus);
    expect(c1.search('targettoken', ['new-1'], 5)).toEqual(a.search('targettoken', ['new-1'], 5));
    expect(c1.search('filter oli', ['new-1'], 5)).toEqual(a.search('filter oli', ['new-1'], 5));
    expect(c1.getDiagnostics().chunkCount).toBe(1);
  });
});
