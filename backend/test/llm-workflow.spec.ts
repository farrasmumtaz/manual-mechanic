import 'reflect-metadata';
import { Test, type TestingModule } from '@nestjs/testing';
import { AgentService } from '../src/agent/agent.service';
import { CaseStore } from '../src/agent/case.store';
import { LlmService, unsourcedFigures } from '../src/agent/llm.service';
import { ApiController } from '../src/api/api.controller';
import { DbService } from '../src/db/db.service';
import { MlService, type Analysis } from '../src/ml/ml.service';
import { StatusStore } from '../src/monitor/status.store';
import { MonitorService } from '../src/monitor/monitor.service';
import { RagService } from '../src/rag/rag.service';
import { SimService } from '../src/sim/sim.service';
import { ToolsService } from '../src/tools/tools.service';
import { CONFIG } from '../src/config';
import { UNIT_MENTION } from '../src/domain';

const response = (parts: unknown[]) => new Response(JSON.stringify({ candidates: [{ content: { parts } }] }), { status: 200 });
const call = (name: string, args: Record<string, unknown>) => ({ functionCall: { name, args } });
const order = { pump_id: 'Pump-91', title: 'Ganti seal', description: 'Perbaikan pompa', priority: 'rendah', risk: 'rendah', approved: true, inspection: true };
let testModule: TestingModule, db: DbService, agent: AgentService, llm: LlmService, tools: ToolsService, cases: CaseStore;
let diagnosis: Analysis;
const oldKey = CONFIG.GEMINI_API_KEY;

beforeAll(async () => {
  CONFIG.GEMINI_API_KEY = 'test-key';
  testModule = await Test.createTestingModule({ providers: [DbService, MlService, SimService, RagService, ToolsService, CaseStore, LlmService, AgentService, StatusStore] }).compile();
  await testModule.init();
  db = testModule.get(DbService); agent = testModule.get(AgentService); llm = testModule.get(LlmService); tools = testModule.get(ToolsService); cases = testModule.get(CaseStore);
  await testModule.get(RagService).build();
});
beforeEach(() => {
  diagnosis = {
    ready: true, label: 'pump', confidence: 0.95, probs: { pump: 0.95, normal: 0.05 }, flags: [], source: 'test',
    is_anomaly: true, anomaly_score: -0.7, threshold: -0.5,
    components: { pump: { severity: 1, level: 2, confidence: 0.95, p_degraded: 0.95, probs: { '2': 0.95 } } },
  };
  jest.spyOn(tools, 'analyze').mockImplementation(async () => diagnosis);
  jest.spyOn(tools, 'check_sensor_validity').mockResolvedValue({ valid: true, suspect_sensors: [] });
});
afterEach(() => jest.restoreAllMocks());
afterAll(async () => { CONFIG.GEMINI_API_KEY = oldKey; await testModule.close(); });

it('keeps general chat out of cases and only exposes read-only tools', async () => fixture(async () => {
  const before = await db.client.maintenanceCase.count();
  const fetch = jest.spyOn(global, 'fetch').mockResolvedValueOnce(response([{ text: 'Prioritas berdasarkan risiko; belum ada tindakan dijalankan.' }]));
  const result = await llm.chat('Urutan prioritas penanganan');
  expect(result.case).toBeNull();
  expect(await db.client.maintenanceCase.count()).toBe(before);
  const body = JSON.parse(String(fetch.mock.calls[0][1]?.body));
  expect(body.tools[0].function_declarations.map((tool: { name: string }) => tool.name)).not.toContain('create_work_order');
}));

it('offers a named product manual only outside unit cases and always appends the applicability notice', async () => fixture(async () => {
  const fetch = jest.spyOn(global, 'fetch')
    .mockResolvedValueOnce(response([call('search_manual', { query: 'masa simpan akumulator' })]))
    .mockResolvedValueOnce(response([{ text: 'Maksimum lima tahun. Panas merusak bladder (bagian 4.2).' }]))
    .mockResolvedValueOnce(response([{ text: 'Maksimum lima tahun (bagian 5.2).' }]))
    .mockResolvedValueOnce(response([call('search_manual', { query: 'masa simpan akumulator HAB' })]))
    .mockResolvedValueOnce(response([{ text: 'Perlu verifikasi unit.' }]));
  const sent = (index: number) => JSON.parse(String(fetch.mock.calls[index][1]?.body)).contents.at(-1).parts[0].functionResponse.response.result;
  const general = await llm.chat('Berapa lama masa simpan HAB?');
  expect(sent(1).product_reference.results[0].text).toContain('lima tahun');
  // Seluruh manual ikut, termasuk bagian yang tidak memuat kata pencarian.
  expect(sent(1).product_reference.results).toHaveLength(sent(1).product_reference.sections.length);
  expect(general.reply).toContain('Belum tentu cocok dengan unit Anda');
  // Draf diperiksa ulang terhadap kutipan tanpa tool; hasil pemeriksaan yang ditampilkan.
  const check = JSON.parse(String(fetch.mock.calls[2][1]?.body));
  expect(check.tools).toBeUndefined();
  expect(check.contents[0].parts[0].text).toContain('Panas merusak bladder');
  expect(check.contents[0].parts[0].text).toContain('batas masa simpan maksimum lima tahun');
  expect(general.reply).toContain('(bagian 5.2)');
  expect(general.reply).not.toContain('bladder (bagian 4.2)');
  const unit = await llm.chat('Pump-91 masa simpan HAB?');
  expect(sent(4)).not.toHaveProperty('product_reference');
  expect(fetch).toHaveBeenCalledTimes(5);
  expect(unit.reply).not.toContain('Khusus ');
}));

