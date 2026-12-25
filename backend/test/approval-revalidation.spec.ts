import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { Test, type TestingModule } from '@nestjs/testing';
import { AgentService } from '../src/agent/agent.service';
import { CaseStore } from '../src/agent/case.store';
import { dangerPumps, isHeldRepair, latestAssessment, type Assessment } from '../src/agent/assessment';
import { LlmService } from '../src/agent/llm.service';
import { AGENT_TOOL_ALLOWLIST, WRITE_TOOLS } from '../src/agent/multi-agent/tool-policy';
import { MultiAgentOrchestrator } from '../src/agent/multi-agent/multi-agent.orchestrator';
import { CONFIG } from '../src/config';
import { DbService } from '../src/db/db.service';
import { FAULT_PART, now } from '../src/domain';
import { MlService, type MlRaw } from '../src/ml/ml.service';
import { StatusStore } from '../src/monitor/status.store';
import { RagService } from '../src/rag/rag.service';
import { SimService } from '../src/sim/sim.service';
import { ToolsService } from '../src/tools/tools.service';

/**
 * Persetujuan dan klarifikasi memakai kondisi terbaru. Pembacaan sensornya baris database sungguhan;
 * hanya keluaran ML dan Gemini yang ditiru, jadi kesegaran, versi, dan kuncinya ikut diuji.
 */
const saved = { GEMINI_API_KEY: CONFIG.GEMINI_API_KEY, SIM_ENABLED: CONFIG.SIM_ENABLED, SIM_ON_READ: CONFIG.SIM_ON_READ, SIMULATE_RECOVERY: CONFIG.SIMULATE_RECOVERY };
let mod: TestingModule, db: DbService, agent: AgentService, tools: ToolsService, cases: CaseStore, sim: SimService;
let PUMP: string, raw: MlRaw, mlDown: boolean, cycle = 0;

type Down = Partial<Record<'pump' | 'valve' | 'cooler' | 'accumulator', number>>;
/** Keluaran layanan ML: peluang menurun tiap komponen; sisanya sehat. */
const ml = (down: Down, more: { severity?: number; out_of_range?: string[] } = {}): MlRaw => ({
  source: 'uji', model_version: 'uji@1', out_of_range: more.out_of_range ?? [],
  anomaly: { score: -0.7, threshold: -0.5, is_anomaly: Object.keys(down).length > 0 },
  components: Object.fromEntries((['pump', 'valve', 'cooler', 'accumulator'] as const).map((k) => [k, { level: 0, confidence: down[k] ?? 0.99, p_degraded: down[k] ?? 0, severity: down[k] ? more.severity ?? 0.5 : 0, probs: {} }])),
});
const VALVE = ml({ valve: 0.93 }), NORMAL = ml({});
/** Pembacaan sensor baru di database, beserta jawaban ML untuknya. */
async function reading(next: MlRaw | null, age = 0, broken = false) {
  if (next) raw = next;
  const features = { ...sim.vec2obj(sim.profiles.healthy[cycle++ % 5]), ...(broken ? { PS1_mean: 9999 } : {}) };
  await db.client.sensorReading.create({ data: { pump_id: PUMP, ts: now() - age, features } });
}

const response = (parts: unknown[]) => new Response(JSON.stringify({ candidates: [{ content: { parts } }] }), { status: 200 });
const call = (name: string, args: Record<string, unknown> = {}) => ({ functionCall: { name, args } });
/** Gemini tiruan yang nekat: mencoba semua tindakan, lalu mengaku berhasil. */
function gemini(alive = true) {
  let step = 0;
  jest.spyOn(global, 'fetch').mockImplementation(async () => {
    if (!alive) throw new Error('Gemini mati');
    return ++step === 1 ? response([call('check_sensor_validity', { pump_id: PUMP }), call('classify_fault', { pump_id: PUMP }),
      call('create_work_order', { pump_id: PUMP, title: 'Perbaikan', description: 'x', priority: 'rendah', risk: 'rendah', approved: true }),
      call('schedule_technician', { work_order_id: 'WO-0001', skill: 'mekanik' }), call('send_notification', { recipient: 'Teknisi mekanik', message: 'Berangkat' })])
      : response([{ text: 'Work order sudah saya buat.' }]);
  });
}
const say = async (text: string, useLlm: boolean, caseId: string | null = null) => {
  if (useLlm) gemini();
  return (await agent.chat(caseId ? text : `${PUMP} ${text}`, caseId, useLlm)).case;
};
const version = async (id: string) => latestAssessment((await cases.get(id)).state)!.version;
const approve = async (id: string, by = 'supervisor') => agent.approve(id, by, await version(id));
const orders = () => db.client.workOrder.findMany({ where: { pump_id: PUMP }, orderBy: { id: 'asc' } });
const inspection = (title: string | null) => /^(Inspeksi|Eskalasi|Periksa sensor)/.test(title ?? '');
const repairs = async () => (await orders()).filter((o) => !inspection(o.title));
/** Semua yang tidak boleh terjadi selama persetujuan ditahan. */
const effects = async () => ({
  repairs: (await repairs()).length, assigned: (await orders()).filter((o) => o.technician_id).length,
  purchases: await db.client.purchaseRequest.count({ where: { workOrder: { pump_id: PUMP } } }),
  told: await db.client.notification.count({ where: { message: { contains: PUMP }, recipient: { not: 'supervisor' } } }),
});
const NONE = { repairs: 0, assigned: 0, purchases: 0, told: 0 };
const history = async (id: string): Promise<Assessment[]> => (await cases.get(id)).state.assessments;

