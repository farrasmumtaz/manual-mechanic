import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { manualMatches, RagService, STOP, tokens } from '../src/rag/rag.service';

function makeTempKnowledgeDir() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-rag-baseline-'));
  fs.writeFileSync(
    path.join(dir, '01_panduan_troubleshooting_unit_hidrolik.md'),
    [
      '# Panduan Troubleshooting Unit Hidrolik',
      '',
      '## 1.1 Kebocoran Pompa',
      'Periksa tekanan PS1, kebocoran internal pompa, dan suhu oli berlebih.',
      '',
      '## 1.2 Pendingin Oli',
      'Bersihkan sirip pendingin dan periksa aliran air pendingin.',
    ].join('\n'),
    'utf8',
  );
  fs.writeFileSync(
    path.join(dir, 'custom_specific.md'),
    [
      '# Manual Akumulator HAB-4X',
      '',
      '## 9.1 Pre-charge Nitrogen',
      'Isi nitrogen 99.99% menggunakan charging device RE 50170.',
    ].join('\n'),
    'utf8',
  );
  fs.writeFileSync(
    path.join(dir, 'custom_specific.json'),
    JSON.stringify({
      scope: 'specific',
      manufacturer: 'Bosch Rexroth',
      document_number: 'RE 50170-B',
      revision: '10.08',
      url: 'https://www.boschrexroth.com/hab-4x',
      applicability: [
        {
          component_id: 'Pump-01:accumulator',
          model: 'HAB',
          series: '4X',
          source: 'BOM Pabrik',
          reviewed_by: 'supervisor',
        },
      ],
      locations: {
        '9.1 Pre-charge Nitrogen': { pdf_page: 26, printed_page: '26/32' },
      },
    }),
    'utf8',
  );
  return dir;
}

