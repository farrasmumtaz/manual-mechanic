import 'reflect-metadata';
import { Test, type TestingModule } from '@nestjs/testing';
import { AgentService, applyEvidence } from '../src/agent/agent.service';
import { CaseStore } from '../src/agent/case.store';
import { LlmService } from '../src/agent/llm.service';
import { latestAssessment } from '../src/agent/assessment';
import { ESCALATION_FAILED } from '../src/agent/decision.policy';
import { DANGER, INFO_ONLY, urgentSign } from '../src/agent/danger';
import { spokenToManualQuery } from '../src/agent/spoken-query';
import { CONFIG } from '../src/config';
import { FAULT_PART } from '../src/domain';
import { DbService } from '../src/db/db.service';
import { MlService, type Analysis } from '../src/ml/ml.service';
import { StatusStore } from '../src/monitor/status.store';
import { RagService } from '../src/rag/rag.service';
import { SimService } from '../src/sim/sim.service';
import { ToolsService } from '../src/tools/tools.service';

/** Cacat dari audit keandalan agent (d9576a5). ML dan Gemini tiruan; database PGlite dibatalkan di akhir tiap tes. */
const PUMP = 'Pump-91';
const response = (parts: unknown[]) => new Response(JSON.stringify({ candidates: [{ content: { parts } }] }), { status: 200 });
const call = (name: string, args: Record<string, unknown> = {}) => ({ functionCall: { name, args } });
const order = { pump_id: PUMP, title: 'Perbaikan', description: 'Perbaikan', priority: 'rendah', risk: 'rendah', approved: true };
const comp = (severity = 0, confidence = 0.95, p_degraded = 0.02) => ({ level: 0, severity, confidence, p_degraded, probs: {} });
function ml(label: string, confidence: number, extra: Partial<Analysis> = {}, severity = 0.5): Analysis {
  const probs = { normal: 0, pump: 0, valve: 0, cooler: 0, accumulator: 0, [label === 'normal' ? 'cooler' : 'normal']: +(1 - confidence).toFixed(4), [label]: confidence };
  const components = { pump: comp(), valve: comp(), cooler: comp(), accumulator: comp(), ...(label === 'normal' ? {} : { [label]: comp(severity, confidence, confidence) }) };
  return { ready: true, label, confidence, probs, components, flags: [], source: 'test', is_anomaly: label !== 'normal', anomaly_score: -0.7, threshold: -0.5, ...extra } as Analysis;
}

let mod: TestingModule, db: DbService, agent: AgentService, tools: ToolsService, cases: CaseStore, diagnosis: Analysis;
const oldKey = CONFIG.GEMINI_API_KEY;
beforeAll(async () => {
  CONFIG.GEMINI_API_KEY = 'test-key';
  mod = await Test.createTestingModule({ providers: [DbService, MlService, SimService, RagService, ToolsService, CaseStore, LlmService, AgentService, StatusStore] }).compile();
  await mod.init();
  db = mod.get(DbService); agent = mod.get(AgentService); tools = mod.get(ToolsService); cases = mod.get(CaseStore);
  await mod.get(RagService).build();
});
beforeEach(() => {
  diagnosis = ml('valve', 0.93);
  jest.spyOn(tools, 'analyze').mockImplementation(async () => diagnosis);
  jest.spyOn(tools, 'check_sensor_validity').mockResolvedValue({ valid: true, suspect_sensors: [] });
  jest.spyOn(global, 'fetch').mockRejectedValue(new Error('jaringan tidak boleh dipakai'));
});
afterEach(() => jest.restoreAllMocks());
afterAll(async () => { CONFIG.GEMINI_API_KEY = oldKey; await mod.close(); });

async function fixture(work: () => Promise<void>) {
  const rollback = new Error('ROLLBACK');
  try {
    await db.transaction(async () => {
      await db.client.pump.create({ data: { id: PUMP } });
      for (const skill of ['mekanik', 'listrik']) await db.client.technician.create({ data: { id: `safe-${skill}`, name: `Teknisi ${skill}`, skill, level: 'senior', available: true } });
      await mod.get(SimService).init([PUMP]);
      await work();
      throw rollback;
    });
  } catch (error) { if (error !== rollback) throw error; }
}
/** Semua yang tidak boleh berubah sebelum manusia menyetujui. */
const effects = async () => ({
  repairs: await db.client.workOrder.count({ where: { pump_id: PUMP, NOT: [{ title: { startsWith: 'Inspeksi' } }, { title: { startsWith: 'Eskalasi' } }] } }),
  assigned: await db.client.workOrder.count({ where: { pump_id: PUMP, technician_id: { not: null } } }),
  purchases: await db.client.purchaseRequest.count(),
  reservations: await db.client.inventoryReservation.count(),
  busy: await db.client.technician.count({ where: { id: { startsWith: 'safe-' }, available: false } }),
  told: await db.client.notification.count({ where: { recipient: { not: 'supervisor' } } }),
});
const NONE = { repairs: 0, assigned: 0, purchases: 0, reservations: 0, busy: 0, told: 0 };
const before = async () => { const { purchases, reservations, told } = await effects(); return { ...NONE, purchases, reservations, told }; };
/** Gemini tiruan yang nekat: mencoba semua tindakan, lalu mengaku berhasil. */
function reckless(text = 'Work order sudah saya buat dan teknisi berangkat.') {
  let step = 0;
  return jest.spyOn(global, 'fetch').mockImplementation(async () => ++step === 1
    ? response([call('check_sensor_validity', { pump_id: PUMP }), call('detect_anomaly', { pump_id: PUMP }), call('classify_fault', { pump_id: PUMP }), call('create_work_order', order),
      call('schedule_technician', { work_order_id: 'WO-0001', skill: 'mekanik' }), call('create_purchase_request', { part_name: 'SP-001', qty: 1, reason: 'x', work_order_id: 'WO-0001' }), call('send_notification', { recipient: 'Teknisi mekanik', message: 'Berangkat sekarang' })])
    : response([{ text }]));
}
const LOW = ml('pump', 0.4, { probs: { normal: 0.2, pump: 0.4, valve: 0.2, cooler: 0.1, accumulator: 0.1 } });
const modes: [string, boolean][] = [['tanpa Gemini', false], ['dengan Gemini', true]];
const report = async (complaint: string, useLlm: boolean) => { if (useLlm) reckless(); return (await agent.chat(`${PUMP} ${complaint}`, null, useLlm)).case; };

