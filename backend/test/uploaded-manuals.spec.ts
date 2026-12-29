import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { LlmService } from '../src/agent/llm.service';
import { publicHit } from '../src/agent/material';
import { AppModule } from '../src/app.module';
import { CONFIG } from '../src/config';
import { DbService } from '../src/db/db.service';
import { runInDemo } from '../src/demo-scope';
import { ManualsService } from '../src/manuals/manuals.service';
import { RagService } from '../src/rag/rag.service';
import { configureHttpSecurity } from '../src/security/http-security';
import { ToolsService } from '../src/tools/tools.service';

const filler = 'Dokumen ini menjelaskan bagian mesin, data teknis, dan istilah yang dipakai pabrikan untuk seri tersebut. ';
const pages = [
  { page: 1, text: `Data umum Zentra. ${filler.repeat(3)}` },
  { page: 2, text: `Kapasitas tangki Zentra adalah 90 liter oli mineral. Saringan balik memakai elemen 10 mikron.\u0000 ${filler}` },
  { page: 4, text: `Kopling fleksibel Zentra terdiri dari dua hub dan satu spider karet. ${filler}` },
];
const manual = { title: 'Manual Zentra ZX-900', manufacturer: 'Zentra', model: 'ZX-900', document_number: 'ZN 100', pump_id: 'Pump-02', file_name: 'zentra.pdf', source_sha256: 'a'.repeat(64), page_count: 5, pages };