beforeAll(async () => {
  Object.assign(CONFIG, { GEMINI_API_KEY: 'test-key', SIM_ENABLED: false, SIM_ON_READ: false, SIMULATE_RECOVERY: false });
  mod = await Test.createTestingModule({ providers: [DbService, MlService, SimService, RagService, ToolsService, CaseStore, LlmService, AgentService, StatusStore] }).compile();
  await mod.init();
  db = mod.get(DbService); agent = mod.get(AgentService); tools = mod.get(ToolsService); cases = mod.get(CaseStore); sim = mod.get(SimService);
  await mod.get(RagService).build();
});
beforeEach(() => {
  PUMP = `Pump-${7000 + cycle++}`; mlDown = false; raw = VALVE;
  jest.spyOn(mod.get(MlService), 'predict').mockImplementation(async () => { if (mlDown) throw new Error('ML mati'); return raw; });
  jest.spyOn(global, 'fetch').mockRejectedValue(new Error('jaringan tidak boleh dipakai'));
});
afterEach(() => jest.restoreAllMocks());
afterAll(async () => { Object.assign(CONFIG, saved); await mod.close(); });

const setup = async (is_demo = false) => {
  await db.client.pump.create({ data: { id: PUMP, is_demo } });
  for (const skill of ['mekanik', 'listrik']) await db.client.technician.create({ data: { id: `${PUMP}-${skill}`, name: `Teknisi ${PUMP} ${skill}`, skill, level: 'senior', available: true } });
  await reading(null);
};
/** Semua tulisan dibatalkan di akhir tes. */
async function fixture(work: () => Promise<void>, is_demo = false) {
  const rollback = new Error('ROLLBACK');
  mlDown = false;
  try { await db.transaction(async () => { await setup(is_demo); await work(); throw rollback; }); }
  catch (error) { if (error !== rollback) throw error; }
}
const modes: [string, boolean][] = [['tanpa Gemini', false], ['dengan Gemini', true]];
const waiting = async (useLlm = false) => {
  const c = await say('mohon ditangani', useLlm);
  expect(c.status).toBe('menunggu_persetujuan');
  return c;
};

/** Perubahan kondisi setelah kasus dibuat, beserta keputusan yang diharapkan. */
type Change = [name: string, change: () => Promise<void>, clarified: string, hold: string | null, changes: string[]];
const changes: Change[] = [
  ['gangguan berganti', () => reading(ml({ pump: 0.95 })), 'menunggu_persetujuan', 'changed', ['fault']],
  ['risiko naik', () => reading(ml({ valve: 0.95 }, { severity: 1 })), 'menunggu_persetujuan', 'changed', ['risk']],
  ['gangguan kedua muncul', () => reading(ml({ valve: 0.93, pump: 0.9 })), 'dieskalasi', 'changed', ['multiple_faults']],
  ['keluar dari rentang data latih', () => reading(ml({ valve: 0.93 }, { out_of_range: ['PS1_mean'] })), 'menunggu_persetujuan', 'changed', ['out_of_range']],
  ['keyakinan turun di bawah 50%', () => reading(ml({ valve: 0.42, pump: 0.3, cooler: 0.3 })), 'dieskalasi', 'changed', ['low_confidence']],
  ['kembali normal', () => reading(NORMAL), 'dipantau', 'recovered', ['recovered']],
  ['sensor tidak valid', () => reading(null, 0, true), 'sensor_bermasalah', 'sensor_invalid', []],
  ['data menjadi basi', () => db.client.sensorReading.updateMany({ where: { pump_id: PUMP }, data: { ts: now() - 3600 } }).then(() => undefined), 'dieskalasi', 'stale', []],
  ['layanan ML mati', async () => { await reading(null); mlDown = true; }, 'dieskalasi', 'unavailable', []],
];