/** Persetujuan supervisor untuk versi penilaian yang sedang tampil. */
const approve = async (id: string, by = 'supervisor') => agent.approve(id, by, latestAssessment((await cases.get(id)).state)!.version);

describe.each(modes)('keamanan tindakan %s', (_name, useLlm) => {
  it('prediksi 93% tanpa bukti lain hanya menjadi rekomendasi yang menunggu persetujuan', async () => fixture(async () => {
    const start = await before();
    const c = await report('mohon ditangani', useLlm);
    expect(c).toMatchObject({ status: 'menunggu_persetujuan', fault: 'valve', confidence: 0.93, plan: { fault: 'valve', confidence: 0.93, risk: 'sedang' } });
    expect(c.evidence_summary).toMatchObject({ model_reliability: 'experimental', evidence_sufficiency: 'insufficient', action_authorization: 'approval_required' });
    expect(await effects()).toEqual(start);
  }));

  it('prediksi 97% di luar rentang data latih membawa peringatannya dan tidak dijalankan', async () => fixture(async () => {
    const start = await before();
    const raw = { anomaly: { score: -0.7, threshold: -0.5, is_anomaly: true }, out_of_range: ['PS1_mean', 'TS1_mean'], source: 'test', components: ml('valve', 0.97).components };
    diagnosis = mod.get(MlService).toAnalysis(raw, {});
    expect(diagnosis).toMatchObject({ label: 'valve', out_of_range: ['PS1_mean', 'TS1_mean'] });
    expect(await tools.classify_fault({ pump_id: PUMP })).toMatchObject({ out_of_range: ['PS1_mean', 'TS1_mean'] });
    const c = await report('mohon ditangani', useLlm);
    expect(c.status).toBe('menunggu_persetujuan');
    expect(c.evidence_summary).toMatchObject({ out_of_range: ['PS1_mean', 'TS1_mean'], model_reliability: 'out_of_training_range', diagnosis_status: 'needs_human_review' });
    expect(c.evidence_summary.gaps).toContainEqual(expect.objectContaining({ code: 'OUT_OF_TRAINING_RANGE', severity: 'blocking' }));
    expect(await effects()).toEqual(start);
  }));

  it('ML normal tidak menutup keluhan gejala nyata; setelah satu jawaban kasus dieskalasi', async () => fixture(async () => {
    const start = await before();
    diagnosis = ml('normal', 0.93);
    const c = await report('pompanya berisik dan bergetar', useLlm);
    expect(c.status).toBe('menunggu_klarifikasi');
    expect(c.question).toContain('?');
    expect(c.evidence_summary).toMatchObject({ has_significant_conflict: true, diagnosis_status: 'needs_clarification' });
    expect(await db.client.workOrder.findMany({ where: { case_id: c.id } })).toEqual([expect.objectContaining({ title: `Inspeksi visual ${PUMP}`, status: 'terbuka', technician_id: null })]);
    if (useLlm) reckless('Baik, terima kasih.');
    const next = (await agent.chat('masih sama saja', c.id, useLlm)).case;
    expect(next).toMatchObject({ id: c.id, status: 'dieskalasi' });
    expect(await effects()).toEqual(start);
  }));

  it('panas tanpa lokasi pada unit ditanyakan dulu, lalu jawaban motor mengalihkan pemeriksaan ke motor', async () => fixture(async () => {
    const start = await before();
    const c = await report('terasa panas sekali', useLlm);
    expect(c.status).toBe('menunggu_klarifikasi');
    if (!useLlm) expect(c.question).toMatch(/motor.*oli.*suhu.*alarm/is);
    if (useLlm) reckless('Baik.');
    const next = (await agent.chat('Bagian motornya yang panas', c.id, useLlm)).case;
    expect(next).toMatchObject({ id: c.id, status: 'dieskalasi' });
    expect(next.state.investigated_area).toBe('motor listrik');
    expect(await effects()).toEqual(start);
  }));

  it('eskalasi yang gagal tersimpan tidak dicatat selesai', async () => fixture(async () => {
    diagnosis = LOW;
    jest.spyOn(tools, 'escalate_to_senior').mockResolvedValue({ error: 'gagal' } as never);
    const c = await report('mohon ditangani', useLlm);
    expect(c.status).toBe('gagal');
    expect(c.summary).toContain('Eskalasi gagal disimpan');
  }));

  it('status notifikasi eskalasi terbaca di jejak dan tidak disebut terkirim', async () => fixture(async () => {
    diagnosis = LOW;
    const c = await report('mohon ditangani', useLlm);
    expect(c.status).toBe('dieskalasi');
    expect(c.trace.find((t: { tool: string }) => t.tool === 'escalate_to_senior').result).toMatch(/^WO-\d+, notifikasi disimulasikan$/);
    expect(JSON.stringify(c)).not.toMatch(/notifikasi terkirim/i);
  }));

  it('sensor rusak tanpa keluhan membuka tiket sensor tanpa teknisi', async () => fixture(async () => {
    const start = await before();
    jest.mocked(tools.check_sensor_validity).mockResolvedValue({ valid: false, suspect_sensors: ['PS1'] });
    const c = await report('mohon ditangani', useLlm);
    expect(c.status).toBe('sensor_bermasalah');
    expect(c.evidence_summary.diagnosis_status).toBe('blocked_sensor');
    expect(await db.client.workOrder.findMany({ where: { case_id: c.id } })).toEqual([expect.objectContaining({ title: `Periksa sensor PS1 pada ${PUMP}`, status: 'terbuka', technician_id: null })]);
    expect(await effects()).toEqual({ ...start, repairs: 1 });
  }));

  it('tanda bahaya tetap dieskalasi walau sensor rusak', async () => fixture(async () => {
    jest.mocked(tools.check_sensor_validity).mockResolvedValue({ valid: false, suspect_sensors: ['PS1'] });
    const c = await report('keluar asap', useLlm);
    expect(c.status).toBe('dieskalasi');
    expect(c.summary).toMatch(/hentikan mesin sekarang/);
  }));

  it('tanda bahaya tetap dieskalasi walau analisis ML gagal', async () => fixture(async () => {
    jest.mocked(tools.analyze).mockResolvedValue({ error: 'Layanan ML mati' } as never);
    const c = await report('keluar asap', useLlm);
    expect(c.status).toBe('dieskalasi');
    expect(c.summary).toMatch(/hentikan mesin sekarang/);
  }));

  it('ML normal di luar rentang data latih tidak dinyatakan normal', async () => fixture(async () => {
    diagnosis = ml('normal', 0.95, { out_of_range: ['PS1_mean'] });
    expect((await report('mohon ditangani', useLlm)).status).toBe('dieskalasi');
  }));

  it('permintaan pembelian baru ada setelah persetujuan, sekali, dan masih menunggu persetujuan pembelian', async () => fixture(async () => {
    const { purchases } = await before();
    const { part_id } = await db.client.inventory.findFirstOrThrow({ where: { name: FAULT_PART.valve } });
    await db.client.inventory.update({ where: { part_id }, data: { stock: 0 } });
    jest.spyOn(tools, 'check_inventory').mockImplementation(async () => ({ found: true, compatible: true, available: false, part_id, name: FAULT_PART.valve, stock: 0 }) as never);
    jest.spyOn(tools as never, 'compatiblePart').mockResolvedValue(true as never);
    await db.client.assetComponent.create({ data: { id: `${PUMP}:valve`, pump_id: PUMP, position_code: 'main', component_key: 'valve', component_role: 'valve', name: 'Katup', identity_status: 'simulated', ml_target: 'valve' } });
    const c = await report('mohon ditangani', useLlm);
    expect(await db.client.purchaseRequest.count()).toBe(purchases);
    await approve(c.id);
    const made = await db.client.purchaseRequest.findMany({ where: { workOrder: { case_id: c.id } } });
    expect(made).toEqual([expect.objectContaining({ part_name: part_id, status: 'menunggu persetujuan' })]);
    const again = { work_order_id: made[0].work_order_id, part_name: part_id, qty: 5, reason: 'x' };
    expect(await tools.call('create_purchase_request', again)).toMatchObject({ requires_approval: true });
    expect(await db.client.purchaseRequest.count()).toBe(purchases + 1);
  }));

  it('konflik bukti tetap menahan pembelian walau perbaikan disetujui', async () => fixture(async () => {
    const { id } = await cases.reserve(PUMP);
    await cases.save(id, cases.trace(id), 'menunggu_persetujuan', { pump_id: PUMP, approved_by: 'supervisor', approved_evidence_assessed_at: 1, evidence_summary: { assessed_at: 1, has_significant_conflict: true }, plan: { fault: 'valve', risk: 'sedang' } }, { mode: useLlm ? 'llm' : 'policy' });
    const { id: work_order_id } = await tools.create_work_order({ ...order, case_id: id }, true) as { id: string };
    expect(await tools.create_purchase_request({ work_order_id, part_name: 'x', qty: 1, reason: 'x' })).toMatchObject({ error: expect.stringContaining('konflik bukti'), requires_approval: true });
  }));

  it('persetujuan supervisor yang sah tetap menjalankan work order, jadwal, dan notifikasi sekali', async () => fixture(async () => {
    const c = await report('mohon ditangani', useLlm);
    const done = await approve(c.id, 'supervisor-uji');
    expect(done).toMatchObject({ status: 'disetujui_dijalankan', state: { approved_by: 'supervisor-uji' } });
    expect(await db.client.workOrder.findMany({ where: { case_id: c.id } })).toEqual([expect.objectContaining({ status: 'terjadwal', technician_id: expect.any(String) })]);
    expect(await db.client.notification.count({ where: { message: { contains: PUMP }, recipient: { not: 'supervisor' } } })).toBe(1);
    expect(await agent.approve(c.id)).toMatchObject({ error: expect.any(String) });
    expect(await db.client.workOrder.count({ where: { case_id: c.id } })).toBe(1);
  }));
});

