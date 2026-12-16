import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { CONFIG } from '../src/config';
import { RagService } from '../src/rag/rag.service';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const ingestCli = require('../scripts/ingest-knowledge-doc.mjs');

const ROOT_DIR = path.resolve(__dirname, '..', '..');
const BACKEND_DIR = path.join(ROOT_DIR, 'backend');
const KNOWLEDGE_DIR = path.join(BACKEND_DIR, 'knowledge');
const HAB_MANIFEST_PATH = path.join(KNOWLEDGE_DIR, 'manifests', 'hab_4x_re50170_b_summary.manifest.json');
const HISTORY_PATH = path.join(ROOT_DIR, 'benchmarks', 'fixtures', 'history-fixture.json');

const VERIFIED_TEST_COMPONENT = {
  id: 'TEST-HPU:accumulator',
  manufacturer: 'Bosch Rexroth',
  model: 'HAB',
  series: '4X',
  identity_status: 'verified',
};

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

function createEvalKnowledgeFixtureDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-hab-eval-'));
  for (const f of fs.readdirSync(KNOWLEDGE_DIR)) {
    if (f.endsWith('.md') || f.endsWith('.json')) {
      fs.copyFileSync(path.join(KNOWLEDGE_DIR, f), path.join(dir, f));
    }
  }
  const habJsonPath = path.join(dir, 'hab_4x_re50170_b_summary.json');
  const sidecar = JSON.parse(fs.readFileSync(habJsonPath, 'utf8'));
  sidecar.applicability = [
    {
      component_id: VERIFIED_TEST_COMPONENT.id,
      model: 'HAB',
      series: '4X',
      source: 'Phase G1 test-only verified fixture',
      reviewed_by: 'test-reviewer',
    },
  ];
  fs.writeFileSync(habJsonPath, JSON.stringify(sidecar, null, 2), 'utf8');
  return dir;
}

