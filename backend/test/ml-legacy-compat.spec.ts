import 'reflect-metadata';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { CONFIG } from '../src/config';
import { DbService } from '../src/db/db.service';
import { configureHttpSecurity } from '../src/security/http-security';
import { ToolsService } from '../src/tools/tools.service';

/** Web dan layanan ML di-deploy terpisah, jadi backend baru harus tetap mendiagnosis dengan layanan ML lama. Server tiruan lokal. */
type Version = 'tanpa /explain' | '/explain kontrak lama' | 'baru';
const saved = { SIM_ENABLED: CONFIG.SIM_ENABLED, AUTO_AGENT: CONFIG.AUTO_AGENT, SIM_ON_READ: CONFIG.SIM_ON_READ, GEMINI_API_KEY: CONFIG.GEMINI_API_KEY, ML_URL: CONFIG.ML_URL };
const comp = (p: number) => ({ level: p > 0.5 ? 73 : 100, severity: p > 0.5 ? 1 : 0, confidence: Math.max(p, 1 - p), probs: { '73': p, '100': 1 - p }, p_degraded: p });
const PREDICTION = { anomaly: { score: -0.6, threshold: -0.5, is_anomaly: true }, out_of_range: [], source: 'uci_real', components: { cooler: comp(0), valve: comp(1), pump: comp(0), accumulator: comp(0) } };
const IDENTITY = { model_version: 'uci_real@1', model_fingerprint: 'a'.repeat(64), background_fingerprint: 'b'.repeat(64), explainer_version: 'shap-uji' };
/** Bentuk jawaban sebelum target p_degraded: menjelaskan kelas prediksi, tanpa sidik jari. */
const OLD_EXPLANATION = { schema_version: '1.0', method: 'local_shap_attribution', availability: 'available', classifiers: { valve: { availability: 'available', predicted_class: 73, base_value: 0.2, model_output: 1, top_contributions: [{ feature_name: 'PS2_std', contribution: 0.8 }] } } };
let version: Version, calls: string[] = [], server: Server, app: INestApplication, db: DbService;
type Client = ReturnType<typeof request.agent>;
const post = (client: Client, path: string, body: object = {}) => client.post(`/api${path}`).set('x-mm-client', 'web').send(body);

beforeAll(async () => {
  server = createServer((req, res) => {
    calls.push(req.url!);
    const send = (status: number, body: object) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(body)); };
    req.resume().on('end', () => {
      if (req.url === '/predict') return send(200, version === 'baru' ? { ...PREDICTION, ...IDENTITY } : PREDICTION);
      if (req.url === '/explain' && version === '/explain kontrak lama') return send(200, { ...PREDICTION, explanations: { schema_version: '1.0', local_shap_attribution: OLD_EXPLANATION } });
      return send(404, { detail: 'Not Found' });
    });
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  Object.assign(CONFIG, { SIM_ENABLED: false, AUTO_AGENT: false, SIM_ON_READ: false, GEMINI_API_KEY: '', ML_URL: `http://127.0.0.1:${(server.address() as AddressInfo).port}` });
  app = (await Test.createTestingModule({ imports: [AppModule] }).compile()).createNestApplication();
  app.setGlobalPrefix('api');
  configureHttpSecurity(app);
  await app.init();
  db = app.get(DbService);
});
beforeEach(() => { calls = []; (app.get(ToolsService) as any).cache.clear(); });
afterAll(async () => { Object.assign(CONFIG, saved); await app?.close(); await new Promise((done) => server.close(done)); });

async function diagnose() {
  const client = request.agent(app.getHttpServer());
  await post(client, '/demo/sessions', { scenario: 'normal_procurement' }).expect(201);
  const kase = (await post(client, '/diagnose', { pump_id: 'Pump-03', complaint: '', use_llm: false, danger_now: 'tidak_ada' }).expect(201)).body;
  expect(kase).toMatchObject({ fault: 'valve', status: 'menunggu_persetujuan' });
  return { client, id: kase.id as string };
}
async function approve(client: Client, id: string) {
  await post(client, '/demo/sessions/role', { role: 'supervisor' }).expect(201);
  const { approval } = (await client.get(`/api/cases/${id}`).expect(200)).body;
  expect((await post(client, `/cases/${id}/approve`, { version: approval.version, danger_now: 'tidak_ada' }).expect(201)).body.status).toBe('disetujui_dijalankan');
}
const explanation = async (client: Client, id: string) => (await client.get(`/api/cases/${id}/explanation`).expect(200)).body;

it.each<Version>(['tanpa /explain', '/explain kontrak lama'])('layanan ML lama (%s): diagnosis, laporan, dan persetujuan berjalan; alasannya jujur tidak tersedia', async (old) => {
  version = old;
  const { client, id } = await diagnose();
  const state = (await db.client.maintenanceCase.findUniqueOrThrow({ where: { id } })).state as any;
  expect(state.assessments[0]).toMatchObject({ status: 'complete', provenance: null });
  expect(await explanation(client, id)).toMatchObject({ availability: 'unavailable', reason: 'unverifiable', components: [] });
  await client.get(`/api/cases/${id}/report`).expect(200);
  await approve(client, id);
  expect(calls).toContain('/predict');
  expect(calls).not.toContain('/explain');

  // Layanan ML yang diperbarui belakangan tidak membuat kasus lama ini seolah bisa dijelaskan.
  version = 'baru';
  expect(await explanation(client, id)).toMatchObject({ reason: 'unverifiable', components: [] });
});

it.each<[Version, string]>([['tanpa /explain', 'service_unavailable'], ['/explain kontrak lama', 'model_changed']])('layanan ML dikembalikan ke versi lama (%s): kasus baru tidak dijelaskan dengan jawaban lama, persetujuan berjalan', async (old, reason) => {
  version = 'baru';
  const { client, id } = await diagnose();
  version = old;
  expect(await explanation(client, id)).toMatchObject({ availability: 'unavailable', reason, components: [] });
  await approve(client, id);
});