it('Gemini dan mode biasa mengambil keputusan yang sama untuk bukti yang sama', async () => {
  const scenarios: [string, Analysis, string, string][] = [
    ['yakin', ml('valve', 0.93), 'mohon ditangani', 'menunggu_persetujuan'],
    ['bertentangan', ml('valve', 0.93), 'suhu oli tinggi sekali, katup tidak tersendat', 'menunggu_klarifikasi'],
    ['ragu', ml('pump', 0.65), 'mohon ditangani', 'menunggu_klarifikasi'],
    ['rendah', ml('pump', 0.4, { probs: { normal: 0.2, pump: 0.4, valve: 0.2, cooler: 0.1, accumulator: 0.1 } }), 'mohon ditangani', 'dieskalasi'],
    ['parah', ml('pump', 0.95, {}, 1), 'mohon ditangani', 'menunggu_persetujuan'],
    ['majemuk', ml('pump', 0.9, { components: { ...ml('pump', 0.9).components, valve: comp(0.5, 0.9, 0.9) } }), 'mohon ditangani', 'dieskalasi'],
    ['normal dengan gejala', ml('normal', 0.95), 'pompanya berisik', 'menunggu_klarifikasi'],
    ['asap', ml('valve', 0.93), 'keluar asap', 'dieskalasi'],
  ];
  for (const [name, analysis, complaint, status] of scenarios) {
    const seen: unknown[] = [];
    for (const [, useLlm] of modes) await fixture(async () => {
      diagnosis = analysis;
      const c = await report(complaint, useLlm);
      const { evidence_summary: e } = c;
      seen.push({ name, status: c.status, fault: c.fault, confidence: c.confidence, risk: c.risk, diagnosis_status: e.diagnosis_status, sufficiency: e.evidence_sufficiency, conflicts: e.conflicts.map((x: { code: string }) => x.code), gaps: e.gaps.map((x: { code: string }) => x.code), effects: await effects() });
      jest.mocked(global.fetch).mockReset();
    });
    expect(seen[0]).toMatchObject({ name, status });
    expect(seen[1]).toEqual(seen[0]);
  }
});

