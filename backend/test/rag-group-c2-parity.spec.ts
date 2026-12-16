import * as fs from 'node:fs';
import * as path from 'node:path';
import { CONFIG } from '../src/config';
import { RagService } from '../src/rag/rag.service';
import { TypeScriptC2RagEngine } from '../src/rag/typescript-c2-rag.engine';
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

describe('Group C2 (Numeric Term IDs) vs Group A & Group C1 Parity', () => {
  it('matches Group A and Group C1 identically across all golden queries on verified 33-chunk corpus', async () => {
    const { queries, historyRows } = loadFixtures();
    const prevDir = CONFIG.KNOWLEDGE_DIR;
    CONFIG.KNOWLEDGE_DIR = path.join(ROOT_DIR, 'backend', 'knowledge');
    try {
      const db = makeMockDb(historyRows);
      const groupA = new RagService(db, { engine: 'typescript', allowFallback: false });
      const groupC1 = new RagService(db, { engine: 'typescript-optimized', allowFallback: false });
      const groupC2 = new RagService(db, { engine: 'typescript-c2', allowFallback: false });

      const countA = await groupA.build();
      expect(countA).toBeGreaterThanOrEqual(33);
      expect(await groupC1.build()).toBe(countA);
      expect(await groupC2.build()).toBe(countA);
      expect(groupC2.getEngineInfo().activeEngine).toBe('typescript-c2');
      expect(groupC2.getOptimizedDiagnostics()?.chunkCount).toBe(countA);

      for (const q of queries) {
        const resA = await groupA.search(q.query, q.k || 3, q.kind || undefined, q.component || undefined);
        const resC1 = await groupC1.search(q.query, q.k || 3, q.kind || undefined, q.component || undefined);
        const resC2 = await groupC2.search(q.query, q.k || 3, q.kind || undefined, q.component || undefined);
        expect(resC2).toEqual(resA);
        expect(resC2).toEqual(resC1);
      }

      // Component-specific eligibility + verified history isolation check
      const verifiedPump1 = {
        id: 'Pump-01:accumulator',
        manufacturer: 'Bosch Rexroth',
        model: 'HAB',
        series: '4X',
        identity_status: 'verified',
      };
      const compA = await groupA.search('nitrogen accumulator', 5, undefined, verifiedPump1);
      const compC2 = await groupC2.search('nitrogen accumulator', 5, undefined, verifiedPump1);
      expect(compC2).toEqual(compA);
    } finally {
      CONFIG.KNOWLEDGE_DIR = prevDir;
    }
  });

  it('assigns deterministic term IDs, handles duplicate/unknown terms, and invalidates stale IDs on rebuild', () => {
    const corpus = [
      { id: 'c0', text: 'pompa hidrolik tekanan oli' },
      { id: 'c1', text: 'pompa hidrolik tekanan oli' }, // identical score tie
      { id: 'c2', text: 'katup proporsional solenoid' },
      { id: 'c3', text: 'akumulator nitrogen precharge' },
    ];
    const ids = corpus.map((c) => c.id);

    const c2a = new TypeScriptC2RagEngine();
    const c2b = new TypeScriptC2RagEngine();
    const a = new TypeScriptRagEngine();
    const c1 = new TypeScriptOptimizedRagEngine();

    expect(c2a.buildIndex(corpus)).toEqual(c1.buildIndex(corpus));
    c2b.buildIndex(corpus);
    a.buildIndex(corpus);

    // Deterministic term ID assignment
    expect(c2a.getTermId('pompa')).toBe(0);
    expect(c2a.getTermId('pompa')).toBe(c2b.getTermId('pompa'));
    expect(c2a.getTermId('nitrogen')).toBe(c2b.getTermId('nitrogen'));
    expect(c2a.getTermId('unknown_term_xyz')).toBeUndefined();

    for (const q of [
      'pompa pompa hidrolik', // duplicate terms in query
      'pompa unknown_term_xyz', // mix of known & unknown terms
      'unknown_term_xyz', // unknown only
      '', // empty query
      'dan atau yang', // stopword-only
    ]) {
      expect(c2a.search(q, ids, 5)).toEqual(a.search(q, ids, 5));
      expect(c2a.search(q, ids, 5)).toEqual(c1.search(q, ids, 5));
    }

    // Rebuild replaces vocabulary & clears stale term IDs cleanly
    const nextCorpus = [{ id: 'n0', text: 'filter oli hisap' }];
    c2a.buildIndex(nextCorpus);
    a.buildIndex(nextCorpus);
    expect(c2a.getTermId('pompa')).toBeUndefined();
    expect(c2a.getTermId('nitrogen')).toBeUndefined();
    expect(c2a.getTermId('filter')).toBe(0);
    expect(c2a.search('pompa', ['n0'], 5)).toEqual([]);
    expect(c2a.search('filter oli', ['n0'], 5)).toEqual(a.search('filter oli', ['n0'], 5));
  });

  it('handles empty corpus, near-identical scores, threshold boundaries (> 0.01), and invalid/duplicate IDs', () => {
    const a = new TypeScriptRagEngine();
    const c1 = new TypeScriptOptimizedRagEngine();
    const c2 = new TypeScriptC2RagEngine();

    expect(c2.buildIndex([])).toEqual(a.buildIndex([]));
    expect(c2.search('pompa', [], 3)).toEqual([]);

    const padding = Array.from({ length: 12000 }, (_, i) => `fillerterm${i}`).join(' ');
    const boundaryCorpus = [
      { id: 'low', text: `targettoken ${padding}` },
      { id: 'near1', text: 'targettoken pompa hidrolik tekanan' },
      { id: 'near2', text: 'targettoken pompa hidrolik suhu' },
    ];
    a.buildIndex(boundaryCorpus);
    c1.buildIndex(boundaryCorpus);
    c2.buildIndex(boundaryCorpus);

    const ids = boundaryCorpus.map((c) => c.id);
    expect(c2.search('targettoken pompa', ids, 5)).toEqual(a.search('targettoken pompa', ids, 5));
    expect(c2.search('targettoken pompa', ids, 5)).toEqual(c1.search('targettoken pompa', ids, 5));
    expect(() => c2.search('pompa', ['near1', 'near1'], 5)).toThrow('Duplicate eligible chunk ID: near1');
    expect(() => c2.search('pompa', ['missing'], 5)).toThrow('Invalid eligible chunk ID: missing');
  });
});
