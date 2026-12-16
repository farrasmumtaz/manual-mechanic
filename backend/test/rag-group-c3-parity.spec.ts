import * as fs from 'node:fs';
import * as path from 'node:path';
import { CONFIG } from '../src/config';
import { RagService } from '../src/rag/rag.service';
import { TypeScriptC2RagEngine } from '../src/rag/typescript-c2-rag.engine';
import { TypeScriptC3RagEngine } from '../src/rag/typescript-c3-rag.engine';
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

describe('Group C3 (Compact Uint32Array Posting Lists) vs Group A, C1 & C2 Parity', () => {
  it('matches Group A, C1, and C2 identically across all golden queries on verified 33-chunk corpus', async () => {
    const { queries, historyRows } = loadFixtures();
    const prevDir = CONFIG.KNOWLEDGE_DIR;
    CONFIG.KNOWLEDGE_DIR = path.join(ROOT_DIR, 'backend', 'knowledge');
    try {
      const db = makeMockDb(historyRows);
      const groupA = new RagService(db, { engine: 'typescript', allowFallback: false });
      const groupC1 = new RagService(db, { engine: 'typescript-optimized', allowFallback: false });
      const groupC2 = new RagService(db, { engine: 'typescript-c2', allowFallback: false });
      const groupC3 = new RagService(db, { engine: 'typescript-c3', allowFallback: false });

      const countA = await groupA.build();
      expect(countA).toBeGreaterThanOrEqual(33);
      expect(await groupC1.build()).toBe(countA);
      expect(await groupC2.build()).toBe(countA);
      expect(await groupC3.build()).toBe(countA);
      expect(groupC3.getEngineInfo().activeEngine).toBe('typescript-c3');
      const diag = groupC3.getOptimizedDiagnostics();
      expect(diag?.chunkCount).toBe(countA);
      expect(diag?.postingRepresentation).toBe('uint32-per-term');
      expect((diag?.postingPayloadBytes ?? 0) > 0).toBe(true);

      for (const q of queries) {
        const resA = await groupA.search(q.query, q.k || 3, q.kind || undefined, q.component || undefined);
        const resC1 = await groupC1.search(q.query, q.k || 3, q.kind || undefined, q.component || undefined);
        const resC2 = await groupC2.search(q.query, q.k || 3, q.kind || undefined, q.component || undefined);
        const resC3 = await groupC3.search(q.query, q.k || 3, q.kind || undefined, q.component || undefined);
        expect(resC3).toEqual(resA);
        expect(resC3).toEqual(resC1);
        expect(resC3).toEqual(resC2);
      }

      // Component-specific eligibility + verified history isolation
      const verifiedPump1 = {
        id: 'Pump-01:accumulator',
        manufacturer: 'Bosch Rexroth',
        model: 'HAB',
        series: '4X',
        identity_status: 'verified',
      };
      expect(await groupC3.search('nitrogen accumulator', 5, undefined, verifiedPump1)).toEqual(
        await groupA.search('nitrogen accumulator', 5, undefined, verifiedPump1),
      );
    } finally {
      CONFIG.KNOWLEDGE_DIR = prevDir;
    }
  });

  it('handles single-entry, common large posting lists, candidate deduplication, and deterministic Uint32Array order', () => {
    const corpus = [
      { id: 'c0', text: 'pompa hidrolik tekanan oli' },
      { id: 'c1', text: 'pompa hidrolik tekanan oli' }, // identical tie
      { id: 'c2', text: 'pompa katup proporsional' },
      { id: 'c3', text: 'akumulator nitrogen uniksekali' }, // single-entry posting list
    ];
    const ids = corpus.map((c) => c.id);

    const a = new TypeScriptRagEngine();
    const c1 = new TypeScriptOptimizedRagEngine();
    const c2 = new TypeScriptC2RagEngine();
    const c3 = new TypeScriptC3RagEngine();

    expect(c3.buildIndex(corpus)).toEqual(c2.buildIndex(corpus));
    a.buildIndex(corpus);
    c1.buildIndex(corpus);

    // Single-entry posting list
    const rareId = c3.getTermId('uniksekali')!;
    expect(Array.from(c3.getPostingList(rareId)!)).toEqual([3]);

    // Common posting list in ascending corpus order without duplicates
    const commonId = c3.getTermId('pompa')!;
    expect(Array.from(c3.getPostingList(commonId)!)).toEqual([0, 1, 2]);

    for (const q of [
      'pompa hidrolik tekanan oli', // candidate deduplication across multiple query terms
      'uniksekali',
      'pompa uniksekali',
      'unknown_term_xyz',
      '',
      'dan atau yang',
    ]) {
      const hits = c3.search(q, ids, 6);
      expect(hits).toEqual(a.search(q, ids, 6));
      expect(hits).toEqual(c1.search(q, ids, 6));
      expect(hits).toEqual(c2.search(q, ids, 6));
    }
  });

  it('validates Uint32 range, posting bounds, rebuild/stale references, empty corpus, and threshold boundaries', () => {
    // Integer range & posting bounds validation
    expect(() => TypeScriptC3RagEngine.validateRange(0x1_0000_0000, 10)).toThrow(RangeError);
    expect(() => TypeScriptC3RagEngine.validateRange(10, 0x1_0000_0000)).toThrow(RangeError);
    expect(() => TypeScriptC3RagEngine.validatePostingBounds(new Uint32Array([0, 5]), 3)).toThrow(RangeError);
    expect(() => TypeScriptC3RagEngine.validatePostingBounds(new Uint32Array([0, 2]), 3)).not.toThrow();

    const a = new TypeScriptRagEngine();
    const c2 = new TypeScriptC2RagEngine();
    const c3 = new TypeScriptC3RagEngine();

    // Empty corpus (empty posting lists)
    expect(c3.buildIndex([])).toEqual(a.buildIndex([]));
    expect(c3.getDiagnostics().postingPayloadBytes).toBe(0);
    expect(c3.search('pompa', [], 3)).toEqual([]);

    // Threshold boundary (> 0.01) & near-identical scores
    const padding = Array.from({ length: 12000 }, (_, i) => `fillerterm${i}`).join(' ');
    const boundaryCorpus = [
      { id: 'low', text: `targettoken ${padding}` },
      { id: 'near1', text: 'targettoken pompa hidrolik tekanan' },
      { id: 'near2', text: 'targettoken pompa hidrolik suhu' },
    ];
    a.buildIndex(boundaryCorpus);
    c2.buildIndex(boundaryCorpus);
    c3.buildIndex(boundaryCorpus);

    const bIds = boundaryCorpus.map((c) => c.id);
    expect(c3.search('targettoken pompa', bIds, 5)).toEqual(a.search('targettoken pompa', bIds, 5));
    expect(c3.search('targettoken pompa', bIds, 5)).toEqual(c2.search('targettoken pompa', bIds, 5));

    // Rebuild replaces Uint32Array postings & clears stale references
    c3.buildIndex([{ id: 'new0', text: 'filter oli hisap' }]);
    expect(c3.getTermId('targettoken')).toBeUndefined();
    expect(() => c3.search('filter', ['near1'], 3)).toThrow('Invalid eligible chunk ID: near1');
    expect(() => c3.search('filter', ['new0', 'new0'], 3)).toThrow('Duplicate eligible chunk ID: new0');
  });
});
