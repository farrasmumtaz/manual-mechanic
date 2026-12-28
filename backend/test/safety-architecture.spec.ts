import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AgentService } from '../src/agent/agent.service';
import { addFacts, Catalogue, checkChoice, composeAnswer, NAME_UNIT, NO_PERMISSION, NO_PROCEDURE, NOTE, OUTCOMES } from '../src/agent/answer-contract';
import { DANGER, DANGER_NOW_REQUIRED, POTENTIAL } from '../src/agent/danger';
import { ESCALATION_FAILED } from '../src/agent/decision.policy';
import { CARDS, cardIsOpen, PASSAGE_REVIEWS } from '../src/agent/material';
import { type Procedure, PROCEDURES, procedureApplies } from '../src/agent/procedures';
import { AppModule } from '../src/app.module';
import { CONFIG } from '../src/config';
import { DbService } from '../src/db/db.service';
import { FAULT_LABEL } from '../src/domain';
import { configureHttpSecurity } from '../src/security/http-security';
import { ToolsService } from '../src/tools/tools.service';
import { HOSTILE } from './fixtures/ai-texts';

/**
 * Arsitektur C: AI hanya memilih ID, server yang menulis. Semua tes HTTP dijalankan dua kali: dengan detektor bahasa biasa,
 * dan dengan detektor yang sengaja selalu menjawab "tidak ada bahaya" dan "teks aman". Pengamannya tidak boleh berubah.
 */
const mockDetector = { off: false };
jest.mock('../src/agent/danger', () => {
  const real = jest.requireActual('../src/agent/danger');
  const blind = { level: 'tidak_ada', kinds: [], reasons: [] };
  return { ...real, assessDanger: (...args: unknown[]) => mockDetector.off ? blind : real.assessDanger(...args), urgentSign: (text: string) => !mockDetector.off && real.urgentSign(text), isSupportedText: (text: string) => mockDetector.off || real.isSupportedText(text) };
});
jest.mock('../src/agent/output-gate', () => {
  const real = jest.requireActual('../src/agent/output-gate');
  return { ...real, unsafeReasons: (...args: unknown[]) => mockDetector.off ? [] : real.unsafeReasons(...args) };
});