it('hands general questions the matching manual text up front and has unlabelled figures without a source rewritten', async () => fixture(async () => {
  const fetch = jest.spyOn(global, 'fetch')
    .mockResolvedValueOnce(response([{ text: 'Cek setelan tekanan. Batas suhu koil 155 derajat.' }]))
    .mockResolvedValueOnce(response([{ text: 'Cek setelan tekanan kerja dulu.' }]))
    .mockResolvedValueOnce(response([{ text: 'Pengetahuan umum, bukan dari manual: suhu lazim 45 derajat.' }]));
  const sent = (index: number) => JSON.stringify(JSON.parse(String(fetch.mock.calls[index][1]?.body)).contents);
  expect((await llm.chat('press loyo gak kuat neken, cek apa dulu')).reply).toBe('Cek setelan tekanan kerja dulu.');
  expect(sent(0)).toContain('tekanan kerja disetel terlalu rendah');
  expect(sent(0)).toContain('Jangan meminta ID unit atau nama mesin sebelum menjawab');
  expect(sent(1)).toContain('155 derajat. Tulis ulang');
  await llm.chat('Siapa presiden Indonesia?');
  expect(sent(2)).toContain('Tidak ada bagian yang cocok.');
  expect(fetch).toHaveBeenCalledTimes(3);
}));

it('reads open work orders from the system but leaves safety questions about stock to the LLM', async () => fixture(async () => {
  const fetch = jest.spyOn(global, 'fetch').mockResolvedValue(response([{ text: 'Tidak boleh, ratingnya di bawah tekanan kerja.' }]));
  expect((await agent.chat('work order apa aja yang masih kebuka?', null, true)).reply).toMatch(/work order terbuka/i);
  expect(fetch).not.toHaveBeenCalled();
  expect((await agent.chat('stok selang tinggal yg 150 bar, mesin 210 bar, pasang dulu bisa?', null, true)).reply).toContain('Tidak boleh');
  expect((await agent.chat('stok seal kit yang bisa dipakai berapa?', null, true)).reply).toMatch(/^Stok: /);
}));

it.each([
  ['Unit 3 oli panas', '3'], ['cek Pump-091, tekanan turun', '91'], ['pompa 2, bunyi kasar', '2'],
  ['pompa 40 liter/menit, piston 100 mm', undefined], ['daya motor untuk pompa 60 lpm pada 180 bar', undefined], ['pompa 2 bulan udah jebol', undefined], ['pompa 7,5 kW', undefined],
])('reads a unit number but not a measurement in: %s', (message, id) => {
  expect(message.match(UNIT_MENTION)?.[1]).toBe(id);
});

it('joins answer parts without breaking words', async () => fixture(async () => {
  jest.spyOn(global, 'fetch').mockResolvedValueOnce(response([{ text: 'Mode stand' }, { text: 'by normal.' }]));
  expect((await llm.chat('Tekanan rendah saat pompa siaga normal?')).reply).toBe('Mode standby normal.');
}));

it('finds figures with a unit that no source contains', () => {
  const sources = 'Ganti selang setelah enam tahun. Suhu 30 hingga 60 derajat, 210 bar.';
  expect(unsourcedFigures('Ganti tiap 6 tahun, suhu 30-60 °C, tekanan 210 bar, langkah 9.', sources)).toEqual([]);
  expect(unsourcedFigures('Suhu 80 hingga 100 derajat, tekanan 250 bar.', sources)).toEqual(['80 hingga 100 derajat', '250 bar']);
});

it('reuses a manual-only answer without calling the LLM, but never for live data or follow-ups', async () => fixture(async () => {
  const fetch = jest.spyOn(global, 'fetch')
    .mockResolvedValueOnce(response([call('search_manual', { query: 'LOTO' })]))
    .mockResolvedValueOnce(response([{ text: 'LOTO mengunci sumber energi.' }]));
  const first = await llm.chat('Apa itu LOTO?');
  const history = [{ from: 'user', text: 'Oli panas' }, { from: 'agent', text: 'Periksa pendingin.' }];
  expect(await llm.chat('  apa itu  loto', history)).toEqual(first);
  expect(fetch).toHaveBeenCalledTimes(2);

  for (const [question, tool, args] of [['Seal kit masih ada berapa?', 'check_inventory', { part_name: 'seal' }], ['Kenapa begitu?', 'search_manual', { query: 'pompa hidrolik' }]] as const) {
    for (let i = 0; i < 2; i++) {
      fetch.mockClear().mockResolvedValueOnce(response([call(tool, args)])).mockResolvedValueOnce(response([{ text: `Jawaban ${i}` }]));
      expect((await llm.chat(question)).reply).toBe(`Jawaban ${i}`);
      expect(fetch).toHaveBeenCalledTimes(2);
    }
  }
}));

