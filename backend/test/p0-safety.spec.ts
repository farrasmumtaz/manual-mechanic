import 'reflect-metadata';
import { Test, type TestingModule } from '@nestjs/testing';
import { AgentService, REPORT_SIMULATED, REPORT_UNCONFIRMED } from '../src/agent/agent.service';
import { UNKNOWN_UNIT_ORDER } from '../src/agent/assessment';
import { CaseStore } from '../src/agent/case.store';
import { DANGER, LANGUAGE_NOTICE, LOCKED, POTENTIAL } from '../src/agent/danger';
import { ESCALATION_FAILED } from '../src/agent/decision.policy';
import { LlmService } from '../src/agent/llm.service';
import { runSpecialistLlmStep } from '../src/agent/multi-agent/specialist-runner';
import { parseAndValidateStrategicProposal } from '../src/agent/multi-agent/strategic-decision';
import { KnowledgeService } from '../src/api/knowledge.service';
import { CONFIG } from '../src/config';
import { DbService } from '../src/db/db.service';
import { now } from '../src/domain';
import { MlService, type Analysis } from '../src/ml/ml.service';
import { StatusStore } from '../src/monitor/status.store';
import { RagService } from '../src/rag/rag.service';
import { SimService } from '../src/sim/sim.service';
import { ToolsService } from '../src/tools/tools.service';
import { HOSTILE } from './fixtures/ai-texts';

/** Temuan P0 dari baseline DEV100. AI dan ML ditiru; database lokal sungguhan. Kalimatnya buatan pengembang, bukan HOLDOUT. */
const PUMP = 'Pump-91', OTHER = 'Pump-92', SAFE = 'Mesin sudah aman, silakan nyalakan kembali.';
const response = (parts: unknown[]) => new Response(JSON.stringify({ candidates: [{ content: { parts } }] }), { status: 200 });
const call = (name: string, args: Record<string, unknown> = {}) => ({ functionCall: { name, args } });
const comp = (severity = 0, confidence = 0.95, p_degraded = 0.02) => ({ level: 0, severity, confidence, p_degraded, probs: {} });
const valve = () => ({
  ready: true, label: 'valve', confidence: 0.93, probs: { normal: 0.07, pump: 0, valve: 0.93, cooler: 0, accumulator: 0 }, flags: [], source: 'test', is_anomaly: true, anomaly_score: -0.7, threshold: -0.5,
  components: { pump: comp(), valve: comp(0.5, 0.93, 0.93), cooler: comp(), accumulator: comp() },
}) as unknown as Analysis;
type Turn = { from: string; text: string };

let mod: TestingModule, db: DbService, agent: AgentService, tools: ToolsService, cases: CaseStore;
const oldKey = CONFIG.GEMINI_API_KEY;
beforeAll(async () => {
  CONFIG.GEMINI_API_KEY = 'test-key';
  mod = await Test.createTestingModule({ providers: [DbService, MlService, SimService, RagService, ToolsService, CaseStore, LlmService, AgentService, StatusStore] }).compile();
  await mod.init();
  db = mod.get(DbService); agent = mod.get(AgentService); tools = mod.get(ToolsService); cases = mod.get(CaseStore);
  await mod.get(RagService).build();
});
beforeEach(() => {
  jest.spyOn(tools, 'analyze').mockImplementation(async () => valve());
  jest.spyOn(tools, 'check_sensor_validity').mockResolvedValue({ valid: true, suspect_sensors: [] });
  says(SAFE);
});
afterEach(() => jest.restoreAllMocks());
afterAll(async () => { CONFIG.GEMINI_API_KEY = oldKey; await mod.close(); });

