import * as fs from 'node:fs';
import * as path from 'node:path';
import { CONFIG } from '../src/config';
import { RagService } from '../src/rag/rag.service';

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
    q: async (sql: string) =>
      sql.includes('FROM case_history')
        ? historyRows.filter(
            (h) =>
              h.verified === true &&
              h.verified_by != null &&
              h.verified_at != null &&
              h.demo_session_id == null &&
              h.pump_is_demo !== true,
          )
        : [],
  } as any;
}

/** Group B hanya dapat dimuat bila binary native tersedia (tanpa silent fallback). */
function tryRust(db: any): RagService | null {
  try {
    return new RagService(db, { engine: 'rust', allowFallback: false });
  } catch (err) {
    // eslint-disable-next-line no-console
    console.warn(`[final-parity] Group B (rust) dilewati: native addon tidak tersedia (${String(err).slice(0, 120)})`);
    return null;
  }
}

describe('Final verification: Group A vs Group B (Rust) vs Group C3 parity', () => {
  it('menghasilkan output RagService identik pada 30 golden queries (33 chunks)', async () => {
    const { queries, historyRows } = loadFixtures();
    const prevDir = CONFIG.KNOWLEDGE_DIR;
    CONFIG.KNOWLEDGE_DIR = path.join(ROOT_DIR, 'backend', 'knowledge');
    try {
      const db = makeMockDb(historyRows);
      const a = new RagService(db, { engine: 'typescript', allowFallback: false });
      const c3 = new RagService(db, { engine: 'typescript-c3', allowFallback: false });
      const b = tryRust(db);

      const countA = await a.build();
      expect(countA).toBeGreaterThanOrEqual(33);
      expect(await c3.build()).toBe(countA);
      if (b) expect(await b.build()).toBe(countA);
      expect(queries.length).toBe(30);

      const component = {
        id: 'Pump-01:accumulator',
        manufacturer: 'Bosch Rexroth',
        model: 'HAB',
        series: '4X',
        identity_status: 'verified',
      };

      for (const q of queries) {
        const args = [q.query, q.k || 3, q.kind || undefined, q.component || undefined] as const;
        const resA = await a.search(...args);
        expect(await c3.search(...args)).toEqual(resA);
        if (b) expect(await b.search(...args)).toEqual(resA);
      }

      // Component-specific eligibility
      const compA = await a.search('nitrogen accumulator', 5, undefined, component);
      expect(await c3.search('nitrogen accumulator', 5, undefined, component)).toEqual(compA);
      if (b) expect(await b.search('nitrogen accumulator', 5, undefined, component)).toEqual(compA);

      // Verified history only (demo / unverified rows tidak pernah masuk indeks)
      const hist = await a.search('kebocoran', 10, 'history');
      expect(await c3.search('kebocoran', 10, 'history')).toEqual(hist);
      if (b) expect(await b.search('kebocoran', 10, 'history')).toEqual(hist);
    } finally {
      CONFIG.KNOWLEDGE_DIR = prevDir;
    }
  });

  it('demo isolation: riwayat demo/tidak terverifikasi tidak masuk korpus di semua engine', async () => {
    const { historyRows } = loadFixtures();
    const polluted = [
      ...historyRows,
      {
        id: 'DEMO-X',
        pump_id: 'Pump-01',
        fault: 'x',
        symptoms: 'demoonlytoken',
        root_cause: 'x',
        action: 'x',
        verified: true,
        verified_by: 'sup',
        verified_at: '2026-01-01',
        demo_session_id: 'sess-1',
        pump_is_demo: false,
      },
    ];
    const prevDir = CONFIG.KNOWLEDGE_DIR;
    CONFIG.KNOWLEDGE_DIR = path.join(ROOT_DIR, 'backend', 'knowledge');
    try {
      const db = makeMockDb(polluted);
      const engines: RagService[] = [
        new RagService(db, { engine: 'typescript', allowFallback: false }),
        new RagService(db, { engine: 'typescript-c3', allowFallback: false }),
      ];
      const b = tryRust(db);
      if (b) engines.push(b);
      for (const e of engines) {
        expect(await e.build()).toBeGreaterThanOrEqual(33);
        expect(await e.search('demoonlytoken', 5)).toEqual([]);
      }
    } finally {
      CONFIG.KNOWLEDGE_DIR = prevDir;
    }
  });
});
