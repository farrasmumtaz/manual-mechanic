import 'reflect-metadata';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { AuthService } from '../src/auth/auth.service';
import { CONFIG } from '../src/config';
import { DbService } from '../src/db/db.service';
import { now } from '../src/domain';
import { configureHttpSecurity } from '../src/security/http-security';

/** Nomor kasus berurutan dan sesi demo terbuka untuk umum, jadi setiap halaman kasus harus memeriksa pemiliknya sendiri. */
const saved = { SIM_ENABLED: CONFIG.SIM_ENABLED, AUTO_AGENT: CONFIG.AUTO_AGENT, SIM_ON_READ: CONFIG.SIM_ON_READ, GEMINI_API_KEY: CONFIG.GEMINI_API_KEY }, auth = process.env.AUTH_ENABLED;
const VIEWS = ['', '/context', '/learning', '/cbr', '/collaboration', '/explanation', '/report'];
const OPERATIONAL = 'C-ISO-OPS', ORDER = 'WO-ISO-OPS', SECRET = 'zirkonoperasional', OTHER = 'zirkonsesib';
let app: INestApplication, db: DbService;
type Client = ReturnType<typeof request.agent>;
/** Login aktif seperti di produksi, untuk penjaga akses dan untuk aturan riwayat tepercaya. */
const login = (on: boolean) => { process.env.AUTH_ENABLED = String(on); (app.get(AuthService) as { enabled: boolean }).enabled = on; };
const visitor = () => request.agent(app.getHttpServer());
const post = (client: Client, path: string, body: object = {}) => client.post(`/api${path}`).set('x-mm-client', 'web').send(body);
/** Sesi demo dengan satu kasus dan satu catatan perbaikan terverifikasi miliknya sendiri. */
async function demo(marker: string) {
  const client = visitor(), session = (await post(client, '/demo/sessions', { scenario: 'normal_procurement' }).expect(201)).body;
  const kase = (await post(client, '/diagnose', { pump_id: 'Pump-03', complaint: '', use_llm: false, danger_now: 'tidak_ada' }).expect(201)).body;
  await history(`H-${marker}`, session.id, marker);
  return { client, id: kase.id as string };
}
async function history(id: string, demo_session_id: string | null, marker: string) {
  await db.client.auditEvent.create({ data: { actor: 'supervisor', actor_role: 'supervisor', action: 'case_history_verified_for_rag', entity_type: 'case_history', entity_id: id, outcome: 'success', demo_session_id } });
  await db.client.caseHistory.create({ data: { id, pump_id: 'Pump-03', component_id: 'Pump-03:valve', fault: 'valve', ts: now(), symptoms: `${marker} katup lambat`, root_cause: marker, action: marker, verified: true, verified_by: 'supervisor', verified_at: new Date(), demo_session_id } });
}
let a: Awaited<ReturnType<typeof demo>>, b: Awaited<ReturnType<typeof demo>>;

beforeAll(async () => {
  Object.assign(CONFIG, { SIM_ENABLED: false, AUTO_AGENT: false, SIM_ON_READ: false, GEMINI_API_KEY: '' });
  process.env.AUTH_ENABLED = 'false';
  app = (await Test.createTestingModule({ imports: [AppModule] }).compile()).createNestApplication();
  app.setGlobalPrefix('api');
  configureHttpSecurity(app);
  await app.init();
  db = app.get(DbService);
  await db.client.maintenanceCase.create({ data: { id: OPERATIONAL, pump_id: 'Pump-03', component_id: 'Pump-03:valve', status: 'selesai', fault: 'valve', summary: SECRET, trace: [], state: { complaint: SECRET, multi_agent_trace: [{ note: SECRET }] }, created_at: now() } });
  await db.client.workOrder.create({ data: { id: ORDER, case_id: OPERATIONAL, pump_id: 'Pump-03', title: SECRET, status: 'selesai', created_at: now() } });
  await history('H-ISO-OPS', null, SECRET);
  a = await demo('zirkonsesia');
  b = await demo(OTHER);
});
afterEach(() => login(false));
afterAll(async () => {
  const notes = ['H-ISO-OPS', 'H-zirkonsesia', `H-${OTHER}`];
  await db.client.caseHistory.deleteMany({ where: { id: { in: notes } } });
  await db.client.auditEvent.deleteMany({ where: { entity_id: { in: notes } } });
  await db.client.workOrder.deleteMany({ where: { id: ORDER } });
  await db.client.maintenanceCase.deleteMany({ where: { id: OPERATIONAL } });
  Object.assign(CONFIG, saved);
  if (auth === undefined) delete process.env.AUTH_ENABLED; else process.env.AUTH_ENABLED = auth;
  await app?.close();
});

describe.each([true, false])('halaman kasus, login aktif: %s', (enabled) => {
  beforeEach(() => login(enabled));

  it.each(VIEWS)('sesi demo hanya membuka kasusnya sendiri: /cases/:id%s', async (view) => {
    const own = await a.client.get(`/api/cases/${a.id}${view}`).expect(200);
    expect(JSON.stringify(own.body)).not.toMatch(new RegExp(`${SECRET}|${OTHER}`));
    const missing = await a.client.get(`/api/cases/C-TIDAK-ADA${view}`).expect(404);
    for (const id of [b.id, OPERATIONAL]) {
      const { status, body } = await a.client.get(`/api/cases/${id}${view}`);
      // Jawabannya sama dengan kasus yang tidak ada, jadi keberadaan kasusnya pun tidak terbaca.
      expect({ status, detail: body.detail }).toEqual({ status: 404, detail: missing.body.detail });
    }
  });

  it.each(VIEWS)('tanpa sesi demo, kasus demo tidak terbuka: /cases/:id%s', async (view) => {
    await visitor().get(`/api/cases/${a.id}${view}`).expect(enabled ? 401 : 404);
  });
});

it.each(VIEWS)('data operasional tetap terbuka untuk penggunanya, tanpa riwayat demo: /cases/:id%s', async (view) => {
  const { body } = await visitor().get(`/api/cases/${OPERATIONAL}${view}`).expect(200);
  expect(JSON.stringify(body)).not.toMatch(/zirkonsesi/);
});

it('catatan perbaikan milik sesi itu sendiri tetap ditemukan', async () => {
  const { body } = await a.client.get(`/api/cases/${a.id}/cbr`).expect(200);
  expect(body.matches.map((match: { case_id: string }) => match.case_id)).toEqual(['H-zirkonsesia']);
});

it('sesi demo berperan supervisor tidak membaca penugasan work order operasional', async () => {
  login(true);
  await post(a.client, '/demo/sessions/role', { role: 'supervisor' }).expect(201);
  await a.client.get(`/api/work-orders/${ORDER}/assignment`).expect(404);
});