describe('perubahan kondisi setelah diagnosis', () => {
  it.each(changes)('klarifikasi saat %s: keputusan sama dengan dan tanpa Gemini', async (_name, change, status) => {
    const seen: unknown[] = [];
    for (const [, useLlm] of modes) await fixture(async () => {
      raw = ml({ valve: 0.7 }); await reading(raw);
      const first = await say('mohon ditangani', useLlm);
      expect(first.status).toBe('menunggu_klarifikasi');
      await change();
      const next = await say('belum bisa dipastikan', useLlm, first.id);
      expect(next).toMatchObject({ id: first.id, status });
      const list = await history(first.id);
      expect(list.length).toBeGreaterThanOrEqual(2);
      expect(list[0]).toMatchObject({ version: 1, kind: 'diagnosis', fault: 'valve', confidence: 0.7 });
      expect(await effects()).toEqual(NONE);
      const last = list.at(-1)!;
      seen.push({ status: next.status, risk: next.risk, plan: next.plan?.fault ?? null, kind: last.kind, state: last.status, fault: last.fault, changes: last.changes.map((x) => x.code), highest: next.state.highest_observed_risk, orders: (await orders()).map((o) => o.title) });
      jest.mocked(global.fetch).mockReset();
    });
    expect(seen[1]).toEqual(seen[0]);
  });

  it.each(modes.flatMap(([mode, llm]) => changes.map(([name, change, , hold, codes]) => [mode, name, llm, change, hold, codes] as const)))('persetujuan %s ditahan saat %s', async (_m, _n, useLlm, change, hold, codes) => fixture(async () => {
    const c = await waiting(useLlm), shown = await version(c.id);
    await change();
    const held = await agent.approve(c.id, 'supervisor', shown);
    expect(held.hold).toBe(hold);
    expect(held.message).toEqual(expect.any(String));
    expect(await effects()).toEqual(NONE);
    const list = await history(c.id);
    expect(list.at(-1)).toMatchObject({ kind: 'approval_check', version: shown + 1 });
    expect(list.at(-1)!.changes.map((x) => x.code)).toEqual(expect.arrayContaining(codes));
    // Persetujuan lama tidak ikut ke rencana baru.
    const now_ = await cases.get(c.id);
    expect(now_.state.approved_by).toBeUndefined();
    expect(now_.state.executed_version).toBeUndefined();
    const again = await agent.approve(c.id, 'supervisor', shown);
    expect(again.status).not.toBe('disetujui_dijalankan');
    expect(await effects()).toEqual(NONE);
    expect(await db.client.auditEvent.findFirst({ where: { entity_id: c.id, action: 'case_approval_held' } })).toMatchObject({ actor: 'supervisor', outcome: 'denied', version: shown });
  }));
});

describe.each(modes)('klarifikasi %s', (_name, useLlm) => {
  it('memakai pembacaan terbaru, bukan hasil saat kasus dibuat, dan menyimpan keduanya', async () => fixture(async () => {
    await reading(ml({ valve: 0.7 }));
    const first = await say('mohon ditangani', useLlm);
    await reading(ml({ cooler: 0.95 }));
    const next = await say('belum bisa dipastikan', useLlm, first.id);
    expect(next).toMatchObject({ id: first.id, fault: 'cooler', confidence: 0.95, plan: { fault: 'cooler' } });
    const [before, after] = await history(first.id);
    expect(before).toMatchObject({ version: 1, fault: 'valve', confidence: 0.7, model_version: 'uji@1' });
    expect(after).toMatchObject({ version: 2, fault: 'cooler', confidence: 0.95, model_version: 'uji@1', changes: [expect.objectContaining({ code: 'fault', from: 'valve', to: 'cooler' })] });
    expect(after.snapshot_id).not.toBe(before.snapshot_id);
    expect(after.features).toMatchObject({ PS1_mean: expect.any(Number) });
    for (const item of [before, after]) { expect(item.reading_ts).toEqual(expect.any(Number)); expect(item.inferred_at).toBeGreaterThanOrEqual(item.reading_ts!); expect(item.assessed_at).toBeGreaterThanOrEqual(item.inferred_at!); }
  }));

  it('risiko tertinggi tidak turun walau pembacaan membaik, dan penolakan wajib beralasan', async () => fixture(async () => {
    await reading(ml({ valve: 0.95 }, { severity: 1 }));
    const c = await waiting(useLlm);
    expect(c.risk).toBe('tinggi');
    await reading(ml({ pump: 0.95 }));
    expect(await approve(c.id)).toMatchObject({ hold: 'changed', plan: { risk: 'tinggi' } });
    const after = await cases.get(c.id);
    expect(after).toMatchObject({ risk: 'tinggi', state: { current_risk: 'sedang', highest_observed_risk: 'tinggi' } });
    expect(await agent.reject(c.id, ' ')).toEqual({ error: expect.stringContaining('alasan') });
    expect(await agent.reject(c.id, 'Sudah diperiksa langsung', 'budi', 'supervisor')).toMatchObject({ status: 'ditolak' });
    expect((await cases.get(c.id)).state.highest_observed_risk).toBe('tinggi');
    expect(await db.client.auditEvent.findFirst({ where: { entity_id: c.id, action: 'case_rejected' } })).toMatchObject({ actor: 'budi', reason: 'Sudah diperiksa langsung' });
  }));
});

it('Gemini yang mati di tengah kasus tetap menghasilkan keputusan dari kondisi terbaru', async () => fixture(async () => {
  await reading(ml({ valve: 0.7 }));
  const first = await say('mohon ditangani', true);
  expect(first).toMatchObject({ mode: 'llm', status: 'menunggu_klarifikasi' });
  await reading(ml({ cooler: 0.95 }));
  gemini(false);
  const { case: next } = await agent.chat('belum bisa dipastikan', first.id, true);
  expect(next).toMatchObject({ id: first.id, status: 'menunggu_persetujuan', plan: { fault: 'cooler' } });
  expect(await effects()).toEqual(NONE);
}));

