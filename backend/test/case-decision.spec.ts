import { AgentService } from '../src/agent/agent.service';
import { ApiController } from '../src/api/api.controller';
import { ToolsService } from '../src/tools/tools.service';

it('requires a nonblank reason server-side before rejecting a high-risk plan', async () => {
  const auditEvent = { create: jest.fn() };
  const db = { transaction: async (work: () => Promise<unknown>) => work(), q: jest.fn().mockResolvedValue([]), client: { auditEvent } };
  const trace = { add: jest.fn() };
  const cases = { get: jest.fn().mockResolvedValue({ id: 'C-1', status: 'menunggu_persetujuan', risk: 'tinggi', state: {}, trace: [] }), trace: jest.fn().mockReturnValue(trace), save: jest.fn() };
  const agent = new AgentService(db as never, {} as never, cases as never, {} as never, {} as never, {} as never);
  expect(await agent.reject('C-1', '  ')).toEqual({ error: 'alasan penolakan wajib diisi untuk risiko tinggi' });
  expect(cases.save).not.toHaveBeenCalled();
  await agent.reject('C-1', ' Perlu inspeksi ');
  expect(trace.add).toHaveBeenCalledWith('decision', 'Ditolak supervisor', 'Perlu inspeksi');
  expect(cases.save).toHaveBeenCalled();
  expect(auditEvent.create).toHaveBeenCalledWith({ data: expect.objectContaining({ action: 'case_rejected', reason: 'Perlu inspeksi' }) });
});

it('builds a read-only preview using the same fault mapping, eligible stock and active order', async () => {
  const findFirst = jest.fn().mockResolvedValue({ id: 'WO-1' });
  const rules = new ToolsService({} as never, {} as never, {} as never, {} as never);
  const db = { q: jest.fn().mockResolvedValue([]), client: { maintenanceCase: { findMany: jest.fn().mockResolvedValue([]) }, workOrder: { findMany: jest.fn().mockResolvedValue([]), findFirst } }, one: jest.fn().mockResolvedValue({ name: 'Seal kit pompa hidrolik', stock: 0 }) };
  const cases = { get: jest.fn().mockResolvedValue({ id: 'C-1', pump_id: 'Pump-01', plan: { fault: 'pump', risk: 'tinggi' } }) };
  const tools = {
    componentForDiagnosis: jest.fn().mockResolvedValue({ id: 'Pump-01:pump' }),
    check_inventory: jest.fn().mockResolvedValue({ found: true, compatible: true, name: 'Seal kit pompa hidrolik', stock: 0, available: false }),
    purchaseRequestHeld: (state: unknown) => rules.purchaseRequestHeld(state),
  };
  const api = new ApiController(db as never, {} as never, cases as never, {} as never, {} as never, {} as never, {} as never, {} as never, {} as never, tools as never);
  const context = await api.caseContext('C-1');
  expect(context.preview).toMatchObject({ title: 'Kebocoran internal pompa pada Pump-01', part: 'Seal kit pompa hidrolik', stock: 0, senior: true, existing_order: 'WO-1', purchase_request: 'will_create' });
  // Janji di layar mengikuti aturan create_purchase_request: konflik bukti menahan permintaan, stok yang ada tidak memerlukannya.
  const plan = { fault: 'pump', risk: 'tinggi' };
  cases.get.mockResolvedValue({ id: 'C-1', pump_id: 'Pump-01', plan, state: { approved_by: 'supervisor', evidence_summary: { has_significant_conflict: true } } } as never);
  expect((await api.caseContext('C-1')).preview).toMatchObject({ purchase_request: 'held' });
  tools.check_inventory.mockResolvedValue({ found: true, compatible: true, name: 'Seal kit pompa hidrolik', stock: 2, available: true });
  expect((await api.caseContext('C-1')).preview).toMatchObject({ purchase_request: null });
  expect(findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ pump_id: 'Pump-01', title: 'Kebocoran internal pompa pada Pump-01' }) }));
});

it('switches units explicitly instead of treating a new unit report as an answer to the old case', async () => {
  const cases = { get: jest.fn().mockResolvedValue({ pump_id: 'Pump-01', mode: 'policy', status: 'menunggu_klarifikasi' }) };
  const tools = { activeDanger: async () => false, getPump: jest.fn().mockResolvedValue({ id: 'Pump-02' }) };
  const agent = new AgentService({ q: jest.fn().mockResolvedValue([]) } as never, tools as never, cases as never, {} as never, {} as never, {} as never);
  const continueCase = jest.spyOn(agent, 'continueCase');
  const diagnose = jest.spyOn(agent, 'diagnose').mockResolvedValue({ id: 'C-2', summary: 'Unit baru' });
  expect(await agent.chat('Pump-02 panas', 'C-1')).toMatchObject({ case: { id: 'C-2' } });
  expect(continueCase).not.toHaveBeenCalled();
  expect(diagnose).toHaveBeenCalledWith('Pump-02', 'Pump-02 panas');
});

it('answers information requests without consuming a pending clarification in policy mode', async () => {
  const current = { id: 'C-1', pump_id: 'Pump-01', mode: 'policy', status: 'menunggu_klarifikasi', summary: 'Perlu pemeriksaan.', trace: [{ kind: 'reasoning', title: 'Bukti sensor', detail: 'Tekanan turun dan suhu naik.' }] };
  const db = { q: jest.fn(async (sql: string) => sql.includes('FROM pumps') ? [{ id: 'Pump-01' }] : [{ name: 'Seal kit pompa', stock: 3 }]) };
  const cases = { get: jest.fn().mockResolvedValue(current) };
  const agent = new AgentService(db as never, { activeDanger: async () => false } as never, cases as never, {} as never, {} as never, {} as never);
  const continuation = jest.spyOn(agent, 'continueCase');
  expect((await agent.chat('Stok seal kit pompa', 'C-1')).reply).toContain('Seal kit pompa = 3');
  expect((await agent.chat('kenapa gitu?', 'C-1')).reply).toContain('Tekanan turun dan suhu naik');
  expect(continuation).not.toHaveBeenCalled();
});