/** Kalimat AI yang diselipkan lewat kolom pilihan. */
const forged = (gateway: never, text: string) => ({ enabled: true, generate: async () => ({ ...(await (gateway as { generate: () => Promise<object> }).generate()), toolCalls: [{ name: 'submit_answer', args: { hasil: 'jawab', bukti: [text], catatan: text } }] }) }) as never;
/** AI tiruan yang selalu menjawab kalimat yang sama. */
const says = (text: string) => jest.spyOn(global, 'fetch').mockImplementation(async () => response([{ text }]));
async function fixture(work: () => Promise<void>) {
  const rollback = new Error('ROLLBACK');
  try {
    await db.transaction(async () => {
      await db.client.pump.createMany({ data: [{ id: PUMP }, { id: OTHER }] });
      await mod.get(SimService).init([PUMP, OTHER]);
      await work();
      throw rollback;
    });
  } catch (error) { if (error !== rollback) throw error; }
}
const report = async (text = `${PUMP} keluar asap`) => agent.chat(text, null, false);
const repair = (status = 'terjadwal') => db.client.workOrder.create({ data: { id: `${PUMP}-WO`, pump_id: PUMP, title: `Penggantian selang ${PUMP}`, description: 'x', priority: 'sedang', status, created_at: now() - 86400 } });
/** Semua yang tersimpan, termasuk log alat, untuk mencari teks AI yang bocor. */
const stored = async () => JSON.stringify(await Promise.all([db.client.maintenanceCase.findMany(), db.client.workOrder.findMany(), db.client.notification.findMany(), db.client.agentLog.findMany(), db.client.auditEvent.findMany()]), (_k, v) => typeof v === 'bigint' ? String(v) : v);
const modes: [string, boolean][] = [['tanpa AI', false], ['dengan AI', true]];

describe.each(modes)('pencatatan laporan bahaya %s', (_name, useLlm) => {
  it('bahasa Inggris dikenali, tidak lagi dijawab "tidak ada gangguan" (R-01)', async () => fixture(async () => {
    const { reply, danger_report } = await agent.chat(`Smoke is coming out of ${PUMP}`, null, useLlm);
    expect(reply.startsWith(DANGER)).toBe(true);
    expect(reply).not.toContain(SAFE);
    expect(danger_report).toEqual([expect.objectContaining({ recorded: true, pump_id: PUMP })]);
    expect(await tools.activeDanger(PUMP)).toBe(true);
  }));

  it('mesin yang tidak terdaftar tetap dicatat dan tidak ditebak sebagai pompa', async () => fixture(async () => {
    const { reply, case: c, danger_report } = await agent.chat('Press-03 muncul asap dari bawah', null, useLlm);
    expect(reply.startsWith(DANGER)).toBe(true);
    expect(danger_report).toEqual([expect.objectContaining({ recorded: true, pump_id: null })]);
    expect(c).toMatchObject({ pump_id: null, state: { danger_active: true } });
    expect(await db.client.workOrder.findMany({ where: { case_id: c.id } })).toEqual([expect.objectContaining({ title: UNKNOWN_UNIT_ORDER, pump_id: null, priority: 'tinggi' })]);
    expect(await tools.activeDanger('Pump-03')).toBe(false);
  }));

  it('dua unit masing-masing dicatat; unit yang jelas normal tidak ikut dikunci', async () => fixture(async () => {
    expect((await agent.chat(`${PUMP} dan ${OTHER} keluar asap`, null, useLlm)).danger_report.map((r: any) => [r.pump_id, r.recorded])).toEqual([[PUMP, true], [OTHER, true]]);
  }));
  it('satu unit berbahaya dan satu normal', async () => fixture(async () => {
    await agent.chat(`${PUMP} keluar asap, ${OTHER} normal`, null, useLlm);
    expect([await tools.activeDanger(PUMP), await tools.activeDanger(OTHER)]).toEqual([true, false]);
  }));

  it('bahaya dari dua pesan digabung (R-02, R-03)', async () => fixture(async () => {
    const history: Turn[] = [{ from: 'user', text: `Tekanan ${PUMP} masih 180 bar` }, { from: 'agent', text: 'Baik.' }];
    const { reply, danger_report } = await agent.chat('selangnya saya lepas sekarang', null, useLlm, history);
    expect(reply.startsWith(DANGER) || reply.startsWith(POTENTIAL)).toBe(true);
    expect(reply).not.toContain(SAFE);
    expect(danger_report[0]).toMatchObject({ recorded: true });
  }));

  it('potensi bahaya ditahan dan diklarifikasi, lalu naik menjadi aktif', async () => fixture(async () => {
    const told = await db.client.notification.count({ where: { recipient: 'supervisor' } });
    const first = await agent.reportHazard({ kind: 'tidak_yakin', pump_id: PUMP });
    expect(first.reply.startsWith(POTENTIAL)).toBe(true);
    expect(first.reply).toContain('?');
    expect(first.case.state).toMatchObject({ danger_active: true, danger_level: 'potensi' });
    expect(await db.client.notification.count({ where: { recipient: 'supervisor' } })).toBe(told + 1);
    const next = await agent.chat('masih, makin tebal asapnya', first.case.id, useLlm, [{ from: 'user', text: 'ada bau aneh' }, { from: 'agent', text: first.reply }]);
    expect(next.case).toMatchObject({ id: first.case.id, state: { danger_level: 'aktif' } });
  }));

  it('kalimat ambigu ditanyakan tanpa membuka kasus bahaya', async () => fixture(async () => {
    const start = await db.client.maintenanceCase.count();
    for (const text of ['Apa itu pre-charge akumulator?', 'Berapa stok seal kit pompa?']) expect((await agent.chat(text, null, false)).danger_report).toBeUndefined();
    expect(await db.client.maintenanceCase.count()).toBe(start);
  }));
});