describe('RAG Baseline Correctness', () => {
  it('tokenizes Indonesian/English text with stopwords removed and bigrams preserved', () => {
    expect(STOP.has('dan')).toBe(true);
    expect(STOP.has('the')).toBe(true);
    expect(tokens('Tekanan dan suhu pada pompa')).toEqual([
      'tekanan',
      'suhu',
      'pompa',
      'tekanan_suhu',
      'suhu_pompa',
    ]);
    expect(tokens('the of and')).toEqual(['and']);
  });

  it('enforces manualMatches applicability for general vs specific manuals', () => {
    const verifiedComp = {
      id: 'Pump-01:accumulator',
      manufacturer: 'Bosch Rexroth',
      model: 'HAB',
      series: '4X',
      identity_status: 'verified',
    };
    const wrongSeries = { ...verifiedComp, series: '3X' };
    const unverifiedComp = { ...verifiedComp, identity_status: 'pending' };

    const specificMeta = {
      scope: 'specific' as const,
      manufacturer: 'Bosch Rexroth',
      document_number: 'RE 50170-B',
      revision: '10.08',
      url: 'https://www.boschrexroth.com/hab-4x',
      applicability: [
        {
          component_id: 'Pump-01:accumulator',
          model: 'HAB',
          series: '4X',
          source: 'BOM',
          reviewed_by: 'supervisor',
        },
      ],
    };

    expect(manualMatches({ scope: 'general' }, undefined)).toBe(true);
    expect(manualMatches(specificMeta, verifiedComp)).toBe(true);
    expect(manualMatches(specificMeta, wrongSeries)).toBe(false);
    expect(manualMatches(specificMeta, unverifiedComp)).toBe(false);
  });

  it('retrieves ranked chunks, rounded scores, citations, and enforces verified-only non-demo history', async () => {
    const dir = makeTempKnowledgeDir();
    const { CONFIG } = await import('../src/config');
    const prevDir = CONFIG.KNOWLEDGE_DIR;
    (CONFIG as { KNOWLEDGE_DIR: string }).KNOWLEDGE_DIR = dir;

    let lastSql = '';
    const mockDb = {
      q: async (sql: string) => {
        lastSql = sql;
        return [
          {
            id: 'HIST-VERIFIED-1',
            pump_id: 'Pump-01',
            component_id: 'Pump-01:pump',
            fault: 'pump',
            symptoms: 'Tekanan PS1 turun dan getaran tinggi',
            root_cause: 'Seal pompa aus',
            action: 'Ganti seal kit SK-AX75',
            verified: true,
            verified_by: 'supervisor',
            verified_at: new Date(),
            demo_session_id: null,
          },
        ];
      },
    } as any;

    try {
      const rag = new RagService(mockDb);
      const count = await rag.build();
      expect(count).toBe(4);
      expect(lastSql).toContain('WHERE h.verified AND h.verified_by IS NOT NULL AND h.verified_at IS NOT NULL');
      expect(lastSql).toContain('AND h.demo_session_id IS NULL AND p.is_demo IS DISTINCT FROM true');

      // General manual hit + citation formatting
      const manualHits = await rag.search('kebocoran internal pompa tekanan PS1', 3, 'manual');
      expect(manualHits.length).toBeGreaterThan(0);
      expect(manualHits[0].locator).toBe('bagian 1.1');
      expect(manualHits[0].citation).toContain('referensi umum');
      expect(manualHits[0].score).toBe(Math.round(manualHits[0].score * 1000) / 1000);

      // Specific manual rejected for unverified/other component, accepted for verified matching component
      const rejectedHits = await rag.search('charging device nitrogen RE 50170', 3, 'manual', {
        id: 'Pump-02:accumulator',
        manufacturer: 'Bosch Rexroth',
        model: 'HAB',
        series: '4X',
        identity_status: 'verified',
      });
      expect(rejectedHits.some((h) => h.heading === 'Pre-charge Nitrogen')).toBe(false);

      const acceptedHits = await rag.search('charging device nitrogen RE 50170', 3, 'manual', {
        id: 'Pump-01:accumulator',
        manufacturer: 'Bosch Rexroth',
        model: 'HAB',
        series: '4X',
        identity_status: 'verified',
      });
      expect(acceptedHits[0].heading).toBe('Pre-charge Nitrogen');
      expect(acceptedHits[0].citation).toContain('RE 50170-B');
      expect(acceptedHits[0].citation).toContain('halaman PDF 26');

      // Component-scoped history eligibility
      const histMatch = await rag.search('seal pompa aus tekanan PS1', 3, 'history', {
        id: 'Pump-01:pump',
        manufacturer: null,
        model: null,
        series: null,
        identity_status: 'unknown',
      });
      expect(histMatch).toHaveLength(1);
      expect(histMatch[0].locator).toBe('HIST-VERIFIED-1');

      const histOtherComp = await rag.search('seal pompa aus tekanan PS1', 3, 'history', {
        id: 'Pump-01:cooler',
        manufacturer: null,
        model: null,
        series: null,
        identity_status: 'unknown',
      });
      expect(histOtherComp).toHaveLength(0);
    } finally {
      (CONFIG as { KNOWLEDGE_DIR: string }).KNOWLEDGE_DIR = prevDir;
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('handles tokenization edge cases (empty, punctuation, Unicode, case-folding, duplicates, single-char)', () => {
    expect(tokens('')).toEqual([]);
    expect(tokens('--- /// !!! @@@')).toEqual([]);
    expect(tokens('a b 1 2')).toEqual(['b', '1', '2', 'b_1', '1_2']);
    expect(tokens('KEBOCORAN INTERNAL POMPA')).toEqual([
      'kebocoran',
      'internal',
      'pompa',
      'kebocoran_internal',
      'internal_pompa',
    ]);
    // ASCII regex [a-z0-9]+ splits on degree/micro symbols
    expect(tokens('suhu oli ≥ 65°C ± 2°C 10µm')).toEqual([
      'suhu',
      'oli',
      '65',
      'c',
      '2',
      'c',
      '10',
      'm',
      'suhu_oli',
      'oli_65',
      '65_c',
      'c_2',
      '2_c',
      'c_10',
      '10_m',
    ]);
    // Duplicate terms are preserved for sublinear TF scaling (1 + log(tf))
    expect(tokens('pompa pompa')).toEqual(['pompa', 'pompa', 'pompa_pompa']);
  });

  it('enforces manualMatches edge cases (wrong manufacturer, missing applicability, general with component)', () => {
    const comp = {
      id: 'Pump-01:accumulator',
      manufacturer: 'Bosch Rexroth',
      model: 'HAB',
      series: '4X',
      identity_status: 'verified',
    };
    const specificMeta = {
      scope: 'specific' as const,
      manufacturer: 'Bosch Rexroth',
      document_number: 'RE 50170-B',
      revision: '10.08',
      url: 'https://www.boschrexroth.com/hab-4x',
      applicability: [
        {
          component_id: 'Pump-01:accumulator',
          model: 'HAB',
          series: '4X',
          source: 'BOM',
          reviewed_by: 'supervisor',
        },
      ],
    };

    expect(manualMatches({ scope: 'general' }, comp)).toBe(true);
    expect(manualMatches(specificMeta, { ...comp, manufacturer: 'Parker' })).toBe(false);
    expect(manualMatches({ ...specificMeta, applicability: undefined }, comp)).toBe(false);
    expect(manualMatches(specificMeta, undefined)).toBe(false);
  });

  it('validates golden fixtures (30 queries & 9 history rows) against backend/knowledge', async () => {
    const rootDir = path.resolve(__dirname, '..', '..');
    const queries = JSON.parse(
      fs.readFileSync(path.join(rootDir, 'benchmarks', 'fixtures', 'queries.json'), 'utf8'),
    );
    const historyFixture = JSON.parse(
      fs.readFileSync(path.join(rootDir, 'benchmarks', 'fixtures', 'history-fixture.json'), 'utf8'),
    );
    expect(queries).toHaveLength(30);
    expect(historyFixture.records).toHaveLength(9);

    const mockDb = {
      q: async (sql: string) => {
        if (sql.includes('FROM case_history')) {
          return historyFixture.records.filter(
            (h: any) =>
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

    const rag = new RagService(mockDb);
    await rag.build();

    const historyChunks = ((rag as any).chunks as any[]).filter((c) => c.kind === 'history');
    expect(historyChunks).toHaveLength(5);
    expect(historyChunks.some((c) => c.locator === 'HIST-FIX-UNVERIFIED')).toBe(false);
    expect(historyChunks.some((c) => c.locator === 'HIST-FIX-DEMO')).toBe(false);
    expect(historyChunks.some((c) => c.locator === 'HIST-FIX-NO-VERIFIER')).toBe(false);
    expect(historyChunks.some((c) => c.locator === 'HIST-FIX-PUMP-IS-DEMO')).toBe(false);

    const byId = new Map<string, any>();
    for (const q of queries) {
      const hits = await rag.search(q.query, q.k || 3, q.kind || undefined, q.component || undefined);
      byId.set(q.id, hits);
      expect(hits.length).toBeLessThanOrEqual(q.k || 3);
      for (let i = 0; i < hits.length; i++) {
        expect(hits[i].score).toBeGreaterThan(0.01);
        expect(hits[i].score).toBe(Math.round(hits[i].score * 1000) / 1000);
        if (i > 0) expect(hits[i - 1].score).toBeGreaterThanOrEqual(hits[i].score);
      }
    }

    expect(byId.get('q09-zero-hit')).toHaveLength(0);
    expect(byId.get('q10-stopwords-only')).toHaveLength(0);
    expect(byId.get('q21-empty-string')).toHaveLength(0);
    expect(byId.get('q28-history-missing-verifier')).toHaveLength(0);
    expect(byId.get('q26-history-unverified-exclusion').some((h: any) => h.locator === 'HIST-FIX-UNVERIFIED')).toBe(false);
    expect(byId.get('q27-history-demo-exclusion').some((h: any) => h.locator === 'HIST-FIX-DEMO')).toBe(false);

    const valveHist = byId.get('q29-history-component-valve');
    expect(valveHist).toHaveLength(1);
    expect(valveHist[0].locator).toBe('HIST-FIX-003');

    const pumpHist = byId.get('q17-history-pump');
    expect(pumpHist.length).toBeGreaterThanOrEqual(1);
    for (const h of pumpHist) {
      expect(['HIST-FIX-001', 'HIST-FIX-005']).toContain(h.locator);
    }
  });
});