it('cuts a silent cloud call at 15 seconds and retries it once before falling back', async () => fixture(async () => {
  const limits = jest.spyOn(AbortSignal, 'timeout');
  const silent = Object.assign(new Error('The operation was aborted due to timeout'), { name: 'TimeoutError' });
  const fetch = jest.spyOn(global, 'fetch').mockRejectedValueOnce(silent).mockResolvedValueOnce(response([{ text: 'Terjawab.' }]));
  expect((await llm.chat('Jelaskan fungsi pompa')).reply).toBe('Terjawab.');
  expect(limits.mock.calls.map(([ms]) => ms)).toEqual([15000, 15000]);
  fetch.mockReset().mockRejectedValue(silent);
  const fallback = await agent.chat('Siapa yang boleh melepas gembok LOTO?', null, true);
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(fallback.reply).toContain('memasang gembok');
}));

it('sends a silent cloud call again and uses the first answer that arrives', async () => fixture(async () => {
  let cancelled = false;
  const fetch = jest.spyOn(global, 'fetch')
    .mockImplementationOnce((_url, init) => new Promise((_resolve, reject) => {
      init!.signal!.addEventListener('abort', () => { cancelled = true; reject(init!.signal!.reason); });
    }))
    .mockResolvedValueOnce(response([{ text: 'Jawaban kedua.' }]));
  const start = Date.now();
  expect((await llm.chat('Jelaskan fungsi pompa')).reply).toBe('Jawaban kedua.');
  expect(Date.now() - start).toBeLessThan(9000);
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(cancelled).toBe(true);
}));

it.each([[0.33, 'hanya 33%', 'Jangan menyatakan unit normal'], [0.78, 'keyakinan 78%', 'pemantauan rutin saja']])('tells the LLM how certain a normal result is (%s)', async (confidence, shown, rule) => fixture(async () => {
  diagnosis = { ...diagnosis, label: 'normal', confidence, probs: { normal: confidence, valve: 1 - confidence }, is_anomaly: false };
  const fetch = jest.spyOn(global, 'fetch')
    .mockResolvedValueOnce(response([call('classify_fault', { pump_id: 'Pump-91' })]))
    .mockResolvedValueOnce(response([{ text: 'Selesai.' }]));
  await llm.chat('Analisis Pump-91');
  const sent = JSON.parse(String(fetch.mock.calls[1][1]?.body)).contents.at(-1).parts[0].functionResponse.response.result;
  expect(sent.decision).toContain(shown);
  expect(sent.decision).toContain(rule);
}));

it('answers in the chosen language, keeps tool arguments Indonesian and never mixes saved answers', async () => fixture(async () => {
  const answer = (text: string) => [response([call('search_manual', { query: 'LOTO kunci energi' })]), response([{ text }])];
  const fetch = jest.spyOn(global, 'fetch');
  for (const item of [...answer('LOTO locks energy sources.'), ...answer('LOTO mengunci sumber energi.')]) fetch.mockResolvedValueOnce(item);
  const system = (index: number) => JSON.parse(String(fetch.mock.calls[index][1]?.body)).system_instruction.parts[0].text as string;
  expect((await agent.chat('Jelaskan LOTO', null, true, [], undefined, 'en')).reply).toBe('LOTO locks energy sources.');
  expect(system(0)).toContain('dalam bahasa Inggris (English)');
  expect(system(0)).toContain('Argumen tool tetap bahasa Indonesia');
  expect(system(0)).toContain('  Conclusion:');
  expect(system(0)).not.toContain('  Kesimpulan:');
  expect((await agent.chat('Jelaskan LOTO', null, true)).reply).toBe('LOTO mengunci sumber energi.');
  expect(system(2)).not.toContain('BAHASA JAWABAN');
  expect((await agent.chat('Jelaskan LOTO', null, true, [], undefined, 'en')).reply).toBe('LOTO locks energy sources.');
  expect(fetch).toHaveBeenCalledTimes(4);
}));

it('pauses LLM calls after a quota error and answers from the manual with a readable reason', async () => fixture(async () => {
  let clock = Date.now();
  jest.spyOn(Date, 'now').mockImplementation(() => clock);
  const fetch = jest.spyOn(global, 'fetch').mockImplementation(async () => new Response('{"error":{"message":"You exceeded your current quota"}}', { status: 429 }));
  const first = await agent.chat('Siapa yang boleh melepas gembok LOTO?', null, true);
  expect(first).toMatchObject({ reply: expect.stringContaining('memasang gembok'), llm_error: 'kuota AI sedang habis, coba lagi beberapa saat' });
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(llm.status().code).toBe('HTTP_429');
  const unit = await agent.chat('Pump-91 oli panas', null, true);
  expect(unit).toMatchObject({ llm_error: first.llm_error, case: { pump_id: 'Pump-91' } });
  expect(fetch).toHaveBeenCalledTimes(1);
  clock += 61000;
  fetch.mockImplementation(async () => response([{ text: 'Sudah pulih.' }]));
  expect((await agent.chat('Siapa yang boleh melepas gembok LOTO?', null, true)).reply).toBe('Sudah pulih.');
}));

