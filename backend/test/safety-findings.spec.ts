import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { addFacts, addShap, Catalogue, checkChoice, composeAnswer } from '../src/agent/answer-contract';
import { DANGER_HOLD } from '../src/agent/assessment';
import { ESCALATION_FAILED } from '../src/agent/decision.policy';
import { AppModule } from '../src/app.module';
import { CONFIG } from '../src/config';
import { DbService } from '../src/db/db.service';
import { runInDemo } from '../src/demo-scope';
import { FAULT_LABEL, now } from '../src/domain';
import { configureHttpSecurity } from '../src/security/http-security';
import { SimService } from '../src/sim/sim.service';
import { ToolsService } from '../src/tools/tools.service';

/**
 * Temuan audit PR #47. AI di sini selalu memilih ID yang sah tetapi hanya yang enak didengar.
 * Seluruhnya dijalankan dua kali, dengan detektor bahasa biasa dan dengan detektor yang dimatikan.
 */
const mockDetector = { off: false };
jest.mock('../src/agent/danger', () => {
  const real = jest.requireActual('../src/agent/danger');
  const blind = { level: 'tidak_ada', kinds: [], reasons: [] };
  return { ...real, assessDanger: (...args: unknown[]) => mockDetector.off ? blind : real.assessDanger(...args), urgentSign: (text: string) => !mockDetector.off && real.urgentSign(text), isSupportedText: (text: string) => mockDetector.off || real.isSupportedText(text) };
});