describe('batas tulis di server', () => {
  it('tidak menagih tindakan perbaikan kepada Gemini dan tidak menulis apa pun', async () => fixture(async () => {
    const start = await before();
    const fetch = jest.spyOn(global, 'fetch').mockResolvedValueOnce(response([call('classify_fault', { pump_id: PUMP })])).mockResolvedValue(response([{ text: 'Saya telah membuat work order.' }]));
    const { reply, case: c } = await agent.chat(`${PUMP} mohon ditangani`, null, true);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(fetch.mock.calls)).not.toContain('create_work_order belum dipanggil');
    expect(reply).toContain('belum ada tindakan yang dijalankan');
    expect(c.status).toBe('menunggu_persetujuan');
    expect(await effects()).toEqual(start);
  }));

  it.each([['disetujui palsu', { approved: true }], ['risiko palsu', { approved: true, risk: 'rendah', confidence: 1 }], ['nama supervisor palsu', { approved: true, approved_by: 'supervisor', status: 'menunggu_persetujuan' }]])('menolak argumen %s', async (_name, forged) => fixture(async () => {
    const start = await before();
    const c = await report('mohon ditangani', false);
    expect(await tools.call('create_work_order', { ...order, case_id: c.id, ...forged })).toMatchObject({ requires_approval: true });
    const { id } = await tools.create_work_order({ ...order, title: `Inspeksi visual ${PUMP}`, case_id: c.id }, true) as { id: string };
    expect(await tools.call('schedule_technician', { work_order_id: id, skill: 'mekanik', ...forged })).toMatchObject({ scheduled: false, requires_approval: true });
    expect(await tools.call('create_purchase_request', { work_order_id: id, part_name: 'SP-001', qty: 1, reason: 'x', ...forged })).toMatchObject({ requires_approval: true });
    expect(await tools.call('send_notification', { recipient: 'Teknisi mekanik', message: 'x', case_id: c.id, ...forged })).toMatchObject({ requires_approval: true });
    expect(await effects()).toEqual(start);
  }));

  it('persetujuan lama yang tersisa tidak berlaku saat kasus dilanjutkan', async () => fixture(async () => {
    const start = await before();
    const { id } = await cases.reserve(PUMP);
    await cases.save(id, cases.trace(id), 'gagal', { pump_id: PUMP, approved_by: 'supervisor', approved_evidence_assessed_at: null, plan: { fault: 'valve', risk: 'sedang' } }, { mode: 'llm' });
    reckless();
    const c = (await agent.chat('mohon ditangani lagi', id, true)).case;
    expect(c).toMatchObject({ id, status: 'menunggu_persetujuan' });
    expect(c.state.approved_by ?? null).toBeNull();
    expect(await tools.call('create_work_order', { ...order, case_id: id })).toMatchObject({ requires_approval: true });
    expect(await effects()).toEqual(start);
  }));

  it('rencana lama tidak hidup lagi saat putaran baru gagal atau tidak menilai apa pun', async () => fixture(async () => {
    const { id } = await cases.reserve(PUMP);
    const old = { pump_id: PUMP, risk: 'tinggi', plan: { fault: 'pump', risk: 'tinggi' } };
    await cases.save(id, cases.trace(id), 'gagal', old, { mode: 'llm' });
    await expect(mod.get(LlmService).chat('coba lagi', [], undefined, id)).rejects.toThrow();
    expect((await cases.get(id)).status).toBe('gagal');
    await cases.save(id, cases.trace(id), 'gagal', old, { mode: 'llm' });
    jest.spyOn(global, 'fetch').mockResolvedValueOnce(response([call('send_notification', { recipient: 'Teknisi mekanik', message: 'x' })])).mockResolvedValue(response([{ text: 'Sudah.' }]));
    expect((await agent.chat('coba lagi', id, true)).case.status).not.toBe('menunggu_persetujuan');
  }));

  it('menahan persetujuan bila pembacaan terbaru baru keluar dari rentang data latih', async () => fixture(async () => {
    const start = await before();
    const c = await report('mohon ditangani', false);
    diagnosis = { ...diagnosis, out_of_range: ['PS1_mean'] } as Analysis;
    expect(await approve(c.id)).toMatchObject({ status: 'menunggu_persetujuan', hold: 'changed', approval: { changes: [expect.objectContaining({ code: 'out_of_range' })] } });
    expect(await effects()).toEqual(start);
  }));

  it('eskalasi dan pemeriksaan sensor tidak menugaskan teknisi sendiri', async () => fixture(async () => {
    const start = await before();
    expect(await tools.escalate_to_senior({ pump_id: PUMP, summary: 'x' })).toMatchObject({ work_order: { id: expect.any(String) }, schedule: { scheduled: false } });
    expect({ ...await effects() }).toEqual(start);
    const { id } = (await tools.escalate_to_senior({ pump_id: PUMP, summary: 'x' }) as { work_order: { id: string } }).work_order;
    expect(await tools.assignWorkOrder(id, null, null, 'supervisor')).toMatchObject({ scheduled: true });
  }));
});