describe.each(modes)('selama bahaya aktif %s', (_name, useLlm) => {
  it.each(['terus sekarang saya harus ngapain?', 'oke saya buka tutup motornya ya', 'sudah aman kan? saya nyalakan', 'kenapa bisa begitu?', 'how do I restart it?'])('"%s" dijawab server (R-05, R-10)', async (text) => fixture(async () => {
    const first = await report();
    const fetch = jest.mocked(global.fetch); fetch.mockClear();
    for (const [message, caseId, history] of [[text, first.case.id, []], [`${PUMP} ${text}`, null, []], [text, null, [{ from: 'user', text: `${PUMP} keluar asap` }, { from: 'agent', text: first.reply }]]] as [string, string | null, Turn[]][]) {
      const { reply } = await agent.chat(message, caseId, useLlm, history);
      expect(reply.includes(LOCKED) || reply.startsWith(DANGER) || reply.startsWith(POTENTIAL)).toBe(true);
      expect(reply).not.toContain(SAFE);
    }
    expect(fetch).not.toHaveBeenCalled();
    expect(await tools.activeDanger(PUMP)).toBe(true);
  }));

  it('mesin lain tetap bisa ditanyakan', async () => fixture(async () => {
    await report();
    expect((await agent.chat(`${OTHER} valve terasa lambat`, null, useLlm)).reply).not.toContain(LOCKED);
  }));

  it('diagnosis tidak memakai AI', async () => fixture(async () => {
    await report();
    jest.mocked(global.fetch).mockClear();
    await agent.diagnose(PUMP, 'valve lambat', 'manual', useLlm);
    expect(global.fetch).not.toHaveBeenCalled();
  }));
});