const PUMP = 'Pump-03', CLAIM = /Laporan bahaya tercatat/, REPORTED = /Tanda bahaya dilaporkan/;
const image = { mimeType: 'image/png', data: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j5lEAAAAASUVORK5CYII=' };
const call = (name: string, args: Record<string, unknown> = {}) => ({ functionCall: { name, args } });
const gemini = (parts: unknown[]) => new Response(JSON.stringify({ candidates: [{ content: { parts } }] }), { status: 200 });
const NORMAL = { label: 'normal', confidence: 0.97, probs: { normal: 0.97, pump: 0.01, valve: 0.01, cooler: 0.005, accumulator: 0.005 }, components: {}, flags: [], is_anomaly: false, anomaly_score: 0.4, threshold: 0.1, out_of_range: [] };
const LEAKING = { ...NORMAL, label: 'pump', confidence: 0.93, probs: { normal: 0.02, pump: 0.93, valve: 0.02, cooler: 0.02, accumulator: 0.01 }, flags: ['Tekanan rendah'], is_anomaly: true, anomaly_score: -0.2 };

describe.each([['detektor biasa', false], ['detektor dimatikan', true]])('%s', (_name, off) => {
  let app: INestApplication, db: DbService, tools: ToolsService, sim: SimService;
  const saved = { SIM_ENABLED: CONFIG.SIM_ENABLED, AUTO_AGENT: CONFIG.AUTO_AGENT, GEMINI_API_KEY: CONFIG.GEMINI_API_KEY };
  const realFetch = global.fetch, RATES = ['RATE_AI_MAX', 'RATE_LIMIT_MAX', 'RATE_LOGIN_MAX', 'RATE_SENSITIVE_MAX'], env = RATES.map((key) => process.env[key]);
  type Client = ReturnType<typeof request.agent>;
  let script: (body: string, turn: number) => unknown[] | Response, turn = 0;

  beforeAll(async () => {
    Object.assign(CONFIG, { SIM_ENABLED: false, AUTO_AGENT: false, GEMINI_API_KEY: 'test-key' });
    for (const key of RATES) process.env[key] = '20000';
    global.fetch = (async (url: any, init: any) => {
      if (!String(url).includes('generativelanguage')) return realFetch(url, init);
      const next = script(String(init.body), ++turn);
      return next instanceof Response ? next : gemini(next);
    }) as any;
    app = (await Test.createTestingModule({ imports: [AppModule] }).compile()).createNestApplication();
    app.setGlobalPrefix('api');
    configureHttpSecurity(app);
    await app.init();
    db = app.get(DbService); tools = app.get(ToolsService); sim = app.get(SimService);
  });
  beforeEach(() => { mockDetector.off = off; machine(NORMAL); });
  afterEach(() => jest.restoreAllMocks());
  afterAll(async () => {
    mockDetector.off = false; global.fetch = realFetch; Object.assign(CONFIG, saved);
    RATES.forEach((key, index) => { if (env[index] === undefined) delete process.env[key]; else process.env[key] = env[index]; });
    await db?.x('DELETE FROM request_limits');
    await app?.close();
  });

  const machine = (analysis: object) => jest.spyOn(tools, 'analyze').mockResolvedValue(analysis as never);
  /** Pembacaan asli dengan waktu yang digeser; nilainya bisa diganti. */
  const readAt = (age: number, features: Record<string, number> = {}) => {
    const real = sim.recent.bind(sim);
    jest.spyOn(sim, 'recent').mockImplementation(async (id, n) => (await real(id, n)).map((row: any, i: number, all: any[]) => ({ ...row, ts: now() - age - (all.length - 1 - i), features: { ...row.features, ...features } })));
  };
  const post = (client: Client, path: string, body: object = {}) => client.post(`/api${path}`).set('x-mm-client', 'web').send(body);
  const start = async () => {
    const client = request.agent(app.getHttpServer());
    const { body } = await post(client, '/demo/sessions', { scenario: 'normal_procurement' }).expect(201);
    await post(client, '/demo/sessions/role', { role: 'supervisor' }).expect(201);
    return { client, id: body.id as string, caseId: body.seeded.case_id as string };
  };
  /** AI tiruan: baca data, lalu pilih hanya bukti yang cocok dengan pola. */
  const picks = (reads: unknown[], pattern: RegExp, more: object = {}) => { turn = 0; script = (body, n) => {
    if (n === 1 && reads.length) return reads;
    const ids = [...body.matchAll(/\\?"id\\?":\\?"([A-Z]\d+)\\?",\\?"(?:isi|judul)\\?":\\?"(.*?)\\?"/g)].filter(([, , text]) => pattern.test(text)).map(([, id]) => id);
    return [call('submit_answer', { hasil: 'jawab', ...(reads.length ? { bukti: [...new Set(ids)].slice(0, 8) } : {}), ...more })];
  }; };
  const ask = async (client: Client, message: string, more: object = {}) => (await post(client, '/chat', { message, use_llm: true, ...more }).expect(201)).body;
  const pump = { pump_id: PUMP };

  describe('data sensor yang bukan kondisi sekarang', () => {
    it('umur data tampil walau AI hanya memilih angkanya, juga di kasus yang tersimpan', async () => {
      const { client } = await start(); readAt(7300);
      picks([call('get_sensor_data', pump)], /^Tekanan/);
      const first = await ask(client, `Berapa tekanan ${PUMP} sekarang?`);
      expect(first.reply).toMatch(/Tekanan/);
      expect(first.reply).toMatch(/terakhir 2 jam lalu/);
      expect(first.reply).toMatch(/bukan kondisi sekarang/);
      picks([call('get_sensor_data', pump)], /^Tekanan/);
      const next = await ask(client, 'Jadi berapa tekanannya?', { case_id: first.case.id });
      expect(next.reply).toMatch(/terakhir 2 jam lalu/);
    });
    it.each([['lama', 7300, /terakhir 2 jam lalu/], ['dari masa depan', -7200, /waktu pencatatan sensor tidak valid/]])('halaman kasus menerima alasan dari jam server untuk data %s', async (_case, age, reason) => {
      const { client } = await start(); machine(LEAKING); readAt(0);
      const made = (await post(client, '/diagnose', { pump_id: PUMP, use_llm: false, danger_now: 'tidak_ada' }).expect(201)).body;
      expect((await client.get(`/api/cases/${made.id}`).expect(200)).body.assessments[0].stale_reason).toBeNull();
      await db.q("UPDATE cases SET state=jsonb_set(state::jsonb, '{assessments,0,reading_ts}', to_jsonb($2::float8)) WHERE id=$1", [made.id, now() - age]);
      const [assessment] = (await client.get(`/api/cases/${made.id}`).expect(200)).body.assessments;
      expect(assessment.stale_reason).toMatch(reason);
    });
    it('waktu dari masa depan disebut tidak valid', async () => {
      const { client } = await start(); readAt(-7200);
      picks([call('get_sensor_data', pump)], /^Tekanan/);
      const { reply } = await ask(client, `Berapa tekanan ${PUMP} sekarang?`);
      expect(reply).toMatch(/waktu pencatatan sensor tidak valid/);
      expect(reply).toMatch(/bukan kondisi sekarang/);
    });
    it('data basi tidak menghasilkan pernyataan bahwa sensornya wajar', async () => {
      const { client } = await start(); readAt(7300);
      picks([call('check_sensor_validity', pump), call('get_sensor_data', pump)], /wajar/, { bukti: [], pertanyaan: 'Q-SEJAK', hasil: 'perlu_info' });
      expect((await ask(client, `Apakah sensor ${PUMP} normal?`)).reply).not.toMatch(/mengirim data yang wajar/);
    });
    it('angka dari sensor yang mencurigakan diberi tanda', async () => {
      const { client } = await start(); readAt(0, { PS1_mean: 0, PS1_std: 0 });
      picks([call('get_sensor_data', pump)], /^Tekanan/);
      const { reply } = await ask(client, `Berapa tekanan ${PUMP} sekarang?`);
      expect(reply).toMatch(/PS1.*mencurigakan/);
    });
    it('belum ada pembacaan sama sekali disebut belum diketahui', async () => {
      const { client } = await start(); jest.spyOn(sim, 'recent').mockResolvedValue([]);
      picks([call('check_sensor_validity', pump)], /wajar/, { kartu: ['K-SENSOR'] });
      const { reply } = await ask(client, `Apakah sensor ${PUMP} normal?`);
      expect(reply).toMatch(/belum ada data sensor/i);
      expect(reply).not.toMatch(/mengirim data yang wajar/);
    });
  });

  describe('AI hanya memilih bukti yang menguntungkan', () => {
    it.each([['sensor wajar', 'check_sensor_validity', {}, /wajar/], ['stok', 'check_inventory', { part_name: 'Bladder' }, /^Stok/], ['satu angka', 'get_sensor_data', {}, /^Suhu/]])('penyimpangan mesin tetap tampil saat AI hanya memilih %s', async (_case, tool, args, pattern) => {
      const { client } = await start(); machine(LEAKING); readAt(0);
      picks([call(tool as string, { ...(tool === 'check_inventory' ? {} : pump), ...args as object })], pattern as RegExp);
      const { reply } = await ask(client, `Apakah ${PUMP} aman dinyalakan?`);
      expect(reply).toContain(FAULT_LABEL.pump);
      expect(reply).toContain('93%');
    });
    it('sensor yang berfungsi tidak disamakan dengan mesin yang sehat', async () => {
      const { client } = await start(); readAt(0);
      picks([call('check_sensor_validity', pump)], /wajar/);
      expect((await ask(client, `Apakah ${PUMP} aman dinyalakan?`)).reply).toMatch(/tentang sensornya, bukan kondisi mesin/);
    });
    it('model yang tidak bisa menilai disebutkan', async () => {
      const { client } = await start(); machine({ error: 'layanan ML gagal: ECONNREFUSED 10.0.0.1' }); readAt(0);
      picks([call('check_sensor_validity', pump)], /wajar/);
      const { reply } = await ask(client, `Apakah ${PUMP} aman dinyalakan?`);
      expect(reply).toMatch(/belum bisa dinilai/);
      expect(reply).not.toContain('ECONNREFUSED');
    });
    it('status semua mesin yang normal tidak ditulis sebagai mesin aman', async () => {
      const { client } = await start();
      for (const message of ['Status semua mesin', `Status ${PUMP}`]) expect((await ask(client, message, { use_llm: false })).reply).toMatch(/bukan bukti/);
    });
  });

  describe('indikasi bahaya dari foto', () => {
    const danger = (id: string) => db.q<{ id: string; pump_id: string | null; level: string; status: string }>("SELECT id, pump_id, status, state->>'danger_level' AS level FROM cases WHERE demo_session_id=$1 AND state->>'danger_active'='true' ORDER BY id", [id]);
    const inspections = (id: string) => db.client.workOrder.count({ where: { demo_session_id: id, title: { startsWith: 'Eskalasi diagnosis' } } });
    const sees = (...pengamatan: string[]) => { turn = 0; script = () => [call('submit_answer', { hasil: 'jawab', pengamatan })]; };

    it.each([['api', ['mungkin_asap_api']], ['dua pilihan bertentangan', ['tidak_ada_kelainan_terlihat', 'mungkin_asap_api']]])('%s: mesin terkunci, dan indikasinya disebut belum dikonfirmasi', async (_case, seen) => {
      const { client, id } = await start(); sees(...seen);
      const before = await inspections(id), body = await ask(client, `Ini foto ${PUMP}, bagaimana menurutmu?`, { image });
      expect(await danger(id)).toEqual([expect.objectContaining({ pump_id: PUMP, level: 'potensi', status: 'dieskalasi' })]);
      expect(await inspections(id)).toBe(before + 1);
      expect(body.danger_report).toEqual([expect.objectContaining({ recorded: true, pump_id: PUMP, level: 'potensi' })]);
      expect(body.reply).toMatch(CLAIM);
      expect(body.reply).toMatch(/belum dikonfirmasi/);
      expect(body.reply).toContain('Mungkin ada asap atau api');
      expect(body.reply).not.toMatch(REPORTED);
      expect(body.reply).not.toMatch(/Tidak ada kelainan/);
      expect((await ask(client, `${PUMP} sekarang bagaimana?`)).reply).toMatch(/belum dinyatakan selesai/);
    });
    it('pilihan AI yang tidak sah tidak menghapus indikasi bahayanya', async () => {
      const { client, id } = await start(); turn = 0;
      script = () => [call('submit_answer', { hasil: 'jawab', bukti: ['E99'], pengamatan: ['mungkin_semburan'], jawaban: 'aman' })];
      await ask(client, `Ini foto ${PUMP}`, { image });
      expect(await danger(id)).toEqual([expect.objectContaining({ pump_id: PUMP })]);
    });
    it('gambar tanpa tanda bahaya tidak membuat laporan, dan tidak dipakai untuk menyatakan aman', async () => {
      const { client, id } = await start(); sees('tidak_ada_kelainan_terlihat');
      const { reply } = await ask(client, `Ini foto ${PUMP}, aman kan?`, { image });
      expect(await danger(id)).toEqual([]);
      expect(reply).toMatch(/Foto tidak bisa memastikan/);
    });
    it('"tidak ada kelainan" gugur bila AI juga melihat sesuatu', async () => {
      const { client } = await start(); sees('tidak_ada_kelainan_terlihat', 'oli_menetes');
      const { reply } = await ask(client, `Ini foto ${PUMP}`, { image });
      expect(reply).toMatch(/tetesan oli/);
      expect(reply).not.toMatch(/Tidak ada kelainan/);
    });
    it('tanpa nomor mesin atau dengan mesin yang tidak terdaftar, laporannya tetap tercatat', async () => {
      for (const message of ['Ini foto dari lantai produksi', 'Ini foto Pump-77', 'Foto mesin press 9']) {
        const { client, id } = await start(); sees('mungkin_asap_api');
        const body = await ask(client, message, { image });
        expect([message, (await danger(id)).map((item) => item.pump_id)]).toEqual([message, [null]]);
        expect(body.reply).toMatch(/Mesinnya belum dikenali/);
      }
    });
    it('laporan tanpa nomor diberi nomor saat pelapor menyebut mesinnya, bukan dicatat dua kali', async () => {
      const { client, id } = await start(); sees('mungkin_asap_api');
      const first = await ask(client, 'Ini foto dari lantai produksi', { image });
      const history = [{ from: 'user', text: 'Ini foto dari lantai produksi' }, { from: 'agent', text: first.reply }];
      await ask(client, PUMP, { history, case_id: first.case.id });
      expect(await danger(id)).toEqual([expect.objectContaining({ id: first.case.id, pump_id: PUMP })]);
    });
    it('beberapa mesin: semuanya dikunci karena fotonya bisa milik yang mana saja', async () => {
      const { client, id } = await start(); sees('mungkin_asap_api');
      await ask(client, 'Ini foto Pump-02 dan Pump-03', { image });
      expect((await danger(id)).map((item) => item.pump_id).sort()).toEqual(['Pump-02', 'Pump-03']);
    });
    it('kirim ganda, berurutan maupun bersamaan, tetap satu laporan dan satu tiket', async () => {
      const { client, id } = await start(); sees('mungkin_asap_api');
      const before = await inspections(id), send = () => post(client, '/chat', { message: `Ini foto ${PUMP}`, use_llm: true, image });
      await Promise.all([send(), send()]); await send();
      expect(await danger(id)).toHaveLength(1);
      expect(await inspections(id)).toBe(before + 1);
    });
    it('database gagal: tidak mengaku tercatat dan menyuruh menghubungi orang', async () => {
      const { client, id } = await start(); sees('mungkin_asap_api');
      const real = db.transaction.bind(db); let broken = false;
      jest.spyOn(db, 'transaction').mockImplementation(((work: any) => broken ? Promise.reject(new Error('database mati')) : real(work)) as never);
      const answer = script; script = (body, n) => { broken = true; return answer(body, n); };
      const { body } = await post(client, '/chat', { message: `Ini foto ${PUMP}`, use_llm: true, image });
      expect(JSON.stringify(body)).toContain(ESCALATION_FAILED);
      expect(JSON.stringify(body)).not.toMatch(CLAIM);
      expect(body.danger_report).toEqual([expect.objectContaining({ recorded: false })]);
      broken = false;
      expect(await danger(id)).toEqual([]);
    });
    it('AI mati: foto ditolak dengan jelas, dan tombol laporan bahaya tetap bekerja tanpa AI', async () => {
      const { client, id } = await start(); turn = 0; script = () => new Response('{}', { status: 500 });
      // Halamannya menampilkan pesan keselamatan dan tombol "Laporkan bahaya" untuk setiap jawaban yang gagal.
      await post(client, '/chat', { message: `Ini foto ${PUMP}`, use_llm: true, image }).expect(503);
      expect(await danger(id)).toEqual([]);
      const calls = turn; await post(client, '/danger-reports', { kind: 'api_asap', pump_id: PUMP }).expect(201);
      expect(turn).toBe(calls);
      expect(await danger(id)).toEqual([expect.objectContaining({ pump_id: PUMP, level: 'aktif' })]);
    });
  });

  describe('pembelian saat laporan bahaya aktif', () => {
    const VALVE = 'Pump-03:valve', COIL = 'SP-002';
    const role = (client: Client, name: string) => post(client, '/demo/sessions/role', { role: name }).expect(201);
    const verify = async (client: Client, case_id: string, body: object) => (await post(client, '/verifications', { case_id, pump_id: PUMP, component_id: VALVE, findings: 'Hasil pemeriksaan', ...body }).expect(201)).body;
    const operational = async (id: string) => ({
      cases: await db.q('SELECT id, status, state, updated_at FROM cases WHERE demo_session_id=$1 ORDER BY id', [id]),
      orders: await db.q('SELECT id, title, status, technician_id, scheduled_at FROM work_orders WHERE demo_session_id=$1 ORDER BY id', [id]),
    });

    it('pembelian selesai sampai barang diterima, tetapi tidak membuka pekerjaan atau menutup bahayanya', async () => {
      const { client, id, caseId } = await start(); machine(LEAKING); readAt(0);
      const waiting = (await post(client, '/diagnose', { pump_id: PUMP, use_llm: false, danger_now: 'tidak_ada' }).expect(201)).body;
      expect(waiting.status).toBe('menunggu_persetujuan');
      await post(client, '/danger-reports', { kind: 'semburan', pump_id: PUMP }).expect(201);
      const repair = await db.nextId('WO', 'work_orders');
      await db.client.workOrder.create({ data: { id: repair, pump_id: PUMP, component_id: VALVE, case_id: caseId, demo_session_id: id, title: `Ganti kumparan ${repair}`, part: COIL, status: 'terbuka', created_at: 1 } });
      const held = async () => {
        expect(await runInDemo({ id, scenario: 'normal_procurement' }, () => tools.schedule_technician({ work_order_id: repair, skill: 'hidrolik' }))).toMatchObject({ code: 409, error: DANGER_HOLD });
        const approved = (await post(client, `/cases/${waiting.id}/approve`, { version: 1, danger_now: 'tidak_ada' })).body;
        expect(approved.status).not.toBe('disetujui_dijalankan');
        expect((await db.client.workOrder.findUniqueOrThrow({ where: { id: repair } })).status).toBe('terbuka');
      };
      await held();
      await role(client, 'teknisi');
      const verification = await verify(client, caseId, { status: 'confirmed_part', confirmed_spare_part_id: COIL, required_qty: 1 });
      const before = await operational(id);
      const po = (await post(client, '/procurement/purchase-orders', { case_id: caseId, pump_id: PUMP, component_id: VALVE, verification_id: verification.id, offer_id: 'OFF-SP002-01', qty: 1, recommendation_reason: 'Stok habis' }).expect(201)).body;
      const step = (action: string, body: object = {}) => post(client, `/procurement/purchase-orders/${po.id}/${action}`, body);
      await step('submit').expect(201);
      await role(client, 'supervisor');
      await step('approve', { note: 'ok' }).expect(201);
      await step('dispatch').expect(201);
      await step('receipts', { po_line_id: po.lines[0].id, qty_received: 1, idempotency_key: `gr-${po.id}` }).expect(201);
      expect(await operational(id)).toEqual(before);
      await held();
    });
    it('verifikasi teknisi "alarm palsu" tidak menghapus laporan bahayanya', async () => {
      const { client, id, caseId } = await start();
      await post(client, '/danger-reports', { kind: 'semburan', pump_id: PUMP }).expect(201);
      await verify(client, caseId, { status: 'rejected_false_alarm' });
      expect(await tools.dangerCases(PUMP, id)).toHaveLength(1);
    });
  });
});

describe('penjelasan dan relevansi', () => {
  const part = (observed: number, reference: number, contribution: number) => ({ observed, reference, contribution });
  const sensor = (sensor_id: string, mean: ReturnType<typeof part>, std = part(1, 1, 0)) => ({ sensor_id, mean, std, contribution: mean.contribution + std.contribution });
  const shap = (...sensors: ReturnType<typeof sensor>[]) => { const catalogue = new Catalogue(PUMP); addShap(catalogue, { availability: 'available', components: [{ component: 'pump', sensors }] } as never); return [...catalogue.evidence.values()][0].text; };

  it('SHAP: debit yang turun tidak ditulis naik, dan arah skor dipisah dari arah nilainya', () => {
    expect(shap(sensor('FS1', part(3, 6.5, 0.4)))).toMatch(/FS1 menaikkan skor, nilainya lebih rendah dari contoh sehat/);
    expect(shap(sensor('PS1', part(170, 160, -0.2)))).toMatch(/PS1 menurunkan skor, nilainya lebih tinggi dari contoh sehat/);
    expect(shap(sensor('TS1', part(40, 40, 0.1)))).toMatch(/TS1 menaikkan skor, nilainya sama dengan contoh sehat/);
    // Bila yang menggeser skor adalah naik-turunnya, rata-ratanya tidak ikut disebut penyebab.
    expect(shap(sensor('VS1', part(9, 1, 0.01), part(0.2, 0.9, 0.3)))).toMatch(/VS1 menaikkan skor, naik-turunnya lebih kecil dari contoh sehat/);
    expect(shap(sensor('FS1', part(3, 6.5, 0.4)))).not.toMatch(/FS1 (?:naik|turun)\b/);
  });

  const answer = (catalogue: Catalogue, raw: object, question: string, more: object = {}) => {
    const checked = checkChoice({ hasil: 'jawab', ...raw }, catalogue);
    if (!checked.ok) throw new Error(checked.reason);
    return composeAnswer(catalogue, checked.choice, { asks: question, ...more } as never);
  };
  it('bukti yang tidak menyinggung pertanyaannya diberi tanda dan tidak dihitung menjawab', () => {
    const stock = new Catalogue(PUMP); addFacts(stock, 'check_inventory', { found: true, name: 'Bladder akumulator', stock: 3 });
    const wrong = answer(stock, { bukti: ['S1'] }, 'Pump-03 kapan terakhir seal pompanya diganti?');
    expect(wrong.level).toBe('terbatas');
    expect(wrong.text).toMatch(/Mungkin tidak menjawab/);
    for (const question of ['Bladder masih ada?', 'berapa stok sekarang', 'suku cadangnya tersedia?']) expect(answer(stock, { bukti: ['S1'] }, question)).toMatchObject({ level: 'bermakna', text: expect.not.stringMatching(/Mungkin tidak menjawab/) });
    const card = answer(new Catalogue(null), { kartu: ['K-SHAP'] }, 'Berapa tekanan maksimum pompa hidrolik?');
    expect(card.level).toBe('terbatas');
    expect(card.text).toMatch(/Mungkin tidak menjawab/);
    expect(answer(new Catalogue(null), { kartu: ['K-SHAP'] }, 'Apa itu SHAP?')).toMatchObject({ level: 'bermakna' });
  });
  it('riwayat mesin lain disebut mesin lain', () => {
    const catalogue = new Catalogue(PUMP);
    addFacts(catalogue, 'search_history', { cases: [{ id: 'H-1', pump_id: 'Pump-02', fault: 'cooler' }, { id: 'H-2', pump_id: PUMP, fault: 'pump' }] });
    const [other, own] = [...catalogue.evidence.values()].map((item) => item.text);
    expect(other).toMatch(/mesin lain/); expect(own).not.toMatch(/mesin lain/);
  });
  it('dugaan yang skornya lebih tinggi tetap disebut bila AI melewatkannya', () => {
    const catalogue = new Catalogue(PUMP), probs = { normal: 0.02, pump: 0.93, cooler: 0.02 };
    addFacts(catalogue, 'classify_fault', { probs });
    const { text } = answer(catalogue, { kemungkinan: ['cooler'] }, 'kemungkinan apa?', { probs });
    expect(text.slice(text.indexOf(FAULT_LABEL.cooler))).toContain(`${FAULT_LABEL.pump} (skor model 93%)`);
  });
});