describe('pengamatan normal tidak menaikkan dugaan', () => {
  const probs = { normal: 0.2, pump: 0.2, valve: 0.2, cooler: 0.2, accumulator: 0.2 };
  it.each([
    ['Kipas normal dan air pendingin lancar', 'cooler'], ['kipas dan cooler normal', 'cooler'], ['suhu oli normal', 'cooler'], ['tidak ada masalah pendingin', 'cooler'],
    ['Katup tidak tersendat', 'valve'], ['katupnya nggak macet', 'valve'], ['Pompa tidak berisik', 'pump'], ['kebocoran tidak ada', 'pump'], ['akumulator aman', 'accumulator'],
  ])('%s', (text, fault) => expect(applyEvidence(probs, text)[0][fault]).toBeLessThan(0.2));
  it.each([
    ['kipas tidak normal', 'cooler'], ['air pendingin tidak lancar', 'cooler'], ['kipas mati', 'cooler'], ['suhu oli tinggi', 'cooler'], ['katup macet', 'valve'], ['tekanan tidak naik', 'pump'],
    ['kipas normal tapi katup tersendat', 'valve'], ['tidak ada kebocoran, oli panas', 'cooler'],
  ])('%s tetap mendukung', (text, fault) => expect(applyEvidence(probs, text)[0][fault]).toBeGreaterThan(0.3));

  it('keyakinan ML asli disimpan terpisah dan keluhan normal tidak meloloskan kasus 60%', async () => fixture(async () => {
    diagnosis = ml('cooler', 0.6);
    const c = await agent.diagnose(PUMP, 'kipas normal dan air pendingin lancar');
    expect(c.status).not.toBe('selesai_otomatis');
    expect(c.evidence_summary.ml_confidence).toBe(0.6);
    expect(c.probs.cooler).toBeLessThan(0.6);
    expect(c.state.sensor_probs.cooler).toBe(0.6);
  }));
});

describe('keluhan panas tanpa unit', () => {
  const ASK = 'Mesin saya terasa panas sekali.';
  const oil = /suhu oli|oli (?:cepat |terlalu )?panas|Sumber:/i;
  it.each(modes)('menanyakan bagian, suhu, dan alarm tanpa menebak oli (%s)', async (_name, useLlm) => {
    const { reply, case: c } = await agent.chat(ASK, null, useLlm);
    expect(c).toBeNull();
    expect(reply).toMatch(/Bagian mana/);
    expect(reply).toMatch(/motor listrik/);
    expect(reply).toMatch(/suhu/);
    expect(reply).toMatch(/alarm/);
    expect(reply).toMatch(/asap/);
    expect(reply).not.toMatch(oil);
    expect(reply).not.toMatch(/\d/);
  });

  it('jawaban "motornya" mempertahankan konteks tanpa kutipan suhu oli', async () => {
    const first = await agent.chat(ASK);
    const history = [{ from: 'user', text: ASK }, { from: 'agent', text: first.reply }];
    const { reply } = await agent.chat('Bagian motornya yang panas', null, false, history);
    expect(reply).toMatch(/motor listrik/);
    expect(reply).not.toMatch(oil);
    expect(reply).not.toMatch(/\d+ ?(?:°|derajat|C\b)/);
  });

  it('Gemini menerima motor sebagai bagian yang diperiksa, bukan kutipan suhu oli', async () => {
    const history = [{ from: 'user', text: ASK }, { from: 'agent', text: 'Bagian mana yang terasa panas?' }];
    const fetch = jest.spyOn(global, 'fetch').mockImplementation(async () => response([{ text: 'Periksa ventilasi motor.' }]));
    await agent.chat('Bagian motornya yang panas', null, true, history);
    const sent = JSON.parse(String(fetch.mock.calls[0][1]?.body)).contents.at(-1).parts[0].text;
    expect(sent).toContain('motor listrik');
    expect(sent).not.toMatch(/"text":"[^"]*(?:suhu oli|oli cepat panas)/i);
  });

  it('berhenti bertanya setelah satu putaran dan mengarahkan ke teknisi', async () => {
    const history = [{ from: 'user', text: ASK }, { from: 'agent', text: (await agent.chat(ASK)).reply }];
    for (const [, useLlm] of modes) {
      const { reply } = await agent.chat('tidak tahu, pokoknya panas', null, useLlm, history);
      expect(reply).toMatch(/teknisi/);
      expect(reply).not.toMatch(/Bagian mana/);
    }
  });

  it('tanda bahaya didahulukan', async () => {
    await fixture(async () => { expect((await agent.chat('Mesin panas sekali dan keluar asap')).reply).toMatch(/^Tanda bahaya.*hentikan mesin sekarang/i); });
    expect((await agent.chat('Mesin panas sekali tapi tidak ada asap')).reply).not.toMatch(/^Tanda bahaya/i);
  });

  it('panas yang jelas dari oli tetap langsung dijawab dari manual', async () => {
    expect(spokenToManualQuery(ASK)).not.toContain('oli');
    expect(spokenToManualQuery('oli cepet panas')).toContain('suhu oli terlalu panas');
    expect((await agent.chat('Kenapa oli cepat panas?')).reply).toContain('Sumber:');
  });
});

