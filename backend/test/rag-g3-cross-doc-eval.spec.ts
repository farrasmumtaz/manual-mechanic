import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { KnowledgeService } from '../src/api/knowledge.service';
import { CONFIG } from '../src/config';
import { FAULT_QUERY } from '../src/domain';
import { RagService } from '../src/rag/rag.service';

const ROOT_DIR = path.resolve(__dirname, '..', '..');
const KNOWLEDGE_DIR = path.join(ROOT_DIR, 'backend', 'knowledge');
const HISTORY_PATH = path.join(ROOT_DIR, 'benchmarks', 'fixtures', 'history-fixture.json');

function loadHistoryRows() {
  const raw = JSON.parse(fs.readFileSync(HISTORY_PATH, 'utf8'));
  return Array.isArray(raw) ? raw : raw.records;
}

function makeMockDb(rows: any[]) {
  return {
    q: async (sql: string) =>
      sql.includes('FROM case_history')
        ? rows.filter(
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

function createVerifiedFixtureDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-g3-eval-'));
  for (const f of fs.readdirSync(KNOWLEDGE_DIR)) {
    if (f.endsWith('.md') || f.endsWith('.json')) {
      fs.copyFileSync(path.join(KNOWLEDGE_DIR, f), path.join(dir, f));
    }
  }
  const pghJsonPath = path.join(dir, 'pgh_3x_re10227_b_summary.json');
  const pghSidecar = JSON.parse(fs.readFileSync(pghJsonPath, 'utf8'));
  pghSidecar.applicability = [
    {
      component_id: 'TEST-HPU:pump',
      model: 'PGH',
      series: '3X',
      source: 'Phase G3 test-only verified fixture',
      reviewed_by: 'test-reviewer',
    },
  ];
  fs.writeFileSync(pghJsonPath, JSON.stringify(pghSidecar, null, 2), 'utf8');
  return dir;
}

describe('Phase G3: Cross-Document Manufacturer Knowledge Evaluation (HAB, PGH, ABUKG)', () => {
  let prevDir: string;

  beforeEach(() => {
    prevDir = CONFIG.KNOWLEDGE_DIR;
    CONFIG.KNOWLEDGE_DIR = KNOWLEDGE_DIR;
  });

  afterEach(() => {
    CONFIG.KNOWLEDGE_DIR = prevDir;
  });

  it('1. Pustaka dokumen memuat 17 dokumen (157 chunks) dengan metadata, provenance, dan applicability kosong di runtime', async () => {
    const rag = new RagService(makeMockDb(loadHistoryRows()), { engine: 'typescript', allowFallback: false });
    const total = await rag.build();
    expect(total).toBe(157); // 28 general + 35 DGUV + 15 Navy + 20 HPU umum + 8 HAB + 7 PGH + 6 ABUKG + 10 katup + 12 CytroPac + 11 A10VSO + 5 verified history

    const knowledge = new KnowledgeService(rag);
    const docs = await knowledge.getLibrary();
    expect(docs.length).toBe(17);
    expect(docs.filter((d) => d.scope === 'specific' && d.applicability_count > 0)).toEqual([]);

    const hab = docs.find((d) => d.document_number === 'RE 50170-B');
    const pgh = docs.find((d) => d.document_number === 'RE 10227-B');
    const abukg = docs.find((d) => d.document_number === 'RE 50125');

    for (const doc of [hab, pgh, abukg]) {
      expect(doc).toBeDefined();
      expect(doc?.manufacturer).toBe('Bosch Rexroth');
      expect(doc?.publisher).toBe('Bosch Rexroth AG');
      expect(doc?.rights_status).toBe('factual_summary_only');
      expect(doc?.applicability_status).toBe('unverified_runtime_empty');
      expect(doc?.source_sha256).toMatch(/^[0-9a-f]{64}$/);
    }

    expect(pgh?.revision).toBe('07.09');
    expect(pgh?.source_host).toContain('hyquip.co.uk');
    expect(pgh?.chunk_count).toBe(7);

    expect(abukg?.revision).toBe('2013-04');
    expect(abukg?.source_host).toContain('hyquip.co.uk');
    expect(abukg?.chunk_count).toBe(6);
  });

  it('2. Retrieval relevance & filtering: model/seri/dokumen menyaring PGH dan ABUKG tanpa kontaminasi silang', async () => {
    const rag = new RagService(makeMockDb(loadHistoryRows()), { engine: 'typescript', allowFallback: false });
    const knowledge = new KnowledgeService(rag);

    const pghRes = await knowledge.search('penggantian elemen kopling shaft sealing ring 5 tahun pompa', {
      model: 'PGH',
      series: '3X',
    });
    expect(pghRes.read_only).toBe(true);
    expect(pghRes.hits.length).toBeGreaterThan(0);
    expect(pghRes.hits.every((h) => h.document?.document_number === 'RE 10227-B')).toBe(true);
    expect(pghRes.hits[0].citation).toContain('RE 10227-B');
    expect(pghRes.hits[0].citation).toContain('rev. 07.09');
    expect(pghRes.hits[0].citation).toContain('halaman PDF 26');
    expect(pghRes.hits[0].citation).toContain('halaman cetak 26/36');

    const abukgRes = await knowledge.search('kebersihan fluida ISO 4406 20/18/15 filter 10 mikrometer HLP46', {
      model: 'ABUKG',
      series: '4X',
    });
    expect(abukgRes.hits.length).toBeGreaterThan(0);
    expect(abukgRes.hits.every((h) => h.document?.document_number === 'RE 50125')).toBe(true);
    expect(abukgRes.hits[0].citation).toContain('RE 50125');
    expect(abukgRes.hits[0].citation).toContain('rev. 2013-04');
    expect(abukgRes.hits[0].citation).toContain('halaman PDF 6');
    expect(abukgRes.hits[0].citation).toContain('halaman cetak 6/18');

    // Series 3X must never leak HAB (4X) or ABUKG (4X)
    const series3x = await knowledge.search('akumulator nitrogen plate heat exchanger pompa', { series: '3X' });
    expect(series3x.hits.some((h) => h.document?.document_number === 'RE 50170-B')).toBe(false);
    expect(series3x.hits.some((h) => h.document?.document_number === 'RE 50125')).toBe(false);
  });

  it('3. Asset Diagnosis tetap memblokir HAB, PGH, dan ABUKG di runtime (applicability: []) dan hanya membuka komponen terverifikasi pada fixture uji', async () => {
    const rag = new RagService(makeMockDb(loadHistoryRows()), { engine: 'typescript', allowFallback: false });
    await rag.build();

    const blocked = await rag.search('pompa PGH kopling seal poros plate heat exchanger ABUKG', 5, 'manual', {
      id: 'Pump-01:pump',
      manufacturer: 'Bosch Rexroth',
      model: 'PGH',
      series: '3X',
      identity_status: 'verified',
    });
    expect(blocked.some((h) => h.scope === 'specific')).toBe(false);

    const verifiedDir = createVerifiedFixtureDir();
    try {
      CONFIG.KNOWLEDGE_DIR = verifiedDir;
      const verifiedRag = new RagService(makeMockDb(loadHistoryRows()), { engine: 'typescript', allowFallback: false });
      await verifiedRag.build();

      const pumpHits = await verifiedRag.search('penggantian elemen kopling plastik shaft sealing ring', 5, 'manual', {
        id: 'TEST-HPU:pump',
        manufacturer: 'Bosch Rexroth',
        model: 'PGH',
        series: '3X',
        identity_status: 'verified',
      });
      expect(pumpHits.some((h) => h.document?.document_number === 'RE 10227-B')).toBe(true);
      expect(pumpHits.some((h) => h.document?.document_number === 'RE 50125')).toBe(false);

      // Mismatch component must not receive PGH
      const coolerHits = await verifiedRag.search('penggantian elemen kopling plastik shaft sealing ring', 5, 'manual', {
        id: 'TEST-HPU:cooler',
        manufacturer: 'Bosch Rexroth',
        model: 'ABUKG',
        series: '4X',
        identity_status: 'verified',
      });
      expect(coolerHits.some((h) => h.document?.document_number === 'RE 10227-B')).toBe(false);
    } finally {
      fs.rmSync(verifiedDir, { recursive: true, force: true });
    }
  });

  it('4. Pertanyaan relevan namun tak didukung sumber menghasilkan abstention & isolasi demo tetap terjaga', async () => {
    const rag = new RagService(makeMockDb(loadHistoryRows()), { engine: 'typescript', allowFallback: false });
    const knowledge = new KnowledgeService(rag);

    const unsupported = await knowledge.ask('Berapa nilai torsi baut pengencang dan dimensi ulir port hisap dalam Nm?', {
      document_number: 'RE 10227-B',
    });
    expect(unsupported.abstained).toBe(true);
    expect(unsupported.mode).toBe('abstention');
    expect(unsupported.citations).toEqual([]);

    // Demo isolation: demo history is never indexed into RAG
    const demoRows = [
      ...loadHistoryRows(),
      {
        id: 999999,
        case_id: 'C-DEMO-999',
        pump_id: 'Pump-01',
        component: 'pump',
        summary: 'DEMO pompa PGH bocor rahasia sesi demo',
        verified: true,
        verified_by: 'demo-user',
        verified_at: '2026-12-01T00:00:00Z',
        demo_session_id: 'demo-session-abc',
        pump_is_demo: true,
      },
    ];
    const demoRag = new RagService(makeMockDb(demoRows), { engine: 'typescript', allowFallback: false });
    await demoRag.build();
    const hits = await demoRag.search('bocor rahasia sesi demo PGH', 5, undefined);
    expect(hits.some((h) => h.text.includes('rahasia sesi demo'))).toBe(false);
  });

  it('5. Global IDF regression: penambahan PGH dan ABUKG tidak merusak top-1 referensi umum (01_-08_)', async () => {
    const generalOnlyDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-g3-general-only-'));
    try {
      for (const f of fs.readdirSync(KNOWLEDGE_DIR)) {
        if (/^0[1-8]_/.test(f) && f.endsWith('.md')) {
          fs.copyFileSync(path.join(KNOWLEDGE_DIR, f), path.join(generalOnlyDir, f));
        }
      }
      const db = makeMockDb(loadHistoryRows());
      CONFIG.KNOWLEDGE_DIR = generalOnlyDir;
      const beforeRag = new RagService(db, { engine: 'typescript', allowFallback: false });
      expect(await beforeRag.build()).toBe(33);

      CONFIG.KNOWLEDGE_DIR = KNOWLEDGE_DIR;
      const afterRag = new RagService(db, { engine: 'typescript', allowFallback: false });
      expect(await afterRag.build()).toBe(157);

      const generalQueries = [
        'kebocoran internal pompa tekanan turun',
        'prosedur LOTO pelepasan tekanan sebelum perbaikan',
        'suhu oli naik sirip pendingin kotor',
        ...Object.values(FAULT_QUERY),
      ];
      for (const q of generalQueries) {
        const before = await beforeRag.search(q, 3, 'manual');
        const after = await afterRag.search(q, 3, 'manual');
        expect(after.length).toBe(before.length);
        expect(after[0].locator).toBe(before[0].locator);
        expect(after[0].source).toBe(before[0].source);
      }
    } finally {
      fs.rmSync(generalOnlyDir, { recursive: true, force: true });
    }
  });
});