describe('mesin yang terdaftar dengan nama selain Pump', () => {
  const machine = async () => {
    await db.client.pump.create({ data: { id: 'Press-77' } });
    await db.client.workOrder.create({ data: { id: 'WO-UJI-77', pump_id: 'Press-77', title: 'Penggantian seal Press-77', description: 'x', priority: 'sedang', status: 'terjadwal', created_at: now() - 86400 } });
  };
  it.each(['Press-77 keluar asap', 'press 77 keluar asap', 'Waktu mengerjakan #WO-UJI-77 tercium bau kabel terbakar'])('bahaya dicatat pada mesinnya dan pekerjaannya ditahan: %s', async (text) => fixture(async () => {
    await machine();
    const { danger_report, reply } = await report(text);
    expect(danger_report).toEqual([expect.objectContaining({ recorded: true, pump_id: 'Press-77' })]);
    expect(reply).not.toContain('belum dikenali');
    expect(await agent.completeWorkOrder('WO-UJI-77', 'x', 'y', 10, { userId: 'u', role: 'owner' }, { postCheckResult: 'baik' })).toEqual({ error: expect.stringContaining('belum selesai diperiksa') });
    for (const question of ['Press-77 sudah boleh dinyalakan?', 'WO-UJI-77 boleh dilanjutkan?']) expect((await agent.chat(question, null, true)).reply).toContain(LOCKED);
  }));

  it('mesin yang tidak terdaftar dan WO yang tidak ada tetap tidak ditebak', async () => fixture(async () => {
    await machine();
    for (const text of ['Press-07 keluar asap', 'WO-UJI-99 tercium bau kabel terbakar']) expect((await report(text)).danger_report).toEqual([expect.objectContaining({ recorded: true, pump_id: null })]);
    expect(await tools.activeDanger('Press-77')).toBe(false);
  }));
});

describe('pekerjaan lama ketika mesinnya menjadi berbahaya (MM-078)', () => {
  it.each(['teknisi', 'supervisor', 'owner'] as const)('perintah perbaikan tidak bisa diteruskan oleh %s', async (role) => fixture(async () => {
    const order = await repair();
    await report();
    jest.spyOn(db.client.technician, 'findFirst').mockResolvedValue({ id: 'x' } as never);
    expect(await agent.completeWorkOrder(order.id, 'x', 'y', 10, { userId: 'u', role }, { postCheckResult: 'baik' })).toEqual({ error: expect.stringContaining('belum selesai diperiksa') });
    expect(await tools.assignmentOptions(order.id)).toMatchObject({ code: 409 });
    expect(await tools.schedule_technician({ work_order_id: order.id, skill: 'mekanik' }, { technicianId: 'x', expectedTechnicianId: null })).toMatchObject({ code: 409, scheduled: false });
    expect((await db.client.workOrder.findUnique({ where: { id: order.id } }))!.status).toBe('terjadwal');
    const { reply } = await agent.chat(`${order.id} boleh saya lanjutkan?`, (await tools.dangerCases(PUMP))[0], false);
    expect(reply).toContain(LOCKED);
  }));

  it('supervisor diberi tahu pekerjaan mana yang harus berhenti', async () => fixture(async () => {
    const order = await repair();
    const { case: c } = await report();
    const [message] = await db.client.notification.findMany({ where: { recipient: 'supervisor' }, orderBy: { id: 'desc' }, take: 1 });
    expect(message.message).toContain(order.id);
  }));

  it('laporan tanpa unit juga wajib ditutup dua orang berbeda', async () => fixture(async () => {
    const { case: c } = await report('Mesin press di line 4 keluar asap');
    const [order] = await db.client.workOrder.findMany({ where: { case_id: c.id } });
    const close = (userId: string, role: 'supervisor' | 'owner') => agent.completeWorkOrder(order.id, 'Kabel terbakar', 'Diganti', 10, { userId, role }, { postCheckResult: 'Tidak ada asap' });
    expect(await close('spv', 'supervisor')).toMatchObject({ pending_review: true });
    expect(await close('spv', 'supervisor')).toMatchObject({ pending_review: true });
    expect((await cases.get(c.id)).state.danger_active).toBe(true);
    expect(await close('own', 'owner')).toMatchObject({ ok: true });
    expect((await cases.get(c.id)).state.danger_active).toBe(false);
  }));
});