describe('Phase G1 HAB Pilot: Ingestion & Retrieval Evaluation (15 Tests)', () => {
  let evalDir: string;

  beforeAll(() => {
    evalDir = createEvalKnowledgeFixtureDir();
  });

  afterAll(() => {
    fs.rmSync(evalDir, { recursive: true, force: true });
  });

  // 1-3: Ingestion & Runtime Empty Applicability
  it('1. menolak manifest tanpa rights_status atau source_sha256 tidak valid', () => {
    const valid = JSON.parse(fs.readFileSync(HAB_MANIFEST_PATH, 'utf8'));
    const badRights = { ...valid, rights_status: 'unknown_license' };
    const badHash = { ...valid, source_sha256: 'abc123' };
    expect(() => ingestCli.ingest(badRights, evalDir)).toThrow(/rights_status/);
    expect(() => ingestCli.ingest(badHash, evalDir)).toThrow(/source_sha256/);
  });

  it('2. menghasilkan .md + .json dengan publisher vs source_host terpisah dan lokasi halaman', () => {
    const manifest = JSON.parse(fs.readFileSync(HAB_MANIFEST_PATH, 'utf8'));
    const tmpOut = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-hab-ingest-'));
    try {
      const res = ingestCli.ingest(manifest, tmpOut);
      expect(res.sections).toBe(8);
      const sidecar = JSON.parse(fs.readFileSync(res.outJson, 'utf8'));
      expect(sidecar.publisher).toBe('Bosch Rexroth AG');
      expect(sidecar.source_host).toContain('cmafh.com');
      expect(sidecar.source_sha256).toMatch(/^[0-9a-f]{64}$/);
      expect(sidecar.rights_status).toBe('factual_summary_only');
      expect(sidecar.applicability).toEqual([]);
      expect(sidecar.locations['9.1 Interval pemeriksaan perawatan berkala']).toEqual({
        section: '9.1',
        pdf_page: 27,
        printed_page: '27/32',
      });
    } finally {
      fs.rmSync(tmpOut, { recursive: true, force: true });
    }
  });

  it('3. runtime dengan applicability kosong memuat 41 chunks namun mengembalikan 0 hit spesifik HAB', async () => {
    const prevDir = CONFIG.KNOWLEDGE_DIR;
    CONFIG.KNOWLEDGE_DIR = KNOWLEDGE_DIR;
    try {
      const rag = new RagService(makeMockDb(loadHistoryRows()), { engine: 'typescript', allowFallback: false });
      const total = await rag.build();
      expect(total).toBeGreaterThanOrEqual(41); // 28 general + specific summaries + 5 verified history
      const hits = await rag.search('nitrogen 99,99% akumulator HAB', 5, 'manual', VERIFIED_TEST_COMPONENT);
      expect(hits.some((h) => h.scope === 'specific')).toBe(false);
      expect(hits.every((h) => h.scope === 'general')).toBe(true);
    } finally {
      CONFIG.KNOWLEDGE_DIR = prevDir;
    }
  });

  // 4-7: Retrieval Relevance on Verified Test Fixture
  it('4. mengembalikan bagian 2.2 (nitrogen 99,99% + rujukan teknisi) untuk query gas pengisian HAB', async () => {
    const prevDir = CONFIG.KNOWLEDGE_DIR;
    CONFIG.KNOWLEDGE_DIR = evalDir;
    try {
      const rag = new RagService(makeMockDb(loadHistoryRows()), { engine: 'typescript', allowFallback: false });
      await rag.build();
      const hits = await rag.search('gas pengisian nitrogen 99,99% akumulator HAB', 5, 'manual', VERIFIED_TEST_COMPONENT);
      const sec22 = hits.find((h) => h.document?.document_number === 'RE 50170-B' && h.locator === 'bagian 2.2');
      expect(sec22).toBeDefined();
      expect(sec22?.text).toContain('teknisi berkualifikasi');
    } finally {
      CONFIG.KNOWLEDGE_DIR = prevDir;
    }
  });

  it('5. mengembalikan bagian 9.1 untuk query interval pemeriksaan berkala', async () => {
    const prevDir = CONFIG.KNOWLEDGE_DIR;
    CONFIG.KNOWLEDGE_DIR = evalDir;
    try {
      const rag = new RagService(makeMockDb(loadHistoryRows()), { engine: 'typescript', allowFallback: false });
      await rag.build();
      const hits = await rag.search('interval pemeriksaan perawatan berkala satu minggu tiga bulan tahunan', 5, 'manual', VERIFIED_TEST_COMPONENT);
      expect(hits.some((h) => h.document?.document_number === 'RE 50170-B' && h.locator === 'bagian 9.1')).toBe(true);
    } finally {
      CONFIG.KNOWLEDGE_DIR = prevDir;
    }
  });

  it('6. mengembalikan bagian 5.2 untuk query batas masa simpan 5 tahun', async () => {
    const prevDir = CONFIG.KNOWLEDGE_DIR;
    CONFIG.KNOWLEDGE_DIR = evalDir;
    try {
      const rag = new RagService(makeMockDb(loadHistoryRows()), { engine: 'typescript', allowFallback: false });
      await rag.build();
      const hits = await rag.search('penyimpanan kering batas masa simpan lima tahun', 5, 'manual', VERIFIED_TEST_COMPONENT);
      expect(hits.some((h) => h.document?.document_number === 'RE 50170-B' && h.locator === 'bagian 5.2')).toBe(true);
    } finally {
      CONFIG.KNOWLEDGE_DIR = prevDir;
    }
  });

  it('7. mengembalikan bagian 14.2 untuk query retak bejana dan korosi internal', async () => {
    const prevDir = CONFIG.KNOWLEDGE_DIR;
    CONFIG.KNOWLEDGE_DIR = evalDir;
    try {
      const rag = new RagService(makeMockDb(loadHistoryRows()), { engine: 'typescript', allowFallback: false });
      await rag.build();
      const hits = await rag.search('gejala gangguan retak bejana korosi internal', 5, 'manual', VERIFIED_TEST_COMPONENT);
      expect(hits.some((h) => h.document?.document_number === 'RE 50170-B' && h.locator === 'bagian 14.2')).toBe(true);
    } finally {
      CONFIG.KNOWLEDGE_DIR = prevDir;
    }
  });

  // 8-10: Citation Accuracy
  it('8. sitasi memuat nomor dokumen RE 50170-B, revisi 10.08, dan bagian 9.1', async () => {
    const prevDir = CONFIG.KNOWLEDGE_DIR;
    CONFIG.KNOWLEDGE_DIR = evalDir;
    try {
      const rag = new RagService(makeMockDb(loadHistoryRows()), { engine: 'typescript', allowFallback: false });
      await rag.build();
      const hits = await rag.search('jadwal pemeriksaan perawatan berkala sepuluh tahunan', 5, 'manual', VERIFIED_TEST_COMPONENT);
      const hit = hits.find((h) => h.document?.document_number === 'RE 50170-B' && h.locator === 'bagian 9.1');
      expect(hit?.citation).toContain('RE 50170-B');
      expect(hit?.citation).toContain('rev. 10.08');
      expect(hit?.citation).toContain('bagian 9.1');
    } finally {
      CONFIG.KNOWLEDGE_DIR = prevDir;
    }
  });

  it('9. sitasi bagian 9.1 memuat halaman PDF 27 dan halaman cetak 27/32', async () => {
    const prevDir = CONFIG.KNOWLEDGE_DIR;
    CONFIG.KNOWLEDGE_DIR = evalDir;
    try {
      const rag = new RagService(makeMockDb(loadHistoryRows()), { engine: 'typescript', allowFallback: false });
      await rag.build();
      const hits = await rag.search('jadwal pemeriksaan perawatan berkala sepuluh tahunan', 5, 'manual', VERIFIED_TEST_COMPONENT);
      const hit = hits.find((h) => h.document?.document_number === 'RE 50170-B' && h.locator === 'bagian 9.1');
      expect(hit?.citation).toContain('halaman PDF 27');
      expect(hit?.citation).toContain('halaman cetak 27/32');
    } finally {
      CONFIG.KNOWLEDGE_DIR = prevDir;
    }
  });

  it('10. sitasi bagian 14.2 memuat halaman PDF 32 dan halaman cetak 32/32', async () => {
    const prevDir = CONFIG.KNOWLEDGE_DIR;
    CONFIG.KNOWLEDGE_DIR = evalDir;
    try {
      const rag = new RagService(makeMockDb(loadHistoryRows()), { engine: 'typescript', allowFallback: false });
      await rag.build();
      const hits = await rag.search('gejala gangguan retak bejana korosi internal', 5, 'manual', VERIFIED_TEST_COMPONENT);
      const hit = hits.find((h) => h.document?.document_number === 'RE 50170-B' && h.locator === 'bagian 14.2');
      expect(hit?.citation).toContain('halaman PDF 32');
      expect(hit?.citation).toContain('halaman cetak 32/32');
    } finally {
      CONFIG.KNOWLEDGE_DIR = prevDir;
    }
  });

  // 11-13: Applicability & Component Identity Gate
  it('11. memblokir manual spesifik HAB untuk komponen dengan identity_status unverified', async () => {
    const prevDir = CONFIG.KNOWLEDGE_DIR;
    CONFIG.KNOWLEDGE_DIR = evalDir;
    try {
      const rag = new RagService(makeMockDb(loadHistoryRows()), { engine: 'typescript', allowFallback: false });
      await rag.build();
      const hits = await rag.search('nitrogen 99,99% perawatan berkala HAB', 5, 'manual', {
        ...VERIFIED_TEST_COMPONENT,
        identity_status: 'unverified',
      });
      expect(hits.some((h) => h.scope === 'specific')).toBe(false);
    } finally {
      CONFIG.KNOWLEDGE_DIR = prevDir;
    }
  });

  it('12. memblokir manual spesifik HAB untuk komponen verified dengan seri salah (3X)', async () => {
    const prevDir = CONFIG.KNOWLEDGE_DIR;
    CONFIG.KNOWLEDGE_DIR = evalDir;
    try {
      const rag = new RagService(makeMockDb(loadHistoryRows()), { engine: 'typescript', allowFallback: false });
      await rag.build();
      const hits = await rag.search('nitrogen 99,99% perawatan berkala HAB', 5, 'manual', {
        ...VERIFIED_TEST_COMPONENT,
        series: '3X',
      });
      expect(hits.some((h) => h.scope === 'specific')).toBe(false);
    } finally {
      CONFIG.KNOWLEDGE_DIR = prevDir;
    }
  });

  it('13. memblokir manual spesifik HAB untuk component_id lain (Pump-02:pump)', async () => {
    const prevDir = CONFIG.KNOWLEDGE_DIR;
    CONFIG.KNOWLEDGE_DIR = evalDir;
    try {
      const rag = new RagService(makeMockDb(loadHistoryRows()), { engine: 'typescript', allowFallback: false });
      await rag.build();
      const hits = await rag.search('nitrogen 99,99% perawatan berkala HAB', 5, 'manual', {
        ...VERIFIED_TEST_COMPONENT,
        id: 'Pump-02:pump',
      });
      expect(hits.some((h) => h.scope === 'specific')).toBe(false);
    } finally {
      CONFIG.KNOWLEDGE_DIR = prevDir;
    }
  });

  // 14-15: Abstention & Demo Isolation
  it('14. query di luar cakupan (pompa PGH / pendingin ABUKG) tidak memunculkan hit spesifik HAB', async () => {
    const prevDir = CONFIG.KNOWLEDGE_DIR;
    CONFIG.KNOWLEDGE_DIR = evalDir;
    try {
      const rag = new RagService(makeMockDb(loadHistoryRows()), { engine: 'typescript', allowFallback: false });
      await rag.build();
      const hits = await rag.search('pompa internal gear PGH-3X pendingin pelat ABUKG', 5, 'manual', VERIFIED_TEST_COMPONENT);
      expect(hits.some((h) => h.document?.document_number === 'RE 50170-B')).toBe(false);
    } finally {
      CONFIG.KNOWLEDGE_DIR = prevDir;
    }
  });

  it('15. isolasi demo: riwayat demo atau belum terverifikasi tidak bocor bersama korpus HAB', async () => {
    const prevDir = CONFIG.KNOWLEDGE_DIR;
    CONFIG.KNOWLEDGE_DIR = evalDir;
    try {
      const polluted = [
        ...loadHistoryRows(),
        {
          id: 'DEMO-HAB-1',
          pump_id: 'Pump-01',
          fault: 'accumulator',
          symptoms: 'tokenkhususdemohab',
          root_cause: 'demo',
          action: 'demo',
          verified: true,
          verified_by: 'sup',
          verified_at: '2026-12-01',
          demo_session_id: 'demo-sess-9',
          pump_is_demo: false,
        },
      ];
      const rag = new RagService(makeMockDb(polluted), { engine: 'typescript', allowFallback: false });
      await rag.build();
      expect(await rag.search('tokenkhususdemohab', 5)).toEqual([]);
    } finally {
      CONFIG.KNOWLEDGE_DIR = prevDir;
    }
  });
});