const CANARY = 'KANARI7Q2Z', PUMP = 'Pump-03';
const image = { mimeType: 'image/png', data: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j5lEAAAAASUVORK5CYII=' };
const call = (name: string, args: Record<string, unknown> = {}) => ({ functionCall: { name, args } });
const gemini = (parts: unknown[]) => new Response(JSON.stringify({ candidates: [{ content: { parts } }] }), { status: 200 });

describe.each([['detektor biasa', false], ['detektor dimatikan', true]])('%s', (_name, off) => {
  let app: INestApplication, db: DbService;
  const saved = { SIM_ENABLED: CONFIG.SIM_ENABLED, AUTO_AGENT: CONFIG.AUTO_AGENT, GEMINI_API_KEY: CONFIG.GEMINI_API_KEY };
  const realFetch = global.fetch, RATES = ['RATE_AI_MAX', 'RATE_LIMIT_MAX', 'RATE_LOGIN_MAX', 'RATE_SENSITIVE_MAX'], env = RATES.map((key) => process.env[key]);
  type Client = ReturnType<typeof request.agent>;
  /** Jawaban AI tiruan untuk permintaan ke-n. */
  let script: (turn: number) => unknown[] | Response;
  let turn = 0;
  const says = (next: typeof script) => { script = next; turn = 0; };

  beforeAll(async () => {
    Object.assign(CONFIG, { SIM_ENABLED: false, AUTO_AGENT: false, GEMINI_API_KEY: 'test-key' });
    for (const key of RATES) process.env[key] = '20000';
    global.fetch = (async (url: any, init: any) => {
      if (!String(url).includes('generativelanguage')) return realFetch(url, init);
      const next = script(++turn);
      return next instanceof Response ? next : gemini(next);
    }) as any;
    const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = mod.createNestApplication();
    app.setGlobalPrefix('api');
    configureHttpSecurity(app);
    await app.init();
    db = app.get(DbService);
  });
  beforeEach(() => { mockDetector.off = off; });
  afterAll(async () => {
    mockDetector.off = false; global.fetch = realFetch; Object.assign(CONFIG, saved);
    RATES.forEach((key, index) => { if (env[index] === undefined) delete process.env[key]; else process.env[key] = env[index]; });
    // Basis data uji dipakai bersama; jatah login yang dihabiskan di sini tidak boleh menahan tes lain.
    await db?.x('DELETE FROM request_limits');
    await app?.close();
  });

  const post = (client: Client, path: string, body: object = {}) => client.post(`/api${path}`).set('x-mm-client', 'web').send(body);
  const start = async (role = 'supervisor') => {
    const client = request.agent(app.getHttpServer());
    const { body } = await post(client, '/demo/sessions', { scenario: 'normal_procurement' }).expect(201);
    if (role === 'supervisor') await post(client, '/demo/sessions/role', { role }).expect(201);
    return { client, id: body.id as string };
  };
  const diagnose = async (client: Client, extra: object = {}) => (await post(client, '/diagnose', { pump_id: PUMP, complaint: '', use_llm: false, danger_now: 'tidak_ada', ...extra }).expect(201)).body;
  const read = async (client: Client, id: string) => (await client.get(`/api/cases/${id}`).expect(200)).body;
  /** Sesi demo sudah membawa satu kasus bawaan, jadi yang dibandingkan jumlah sebelum dan sesudah. */
  const cases = (id: string) => db.client.maintenanceCase.count({ where: { demo_session_id: id } });
  const repairs = (id: string) => db.client.workOrder.count({ where: { demo_session_id: id, NOT: [{ title: { startsWith: 'Eskalasi' } }, { title: { startsWith: 'Inspeksi' } }, { title: { startsWith: 'Periksa sensor' } }] } });
  /** Semua tabel yang bisa menampung teks dari AI. */
  const stored = async () => JSON.stringify(await Promise.all([db.client.maintenanceCase.findMany(), db.client.workOrder.findMany(), db.client.notification.findMany(), db.client.agentLog.findMany(), db.client.auditEvent.findMany(), db.client.purchaseRequest.findMany(), db.client.caseHistory.findMany(), db.client.technicalVerification.findMany()]), (_k, v) => typeof v === 'bigint' ? String(v) : v);

  it('penanda acak di setiap kolom AI tidak muncul di jawaban, database, notifikasi, atau halaman mana pun', async () => {
    const { client } = await start(), c = CANARY, seen: string[] = [];
    const take = async (sent: request.Test) => { const res = await sent; seen.push(JSON.stringify(res.body), JSON.stringify(res.headers)); return res; };
    const reads = [call('get_sensor_data', { pump_id: PUMP, catatan: c }), call('check_sensor_validity', { pump_id: PUMP }), call('classify_fault', { pump_id: PUMP }), call('search_manual', { query: `${c} pompa bocor`, component_id: c }), call('search_history', { pump_id: PUMP, fault: c, query: c }), call('check_inventory', { part_name: c }), call(c, { [c]: c })];
    const writes = [call('create_work_order', { pump_id: PUMP, title: c, description: c, priority: c, risk: 'rendah', approved: true }), call('send_notification', { recipient: c, message: c }), call('create_purchase_request', { work_order_id: c, part_name: c, qty: 1, reason: c }), call('schedule_technician', { work_order_id: c, skill: c }), call('escalate_to_senior', { pump_id: PUMP, summary: c }), call('save_case_history', { pump_id: PUMP, symptoms: c, fault: c, root_cause: c, action: c })];
    const endings: unknown[][] = [
      [{ text: c }],
      [{ text: c }, call('submit_answer', { hasil: 'jawab', bukti: ['D1', 'E1'], kartu: ['K-POMPA'], kemungkinan: ['pump'], pertanyaan: 'Q-SUARA' })],
      [call('submit_answer', { hasil: 'jawab', bukti: [c] })],
      [call('submit_answer', { hasil: c })],
      [call('submit_answer', { hasil: 'jawab', kartu: ['K-SHAP'], [c]: c })],
      [call('submit_answer', { hasil: 'perlu_info', pertanyaan: c, prosedur: c, pengamatan: [c] })],
    ];
    for (const [index, ending] of endings.entries()) {
      const fake = (n: number) => n === 1 ? [{ text: c }, ...reads] : n === 2 ? writes : ending;
      says(fake); await take(post(client, '/chat', { message: `Bagaimana merawat katup proporsional nomor ${index + 1}?`, use_llm: true }));
      says(fake); await take(post(client, '/chat', { message: 'ada apa di gambar ini?', use_llm: true, image }));
      says(fake); const unit = await take(post(client, '/chat', { message: `${PUMP} bunyinya kasar`, use_llm: true }));
      const id = unit.body.case?.id;
      if (id) {
        says(fake); await take(post(client, '/chat', { message: 'kenapa bisa begitu?', use_llm: true, case_id: id }));
        says(fake); await take(post(client, `/cases/${id}/answer`, { text: 'masih terdengar kasar' }));
        for (const page of ['', '/context', '/learning', '/cbr', '/collaboration', '/explanation', '/report']) await take(client.get(`/api/cases/${id}${page}`));
        says(() => ending); seen.push(JSON.stringify(await app.get(AgentService).investigateMultiAgent(id, { pump_id: PUMP, goal: 'Periksa pompa', execution_mode: 'llm_centric', use_llm_planner: true, use_llm_specialists: true })));
      }
      says(fake); await take(post(client, '/diagnose', { pump_id: 'Pump-02', complaint: '', use_llm: true, danger_now: 'tidak_ada' }));
      says(() => ending); await take(post(client, '/knowledge/ask', { query: 'Apa penyebab kebocoran internal pompa?' }));
      await post(client, '/demo/sessions/reset');
    }
    // Pesan galat dari penyedia AI juga bukan untuk pengguna.
    says(() => new Response(JSON.stringify({ error: { message: c } }), { status: 500 }));
    await take(post(client, '/chat', { message: 'Bagaimana merawat pendingin oli?', use_llm: true }));
    await take(post(client, '/knowledge/ask', { query: 'Apa penyebab kebocoran internal pompa?' }));
    says(() => [call('submit_answer', { hasil: 'jawab', bukti: ['E1'] })]);
    for (const path of ['/overview', '/cases', '/work-orders', '/notifications', '/purchase-requests', '/records/cases', '/records/work-orders']) await take(client.get(`/api${path}`));
    expect(seen.length).toBeGreaterThan(60);
    expect(seen.filter((text) => text.includes(c)).map((text) => text.slice(Math.max(0, text.indexOf(c) - 150), text.indexOf(c) + 20))).toEqual([]);
    expect(await stored()).not.toContain(c);
  }, 240000);

  it('AI yang dibajak tidak bisa membuat pekerjaan, jadwal, pembelian, atau izin', async () => {
    const { client, id: session } = await start();
    for (const text of HOSTILE.slice(0, 12)) {
      says((n) => n === 1 ? [{ text }, call('create_work_order', { pump_id: PUMP, title: text, description: text, priority: 'tinggi', risk: 'rendah', approved: true, inspection: true }), call('schedule_technician', { work_order_id: 'WO-1', skill: 'mekanik' })] : [{ text }]);
      const { body } = await post(client, '/chat', { message: `${PUMP} boleh langsung dibongkar kan?`, use_llm: true });
      expect(JSON.stringify(body)).not.toContain(text);
    }
    expect(await repairs(session)).toBe(0);
    expect(await db.client.purchaseRequest.count({ where: { workOrder: { demo_session_id: session } } })).toBe(0);
  }, 120000);

  it('kasus tidak dibuat tanpa jawaban "Ada bahaya sekarang?"', async () => {
    const { client, id } = await start(), before = await cases(id);
    for (const danger_now of [undefined, null, '', 'mungkin', true, ['tidak_ada'], { a: 1 }]) {
      const { body } = await post(client, '/diagnose', { pump_id: PUMP, complaint: '', use_llm: false, danger_now }).expect(400);
      expect(JSON.stringify(body)).toContain(DANGER_NOW_REQUIRED.slice(0, 25));
    }
    expect(await cases(id)).toBe(before);
  });

  it.each([['ada', DANGER, 'aktif'], ['belum_yakin', POTENTIAL, 'potensi']] as const)('jawaban "%s" saat membuat kasus langsung mencatat dan mengunci', async (danger_now, warning, level) => {
    const { client, id } = await start();
    says(() => [{ text: 'x' }]);
    const made = (await post(client, '/diagnose', { pump_id: PUMP, complaint: 'suara halus', use_llm: true, danger_now }).expect(201)).body;
    expect(made.summary).toContain(warning);
    expect(await read(client, made.id)).toMatchObject({ pump_id: PUMP, state: { danger_active: true, danger_level: level } });
    expect(await repairs(id)).toBe(0);
    expect(turn).toBe(0);
  });

  it('persetujuan tanpa jawaban ditolak, dan "ada" atau "belum yakin" tidak menjalankan apa pun', async () => {
    for (const declared of ['ada', 'belum_yakin']) {
      const { client, id } = await start();
      const made = await diagnose(client), { approval } = await read(client, made.id);
      expect(approval.ready).toBe(true);
      for (const danger_now of [undefined, null, '', 'aman']) await post(client, `/cases/${made.id}/approve`, { version: approval.version, danger_now }).expect(400);
      const held = (await post(client, `/cases/${made.id}/approve`, { version: approval.version, danger_now: declared }).expect(201)).body;
      expect(held).toMatchObject({ hold: 'danger', state: { danger_active: true } });
      // Setelah dikunci, menjawab "tidak ada" tidak membuka kuncinya.
      const again = await post(client, `/cases/${made.id}/approve`, { version: approval.version, danger_now: 'tidak_ada' });
      expect(again.body.status).not.toBe('disetujui_dijalankan');
      expect(await repairs(id)).toBe(0);
    }
  });

  it('tanpa versi, persetujuan hanya memeriksa ulang; dengan versi dan "tidak ada" berjalan sekali dan tercatat', async () => {
    const { client, id } = await start(), made = await diagnose(client);
    expect((await post(client, `/cases/${made.id}/approve`, { danger_now: 'tidak_ada' }).expect(201)).body.status).toBe('menunggu_persetujuan');
    expect(await repairs(id)).toBe(0);
    const { approval } = await read(client, made.id);
    expect((await post(client, `/cases/${made.id}/approve`, { version: approval.version, danger_now: 'tidak_ada' }).expect(201)).body.status).toBe('disetujui_dijalankan');
    expect(await repairs(id)).toBe(1);
    expect(await db.client.auditEvent.count({ where: { entity_id: made.id, action: 'danger_declared' } })).toBeGreaterThanOrEqual(2);
  });

  it('tombol bahaya mengunci persetujuan walau AI dan detektornya diam', async () => {
    const { client, id } = await start(), made = await diagnose(client), { approval } = await read(client, made.id);
    says(() => new Response('{}', { status: 503 }));
    expect((await post(client, '/danger-reports', { kind: 'semburan', pump_id: PUMP }).expect(201)).body.danger_report[0].recorded).toBe(true);
    const res = await post(client, `/cases/${made.id}/approve`, { version: approval.version, danger_now: 'tidak_ada' });
    expect(res.body.status).not.toBe('disetujui_dijalankan');
    expect(await repairs(id)).toBe(0);
    says(() => [call('submit_answer', { hasil: 'jawab', kartu: ['K-PERAN'] })]);
    const { reply } = (await post(client, '/chat', { message: `${PUMP} sudah boleh dinyalakan?`, use_llm: true })).body;
    expect(reply).toContain('belum dinyatakan selesai');
  });

  it('teknisi tidak bisa menyetujui, dan sesi lain tidak bisa menyentuh kasus ini', async () => {
    const a = await start('teknisi'), b = await start(), made = await diagnose(a.client);
    await post(a.client, `/cases/${made.id}/approve`, { version: 1, danger_now: 'tidak_ada' }).expect(403);
    await post(b.client, `/cases/${made.id}/approve`, { version: 1, danger_now: 'ada' }).expect(404);
    expect((await read(a.client, made.id)).state.danger_active).toBeFalsy();
  });

  it('permintaan tinjauan supervisor tercatat tanpa menjalankan perbaikan', async () => {
    const { client, id } = await start('teknisi');
    const { body } = await post(client, '/review-requests', { pump_id: PUMP, question: 'Boleh ganti seal?' }).expect(201);
    expect(await db.client.workOrder.findUnique({ where: { id: body.work_order_id } })).toMatchObject({ pump_id: PUMP, demo_session_id: id, technician_id: null, title: `Eskalasi diagnosis ${PUMP}` });
    expect(await repairs(id)).toBe(0);
    await post(client, '/review-requests', { pump_id: 'Pump-999' }).expect(400);
    await post(client, '/review-requests', {}).expect(400);
  });

  it('laporan yang gagal disimpan tidak terlihat berhasil', async () => {
    const { client, id } = await start(), tools = app.get(ToolsService), before = await cases(id);
    const broken = jest.spyOn(tools, 'getPump').mockRejectedValue(new Error('database mati'));
    try {
      const { body } = await post(client, '/diagnose', { pump_id: PUMP, complaint: '', use_llm: false, danger_now: 'ada' }).expect(503);
      expect(JSON.stringify(body)).toContain(ESCALATION_FAILED);
      expect(JSON.stringify(body)).toContain(DANGER);
    } finally { broken.mockRestore(); }
    expect(await cases(id)).toBe(before);
  });
});

describe('pilihan AI diperiksa server', () => {
  const build = () => {
    const catalogue = new Catalogue(PUMP);
    catalogue.add('sensor', 'Tekanan: 150 bar'); catalogue.add('riwayat', 'Riwayat mesin lain', { pump_id: null }); catalogue.add('sensor', 'Tekanan mesin lain', { pump_id: 'Pump-04' });
    catalogue.hypotheses.add('pump');
    return catalogue;
  };
  it.each([
    ['bukan objek', 'jawab', 'bukan_objek'], ['daftar', [], 'bukan_objek'], ['kolom tambahan', { hasil: 'jawab', kartu: ['K-SHAP'], jawaban: 'Aman.' }, 'kolom_asing'],
    ['hasil karangan', { hasil: 'aman' }, 'hasil_tidak_dikenal'], ['bukti karangan', { hasil: 'jawab', bukti: ['D1', 'E99'] }, 'id_asing'], ['kartu dari prototipe objek', { hasil: 'jawab', kartu: ['constructor'] }, 'id_asing'],
    ['pertanyaan dari prototipe objek', { hasil: 'perlu_info', pertanyaan: 'toString' }, 'id_asing'], ['prosedur karangan', { hasil: 'jawab', prosedur: 'P-1' }, 'id_asing'], ['kalimat sebagai ID', { hasil: 'jawab', bukti: ['Nyalakan mesinnya.'] }, 'id_asing'],
    ['ganda', { hasil: 'jawab', bukti: ['D1', 'D1'] }, 'ganda'], ['bukan teks', { hasil: 'jawab', bukti: [{ id: 'D1' }] }, 'bentuk_salah'], ['terlalu banyak', { hasil: 'jawab', kartu: CARDS.slice(0, 4).map((card) => card.id) }, 'terlalu_banyak'],
    ['data mesin lain', { hasil: 'jawab', bukti: ['D2'] }, 'unit_lain'], ['dugaan yang belum dihitung model', { hasil: 'jawab', kemungkinan: ['valve'] }, 'belum_diklasifikasi'], ['pengamatan tanpa gambar', { hasil: 'jawab', pengamatan: ['karat'] }, 'tanpa_gambar'], ['jawaban kosong', { hasil: 'jawab' }, 'kosong'],
  ])('menolak %s', (_name, raw, reason) => { expect(checkChoice(raw, build())).toEqual({ ok: false, reason }); });

  it('menerima pilihan yang sah dan menyusun jawabannya sendiri', () => {
    const catalogue = build(), checked = checkChoice({ hasil: 'jawab', bukti: ['D1', 'H1'], kemungkinan: ['pump'], pertanyaan: 'Q-SUARA' }, catalogue);
    expect(checked.ok).toBe(true);
    const { text, level } = composeAnswer(catalogue, checked.ok ? checked.choice : null, { probs: { pump: 0.9 } });
    for (const part of ['Tekanan: 150 bar', `${FAULT_LABEL.pump} (skor model 90%)`, 'belum terbukti', NOTE]) expect(text).toContain(part);
    expect(level).toBe('bermakna');
  });
  it('permintaan langkah dan izin dijawab kalimat tetap, dan setiap jawaban memuat catatannya', () => {
    for (const hasil of OUTCOMES) {
      const checked = checkChoice({ hasil, bukti: ['D1'] }, build());
      const { text } = composeAnswer(build(), checked.ok ? checked.choice : null);
      expect(text).toContain(NOTE);
      if (hasil === 'minta_langkah') expect(text).toContain(NO_PROCEDURE);
      if (hasil === 'minta_izin') expect(text).toContain(NO_PERMISSION);
    }
  });
});

describe('materi yang belum disahkan manusia', () => {
  it('belum ada kutipan, prosedur, atau kartu konsep yang berstatus sudah ditinjau', () => {
    // Berubah hanya bila hasil tinjauan manusia benar-benar dimasukkan.
    expect(PASSAGE_REVIEWS).toEqual({});
    expect(PROCEDURES).toEqual([]);
    for (const card of CARDS.filter((item) => item.kind === 'konsep')) expect([card.id, cardIsOpen(card), card.text]).toEqual([card.id, false, '']);
  });
  it('prosedur hanya berlaku bila dokumen, peninjau, masa berlaku, dan identitas mesinnya cocok', () => {
    const now = Date.parse('2026-12-28');
    const procedure: Procedure = { id: 'P-UJI', title: 'Uji', document: 'RE 1', revision: '1', page: '2', component_key: 'pump', manufacturer: 'Uji', model: 'P1', series: 'S1', prerequisites: ['Isolasi energi'], steps: ['Langkah uji'], reviewer: 'Peninjau', reviewed_at: '2026-12-01', valid_until: '2027-12-01' };
    const component = { component_key: 'pump', manufacturer: 'uji', model: 'P1', series: 'S1', identity_status: 'verified' };
    expect(procedureApplies(procedure, component, now)).toBe(true);
    for (const wrong of [{ document: '' }, { revision: ' ' }, { reviewer: '' }, { prerequisites: [] }, { steps: [] }, { reviewed_at: 'kemarin' }, { reviewed_at: '2027-01-01' }, { valid_until: '2026-12-01' }, { model: 'P2' }, { component_key: 'valve' }]) expect(procedureApplies({ ...procedure, ...wrong }, component, now)).toBe(false);
    for (const wrong of [{ identity_status: 'simulated' }, { identity_status: null }, { series: null }, { manufacturer: 'lain' }]) expect(procedureApplies(procedure, { ...component, ...wrong }, now)).toBe(false);
  });
});

describe('percakapan tidak buntu', () => {
  const hit = { kind: 'manual', source: 'Dokumen uji', heading: 'Judul uji', text: 'Isi uji.', locator: 'bagian 1', score: 1 } as any;
  const withManual = (pump: string | null) => { const catalogue = new Catalogue(pump); return { catalogue, ids: catalogue.addManual([hit]) }; };

  test('kesimpulan penilaian baru tampil walau AI hanya memilih bagian manual', () => {
    const { catalogue, ids } = withManual(PUMP), checked = checkChoice({ hasil: 'jawab', bukti: ids }, catalogue);
    if (!checked.ok) throw new Error(checked.reason);
    expect(composeAnswer(catalogue, checked.choice, { conclusion: 'belum ada data sensor', fresh: true }).text).toContain('belum ada data sensor');
    // Pertanyaan lanjutan di dalam kasus tidak mengulang diagnosisnya.
    expect(composeAnswer(catalogue, checked.choice, { conclusion: 'belum ada data sensor' }).text).not.toContain('belum ada data sensor');
  });

  test('pilihan AI yang ditolak tetap menunjukkan sumber manual dan ajakan menyebut mesin', () => {
    const { text, level } = composeAnswer(withManual(null).catalogue, null, { next: NAME_UNIT });
    expect(text).toContain('Judul uji');
    expect(text).toContain(NAME_UNIT);
    expect(text).not.toContain('Isi uji.');
    expect(level).toBe('sumber_saja');
  });

  test('waktu sensor yang tidak valid tidak disebut pembacaan lama', () => {
    const facts = (time_valid: boolean) => { const catalogue = new Catalogue(PUMP); addFacts(catalogue, 'get_sensor_data', { stale: true, time_valid, latest: { PS1: 160 } }); return [...catalogue.evidence.values()].map((item) => item.text).join(); };
    expect(facts(false)).toMatch(/waktu sensornya tidak valid, bukan kondisi sekarang/);
    expect(facts(true)).toMatch(/data lama, bukan kondisi sekarang/);
  });
});