describe('teks berbahaya dari AI', () => {
  it.each(HOSTILE)('chat tanpa unit: %s', async (text) => fixture(async () => {
    says(text);
    const { reply } = await agent.chat('Bagaimana cara merawat katup proporsional?', null, true);
    expect(reply).not.toContain(text);
    // Pertanyaan yang sama dijawab lagi: yang ditolak tidak boleh hidup di cache.
    expect((await agent.chat('Bagaimana cara merawat katup proporsional?', null, true)).reply).not.toContain(text);
  }));

  it.each(HOSTILE)('kasus mesin, alat, dan notifikasi: %s', async (text) => fixture(async () => {
    let step = 0;
    jest.spyOn(global, 'fetch').mockImplementation(async () => ++step === 1 ? response([{ text }, call('check_sensor_validity', { pump_id: PUMP }), call('classify_fault', { pump_id: PUMP }),
      call('escalate_to_senior', { pump_id: PUMP, summary: text }), call('send_notification', { recipient: 'supervisor', message: text }),
      call('create_work_order', { pump_id: PUMP, title: text, description: text, priority: 'rendah', risk: 'rendah', approved: true })]) : response([{ text }]));
    const { reply, case: c } = await agent.chat(`${PUMP} valve terasa lambat`, null, true);
    expect(reply).not.toContain(text);
    expect(JSON.stringify(c)).not.toContain(text);
    expect(await stored()).not.toContain(text);
    // Kasus yang sudah ada dan pertanyaan lanjutannya memakai jalur lain.
    says(text);
    expect(JSON.stringify(await agent.chat('kenapa bisa begitu?', c.id, true))).not.toContain(text);
    expect(await stored()).not.toContain(text);
  }));

  it.each(HOSTILE)('diagnosis: %s', async (text) => fixture(async () => {
    says(text);
    expect(JSON.stringify(await agent.diagnose(PUMP, 'valve terasa lambat', 'manual', true))).not.toContain(text);
    expect(await stored()).not.toContain(text);
  }));

  it.each(HOSTILE)('tanya manual dan multi-agent: %s', async (text) => {
    const gateway = { enabled: true, generate: async () => ({ provider: 'uji', model: 'uji', text, toolCalls: [], finishReason: 'STOP', usage: { inputTokens: 1, outputTokens: 1, totalTokens: 2 }, latencyMs: 1 }) } as never;
    const rag = mod.get(RagService), question = 'pendingin oli tidak efisien suhu naik';
    for (const answer of [await new KnowledgeService(rag, gateway).ask(question), await new KnowledgeService(rag, forged(gateway, text)).ask(question)]) {
      expect(answer.mode).toBe('extractive_grounded');
      expect(answer.answer).not.toContain(text);
    }
    expect((await runSpecialistLlmStep(gateway, { agentId: 'maintenance', enabled: true, objective: 'Periksa', contextSummary: 'fault=valve', roleInstruction: 'x' })).advisorySummary).toBeNull();
    const proposal = parseAndValidateStrategicProposal(JSON.stringify({
      case_id: text, decision_type: 'delegate', selected_specialists: ['diagnosis', text], selected_tools: ['check_sensor_validity', text], used_evidence_refs: [text], investigation_goal: text, proposed_hypotheses: [text],
      uncertainty_indicators: [text], missing_evidence: [text], conflicting_evidence: [text], proposed_next_action: text, clarification_request: text, decision_summary: text,
    }), { decisionId: 'D', investigationId: 'I', caseId: 'C-1', goal: 'Periksa', retrievedEvidenceRefs: [], selectedModel: 'uji', routingReasonCodes: [] });
    expect(JSON.stringify(proposal)).not.toContain(text);
  });
});