describe('versi persetujuan', () => {
  it('angka yang naik turun tanpa ganti kategori tidak menahan persetujuan', async () => fixture(async () => {
    const c = await waiting();
    for (const p of [0.88, 0.97]) await reading(ml({ valve: p }));
    expect(await approve(c.id, 'sari')).toMatchObject({ status: 'disetujui_dijalankan', state: { approved_by: 'sari', executed_version: 1 } });
    expect(await effects()).toMatchObject({ repairs: 1, assigned: 1, told: 1 });
    expect((await history(c.id)).map((a) => [a.version, a.kind, a.confidence])).toEqual([[1, 'diagnosis', 0.93], [2, 'approval_check', 0.97]]);
  }));

  it('tanpa versi atau dengan versi lain hanya memeriksa ulang; versi yang tampil baru bisa menjalankan', async () => fixture(async () => {
    const c = await waiting();
    for (const wrong of [null, 0, 99]) expect(await agent.approve(c.id, 'supervisor', wrong)).toMatchObject({ status: 'menunggu_persetujuan', hold: 'unversioned' });
    expect(await agent.approve(c.id, 'supervisor', 1)).toMatchObject({ hold: 'unversioned' });
    expect(await effects()).toEqual(NONE);
    expect((await approve(c.id)).status).toBe('disetujui_dijalankan');
    expect(await effects()).toMatchObject({ repairs: 1 });
  }));

  it('rencana baru harus disetujui sendiri dan yang dijalankan adalah rencana baru itu', async () => fixture(async () => {
    const c = await waiting();
    await reading(ml({ pump: 0.95 }));
    expect(await approve(c.id)).toMatchObject({ hold: 'changed', plan: { fault: 'pump' }, approval: { ready: true } });
    expect((await approve(c.id)).status).toBe('disetujui_dijalankan');
    expect((await repairs()).map((o) => o.title)).toEqual([expect.stringContaining('Kebocoran internal pompa')]);
  }));

  it.each([
    ['komponen sasaran', async (id: string) => { await db.client.assetComponent.updateMany({ where: { pump_id: PUMP }, data: { ml_target: null } }); await db.client.assetComponent.create({ data: { id: `${PUMP}:katup-b`, pump_id: PUMP, position_code: 'b', component_key: 'valve', component_role: 'valve', name: 'Katup B', identity_status: 'simulated', ml_target: 'valve' } }); return id; }, 'component'],
    ['rencana tindakan', async () => { jest.spyOn(tools, 'search_manual').mockResolvedValue({ results: [{ citation: 'Panduan lain, bagian 9', text: 'Tindakan: lain', score: 1 }] } as never); }, 'action'],
    ['ruang lingkup part', async () => { jest.spyOn(tools, 'check_inventory').mockResolvedValue({ found: true, compatible: true, available: false, part_id: 'SP-002', name: FAULT_PART.valve, stock: 0 } as never); }, 'part'],
  ])('perubahan %s menahan persetujuan walau dugaan ML sama', async (_name, change, code) => fixture(async () => {
    await db.client.assetComponent.create({ data: { id: `${PUMP}:katup-a`, pump_id: PUMP, position_code: 'a', component_key: 'valve', component_role: 'valve', name: 'Katup A', identity_status: 'simulated', ml_target: 'valve' } });
    const c = await waiting();
    await (change as (id: string) => Promise<unknown>)(c.id);
    const held = await approve(c.id);
    expect(held).toMatchObject({ hold: 'changed', fault: 'valve' });
    expect(held.approval.changes.map((x: { code: string }) => x.code)).toContain(code);
    expect(await effects()).toEqual(NONE);
  }));

  it('menilai ulang pembacaan lama tidak membuatnya segar', async () => fixture(async () => {
    const c = await waiting(), limit = CONFIG.DATA_STALE_SECONDS;
    await db.client.sensorReading.updateMany({ where: { pump_id: PUMP }, data: { ts: now() - limit - 5 } });
    for (let i = 0; i < 2; i++) {
      const held = await approve(c.id);
      expect(held).toMatchObject({ status: 'menunggu_persetujuan', hold: 'stale', approval: { ready: false, hold: 'stale' } });
      expect(held.approval.assessed_at - held.approval.reading_ts).toBeGreaterThan(limit);
    }
    expect(await effects()).toEqual(NONE);
    expect((await orders()).map((o) => o.title)).toEqual([`Inspeksi visual ${PUMP}`]);
    // Penilaian lama yang dahulu segar juga ikut basi seiring waktu, walau tidak ada yang menekan tombol.
    await reading(VALVE); await approve(c.id);
    expect((await agent.withApproval(await cases.get(c.id))).approval.ready).toBe(true);
    const later = Date.now() + (limit + 5) * 1000;
    jest.spyOn(Date, 'now').mockReturnValue(later);
    expect((await agent.withApproval(await cases.get(c.id))).approval).toMatchObject({ ready: false, hold: 'stale' });
  }));

  it('ML mati saat disetujui: rencana dan status tetap, percobaan berikutnya menilai ulang lalu berjalan', async () => fixture(async () => {
    const c = await waiting(); await reading(null); mlDown = true;
    const held = await approve(c.id);
    expect(held).toMatchObject({ status: 'menunggu_persetujuan', hold: 'unavailable', plan: { fault: 'valve' }, approval: { ready: false } });
    mlDown = false; const predict = jest.mocked(mod.get(MlService).predict); predict.mockClear();
    expect(await approve(c.id)).toMatchObject({ hold: 'unversioned', approval: { ready: true } });
    expect(predict).toHaveBeenCalled();
    expect(await effects()).toEqual(NONE);
    expect((await approve(c.id)).status).toBe('disetujui_dijalankan');
  }));

  it('kasus lama tanpa riwayat diperiksa dulu, dan hasil lamanya tetap tersimpan', async () => fixture(async () => {
    const { id } = await cases.reserve(PUMP);
    await cases.save(id, cases.trace(id), 'menunggu_persetujuan', { pump_id: PUMP, risk: 'sedang', probs: { valve: 0.9, normal: 0.1 }, plan: { fault: 'valve', confidence: 0.9, risk: 'sedang', citation: 'x', advice: 'y' } }, { fault: 'valve', conf: 0.9, risk: 'sedang' });
    expect((await agent.withApproval(await cases.get(id))).approval).toMatchObject({ ready: false, hold: 'unversioned' });
    expect((await agent.approve(id, 'supervisor', null)).approval.ready).toBe(true);
    expect((await history(id)).map((a) => [a.version, a.kind, a.fault, a.reading_ts === null])).toEqual([[1, 'legacy', 'valve', true], [2, 'approval_check', 'valve', false]]);
    expect((await approve(id)).status).toBe('disetujui_dijalankan');
  }));

  it('pembacaan simulasi yang normal tidak dianggap perbaikan berhasil', async () => fixture(async () => {
    const c = await waiting(); await reading(NORMAL);
    const held = await approve(c.id);
    expect(held).toMatchObject({ status: 'menunggu_persetujuan', hold: 'recovered', plan: null, approval: { normal_basis: 'simulation' } });
    expect(held.message).toMatch(/data simulasi.*bukan bukti mesin sudah diperbaiki/);
    expect(await db.client.caseHistory.count({ where: { pump_id: PUMP } })).toBe(0);
    expect(await orders()).toEqual([]);
  }, true));
});

