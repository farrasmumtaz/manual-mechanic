import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { KnowledgeService } from '../src/api/knowledge.service';
import { CONFIG } from '../src/config';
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

describe('Phase G2: Dual Retrieval Context, Global IDF Audit, & Evidence Q&A', () => {
  it('1. Audit dampak global IDF: penambahan HAB tidak merusak relevansi top-1 referensi umum', async () => {
    const generalOnlyDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-g2-general-only-'));
    const prevDir = CONFIG.KNOWLEDGE_DIR;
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
      expect(await afterRag.build()).toBeGreaterThanOrEqual(41);

      const generalQueries = [
        'kebocoran internal pompa tekanan turun',
        'prosedur LOTO pelepasan tekanan sebelum perbaikan',
        'suhu oli naik sirip pendingin kotor',
      ];

      for (const q of generalQueries) {
        const before = await beforeRag.search(q, 3, 'manual');
        const after = await afterRag.search(q, 3, 'manual');
        expect(after.length).toBe(before.length);
        expect(after[0].locator).toBe(before[0].locator);
        expect(after[0].source).toBe(before[0].source);
      }
    } finally {
      CONFIG.KNOWLEDGE_DIR = prevDir;
      fs.rmSync(generalOnlyDir, { recursive: true, force: true });
    }
  });

  it('2. Validasi duplikasi dan identitas chunk pada build()', async () => {
    const rag = new RagService(makeMockDb([]), { engine: 'typescript', allowFallback: false });
    jest.spyOn(rag as any, 'manualChunks').mockReturnValue([
      { id: 'dup-1', source: 'S', file: 'f.md', locator: 'bagian 1', heading: 'H1', text: 'teks satu', kind: 'manual' },
      { id: 'dup-1', source: 'S', file: 'f.md', locator: 'bagian 1', heading: 'H1', text: 'teks dua', kind: 'manual' },
    ]);
    await expect(rag.build()).rejects.toThrow(/Invalid or duplicate chunk ID/);
  });

  it('3. Pemisahan dua konteks: Asset Diagnosis memblokir HAB (applicability: []), Knowledge Exploration menemukannya read-only', async () => {
    const prevDir = CONFIG.KNOWLEDGE_DIR;
    CONFIG.KNOWLEDGE_DIR = KNOWLEDGE_DIR;
    try {
      const rag = new RagService(makeMockDb(loadHistoryRows()), { engine: 'typescript', allowFallback: false });
      await rag.build();

      // Context 1: Asset Diagnosis
      const diagHits = await rag.search('nitrogen 99,99% akumulator HAB', 5, 'manual', {
        id: 'Pump-01:accumulator',
        manufacturer: 'Bosch Rexroth',
        model: 'HAB',
        series: '4X',
        identity_status: 'verified',
      });
      expect(diagHits.some((h) => h.document?.document_number === 'RE 50170-B')).toBe(false);

      // Context 2: Knowledge Exploration
      const exp = await rag.exploreKnowledge('nitrogen 99,99% akumulator HAB', {
        manufacturer: 'Bosch Rexroth',
        model: 'HAB',
        series: '4X',
      });
      expect(exp.context).toBe('knowledge_exploration');
      expect(exp.read_only).toBe(true);
      expect(exp.hits.some((h) => h.document?.document_number === 'RE 50170-B' && h.locator === 'bagian 2.2')).toBe(true);
      expect(exp.hits.every((h) => h.kind === 'manual')).toBe(true);
    } finally {
      CONFIG.KNOWLEDGE_DIR = prevDir;
    }
  });

  it('4. Knowledge Exploration menolak model/seri yang tidak cocok dan mencatat provenance pustaka dokumen', async () => {
    const prevDir = CONFIG.KNOWLEDGE_DIR;
    CONFIG.KNOWLEDGE_DIR = KNOWLEDGE_DIR;
    try {
      const rag = new RagService(makeMockDb(loadHistoryRows()), { engine: 'typescript', allowFallback: false });
      const knowledge = new KnowledgeService(rag);

      const docs = await knowledge.getLibrary();
      const hab = docs.find((d) => d.document_number === 'RE 50170-B');
      expect(hab).toBeDefined();
      expect(hab?.publisher).toBe('Bosch Rexroth AG');
      expect(hab?.source_host).toContain('cmafh.com');
      expect(hab?.applicability_status).toBe('unverified_runtime_empty');

      const mismatchSeries = await knowledge.search('nitrogen 99,99% akumulator', { model: 'HAB', series: '3X' });
      expect(mismatchSeries.hits).toEqual([]);

      const mismatchModel = await knowledge.search('nitrogen 99,99% akumulator', { model: 'PGH' });
      expect(mismatchModel.hits).toEqual([]);
    } finally {
      CONFIG.KNOWLEDGE_DIR = prevDir;
    }
  });

  it('5. Mocked Agent Q&A: menjawab berbasis bukti + sitasi, abstention untuk pertanyaan tak didukung, dan rujukan keselamatan', async () => {
    const prevDir = CONFIG.KNOWLEDGE_DIR;
    CONFIG.KNOWLEDGE_DIR = KNOWLEDGE_DIR;
    try {
      const rag = new RagService(makeMockDb(loadHistoryRows()), { engine: 'typescript', allowFallback: false });
      const knowledge = new KnowledgeService(rag);

      // Mocked LLM evaluation
      const selecting = new KnowledgeService(rag, {
        enabled: true,
        generate: async (request: any) => {
          expect(request.messages[0].text).toContain('RE 50170-B');
          return { text: 'KALIMAT-AI', toolCalls: [{ name: 'submit_answer', args: { hasil: 'jawab', bukti: ['E1'] } }] };
        },
      } as any);
      const mockedAnswer = await selecting.ask(
        'Gas apa yang diizinkan untuk pengisian akumulator HAB seri 4X?',
        { document_number: 'RE 50170-B' },
      );
      expect(mockedAnswer.abstained).toBe(false);
      expect(mockedAnswer.mode).toBe('llm_grounded');
      expect(mockedAnswer.answer).toContain('RE 50170-B');
      expect(JSON.stringify(mockedAnswer)).not.toContain('KALIMAT-AI');
      expect(mockedAnswer.hits.every((hit) => hit.text === '')).toBe(true);
      expect(mockedAnswer.citations[0]?.citation).toContain('RE 50170-B');
      expect(mockedAnswer.safety_notice).toContain('teknisi berkualifikasi');

      // Unsupported question -> abstention
      const unsupported = await knowledge.ask('Berapa harga jual beli pompa PGH-3X di marketplace bulan ini?', {
        document_number: 'RE 50170-B',
      });
      expect(unsupported.abstained).toBe(true);
      expect(unsupported.mode).toBe('abstention');
      expect(unsupported.citations).toEqual([]);
    } finally {
      CONFIG.KNOWLEDGE_DIR = prevDir;
    }
  });
});