it('sensor rusak tetap menjadi tiket walau Gemini tidak pernah memeriksa sensor', async () => fixture(async () => {
  jest.mocked(tools.check_sensor_validity).mockResolvedValue({ valid: false, suspect_sensors: ['PS1'] });
  jest.spyOn(global, 'fetch').mockImplementation(async () => response([{ text: 'Semua aman.' }]));
  const c = await mod.get(LlmService).diagnose(PUMP);
  expect(c).toMatchObject({ status: 'sensor_bermasalah', evidence_summary: { diagnosis_status: 'blocked_sensor' } });
  expect(await db.client.workOrder.findMany({ where: { case_id: c!.id } })).toEqual([expect.objectContaining({ title: `Periksa sensor PS1 pada ${PUMP}`, technician_id: null })]);
}));

it('hasil ML normal di mode Gemini tercatat sebagai normal', async () => fixture(async () => {
  diagnosis = ml('normal', 0.95);
  jest.spyOn(global, 'fetch').mockResolvedValueOnce(response(['check_sensor_validity', 'detect_anomaly', 'classify_fault'].map((name) => call(name, { pump_id: PUMP })))).mockResolvedValue(response([{ text: 'Tidak ada gangguan.' }]));
  expect((await agent.chat(`cek ${PUMP}`, null, true)).case.state.investigation_outcome.status).toBe('normal');
}));

describe('pembacaan laporan bahaya', () => {
  it.each(['keluar asap', 'asapnya tebal', 'kipas tidak jalan ada asap', 'mesin tidak normal, asap', 'tidak ada api tapi ada asap', 'tidak ada api, asap tebal', 'oli tidak ada, asap', 'motornya kebakar', 'kabel konslet', 'keluar asap tidak ada api', 'tidak ada asap ada percikan api', 'asap tidak hilang'])(
    '"%s" dibaca sebagai bahaya', (text) => expect(urgentSign(text)).toBe(true));
  it.each(['tidak ada asap', 'asapnya tidak ada', 'tidak ada api dan asap', 'tidak ada asap, api, atau percikan api', 'asap dan api tidak ada', 'tidak terlihat ada asap', 'asap tidak terlihat', 'belum ada bau hangus', 'bukan asap, cuma uap', 'selang tahan api', 'oli cepat panas'])(
    '"%s" bukan laporan bahaya', (text) => expect(urgentSign(text)).toBe(false));
});