it('moves an answer to the backup provider mid-way, stays there, and keeps the approval guardrail', async () => fixture(async () => {
  const saved = { ...CONFIG };
  Object.assign(CONFIG, { LLM_FALLBACK_PROVIDER: 'openai-compatible', OPENAI_COMPAT_BASE_URL: 'https://backup.test/v1', OPENAI_COMPAT_API_KEY: 'backup-key', OPENAI_COMPAT_MODEL: 'backup-model' });
  try {
    const backed = new LlmService(tools, db, cases);
    const replies = [{ tool_calls: [{ id: 'b1', function: { name: 'create_work_order', arguments: JSON.stringify(order) } }] }, { content: 'Menunggu supervisor.' }];
    let primary = 0;
    const backup: { messages: { role: string; tool_calls?: { id: string }[]; tool_call_id?: string }[] }[] = [];
    jest.spyOn(global, 'fetch').mockImplementation(async (url, options) => {
      if (String(url).startsWith('https://backup.test')) {
        backup.push(JSON.parse(String(options?.body)));
        return new Response(JSON.stringify({ choices: [{ message: replies.shift() ?? { content: 'Dari cadangan.' } }] }));
      }
      return ++primary === 1 ? response([call('detect_anomaly', { pump_id: 'Pump-91' }), call('classify_fault', { pump_id: 'Pump-91' })]) : new Response('{}', { status: 429 });
    });
    const result = await backed.chat('Pump-91 oli panas');
    expect(result.case).toMatchObject({ status: 'menunggu_persetujuan' });
    expect(await db.client.workOrder.count({ where: { pump_id: 'Pump-91' } })).toBe(0);
    expect(primary).toBe(2);
    expect(backup).toHaveLength(2);
    const calls = backup[0].messages.find((message) => message.tool_calls)!.tool_calls!.map(({ id }) => id);
    expect(backup[0].messages.filter((message) => message.role === 'tool').map((message) => message.tool_call_id)).toEqual(calls);
    expect((await backed.chat('Jelaskan fungsi pompa')).reply).toBe('Dari cadangan.');
    expect(primary).toBe(2);
  } finally { Object.assign(CONFIG, saved); }
}));

it('keeps old general conversations stored but excludes them from the legacy case list', async () => fixture(async () => {
  await db.client.maintenanceCase.create({ data: { id: 'C-archive-fixture', mode: 'llm', status: 'selesai_llm', summary: 'Panduan umum', created_at: Date.now() } });
  expect((await cases.list(100)).some((item) => item.id === 'C-archive-fixture')).toBe(false);
  expect(await cases.get('C-archive-fixture')).toBeTruthy();
}));

it('does not turn a failed general LLM question into an operational triage', async () => fixture(async () => {
  const before = await db.client.maintenanceCase.count();
  jest.spyOn(global, 'fetch').mockResolvedValueOnce(new Response('{}', { status: 400 }));
  const triage = jest.spyOn(agent, 'triage');
  const result = await agent.chat('Urutan prioritas penanganan', null, true);
  expect(result).toMatchObject({ case: null, llm_error: expect.any(String) });
  expect(triage).not.toHaveBeenCalled();
  expect(await db.client.maintenanceCase.count()).toBe(before);
}));

it('logs general read-only queries without a case and rejects forged actions', async () => fixture(async () => {
  const before = await db.client.maintenanceCase.count();
  jest.spyOn(global, 'fetch')
    .mockResolvedValueOnce(response([call('check_inventory', { part_name: 'seal' }), call('create_work_order', order)]))
    .mockResolvedValueOnce(response([{ text: 'Stok diperiksa; tindakan tidak dijalankan.' }]));
  const result = await llm.chat('Bagaimana mempersiapkan perawatan?');
  expect(result.case).toBeNull();
  expect(await db.client.maintenanceCase.count()).toBe(before);
  expect(await db.client.agentLog.findFirst({ where: { case_id: null, tool: 'check_inventory' } })).toBeTruthy();
  expect(await db.client.workOrder.count({ where: { pump_id: 'Pump-91' } })).toBe(0);
}));

// Real PostgreSQL-compatible transactions; provider/ML outputs are deterministic fixtures.
async function fixture(work: () => Promise<void>) {
  const rollback = new Error('ROLLBACK_LLM_FIXTURE');
  try {
    await db.transaction(async () => {
      await db.client.pump.createMany({ data: [{ id: 'Pump-91' }, { id: 'Pump-92' }] });
      // Scheduling must not depend on seed technicians consumed by other integration suites.
      await db.client.technician.create({ data: { id: 'llm-fixture-senior', name: 'Teknisi fixture LLM', skill: 'mekanik', level: 'senior', available: true } });
      await work();
      throw rollback;
    });
  } catch (error) { if (error !== rollback) throw error; }
}