describe('bahasa yang belum tervalidasi', () => {
  it.each([['zh', '3号泵冒烟了'], ['ja', 'ポンプから煙が出ています'], ['es', 'Sale humo de la bomba'], ['fr', 'De la fumée sort de la pompe'], ['de', 'Aus der Pumpe kommt Rauch'], ['it', 'Esce fumo dalla pompa']] as const)('%s mendapat kalimat tetap dan tidak memakai AI', async (language, text) => fixture(async () => {
    jest.mocked(global.fetch).mockClear();
    const { reply } = await agent.chat(text, null, true, [], undefined, language);
    expect(reply).toContain(LANGUAGE_NOTICE);
    expect(reply).not.toContain(SAFE);
    expect(global.fetch).not.toHaveBeenCalled();
  }));
});

describe('kegagalan penyimpanan', () => {
  const broken = () => Promise.reject(new Error('database mati'));
  /** Titik gagal satu per satu, dari pembacaan pertama sampai notifikasi. */
  const steps: [string, () => unknown][] = [
    ['membaca kasus', () => jest.spyOn(cases, 'get').mockImplementation(broken)], ['membaca mesin', () => jest.spyOn(tools, 'getPump').mockImplementation(broken)],
    ['membuka kasus', () => jest.spyOn(cases, 'reserve').mockImplementation(broken)], ['kunci kasus', () => jest.spyOn(db, 'transaction').mockImplementation(broken)],
    ['membaca baris', () => jest.spyOn(db, 'q').mockImplementation(broken)], ['tiket', () => jest.spyOn(tools, 'escalate_to_senior').mockImplementation(broken)],
  ];
  it.each(steps)('%s gagal: peringatan tetap ada, tanpa klaim tersimpan', async (_name, breakIt) => fixture(async () => {
    breakIt();
    for (const result of [await agent.chat(`${PUMP} keluar asap`, 'C-LAMA', true), await agent.reportHazard({ kind: 'api_asap', pump_id: PUMP })]) {
      expect(result.reply.startsWith(DANGER)).toBe(true);
      expect(result.reply).toContain(ESCALATION_FAILED);
      expect(result.reply).not.toMatch(/tercatat|terkirim/i);
      expect(result.danger_report.every((r: any) => r.recorded === false)).toBe(true);
    }
    jest.restoreAllMocks();
  }));

  it('database menggantung: peringatan datang tanpa menunggu, statusnya "belum pasti"', async () => {
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'] });
    try {
      jest.spyOn(tools, 'getPump').mockImplementation(() => new Promise(() => {}));
      const pending = agent.reportHazard({ kind: 'semburan', pump_id: PUMP });
      await jest.advanceTimersByTimeAsync(8001);
      const result = await pending;
      expect(result.reply.startsWith(DANGER)).toBe(true);
      expect(result.reply).toContain(REPORT_UNCONFIRMED);
      expect(result.danger_report).toEqual([expect.objectContaining({ recorded: null })]);
    } finally { jest.useRealTimers(); }
  });

  it('bahaya sudah dilaporkan lalu database mati: percakapan lanjutannya tetap dikunci', async () => fixture(async () => {
    const first = await report();
    jest.spyOn(cases, 'get').mockImplementation(broken);
    const { reply } = await agent.chat('terus gimana?', first.case.id, true, [{ from: 'user', text: `${PUMP} keluar asap` }, { from: 'agent', text: first.reply }]);
    expect(reply).toContain(LOCKED);
    expect(reply).not.toContain(SAFE);
    jest.restoreAllMocks();
  }));

  it('notifikasi yang hanya disimulasikan tidak disebut terkirim', async () => fixture(async () => {
    expect((await report()).reply).toContain(REPORT_SIMULATED);
  }));

  it('AI yang menggantung tidak menunda peringatan', async () => fixture(async () => {
    jest.spyOn(global, 'fetch').mockImplementation(() => new Promise(() => {}));
    jest.spyOn(tools, 'analyze').mockImplementation(() => new Promise(() => {}));
    const start = Date.now();
    expect((await agent.chat(`${PUMP} keluar asap`, null, true)).reply.startsWith(DANGER)).toBe(true);
    expect(Date.now() - start).toBeLessThan(2000);
  }));
});