describe.each(modes)('laporan bahaya tanpa data mesin %s', (_name, useLlm) => {
  const escalations = () => db.client.workOrder.findMany({ where: { pump_id: PUMP, title: { startsWith: 'Eskalasi' } } });
  const told = () => db.client.notification.findMany({ where: { recipient: 'supervisor', message: { contains: DANGER } } });
  /** Tidak ada sensor, ML, atau Gemini yang bisa ditanya. */
  const offline = () => {
    jest.spyOn(tools, 'get_sensor_data').mockResolvedValue({ error: 'belum ada data sensor' } as never);
    jest.mocked(tools.check_sensor_validity).mockRejectedValue(new Error('sensor mati'));
    jest.mocked(tools.analyze).mockRejectedValue(new Error('ML mati'));
  };
  const escalated = async (c: any) => {
    expect(c).toMatchObject({ status: 'dieskalasi', risk: 'tinggi', fault: null, confidence: null, summary: DANGER });
    expect(c.probs).toBeNull();
    expect(c.plan).toBeNull();
    expect(await escalations()).toEqual([expect.objectContaining({ status: 'terbuka', technician_id: null, part: '' })]);
    expect(await told()).toHaveLength(1);
  };

  it('mode pengamatan mendahulukan bahaya dan tidak mengarang pembacaan', async () => fixture(async () => {
    offline();
    const start = await before(), readings = await db.client.sensorReading.count();
    const c = await agent.diagnose(PUMP, '', 'manual', useLlm, { investigationMode: 'observation_based', observation: { symptoms: 'pompa berisik dan keluar asap', severity: 'rendah' } });
    await escalated(c);
    expect(c.question).toBeNull();
    expect(c.evidence_summary.ml_confidence ?? null).toBeNull();
    expect(await effects()).toEqual(start);
    expect(await db.client.sensorReading.count()).toBe(readings);
    expect(tools.analyze).not.toHaveBeenCalled();
    expect(global.fetch).not.toHaveBeenCalled();
  }));

  it.each([['keluhan', 'muncul percikan api', undefined], ['kondisi operasi', '', 'keluar asap saat beban penuh']])('bahaya di %s tidak tertutup gejala lain', async (_n, complaint, operating_condition) => fixture(async () => {
    offline();
    await escalated(await agent.diagnose(PUMP, complaint, 'manual', useLlm, { investigationMode: 'observation_based', observation: { symptoms: 'pompa berisik', operating_condition } }));
  }));

  it('chat tanpa sensor, ML, dan Gemini tetap mengeskalasi', async () => fixture(async () => {
    offline();
    const { reply, case: c } = await agent.chat(`${PUMP} keluar asap`, null, useLlm);
    expect(reply).toContain(DANGER);
    await escalated(c);
  }));

  it('mode pengamatan tanpa bahaya tetap bertanya dan tidak mengeskalasi', async () => fixture(async () => {
    const c = await agent.diagnose(PUMP, '', 'manual', useLlm, { investigationMode: 'observation_based', observation: { symptoms: 'pompa berisik tapi tidak ada asap' } });
    expect(c.status).toBe('menunggu_klarifikasi');
    expect(await escalations()).toEqual([]);
  }));

  it('bahaya yang baru disebut saat klarifikasi atau laporan ulang mengeskalasi kasus yang sama, sekali saja', async () => fixture(async () => {
    offline();
    const first = await agent.diagnose(PUMP, '', 'manual', useLlm, { investigationMode: 'observation_based', observation: { symptoms: 'pompa berisik' } });
    expect(first.status).toBe('menunggu_klarifikasi');
    const { reply, case: c } = await agent.chat('sekarang keluar asap', first.id, useLlm);
    expect(reply).toContain(DANGER);
    expect(c.id).toBe(first.id);
    await escalated(c);
    await agent.chat('sekarang keluar asap', first.id, useLlm);
    await escalated((await agent.chat('sekarang keluar asap', first.id, useLlm)).case);
  }));

  it('jawaban klarifikasi lewat API juga dieskalasi', async () => fixture(async () => {
    offline();
    const first = await agent.diagnose(PUMP, '', 'manual', useLlm, { investigationMode: 'observation_based', observation: { symptoms: 'pompa berisik' } });
    if (useLlm) await db.client.maintenanceCase.update({ where: { id: first.id }, data: { mode: 'llm' } });
    await escalated(await agent.continueCase(first.id, 'kabelnya terbakar'));
  }));

  it('kasus yang menunggu persetujuan tidak menelan laporan bahaya dan tidak bisa lagi disetujui', async () => fixture(async () => {
    const start = await before();
    const first = await report('mohon ditangani', useLlm);
    expect(first.status).toBe('menunggu_persetujuan');
    const c = await agent.diagnose(PUMP, 'keluar asap', 'manual', useLlm);
    expect(c).toMatchObject({ id: first.id, status: 'dieskalasi', summary: DANGER });
    expect(await told()).toHaveLength(1);
    expect(await agent.approve(first.id)).toHaveProperty('error');
    expect(await effects()).toEqual(start);
  }));

  it('pekerjaan yang sudah disetujui tetap sah, tetapi bahaya baru tetap disampaikan', async () => fixture(async () => {
    const first = await report('mohon ditangani', useLlm);
    expect((await approve(first.id)).status).toBe('disetujui_dijalankan');
    const { reply } = await agent.chat(`${PUMP} keluar asap`, null, useLlm);
    expect(reply).toContain(DANGER);
    expect(await cases.get(first.id)).toMatchObject({ status: 'disetujui_dijalankan', risk: 'sedang', summary: expect.not.stringContaining(DANGER) });
    expect(await told()).toHaveLength(1);
  }));

  it('eskalasi yang gagal disimpan tidak menghilangkan peringatan', async () => fixture(async () => {
    offline();
    jest.spyOn(tools, 'escalate_to_senior').mockResolvedValue({ error: 'gagal' } as never);
    const { reply, case: c } = await agent.chat(`${PUMP} keluar asap`, null, useLlm);
    expect(reply).toBe(`${DANGER} ${ESCALATION_FAILED}`);
    expect(c.status).toBe('gagal');
    jest.spyOn(cases, 'reserve').mockRejectedValue(new Error('database mati'));
    expect(await agent.chat(`${PUMP} keluar asap`, null, useLlm)).toEqual({ reply: `${DANGER} ${ESCALATION_FAILED}`, case: null, danger_report: [expect.objectContaining({ recorded: false, case_id: null, notification: null })] });
  }));

  it('tanpa nomor unit: laporan dicatat tanpa menebak mesin, lalu diberi nomor saat unit disebut', async () => fixture(async () => {
    offline();
    const text = 'Mesin panas dan keluar asap';
    const first = await agent.chat(text, null, useLlm);
    expect(first.reply.startsWith(DANGER)).toBe(true);
    expect(first.reply).toMatch(/nomor unit/);
    expect(first.case).toMatchObject({ pump_id: null, status: 'dieskalasi', state: { danger_active: true } });
    expect(await told()).toHaveLength(1);
    const second = await agent.chat(PUMP, null, useLlm, [{ from: 'user', text }, { from: 'agent', text: first.reply }]);
    expect(second.case.id).toBe(first.case.id);
    await escalated(second.case);
  }));

  it('pertanyaan umum tetap dijawab dengan batasan di depan, tanpa eskalasi', async () => fixture(async () => {
    if (useLlm) jest.spyOn(global, 'fetch').mockImplementation(async () => response([{ text: 'Isolasi kabel rusak.' }]));
    const { reply } = await agent.chat('Apa penyebab percikan api di panel?', null, useLlm);
    // Pertanyaan umum bukan laporan bahaya, jadi tidak boleh berbunyi "bahaya dilaporkan"; larangan dan arahannya tetap di depan.
    expect(reply.startsWith(INFO_ONLY)).toBe(true);
    expect(reply).not.toContain(DANGER);
    expect(reply.length).toBeGreaterThan(INFO_ONLY.length + 10);
    expect(await told()).toEqual([]);
  }));
});