it('holds forged low-risk/approved arguments and persists an executable plan for supervisor approval', async () => fixture(async () => {
  const fetch = jest.spyOn(global, 'fetch')
    .mockResolvedValueOnce(response([call('classify_fault', { pump_id: 'Pump-91' }), call('create_work_order', order)]))
    .mockResolvedValueOnce(response([{ text: 'Perbaikan memerlukan persetujuan.' }]))
    .mockResolvedValueOnce(response([{ text: 'Foto tambahan dapat dijelaskan, keputusan tetap menunggu supervisor.' }]));
  const result = await agent.chat('Pump-91 oli panas', null, true);
  expect(result.case).toMatchObject({ pump_id: 'Pump-91', status: 'menunggu_persetujuan', mode: 'llm', plan: { fault: 'pump', risk: 'tinggi' } });
  const told = await db.client.notification.findMany({ where: { recipient: 'supervisor', message: { startsWith: 'PERSETUJUAN DIPERLUKAN Pump-91' } } });
  expect(told).toHaveLength(1);
  expect(result.case.plan.citation).not.toBe('belum ada sitasi');
  expect(await db.client.workOrder.count({ where: { pump_id: 'Pump-91' } })).toBe(0);
  const image = { mimeType: 'image/png', data: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j5lEAAAAASUVORK5CYII=' };
  const pendingPhoto = await agent.chat('Periksa foto tambahan', result.case.id, true, [], image);
  expect(pendingPhoto.reply).toContain('Foto tambahan dapat dijelaskan');
  expect(pendingPhoto.case).toEqual(result.case);
  const api = new ApiController(db, agent, cases, llm, {} as never, tools as never, {} as never, {} as never, {} as never);
  await expect(api.approve(result.case.id, 'teknisi')).rejects.toMatchObject({ status: 403 });
  const approved = await api.approve(result.case.id, 'supervisor');
  expect(approved).toMatchObject({ status: 'disetujui_dijalankan', mode: 'llm' });
  expect(await db.client.workOrder.count({ where: { case_id: result.case.id } })).toBe(1);
  await expect(api.approve(result.case.id, 'supervisor')).rejects.toMatchObject({ status: 400 });
  expect(fetch).toHaveBeenCalledTimes(3);
}));

it('creates a low-risk order, schedules it, and keeps the same case on a follow-up', async () => fixture(async () => {
  diagnosis.components.pump.severity = 0.5;
  const fetch = jest.spyOn(global, 'fetch')
    .mockResolvedValueOnce(response([call('classify_fault', { pump_id: 'Pump-91' }), call('create_work_order', order)]))
    .mockImplementationOnce(async (_url, options) => {
      const payload = JSON.parse(String(options?.body));
      const id = payload.contents.at(-1).parts.find((p: { functionResponse: { name: string } }) => p.functionResponse.name === 'create_work_order').functionResponse.response.result.id;
      return response([call('schedule_technician', { work_order_id: id, skill: 'mekanik' })]);
    })
    .mockResolvedValueOnce(response([{ text: 'Work order dan jadwal tersimpan.' }]))
    .mockResolvedValueOnce(response([{ text: 'Penjelasan lanjutan untuk unit yang sama.' }]))
    .mockResolvedValueOnce(response([call('create_work_order', { ...order, title: 'Judul lain untuk pekerjaan yang sama' })]))
    .mockResolvedValueOnce(response([{ text: 'Pekerjaan aktif digunakan kembali.' }]));
  const first = await agent.chat('Pump-91 oli panas', null, true);
  const saved = await db.client.workOrder.findFirst({ where: { case_id: first.case.id } });
  expect(saved).toMatchObject({ pump_id: 'Pump-91', status: 'terjadwal' });
  const next = await agent.chat('Kenapa begitu?', first.case.id, true);
  expect(next.case.id).toBe(first.case.id);
  expect(await db.client.maintenanceCase.count({ where: { pump_id: 'Pump-91' } })).toBe(1);
  expect(await db.client.workOrder.count({ where: { case_id: first.case.id } })).toBe(1);
  expect(JSON.stringify(fetch.mock.calls[3][1]?.body)).toContain('Pump-91');
  const fresh = await agent.chat('Pump-91 masih perlu ditangani', null, true);
  expect(fresh.case.id).toBe(first.case.id);
  expect(await db.client.workOrder.count({ where: { pump_id: 'Pump-91' } })).toBe(1);
}));

it('gives the LLM one unambiguous confidence, the backend decision, and manual citations', async () => fixture(async () => {
  diagnosis.confidence = 1; diagnosis.components.pump.confidence = 0.648;
  const fetch = jest.spyOn(global, 'fetch')
    .mockResolvedValueOnce(response([call('classify_fault', { pump_id: 'Pump-91' })]))
    .mockResolvedValueOnce(response([{ text: 'Saya akan mengeskalasi kasus ini.' }]));
  const result = await agent.chat('Pump-91 berisik', null, true);
  const sent = JSON.parse(String(fetch.mock.calls[1][1]?.body)).contents.at(-1).parts[0].functionResponse.response.result;
  expect(sent).toMatchObject({ label: 'pump', diagnosis_confidence: 1, risk: 'tinggi', decision: expect.stringContaining('persetujuan supervisor') });
  expect(sent).not.toHaveProperty('confidence');
  expect(sent.components.pump).toMatchObject({ severity_level_confidence: 0.648 });
  expect(sent.components.pump).not.toHaveProperty('confidence');
  expect(sent.manual[0].citation).toBeTruthy();
  expect(result.case.trace).toEqual(expect.arrayContaining([expect.objectContaining({ tool: 'search_manual' })]));
  expect(result.reply).toContain('belum ada tindakan yang dijalankan');
  expect(await db.client.workOrder.count({ where: { pump_id: 'Pump-91' } })).toBe(0);
}));

it('holds an answer that claims a work order which was never created', async () => fixture(async () => {
  diagnosis.components.pump.severity = 0.5;
  const fetch = jest.spyOn(global, 'fetch')
    .mockResolvedValueOnce(response([call('classify_fault', { pump_id: 'Pump-91' })]))
    .mockResolvedValueOnce(response([{ text: 'Saya telah membuat work order.' }]))
    .mockResolvedValueOnce(response([call('create_work_order', order)]))
    .mockResolvedValueOnce(response([{ text: 'Work order dibuat, jadwal menyusul.' }]))
    .mockResolvedValueOnce(response([{ text: 'Seal perlu diganti.' }]));
  const result = await agent.chat('Pump-91 oli panas', null, true);
  const sent = JSON.parse(String(fetch.mock.calls[1][1]?.body)).contents.at(-1).parts[0].functionResponse.response.result;
  expect(sent).toMatchObject({ risk: 'sedang', decision: expect.stringContaining('tanpa menunggu persetujuan') });
  const saved = await db.client.workOrder.findFirstOrThrow({ where: { case_id: result.case.id } });
  expect(fetch).toHaveBeenCalledTimes(5);
  expect(JSON.stringify(fetch.mock.calls[2][1]?.body)).toContain('create_work_order belum dipanggil');
  expect(JSON.stringify(fetch.mock.calls[4][1]?.body)).toContain('schedule_technician belum dipanggil');
  expect(result.reply).toBe(`Seal perlu diganti.\n\nTindakan tersimpan: work order ${saved.id} dibuat.`);
}));

it('reuses a sensor/policy case without overwriting its pending decision', async () => fixture(async () => {
  const reserved = await cases.reserve('Pump-91');
  await cases.save(reserved.id, cases.trace(reserved.id), 'menunggu_persetujuan', { pump_id: 'Pump-91', plan: { fault: 'pump', risk: 'tinggi' } }, { summary: 'Menunggu supervisor', mode: 'policy' });
  const before = await cases.get(reserved.id);
  const fetch = jest.spyOn(global, 'fetch').mockResolvedValueOnce(response([call('create_work_order', order), call('check_inventory', { part_name: 'Seal kit pompa' })]))
    .mockResolvedValueOnce(response([{ text: 'Stok seal kit sudah dibaca; rencana tetap menunggu supervisor.' }]));
  const result = await agent.chat('Pump-91 masih panas', null, true);
  expect(result.case).toMatchObject({ id: reserved.id, mode: 'policy', status: 'menunggu_persetujuan' });
  expect(result.reply).toContain('Stok seal kit');
  expect(await cases.get(reserved.id)).toEqual(before);
  expect(await db.client.workOrder.count({ where: { pump_id: 'Pump-91' } })).toBe(0);
  const payload = JSON.parse(String(fetch.mock.calls[0][1]?.body));
  expect(payload.tools[0].function_declarations.map((tool: { name: string }) => tool.name)).not.toContain('create_work_order');
  expect(await db.client.maintenanceCase.count({ where: { pump_id: 'Pump-91' } })).toBe(1);
}));

it('does not duplicate a pending case and can reject it without creating work', async () => fixture(async () => {
  const fetch = jest.spyOn(global, 'fetch').mockResolvedValueOnce(response([call('classify_fault', { pump_id: 'Pump-91' })])).mockResolvedValueOnce(response([{ text: 'Tinjau rencana.' }]))
    .mockResolvedValueOnce(response([{ text: 'Panas masih perlu pemeriksaan; persetujuan tetap melalui supervisor.' }]));
  const first = await agent.chat('Pump-91 rusak', null, true);
  const next = await agent.chat('Pump-91 masih panas', null, true);
  expect(next.case.id).toBe(first.case.id);
  expect(next.reply).toContain('Panas masih perlu pemeriksaan');
  expect(fetch).toHaveBeenCalledTimes(3);
  await agent.reject(first.case.id, 'Perlu verifikasi lapangan');
  expect((await cases.get(first.case.id)).status).toBe('ditolak');
  expect(await db.client.workOrder.count({ where: { pump_id: 'Pump-91' } })).toBe(0);
}));

it('answers why and stock questions on an escalated policy case without repeating or changing its decision', async () => fixture(async () => {
  const reserved = await cases.reserve('Pump-91');
  const trace = cases.trace(reserved.id);
  trace.add('reasoning', 'Gangguan majemuk', 'Pompa dan pendingin sama-sama menurun; inspeksi senior diperlukan.');
  await cases.save(reserved.id, trace, 'dieskalasi', { pump_id: 'Pump-91', probs: { pump: 0.5, cooler: 0.5 } }, { summary: 'Kasus dieskalasi ke senior.', risk: 'tinggi', mode: 'policy' });
  const before = await cases.get(reserved.id);
  const fetch = jest.spyOn(global, 'fetch').mockResolvedValueOnce(response([{ text: 'Karena pompa dan pendingin sama-sama menurun, teknisi senior perlu memeriksa langsung.' }]));
  const why = await agent.chat('kenapa gitu?', reserved.id, true);
  expect(why.reply).toContain('pompa dan pendingin');
  expect(why.reply).not.toBe(before.summary);
  const stock = await agent.chat('Stok seal kit pompa', reserved.id, true);
  expect(stock.reply).toMatch(/^Stok: .*Seal kit.* = \d+/i);
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(why.case.id).toBe(reserved.id);
  expect(stock.case.id).toBe(reserved.id);
  expect(await cases.get(reserved.id)).toEqual(before);
  expect(await db.client.workOrder.count({ where: { pump_id: 'Pump-91' } })).toBe(0);
}));

it('binds an explicit new unit to a different case and rejects a cross-unit tool call', async () => fixture(async () => {
  jest.spyOn(global, 'fetch').mockResolvedValueOnce(response([{ text: 'Jawaban pertama.' }]))
    .mockResolvedValueOnce(response([call('create_work_order', order)]))
    .mockResolvedValueOnce(response([{ text: 'Unit pada tindakan tidak sesuai.' }]));
  const first = await agent.chat('Pump-91 bagaimana?', null, true);
  const next = await agent.chat('Sekarang periksa Pump-92', first.case.id, true);
  expect(next.case.pump_id).toBe('Pump-92');
  expect(next.case.id).not.toBe(first.case.id);
  expect(await db.client.workOrder.count({ where: { pump_id: { in: ['Pump-91', 'Pump-92'] } } })).toBe(0);
}));

it('requires clarification instead of repairing a low-confidence diagnosis', async () => fixture(async () => {
  diagnosis.confidence = 0.6; diagnosis.components.pump.severity = 0.5;
  jest.spyOn(global, 'fetch').mockResolvedValueOnce(response([call('create_work_order', order)])).mockResolvedValueOnce(response([{ text: 'Apakah ada kebocoran yang terlihat?' }]))
    .mockResolvedValueOnce(response([call('classify_fault', { pump_id: 'Pump-91' }), call('escalate_to_senior', { pump_id: 'Pump-91', summary: 'Diagnosis belum cukup yakin; perlu inspeksi.' })]))
    .mockResolvedValueOnce(response([{ text: 'Inspeksi teknisi senior dijadwalkan.' }]));
  const result = await agent.chat('Pump-91 panas', null, true);
  expect(result.case.status).toBe('menunggu_klarifikasi');
  expect(result.case.question).toContain('kebocoran');
  expect(await db.client.workOrder.count({ where: { pump_id: 'Pump-91' } })).toBe(0);
  const stock = await agent.chat('Stok seal kit pompa', result.case.id, true);
  expect(stock.reply).toMatch(/^Stok: Seal kit pompa hidrolik = \d+/);
  expect(stock.case).toEqual(result.case);
  diagnosis.confidence = 0.4;
  const escalated = await agent.chat('Gejalanya belum jelas', result.case.id, true);
  expect(escalated.case.status).toBe('dieskalasi');
  expect(escalated.case.state.investigation_outcome.status).toBe('escalated');
  expect(await db.client.workOrder.findFirst({ where: { case_id: result.case.id } })).toMatchObject({ title: 'Eskalasi diagnosis Pump-91', status: 'terjadwal' });
}));

it('stops before starting an action when the total deadline has passed and keeps the failed case', async () => fixture(async () => {
  let clock = Date.now();
  jest.spyOn(Date, 'now').mockImplementation(() => clock);
  const fetch = jest.spyOn(global, 'fetch').mockImplementationOnce(async () => {
    clock += 46000;
    return response([call('create_work_order', order)]);
  });
  await expect(llm.chat('Pump-91 periksa pompa')).rejects.toThrow('batas waktu');
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(await db.client.maintenanceCase.findFirst({ where: { pump_id: 'Pump-91' } })).toMatchObject({ status: 'gagal' });
  expect(await db.client.workOrder.count({ where: { pump_id: 'Pump-91' } })).toBe(0);
}));

it('does not report success for an empty response or an exhausted tool loop', async () => fixture(async () => {
  const fetch = jest.spyOn(global, 'fetch').mockResolvedValueOnce(response([]));
  await expect(llm.chat('Pump-91 periksa')).rejects.toThrow('tidak mengembalikan jawaban');
  fetch.mockImplementation(async () => response([call('unknown_tool', {})]));
  await expect(llm.chat('Pump-92 periksa')).rejects.toThrow('Batas langkah');
  expect(await db.client.workOrder.count({ where: { pump_id: { in: ['Pump-91', 'Pump-92'] } } })).toBe(0);
}));

it('runs the autonomous monitor workflow without a chat request and skips the next tick once work exists', async () => fixture(async () => {
  diagnosis.components.pump.severity = 0.5;
  const sim = testModule.get(SimService), status = testModule.get(StatusStore);
  await sim.init(['Pump-91']);
  status.auto.enabled = true;
  const monitor = new MonitorService(db, sim, tools, agent, cases, testModule.get(RagService), status);
  const computeStatus = monitor.computeStatus.bind(monitor);
  jest.spyOn(monitor, 'computeStatus').mockImplementation(async (pumpId) =>
    pumpId === 'Pump-91' ? computeStatus(pumpId) : { state: 'tidak ada data' });
  const fetch = jest.spyOn(global, 'fetch');
  await monitor.tick();
  const stored = await db.client.maintenanceCase.findFirst({ where: { pump_id: 'Pump-91' } });
  expect(stored).toMatchObject({ status: 'selesai_otomatis' });
  expect((await cases.get(stored!.id)).trace).toEqual(expect.arrayContaining([expect.objectContaining({ title: 'Pemicu analisis', detail: expect.stringContaining('Otomatis oleh monitor') })]));
  expect(await db.client.workOrder.findFirst({ where: { pump_id: 'Pump-91' } })).toMatchObject({ status: 'terjadwal' });
  await monitor.tick();
  expect(await db.client.maintenanceCase.count({ where: { pump_id: 'Pump-91' } })).toBe(1);
  expect(await db.client.workOrder.count({ where: { pump_id: 'Pump-91' } })).toBe(1);
  expect(fetch).not.toHaveBeenCalled();
}));

it('V.0.3 policy path records a real normal terminal without maintenance actions', async () => fixture(async () => {
  const network = jest.spyOn(globalThis, 'fetch').mockRejectedValue(Error('No external requests'));
  await testModule.get(SimService).init(['Pump-91']);
  diagnosis.label = 'normal'; diagnosis.probs = { normal: 1 }; diagnosis.is_anomaly = false;
  const result = await agent.diagnose('Pump-91', '', 'manual', false);
  expect(result.status).toBe('tidak_ada_gangguan');
  expect(await db.client.workOrder.count({ where: { case_id: result.id } })).toBe(0);
  expect(network).not.toHaveBeenCalled();
}));

it('V.0.3 policy path creates an isolated sensor-inspection order using production tools', async () => fixture(async () => {
  const network = jest.spyOn(globalThis, 'fetch').mockRejectedValue(Error('No external requests'));
  await testModule.get(SimService).init(['Pump-91']);
  jest.spyOn(tools, 'check_sensor_validity').mockResolvedValue({ valid: false, suspect_sensors: ['PS1'] });
  const result = await agent.diagnose('Pump-91', '', 'manual', false);
  expect(result.status).toBe('sensor_bermasalah');
  expect(await db.client.workOrder.count({ where: { case_id: result.id } })).toBe(1);
  expect(network).not.toHaveBeenCalled();
}));

it('V.0.3 policy high-risk action requires supervisor approval and cannot execute twice', async () => fixture(async () => {
  const network = jest.spyOn(globalThis, 'fetch').mockRejectedValue(Error('No external requests'));
  await testModule.get(SimService).init(['Pump-91']);
  const result = await agent.diagnose('Pump-91', '', 'manual', false);
  expect(result.status).toBe('menunggu_persetujuan');
  expect(await db.client.workOrder.count({ where: { case_id: result.id } })).toBe(0);
  const api = new ApiController(db, agent, cases, llm, {} as never, tools as never, {} as never, {} as never, {} as never);
  await expect(api.approve(result.id, 'teknisi')).rejects.toMatchObject({ status: 403 });
  await api.approve(result.id, 'supervisor');
  await expect(api.approve(result.id, 'supervisor')).rejects.toMatchObject({ status: 400 });
  expect(await db.client.workOrder.count({ where: { case_id: result.id } })).toBe(1);
  expect(network).not.toHaveBeenCalled();
}));

it('answers the ready-made question about all machines from their status while the LLM is on', async () => fixture(async () => {
  const fetch = jest.spyOn(global, 'fetch');
  const result = await agent.chat('Bagaimana kondisi semua mesin?', null, true);
  expect(result.reply).toMatch(/^Status unit: .*Pump-91/);
  expect(result.case).toBeNull();
  expect(fetch).not.toHaveBeenCalled();
}));
