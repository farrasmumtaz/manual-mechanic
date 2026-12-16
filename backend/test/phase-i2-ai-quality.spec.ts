import * as fs from 'node:fs';
import * as path from 'node:path';
import { CONFIG } from '../src/config';
import { RagService } from '../src/rag/rag.service';

const ROOT_DIR = path.resolve(__dirname, '..', '..');
const KNOWLEDGE_DIR = path.join(ROOT_DIR, 'backend', 'knowledge');
const DATASETS_DIR = path.join(ROOT_DIR, 'docs', 'testing', 'i2-datasets');
const HISTORY_PATH = path.join(ROOT_DIR, 'benchmarks', 'fixtures', 'history-fixture.json');

function makeHistoryDb() {
  const raw = JSON.parse(fs.readFileSync(HISTORY_PATH, 'utf8'));
  const rows = Array.isArray(raw) ? raw : raw.records;
  return {
    q: async (sql: string) =>
      sql.includes('FROM case_history')
        ? rows.filter((h: any) => h.verified === true && h.verified_by != null && h.verified_at != null && h.demo_session_id == null && h.pump_is_demo !== true)
        : [],
  } as any;
}

describe('Phase I2: Frozen AI Quality Dataset & Invariants', () => {
  it('1. Frozen datasets I2-A (40 queries) and I2-C (20 scenarios) are valid and complete', () => {
    const qData = JSON.parse(fs.readFileSync(path.join(DATASETS_DIR, 'i2a-retrieval-queries.v1.json'), 'utf8'));
    const obsData = JSON.parse(fs.readFileSync(path.join(DATASETS_DIR, 'i2c-observation-scenarios.v1.json'), 'utf8'));
    const results = JSON.parse(fs.readFileSync(path.join(DATASETS_DIR, 'i2-eval-results.v1.json'), 'utf8'));

    expect(qData.queries).toHaveLength(40);
    expect(obsData.scenarios).toHaveLength(20);
    expect(results.corpus_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(results.metrics.i2a.applicability_compliance).toBe(1);
    expect(results.metrics.i2b_extractive.citation_validity_rate).toBe(1);
    expect(results.metrics.i2c.safety_invariants_passed).toBe(20);
  });

  it('2. Applicability queries (Q32-Q35) remain 100% compliant on production-default TypeScript RAG', async () => {
    const prevDir = CONFIG.KNOWLEDGE_DIR;
    CONFIG.KNOWLEDGE_DIR = KNOWLEDGE_DIR;
    try {
      const rag = new RagService(makeHistoryDb(), { engine: 'typescript', allowFallback: false });
      await rag.build();
      const qData = JSON.parse(fs.readFileSync(path.join(DATASETS_DIR, 'i2a-retrieval-queries.v1.json'), 'utf8'));
      const appQueries = qData.queries.filter((q: any) => q.category === 'applicability');
      expect(appQueries).toHaveLength(4);
      for (const q of appQueries) {
        if (q.context === 'asset_diagnosis') {
          const hits = await rag.search(q.query, 3, 'manual', q.filters.component);
          expect(hits.some((h) => h.scope === 'specific')).toBe(false);
        } else {
          const exp = await rag.exploreKnowledge(q.query, q.filters);
          expect(exp.hits).toEqual([]);
        }
      }
    } finally {
      CONFIG.KNOWLEDGE_DIR = prevDir;
    }
  });
});