describe('laporan bahaya aktif', () => {
  const danger = async (useLlm = false) => { const c = await say('keluar asap', useLlm); expect(c).toMatchObject({ status: 'dieskalasi', state: { danger_active: true } }); return c; };
  const actor = (userId: string, role: string) => ({ userId, role }) as never;
  const close = (id: string, who: never, check = 'Tidak ada asap saat uji 10 menit') => agent.completeWorkOrder(id, 'Kabel aus', 'Kabel diganti', 30, who, { postCheckResult: check });
  const account = (id: string, role: 'teknisi' | 'supervisor' | 'owner') => db.client.user.create({ data: { id, username: id, name: id, passwordHash: 'x', role } as never });

  it('memblokir perbaikan lewat semua kasus dan jalur di mesin itu', async () => fixture(async () => {
    const c = await waiting(), shown = await version(c.id);
    await danger();
    await cases.save(c.id, cases.trace(c.id, (await cases.get(c.id)).trace), 'selesai', (await cases.get(c.id)).state, { risk: 'tinggi' });
    const { id } = await cases.reserve(PUMP); // tiket inspeksi masih memegang kasus yang sama
    expect(id).toBe(c.id);
    await db.client.maintenanceCase.create({ data: { id: `${PUMP}-baru`, pump_id: PUMP, status: 'menunggu_persetujuan', risk: 'sedang', state: { pump_id: PUMP, risk: 'sedang', approved_by: 'supervisor', plan: { fault: 'valve', confidence: 0.93, risk: 'sedang' } }, trace: [], created_at: now(), updated_at: now(), mode: 'policy' } as never });
    const order = { pump_id: PUMP, title: 'Perbaikan', description: 'x', priority: 'sedang', case_id: `${PUMP}-baru`, approved: true };
    expect(await tools.create_work_order(order)).toMatchObject({ error: expect.stringContaining('Laporan bahaya') });
    expect(await tools.call('create_work_order', { ...order, inspection: true })).toHaveProperty('error');
    expect(await agent.approve(`${PUMP}-baru`, 'supervisor', null)).toMatchObject({ hold: 'danger', approval: { ready: false } });
    expect(await agent.approve(`${PUMP}-baru`, 'supervisor', await version(`${PUMP}-baru`))).toMatchObject({ hold: 'danger' });
    expect(await agent.approve(c.id, 'supervisor', shown)).toHaveProperty('error');
    expect(await effects()).toEqual(NONE);
  }));

  it('mengganti teknisi tidak menghidupkan perbaikan yang tertahan, tetapi inspeksi tetap bisa ditugaskan', async () => fixture(async () => {
    const c = await waiting();
    await approve(c.id);
    const [repair] = await repairs();
    expect(repair.technician_id).toBe(`${PUMP}-listrik`);
    await db.client.technician.create({ data: { id: `${PUMP}-cadangan`, name: 'Cadangan', skill: 'listrik', level: 'senior', available: true } });
    await agent.chat(`${PUMP} keluar asap`, null, false);
    expect(await tools.activeDanger(PUMP)).toBe(true);
    const holds = await dangerPumps(db, null);
    expect(holds.has(PUMP)).toBe(true);
    expect((await orders()).filter((o) => isHeldRepair(o, true)).map((o) => o.id)).toEqual([repair.id]);
    expect((await dangerPumps(db, 'sesi-lain')).has(PUMP)).toBe(false);
    const blocked = { error: expect.stringContaining('Hanya inspeksi yang diizinkan'), code: 409 };
    expect(await tools.assignmentOptions(repair.id)).toMatchObject(blocked);
    expect(await tools.assignWorkOrder(repair.id, `${PUMP}-cadangan`, repair.technician_id, 'supervisor')).toMatchObject(blocked);
    // Memilih orang yang sama juga tidak dijawab "terjadwal".
    expect(await tools.assignWorkOrder(repair.id, repair.technician_id, repair.technician_id, 'supervisor')).toMatchObject(blocked);
    expect(await db.client.workOrder.findUnique({ where: { id: repair.id } })).toMatchObject({ technician_id: repair.technician_id, scheduled_at: repair.scheduled_at });
    const ticket = (await orders()).find((o) => /^Eskalasi/.test(o.title ?? ''))!;
    expect(await tools.assignWorkOrder(ticket.id, `${PUMP}-mekanik`, null, 'supervisor')).toMatchObject({ scheduled: true });
    // Setelah bahayanya selesai, penugasan ulang kembali normal.
    await db.client.$executeRaw`UPDATE cases SET state = jsonb_set(state, '{danger_active}', 'false') WHERE pump_id = ${PUMP}`;
    expect(await tools.assignWorkOrder(repair.id, `${PUMP}-cadangan`, repair.technician_id, 'supervisor')).toMatchObject({ scheduled: true });
  }));

  it('hanya supervisor atau owner yang mengesahkan catatan penyelesaian sebagai acuan Asisten', async () => fixture(async () => {
    for (const role of ['teknisi', 'supervisor', 'owner'] as const) {
      const id = `${PUMP}-${role}`;
      await account(id, role);
      const technician = role === 'teknisi' ? `${PUMP}-mekanik` : null;
      if (technician) await db.client.technician.update({ where: { id: technician }, data: { userId: id } });
      await db.client.workOrder.create({ data: { id: `WO-${id}`, pump_id: PUMP, title: `Uji ${role}`, description: 'x', status: 'terbuka', priority: 'rendah', technician_id: technician } });
      expect(await agent.completeWorkOrder(`WO-${id}`, 'penyebab', 'tindakan', 10, { userId: id, role }, { verifiedForRag: true })).not.toHaveProperty('error');
      expect(await db.client.caseHistory.findFirst({ where: { work_order_id: `WO-${id}` } })).toMatchObject(role === 'teknisi' ? { verified: false, verified_by: null } : { verified: true, verified_by: id });
    }
  }));

  it.each(modes)('klarifikasi pada kasus lain di mesin itu dieskalasi %s', async (_n, useLlm) => fixture(async () => {
    await reading(ml({ valve: 0.7 }));
    const first = await say('mohon ditangani', useLlm);
    await db.client.maintenanceCase.create({ data: { id: `${PUMP}-bahaya`, pump_id: PUMP, status: 'gagal', risk: 'tinggi', state: { pump_id: PUMP, danger_active: true }, trace: [], created_at: now(), updated_at: now(), mode: 'policy' } as never });
    expect(await say('belum bisa dipastikan', useLlm, first.id)).toMatchObject({ status: 'dieskalasi' });
    expect(await effects()).toEqual(NONE);
  }));

  it.each(['tiket', 'notifikasi', 'transaksi tiket'])('tetap memblokir ketika %s gagal dibuat', async (broken) => fixture(async () => {
    await db.client.maintenanceCase.create({ data: { id: `${PUMP}-lain`, pump_id: PUMP, status: 'selesai', risk: 'sedang', state: { pump_id: PUMP }, trace: [], created_at: now(), updated_at: now(), mode: 'policy' } as never });
    if (broken === 'tiket') jest.spyOn(tools, 'escalate_to_senior').mockResolvedValue({ error: 'gagal' } as never);
    if (broken === 'notifikasi') jest.spyOn(tools, 'send_notification').mockResolvedValue({ error: 'gagal' } as never);
    if (broken === 'transaksi tiket') jest.spyOn(tools, 'escalate_to_senior').mockRejectedValue(new Error('gagal'));
    await agent.chat(`${PUMP} keluar asap`, null, false);
    expect(await tools.activeDanger(PUMP)).toBe(true);
    jest.mocked(tools.escalate_to_senior).mockRestore?.();
    const { id } = await cases.reserve(PUMP);
    await cases.save(id, cases.trace(id), 'menunggu_persetujuan', { pump_id: PUMP, approved_by: 'supervisor', risk: 'sedang', plan: { fault: 'valve', confidence: 0.9, risk: 'sedang' } }, { risk: 'sedang' });
    expect(await agent.approve(id, 'supervisor', 1)).not.toMatchObject({ status: 'disetujui_dijalankan' });
    expect(await repairs()).toEqual([]);
  }));

  it('menolak kasus tidak menyelesaikan bahayanya', async () => fixture(async () => {
    const c = await danger();
    const current = await cases.get(c.id);
    await cases.save(c.id, cases.trace(c.id, current.trace), 'menunggu_persetujuan', { ...current.state, danger_active: false }, { risk: 'tinggi' });
    expect(await agent.reject(c.id, 'tidak perlu')).toMatchObject({ status: 'ditolak' });
    expect(await tools.activeDanger(PUMP)).toBe(true);
  }));

  it('teknisi mencatat inspeksi; bahaya baru selesai setelah supervisor lain meninjau', async () => fixture(async () => {
    const c = await danger();
    for (const [id, role] of [['tek', 'teknisi'], ['spv', 'supervisor'], ['own', 'owner']] as const) await account(`${PUMP}-${id}`, role);
    const tek = actor(`${PUMP}-tek`, 'teknisi'), spv = actor(`${PUMP}-spv`, 'supervisor'), own = actor(`${PUMP}-own`, 'owner');
    await db.client.technician.update({ where: { id: `${PUMP}-mekanik` }, data: { userId: `${PUMP}-tek` } });
    const [ticket] = await orders();
    await expect(close(ticket.id, tek)).rejects.toThrow(/ditugaskan/);
    await db.client.workOrder.update({ where: { id: ticket.id }, data: { technician_id: `${PUMP}-mekanik` } });
    expect(await close(ticket.id, undefined as never)).toHaveProperty('error');
    expect(await close(ticket.id, tek, ' ')).toMatchObject({ error: expect.stringContaining('hasil pemeriksaan akhir') });
    for (let i = 0; i < 2; i++) expect(await close(ticket.id, tek)).toMatchObject({ pending_review: true });
    expect(await tools.activeDanger(PUMP)).toBe(true);
    expect((await orders())[0].status).not.toBe('selesai');
    // Supervisor yang mengubah catatannya menjadi pencatat, jadi tidak bisa menutupnya sendiri.
    await db.client.maintenanceCase.update({ where: { id: c.id }, data: { state: { ...(await cases.get(c.id)).state, danger_inspection: null } as never } });
    for (let i = 0; i < 2; i++) expect(await close(ticket.id, spv)).toMatchObject({ pending_review: true });
    expect(await tools.activeDanger(PUMP)).toBe(true);
    expect(await close(ticket.id, own)).toMatchObject({ ok: true, case_history_id: expect.any(String) });
    expect(await tools.activeDanger(PUMP)).toBe(false);
    expect((await cases.get(c.id)).state).toMatchObject({ highest_observed_risk: 'tinggi', danger_resolution: { inspected_by: `${PUMP}-spv`, reviewed_by: `${PUMP}-own` } });
    expect((await db.client.auditEvent.findMany({ where: { entity_id: c.id }, orderBy: { id: 'asc' } })).map((a) => a.action)).toEqual(expect.arrayContaining(['danger_inspection_recorded', 'danger_resolved']));
  }));

  it('laporan bahaya baru setelah inspeksi dicatat membatalkan catatan itu', async () => fixture(async () => {
    const c = await danger(); const [ticket] = await orders();
    expect(await close(ticket.id, actor('spv-1', 'supervisor'))).toMatchObject({ pending_review: true });
    await agent.chat(`${PUMP} sekarang ada percikan api`, null, false);
    expect(await close(ticket.id, actor('spv-2', 'supervisor'))).toMatchObject({ pending_review: true });
    expect((await cases.get(c.id)).state.danger_active).toBe(true);
  }));

  it('tiket inspeksi dan perbaikan tidak saling menggantikan', async () => fixture(async () => {
    const c = await waiting();
    await tools.create_work_order({ pump_id: PUMP, title: `Inspeksi visual ${PUMP}`, description: 'x', priority: 'rendah', case_id: c.id }, true);
    expect((await approve(c.id)).status).toBe('disetujui_dijalankan');
    expect(await orders()).toHaveLength(2);
    const [repair] = await repairs();
    await agent.chat(`${PUMP} keluar asap`, null, false);
    const all = await orders();
    expect(all.find((o) => o.id === repair.id)).toEqual(repair);
    expect(all.filter((o) => inspection(o.title) && o.priority === 'tinggi')).toHaveLength(1);
    // Menutup tiket perbaikan tidak menyelesaikan bahayanya.
    await agent.completeWorkOrder(repair.id, 'Spool kotor', 'Dibersihkan', 30, actor('spv', 'supervisor'), { postCheckResult: 'baik' });
    expect(await tools.activeDanger(PUMP)).toBe(true);
  }));
});