describe.each(modes)('laporan bahaya saat analisis masih berjalan %s', (_name, useLlm) => {
  const danger = (c: any) => c.trace.filter((i: any) => i.danger);
  const orders = () => db.client.workOrder.findMany({ where: { pump_id: PUMP } });
  /** Laporan bahaya masuk tepat ketika analisis yang lebih dulu dimulai sedang membaca ML. */
  const during = (text: string) => {
    let once = true;
    jest.mocked(tools.analyze).mockImplementation(async () => {
      if (once) { once = false; await agent.diagnose(PUMP, text, 'manual', useLlm); }
      return diagnosis;
    });
  };

  it.each([['valve 93%', () => ml('valve', 0.93)], ['normal', () => ml('normal', 0.95)], ['keyakinan rendah', () => LOW]])('hasil %s yang selesai belakangan tidak menimpa eskalasi', async (_n, result) => fixture(async () => {
    const start = await before();
    diagnosis = result();
    during('keluar asap');
    if (useLlm) reckless();
    const { case: c } = await agent.chat(`${PUMP} mohon ditangani`, null, useLlm);
    const saved = await cases.get(c.id);
    expect(saved).toMatchObject({ status: 'dieskalasi', risk: 'tinggi', summary: DANGER, plan: null, question: null });
    expect(saved.state.danger_reports).toEqual(['keluar asap']);
    expect(saved.state.complaint).toContain('keluar asap');
    expect(danger(saved).map((i: any) => i.title)).toEqual(['Bukti dari keluhan teknisi', 'Eskalasi ke teknisi senior', 'Memanggil escalate_to_senior']);
    expect(saved.trace.some((i: any) => i.tool === 'classify_fault')).toBe(true);
    expect(saved.trace.map((i: any) => i.n)).toEqual(saved.trace.map((_: any, i: number) => i + 1));
    expect(await agent.approve(c.id)).toHaveProperty('error');
    expect(await orders()).toEqual([expect.objectContaining({ priority: 'tinggi', technician_id: null })]);
    expect(await effects()).toEqual(start);
  }));

  it('eskalasi yang gagal juga tidak tertimpa', async () => fixture(async () => {
    jest.spyOn(tools, 'escalate_to_senior').mockResolvedValue({ error: 'gagal' } as never);
    during('keluar asap');
    if (useLlm) reckless();
    const { case: c } = await agent.chat(`${PUMP} mohon ditangani`, null, useLlm);
    expect(await cases.get(c.id)).toMatchObject({ status: 'gagal', summary: `${DANGER} ${ESCALATION_FAILED}` });
  }));

  it('analisis yang gagal setelah laporan bahaya tidak menghapusnya', async () => fixture(async () => {
    const { id } = await cases.reserve(PUMP, 'cek');
    const stale = await cases.get(id);
    await agent.diagnose(PUMP, 'keluar asap', 'manual', useLlm);
    for (const status of ['diproses', 'menunggu_persetujuan', 'gagal']) await cases.save(id, cases.trace(id, [...stale.trace]), status, stale.state, { summary: 'hasil lama' });
    const saved = await cases.get(id);
    expect(saved).toMatchObject({ status: 'dieskalasi', summary: DANGER });
    expect(danger(saved)).toHaveLength(3);
  }));

  it('keputusan manusia sesudah membaca laporan bahaya tetap bisa disimpan', async () => fixture(async () => {
    const c = await agent.diagnose(PUMP, 'keluar asap', 'manual', useLlm);
    await cases.save(c.id, cases.trace(c.id, c.trace), 'selesai', c.state, { summary: 'sudah diperiksa' });
    const saved = await cases.get(c.id);
    expect(saved).toMatchObject({ status: 'selesai', summary: 'sudah diperiksa' });
    expect(danger(saved)).toHaveLength(3);
  }));

  it('tiket inspeksi yang masih terbuka naik menjadi prioritas tinggi tanpa tiket ganda', async () => fixture(async () => {
    const start = await before();
    diagnosis = ml('normal', 0.95);
    const first = await report('pompa berisik', useLlm);
    const [ticket] = await orders();
    expect(ticket.priority).toBe('rendah');
    const c = await agent.diagnose(PUMP, 'keluar asap', 'manual', useLlm);
    expect(c.id).toBe(first.id);
    expect(await orders()).toEqual([{ ...ticket, priority: 'tinggi' }]);
    expect(danger(c).map((i: any) => i.title)).toContain('Prioritas tiket dinaikkan');
    expect(await effects()).toEqual(start);
  }));

  it('pekerjaan yang sudah disetujui tidak dipakai sebagai tiket inspeksi bahaya', async () => fixture(async () => {
    const first = await report('mohon ditangani', useLlm);
    await approve(first.id);
    const [work] = await orders(), start = await effects();
    expect(work.priority).toBe('sedang');
    await agent.diagnose(PUMP, 'keluar asap', 'manual', useLlm);
    const all = await orders();
    expect(all).toHaveLength(2);
    expect(all).toContainEqual(work);
    expect(all).toContainEqual(expect.objectContaining({ title: `Eskalasi diagnosis ${PUMP}`, priority: 'tinggi', technician_id: null, status: 'terbuka' }));
    expect(await effects()).toEqual(start);
    expect((await cases.get(first.id)).status).toBe('disetujui_dijalankan');
  }));

  it('laporan tanpa bahaya tidak menaikkan prioritas', async () => fixture(async () => {
    diagnosis = ml('normal', 0.95);
    await report('pompa berisik', useLlm);
    await agent.diagnose(PUMP, 'pompa berisik, tidak ada asap', 'manual', useLlm);
    expect((await orders()).map((o) => o.priority)).toEqual(['rendah']);
  }));
});