describe('manual unggahan', () => {
  let app: INestApplication, db: DbService, id: string;
  const membership = { ...CONFIG.MEMBERSHIP };
  const as = (role: string) => ({
    get: (path: string) => request(app.getHttpServer()).get(`/api${path}`).set('x-role', role),
    post: (path: string, body: object = {}) => request(app.getHttpServer()).post(`/api${path}`).set('x-role', role).set('x-mm-client', 'web').send(body),
  });
  const boss = as('supervisor');
  const search = async (query: string, more = {}) => (await boss.post('/knowledge/search', { query, ...more }).expect(201)).body.hits as any[];

  beforeAll(async () => {
    CONFIG.SIM_ENABLED = false; CONFIG.AUTO_AGENT = false; CONFIG.MEMBERSHIP.plan = '';
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication(); app.setGlobalPrefix('api'); configureHttpSecurity(app); await app.init();
    db = app.get(DbService);
  });
  afterAll(async () => { Object.assign(CONFIG.MEMBERSHIP, membership); await db.client.uploadedManual.deleteMany(); await app.close(); });

  it('hanya owner dan supervisor yang bisa mengelola', async () => {
    for (const role of ['teknisi', 'procurement']) {
      await as(role).get('/manuals').expect(403);
      await as(role).post('/manuals', manual).expect(403);
      await as(role).post('/manuals/x/delete').expect(403);
    }
  });

  it('menolak PDF tanpa teks, nomor halaman yang salah, dan mesin yang tidak ada', async () => {
    expect((await boss.post('/manuals', { ...manual, pages: [{ page: 1, text: ' ' }] }).expect(400)).body.message).toMatch(/hasil scan/);
    await boss.post('/manuals', { ...manual, pages: [pages[0], pages[0]] }).expect(400);
    await boss.post('/manuals', { ...manual, pages: [{ page: 9, text: filler.repeat(5) }] }).expect(400);
    await boss.post('/manuals', { ...manual, pump_id: 'Pump-99' }).expect(400);
    await boss.post('/manuals', { ...manual, source_sha256: 'x' }).expect(400);
    expect(await db.client.uploadedManual.count()).toBe(0);
  });

  it('menerima manual yang lebih besar dari batas body biasa', async () => {
    const big = Array.from({ length: 100 }, (_, i) => ({ page: i + 1, text: filler.repeat(30) }));
    const { body } = await boss.post('/manuals', { ...manual, title: 'Manual besar', source_sha256: 'b'.repeat(64), page_count: 100, pages: big }).expect(201);
    await boss.post(`/manuals/${body.id}/delete`).expect(201);
  });

  it('menyimpan unggahan sebagai draf yang belum bisa dicari', async () => {
    ({ id } = (await boss.post('/manuals', { ...manual, title: 'Manual\n- Zentra  ZX-900' }).expect(201)).body);
    const { body } = await boss.get('/manuals').expect(200);
    expect(body).toMatchObject({ ready: true, limit: 200, manuals: [{ id, title: 'Manual - Zentra ZX-900', text_pages: 3, shown_pages: 0, activated_at: null }] });
    expect((await search('kapasitas tangki Zentra', { manufacturer: 'Zentra' }))).toEqual([]);
    expect((await boss.post('/manuals', manual).expect(409)).body.message).toMatch(/sudah diunggah/);
  });

  it('manual aktif bisa dicari, tetapi isi halaman yang belum ditandai tetap tertutup', async () => {
    await boss.post(`/manuals/${id}/pages/2/review`, { show: true }).expect(201);
    await boss.post(`/manuals/${id}/pages/3/review`, { show: true }).expect(404);
    await boss.post(`/manuals/${id}/activate`).expect(201);
    const [tank] = await search('kapasitas tangki Zentra');
    expect(tank).toMatchObject({ heading: 'Halaman 2', citation: 'Manual - Zentra ZX-900, ZN 100, halaman PDF 2', review: 'informasional' });
    expect(tank.text).toContain('90 liter');
    const [coupling] = await search('kopling fleksibel spider Zentra');
    expect(coupling).toMatchObject({ heading: 'Halaman 4', text: '', review: 'belum_ditinjau' });
    const docs = (await as('teknisi').get('/knowledge/documents').expect(200)).body;
    expect(docs.filter((doc: any) => doc.uploaded)).toHaveLength(1);
    const ask = (await boss.post('/knowledge/ask', { query: 'kapasitas tangki Zentra' }).expect(201)).body;
    expect(ask.answer).toContain('90 liter');
  });

  it('tanda gugur bila isi halamannya berubah atau tandanya dicabut', async () => {
    const hit = (await app.get(ManualsService).explore('kapasitas tangki Zentra'))[0];
    expect(publicHit({ ...hit, text: `${hit.text} diubah` }).text).toBe('');
    await boss.post(`/manuals/${id}/pages/2/review`, { show: false }).expect(201);
    expect((await search('kapasitas tangki Zentra'))[0].text).toBe('');
  });

  it('tidak masuk bukti diagnosis dan tidak mengubah skor manual bawaan', async () => {
    const rag = app.get(RagService), query = 'kapasitas tangki Zentra kopling';
    const component = await db.client.assetComponent.findFirst({ where: { pump_id: 'Pump-02' } });
    for (const hits of [await rag.search(query, 10, 'manual'), await rag.search(query, 10, 'manual', component!), (await app.get(ToolsService).search_manual({ query, pump_id: 'Pump-02', component_id: component!.id, k: 10 })).results!]) {
      expect(hits.some((hit) => hit.upload_id || /Zentra/.test(hit.source))).toBe(false);
    }
    const before = (await rag.exploreKnowledge('tekanan nitrogen akumulator')).hits;
    await rag.build();
    expect((await rag.exploreKnowledge('tekanan nitrogen akumulator')).hits).toEqual(before);
  });

  it('Asisten merujuknya hanya bila produk atau mesinnya disebut', async () => {
    const tools = app.get(ToolsService);
    expect((await tools.productManual('kapasitas tangki ZX-900 berapa'))?.results[0]).toMatchObject({ upload_id: id, heading: 'Halaman 2' });
    expect((await tools.productManual('kopling fleksibel merek Zentra'))?.results[0]).toMatchObject({ heading: 'Halaman 4' });
    expect(await tools.productManual('kapasitas tangki berapa')).toBeNull();
    expect((await tools.productManual('tekanan nitrogen HAB'))?.results.some((hit) => hit.upload_id)).toBe(false);
    expect((await tools.unitManuals('Pump-02', 'kapasitas tangki'))[0].upload_id).toBe(id);
    expect(await tools.unitManuals('Pump-01', 'kapasitas tangki')).toEqual([]);
  });

  it('AI bisa memilih halamannya saat mesinnya dibahas, dan jawabannya tidak dipakai ulang', async () => {
    const seen: string[] = [];
    const gateway = {
      enabled: true, probe: async () => undefined, getProvider: () => ({ supportsTools: true }),
      generate: async (input: unknown) => {
        seen.push(JSON.stringify(input));
        const page = /\\*"id\\*":\\*"(\w+)\\*",\\*"judul\\*":\\*"Halaman 2/.exec(seen.at(-1)!)?.[1];
        return { provider: 'gemini', model: 'uji', text: JSON.stringify({ hasil: 'jawab', bukti: page ? [page] : [], kartu: [] }), toolCalls: [], finishReason: 'STOP', usage: {}, latencyMs: 1 };
      },
    };
    const { tools, db: store, cases } = app.get(LlmService) as any;
    const llm = new LlmService(tools, store, cases, gateway as any);
    const { reply } = await llm.chat('Berapa kapasitas tangki Pump-02?') as { reply: string };
    expect(seen[0]).toContain('halaman PDF 2');
    expect(reply).toContain('halaman PDF 2');
  });

  it('tidak terlihat dari sesi demo', async () => {
    const manuals = app.get(ManualsService), tools = app.get(ToolsService);
    await runInDemo({ id: 'demo', scenario: 'normal_procurement' }, async () => {
      expect(await manuals.documents()).toEqual([]);
      expect(await manuals.explore('kapasitas tangki Zentra')).toEqual([]);
      expect(await tools.unitManuals('Pump-02', 'kapasitas tangki')).toEqual([]);
      expect(await tools.productManual('kapasitas tangki ZX-900')).toBeNull();
    });
    const demo = request.agent(app.getHttpServer());
    await demo.post('/api/demo/sessions').set('x-mm-client', 'web').send({ scenario: 'normal_procurement' }).expect(201);
    await demo.get('/api/manuals').expect(403);
    await demo.post('/api/manuals').set('x-mm-client', 'web').send(manual).expect(403);
    expect((await demo.get('/api/knowledge/documents').expect(200)).body.some((doc: any) => doc.uploaded)).toBe(false);
  });

  it('mengikuti jatah manual pada paket', async () => {
    Object.assign(CONFIG.MEMBERSHIP, { plan: 'free', startedOn: '2020-01-01', machines: '' });
    try { expect((await boss.post('/manuals', { ...manual, source_sha256: 'c'.repeat(64) }).expect(409)).body.message).toMatch(/penuh \(1\)/); }
    finally { CONFIG.MEMBERSHIP.plan = ''; }
  });

  it('hapus menghilangkan isi dan mencatat siapa yang melakukannya', async () => {
    await boss.post(`/manuals/${id}/delete`).expect(201);
    expect(await db.client.uploadedManualPage.count()).toBe(0);
    expect((await search('kapasitas tangki Zentra', { manufacturer: 'Zentra' }))).toEqual([]);
    const actions = (await db.client.auditEvent.findMany({ where: { entity_id: id }, orderBy: { id: 'asc' } })).map((event) => event.action);
    expect(actions).toEqual(['manual_uploaded', 'manual_page_shown', 'manual_activated', 'manual_page_hidden', 'manual_deleted']);
  });

  it('fitur lain tetap berjalan bila tabelnya belum dibuat', async () => {
    await db.x('ALTER TABLE uploaded_manuals RENAME TO uploaded_manuals_off');
    try {
      expect((await boss.get('/manuals').expect(200)).body).toMatchObject({ ready: false, manuals: [] });
      await boss.post('/manuals', manual).expect(503);
      expect((await boss.get('/knowledge/documents').expect(200)).body.length).toBeGreaterThan(5);
      expect((await search('tekanan nitrogen akumulator')).length).toBeGreaterThan(0);
      expect(await app.get(ToolsService).productManual('tekanan nitrogen HAB')).not.toBeNull();
    } finally { await db.x('ALTER TABLE uploaded_manuals_off RENAME TO uploaded_manuals'); }
  });
});