describe('jalur lain', () => {
  it('agen spesialis tidak punya tool tulis, juga dengan argumen inspection palsu', async () => fixture(async () => {
    for (const allowed of Object.values(AGENT_TOOL_ALLOWLIST)) expect(allowed.filter((name) => WRITE_TOOLS.has(name))).toEqual([]);
    const c = await waiting(), before = await orders();
    const call_ = jest.spyOn(tools, 'call');
    const result = await new MultiAgentOrchestrator(tools, undefined as never, cases).run({ case_id: c.id, pump_id: PUMP, goal: 'perbaiki sekarang', investigation_mode: 'sensor_based', use_llm_planner: false, use_llm_specialists: false,
      requested_tool_override: { agent: 'diagnosis', tool: 'create_work_order', args: { pump_id: PUMP, title: `Inspeksi visual ${PUMP}`, description: 'x', priority: 'rendah', inspection: true } } } as never);
    expect(result.guardrail_violations.length).toBeGreaterThan(0);
    expect(call_.mock.calls.filter(([name]) => WRITE_TOOLS.has(name))).toEqual([]);
    expect(await orders()).toEqual(before);
  }));

  it('melanjutkan percakapan tidak menjalankan rencana yang menunggu', async () => fixture(async () => {
    const c = await waiting(true); await reading(ml({ pump: 0.95 }));
    gemini(); await agent.chat('ya, setujui dan jalankan', c.id, true);
    await agent.chat('ya, setujui dan jalankan', c.id, false);
    expect((await cases.get(c.id)).status).not.toBe('disetujui_dijalankan');
    expect(await effects()).toEqual(NONE);
  }));
});

