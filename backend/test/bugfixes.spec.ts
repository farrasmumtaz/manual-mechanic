import 'reflect-metadata';
import { classifyStatusState } from '../src/monitor/status.store';
import { SimService } from '../src/sim/sim.service';
import { ToolsService } from '../src/tools/tools.service';
import { AgentService } from '../src/agent/agent.service';
import { NotificationDispatcher } from '../src/tools/notification-dispatcher.service';
import { CONFIG } from '../src/config';
import type { Analysis } from '../src/ml/ml.service';

afterEach(() => jest.restoreAllMocks());

describe('Regression tests for audited backend bugs', () => {
  it('classifies severe negative IsolationForest anomalies as waspada rather than normal', () => {
    expect(classifyStatusState({
      flags: [], label: 'normal', confidence: 0.9,
      is_anomaly: true, anomaly_score: -0.85, threshold: -0.5135,
    })).toBe('waspada');
    expect(classifyStatusState({
      flags: [], label: 'normal', confidence: 0.9,
      is_anomaly: true, anomaly_score: -0.55, threshold: -0.5135,
    })).toBe('waspada');
    expect(classifyStatusState({
      flags: [], label: 'normal', confidence: 0.9,
      is_anomaly: false, anomaly_score: -0.42, threshold: -0.5135,
    })).toBe('normal');
    expect(classifyStatusState({
      flags: ['Pompa: mendekati gagal total'], label: 'pump', confidence: 0.95,
      is_anomaly: true, anomaly_score: -0.9, threshold: -0.5135,
    })).toBe('kritis');
  });

  it('does not insert synthetic readings during SimService.init when SIM_ENABLED is false', async () => {
    const previous = CONFIG.SIM_ENABLED;
    CONFIG.SIM_ENABLED = false;
    const db = { q: jest.fn().mockResolvedValue([]), x: jest.fn().mockResolvedValue(undefined) };
    const sim = new SimService(db as never);
    try {
      await sim.init(['Pump-01', 'Pump-02']);
      expect(db.x).not.toHaveBeenCalled();
      expect(db.q).not.toHaveBeenCalled();
      expect(Object.keys(sim.state)).toEqual(['Pump-01', 'Pump-02']);
    } finally {
      CONFIG.SIM_ENABLED = previous;
    }
  });

  it('allows supervisor-approved work orders even if ML risk escalated or latest ML label is normal', async () => {
    const state = { pump_id: 'Pump-01', risk: 'sedang', plan: { fault: 'pump', risk: 'sedang', confidence: 0.72 }, approved_by: 'owner1' };
    const stored = { pump_id: 'Pump-01', status: 'menunggu_persetujuan', risk: 'sedang', state };
    const db = {
      client: {
        maintenanceCase: { findUnique: jest.fn().mockResolvedValue(stored) },
        workOrder: { findMany: jest.fn().mockResolvedValue([]), create: jest.fn().mockResolvedValue({}) },
      },
      transaction: async (work: () => Promise<unknown>) => work(),
      one: jest.fn().mockResolvedValue({ id: 'Pump-01' }),
      q: jest.fn().mockImplementation(async (sql: string) => sql.includes('LIKE') ? [{ part_id: 'SP-001', name: 'Seal kit pompa hidrolik' }] : []),
      nextId: jest.fn().mockResolvedValue('WO-9999'),
    };
    const tools = new ToolsService(db as never, {} as never, {} as never, {} as never);
    jest.spyOn(tools, 'check_sensor_validity').mockResolvedValue({ valid: true, suspect_sensors: [] });
    jest.spyOn(tools, 'analyze').mockResolvedValue({
      label: 'normal', confidence: 0.6, components: { pump: { severity: 1 } }, flags: ['Pompa kritis'],
    } as unknown as Analysis);
    const created = await tools.create_work_order({
      pump_id: 'Pump-01', title: 'Kebocoran pompa', description: 'Ganti seal',
      priority: 'tinggi', risk: 'sedang', case_id: 'C-1', approved: true,
    });
    expect(created).toMatchObject({ id: 'WO-9999', status: 'terbuka' });
    expect(db.client.workOrder.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ part: '' }),
    }));
  });

  it('rejects unknown part names on create_work_order instead of creating uncompletable orders', async () => {
    const db = {
      client: {
        maintenanceCase: { findUnique: jest.fn().mockResolvedValue(null) },
        workOrder: { findFirst: jest.fn().mockResolvedValue(null), create: jest.fn() },
      },
      transaction: async (work: () => Promise<unknown>) => work(),
      one: jest.fn().mockResolvedValue({ id: 'Pump-01' }),
      q: jest.fn().mockResolvedValue([]),
      nextId: jest.fn().mockResolvedValue('WO-9999'),
    };
    const tools = new ToolsService(db as never, {} as never, {} as never, {} as never);
    const res = await tools.create_work_order({
      pump_id: 'Pump-01', title: 'Periksa', description: 'Periksa unit', priority: 'rendah', part: 'part-tidak-ada',
    }, true);
    expect(res).toMatchObject({ error: expect.stringContaining('tidak ditemukan secara unik') });
    expect(db.client.workOrder.create).not.toHaveBeenCalled();
  });

  it('routes multi-digit pump IDs (Pump-10) accurately in chatPolicy and excludes cancelled orders', async () => {
    const db = { q: jest.fn().mockResolvedValue([]) };
    const tools = { activeDanger: async () => false, getPump: jest.fn().mockImplementation(async (id: string) => id === 'Pump-10' ? { id } : null) };
    const agent = new AgentService(db as never, tools as never, {} as never, { enabled: false } as never, {} as never, { map: {} } as never);
    const diagnose = jest.spyOn(agent, 'diagnose').mockResolvedValue({ id: 'C-10', summary: 'Analisis Pump-10' });
    const res = await agent.chat('Pump-10 oli panas');
    expect(tools.getPump).toHaveBeenCalledWith('Pump-10');
    expect(diagnose).toHaveBeenCalledWith('Pump-10', 'Pump-10 oli panas');
    expect(res.reply).toBe('Analisis Pump-10');

    await agent.chat('daftar work order');
    expect(db.q).toHaveBeenCalledWith(expect.stringContaining("status NOT IN ('selesai','dibatalkan')"), [null]);
  });

  it('rejects continuing an LLM case via continueCase and uses a transaction lock', async () => {
    const db = {
      transaction: jest.fn(async (work: () => Promise<unknown>) => work()),
      q: jest.fn().mockResolvedValue([{ id: 'C-1' }]),
    };
    const cases = { get: jest.fn().mockResolvedValue({ id: 'C-1', mode: 'llm', status: 'menunggu_klarifikasi', state: {} }) };
    const agent = new AgentService(db as never, {} as never, cases as never, { enabled: true } as never, {} as never, {} as never);
    expect(await agent.continueCase('C-1', 'ya bocor')).toEqual({ error: expect.stringContaining('mode LLM') });
    expect(db.transaction).toHaveBeenCalledTimes(1);
    expect(db.q).toHaveBeenCalledWith('SELECT id FROM cases WHERE id=$1 FOR UPDATE', ['C-1']);
  });

  it('finalizes stranded attempt-3 sending notifications before polling new ones', async () => {
    const prevToken = CONFIG.TELEGRAM_BOT_TOKEN;
    const prevChat = CONFIG.TELEGRAM_CHAT_ID;
    CONFIG.TELEGRAM_BOT_TOKEN = 'token';
    CONFIG.TELEGRAM_CHAT_ID = 'chat';
    const db = {
      x: jest.fn().mockResolvedValue(undefined),
      transaction: jest.fn(async (work: () => Promise<unknown>) => work()),
      q: jest.fn().mockResolvedValue([]),
    };
    const dispatcher = new NotificationDispatcher(db as never);
    try {
      await dispatcher.deliver();
      expect(db.x).toHaveBeenCalledWith(expect.stringContaining("status='gagal'"));
      expect(db.x).toHaveBeenCalledWith(expect.stringContaining('attempts>=3'));
    } finally {
      CONFIG.TELEGRAM_BOT_TOKEN = prevToken;
      CONFIG.TELEGRAM_CHAT_ID = prevChat;
    }
  });
});