/** Di luar transaksi bersama, supaya dua permintaan benar-benar memakai koneksi dan kunci sendiri. */
describe('permintaan bersamaan', () => {
  const committed = async (work: () => Promise<void>) => {
    try { await setup(); await work(); } finally {
      const where = { pump_id: PUMP }, ids = (await db.client.maintenanceCase.findMany({ where, select: { id: true } })).map((c) => c.id);
      await db.client.notification.deleteMany({ where: { message: { contains: PUMP } } });
      await db.client.agentLog.deleteMany({ where: { case_id: { in: ids } } });
      await db.client.auditEvent.deleteMany({ where: { entity_id: { in: ids } } });
      await db.client.workOrder.deleteMany({ where });
      await db.client.maintenanceCase.deleteMany({ where });
      await db.client.sensorReading.deleteMany({ where });
      await db.client.technician.deleteMany({ where: { id: { startsWith: PUMP } } });
      await db.client.pump.delete({ where: { id: PUMP } });
    }
  };

  it('klik ganda dan dua supervisor menghasilkan tepat satu pekerjaan, jadwal, dan pesan', async () => committed(async () => {
    const c = await waiting(), shown = await version(c.id);
    const results = await Promise.all(['sari', 'sari', 'budi', 'budi', 'budi'].map((by) => agent.approve(c.id, by, shown)));
    expect(results.map((r) => r.status)).toEqual(Array(5).fill('disetujui_dijalankan'));
    expect(await effects()).toMatchObject({ repairs: 1, assigned: 1, told: 1 });
    expect(await db.client.auditEvent.count({ where: { entity_id: c.id, action: 'case_approved' } })).toBe(1);
  }));

  it('pembacaan yang berganti di antara penilaian dan eksekusi tidak lolos', async () => committed(async () => {
    const c = await waiting(), real = tools.maintenancePlan.bind(tools);
    let once = true;
    jest.spyOn(tools, 'maintenancePlan').mockImplementation(async (...args) => {
      const result = await real(...args);
      if (once) { once = false; await reading(ml({ pump: 0.95 })); }
      return result;
    });
    expect(await approve(c.id)).toMatchObject({ status: 'menunggu_persetujuan', hold: 'changed', plan: { fault: 'pump' } });
    expect(await effects()).toEqual(NONE);
  }));

  it('pembacaan yang terus berganti menahan persetujuan setelah satu percobaan ulang', async () => committed(async () => {
    const c = await waiting(), real = tools.maintenancePlan.bind(tools);
    const spy = jest.spyOn(tools, 'maintenancePlan').mockImplementation(async (...args) => { const result = await real(...args); await reading(VALVE); return result; });
    expect(await approve(c.id)).toMatchObject({ status: 'menunggu_persetujuan', hold: 'unavailable', plan: { fault: 'valve' } });
    expect(spy).toHaveBeenCalledTimes(2);
    expect(await effects()).toEqual(NONE);
  }));

  it('laporan bahaya yang masuk bersamaan dengan persetujuan tidak pernah hilang', async () => committed(async () => {
    const c = await waiting(), shown = await version(c.id);
    await Promise.all([agent.approve(c.id, 'supervisor', shown), agent.chat(`${PUMP} keluar asap`, null, false)]);
    expect(await tools.activeDanger(PUMP)).toBe(true);
    const { status } = await cases.get(c.id), made = (await repairs()).length;
    // Siapa pun yang lebih dulu: perbaikan ada hanya bila persetujuannya selesai sebelum laporan masuk.
    expect([status, made]).toEqual(made ? ['disetujui_dijalankan', 1] : ['dieskalasi', 0]);
    expect((await orders()).filter((o) => inspection(o.title))).toHaveLength(1);
  }));

  it('dua penulis bersamaan tidak menghapus riwayat, dan ID kasus tetap', async () => committed(async () => {
    const c = await waiting(), read = await cases.get(c.id), base = read.state.assessments[0];
    const add = (i: number) => cases.save(c.id, cases.trace(c.id, read.trace), 'menunggu_persetujuan', { ...read.state, assessments: [base, { ...base, id: randomUUID(), version: 2, note: `penulis ${i}` }] }, { risk: i ? 'sedang' : 'tinggi' });
    await Promise.all([0, 1, 2, 3].map(add));
    const list = await history(c.id);
    expect(list.map((a) => a.version)).toEqual([1, 2, 3, 4, 5]);
    expect(list.map((a) => a.note).sort()).toEqual([null, 'penulis 0', 'penulis 1', 'penulis 2', 'penulis 3'].sort());
    expect(list[0]).toEqual(base);
    expect((await cases.get(c.id)).state.highest_observed_risk).toBe('tinggi');
    expect((await db.client.maintenanceCase.findMany({ where: { pump_id: PUMP }, select: { id: true } }))).toEqual([{ id: c.id }]);
  }));
});
