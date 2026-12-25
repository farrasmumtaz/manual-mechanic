import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { AgentService } from '../src/agent/agent.service';
import type { Assessment } from '../src/agent/assessment';
import { CaseStore } from '../src/agent/case.store';
import { multipleFaults, nextStep } from '../src/agent/decision.policy';
import { LlmService } from '../src/agent/llm.service';
import { CONFIG } from '../src/config';
import { DbService } from '../src/db/db.service';
import { now } from '../src/domain';
import { type MlRaw, MlService } from '../src/ml/ml.service';
import { MonitorService } from '../src/monitor/monitor.service';
import { StatusStore } from '../src/monitor/status.store';
import { RagService } from '../src/rag/rag.service';
import { SimService } from '../src/sim/sim.service';
import { ToolsService } from '../src/tools/tools.service';

/** Gangguan majemuk dari jawaban layanan ML sampai status mesin, bukti, keputusan, dan kasus. Hanya jawaban ML dan Gemini yang ditiru. */
const KEYS = ['pump', 'valve', 'cooler', 'accumulator'] as const;
type Part = typeof KEYS[number];

describe('ambang gangguan majemuk', () => {
  it('tidak menghitung satu skor tinggi atau komponen tanpa skor', () => {
    expect(multipleFaults({ pump: { p_degraded: .9 }, valve: { p_degraded: .7999 } })).toEqual([]);
    expect(multipleFaults({ pump: { p_degraded: .9 }, valve: {} })).toEqual([]);
  });

  it('dua skor tepat di ambang tetap dieskalasi walau label teratasnya normal', () => {
    const multi = multipleFaults({ pump: { p_degraded: .8 }, valve: { p_degraded: .8 } });
    expect([...multi].sort()).toEqual(['pump', 'valve']);
    expect(nextStep({
      probs: { normal: .99, pump: .01 }, risk: 'rendah', complaint: '', clarified: false, isAnomaly: false, multi,
      evidence: { gaps: [] } as unknown as Parameters<typeof nextStep>[0]['evidence'],
    })).toBe('escalate');
  });
});

describe('gangguan majemuk sepanjang alur', () => {
  const saved = { GEMINI_API_KEY: CONFIG.GEMINI_API_KEY, SIM_ENABLED: CONFIG.SIM_ENABLED, SIM_ON_READ: CONFIG.SIM_ON_READ };
  let mod: TestingModule, db: DbService, agent: AgentService, tools: ToolsService, cases: CaseStore, sim: SimService, monitor: MonitorService;
  let PUMP: string, raw: MlRaw, cycle = 0;

  const ml = (down: Partial<Record<Part, number>>, is_anomaly: boolean, out_of_range: string[] = []): MlRaw => ({
    source: 'uji', model_version: 'uji@1', out_of_range, anomaly: { score: is_anomaly ? -0.7 : -0.4, threshold: -0.5, is_anomaly },
    components: Object.fromEntries(KEYS.map((k) => [k, { level: 0, confidence: down[k] ?? 0.99, p_degraded: down[k] ?? 0, severity: down[k] ? 0.5 : 0, probs: {} }])),
  });
  const response = (parts: unknown[]) => new Response(JSON.stringify({ candidates: [{ content: { parts } }] }), { status: 200 });
  const call = (name: string) => ({ functionCall: { name, args: { pump_id: PUMP } } });

  beforeAll(async () => {
    Object.assign(CONFIG, { GEMINI_API_KEY: 'test-key', SIM_ENABLED: false, SIM_ON_READ: false });
    mod = await Test.createTestingModule({ providers: [DbService, MlService, SimService, RagService, ToolsService, CaseStore, LlmService, AgentService, StatusStore] }).compile();
    await mod.init();
    db = mod.get(DbService); agent = mod.get(AgentService); tools = mod.get(ToolsService); cases = mod.get(CaseStore); sim = mod.get(SimService);
    monitor = Object.assign(Object.create(MonitorService.prototype), { sim, tools }) as MonitorService;
    await mod.get(RagService).build();
  });
  beforeEach(() => {
    PUMP = `Pump-${6000 + cycle++}`;
    jest.spyOn(mod.get(MlService), 'predict').mockImplementation(async () => raw);
  });
  afterEach(() => jest.restoreAllMocks());
  afterAll(async () => { Object.assign(CONFIG, saved); await mod.close(); });

  /** Semua tulisan dibatalkan di akhir tes. */
  async function fixture(work: () => Promise<void>, { age = 0, broken = false } = {}) {
    const rollback = new Error('ROLLBACK');
    try {
      await db.transaction(async () => {
        await db.client.pump.create({ data: { id: PUMP } });
        await db.client.technician.create({ data: { id: `${PUMP}-mekanik`, name: 'Teknisi uji', skill: 'mekanik', level: 'senior', available: true } });
        const features = { ...sim.vec2obj(sim.profiles.healthy[cycle % 5]), ...(broken ? { PS1_mean: 9999 } : {}) };
        await db.client.sensorReading.create({ data: { pump_id: PUMP, ts: now() - age, features } });
        await work();
        throw rollback;
      });
    } catch (error) { if (error !== rollback) throw error; }
  }
  /** Kasus dari pesan yang sama; `seen` = semua yang dikirim ke Gemini. */
  async function report(useLlm: boolean) {
    let step = 0;
    const seen: string[] = [];
    jest.spyOn(global, 'fetch').mockImplementation(async (_url, init) => {
      if (!useLlm) throw new Error('jaringan tidak boleh dipakai');
      seen.push(String(init?.body));
      return ++step === 1 ? response([call('check_sensor_validity'), call('classify_fault')]) : response([{ text: 'Hasil pemeriksaan sudah dicatat.' }]);
    });
    const c = (await agent.chat(`${PUMP} mohon ditangani`, null, useLlm)).case;
    const assessment = (await cases.get(c.id)).state.assessments?.at(-1) as Assessment;
    return { c, assessment, seen: seen.join('\n') };
  }
  const repairs = () => db.client.workOrder.count({ where: { pump_id: PUMP, NOT: [{ title: { startsWith: 'Inspeksi' } }, { title: { startsWith: 'Eskalasi' } }, { title: { startsWith: 'Periksa sensor' } }] } });

  const conditions: [name: string, raw: () => MlRaw, faults: Part[], state: string, status: string][] = [
    ['satu komponen menurun berat', () => ml({ valve: .95 }, true), [], 'waspada', 'menunggu_persetujuan'],
    ['dua komponen di ambang 0,80', () => ml({ pump: .8, valve: .8 }, true), ['pump', 'valve'], 'waspada', 'dieskalasi'],
    ['skor 0,79 dan 0,80', () => ml({ pump: .79, valve: .8 }, true), [], 'waspada', 'dieskalasi'],
    ['tiga komponen menurun', () => ml({ pump: .9, valve: .92, cooler: .88 }, true), ['pump', 'valve', 'cooler'], 'waspada', 'dieskalasi'],
    ['semua hipotesis tunggal nol', () => ml({ pump: 1, valve: 1 }, true), ['pump', 'valve'], 'waspada', 'dieskalasi'],
    ['detektor normal, satu komponen menurun', () => ml({ valve: .95 }, false), [], 'waspada', 'menunggu_persetujuan'],
    // Skor siklus UCI 1910: katup dan akumulator sama-sama menurun, detektor anomali diam, keyakinan diagnosis tunggal terbelah.
    ['detektor normal, dua komponen menurun', () => ml({ valve: .992, accumulator: .988 }, false), ['valve', 'accumulator'], 'waspada', 'dieskalasi'],
  ];
  describe.each([['tanpa Gemini', false], ['dengan Gemini', true]] as const)('%s', (_mode, useLlm) => {
    it.each(conditions)('%s', async (_name, answer, faults, state, status) => {
      raw = answer();
      await fixture(async () => {
        const pump = await monitor.computeStatus(PUMP);
        expect(pump).toMatchObject({ state, multiple_faults: faults });
        expect(pump.components.valve.p_degraded).toBe(raw.components.valve.p_degraded);
        expect(await tools.classify_fault({ pump_id: PUMP })).toMatchObject({ multiple_faults: faults, components: { pump: { p_degraded: raw.components.pump.p_degraded } } });

        const { c, assessment, seen } = await report(useLlm);
        expect(c.status).toBe(status);
        expect(assessment.multiple_faults).toEqual(faults);
        expect(await repairs()).toBe(0);
        if (faults.length) {
          expect(assessment).toMatchObject({ plan: null, evidence: { diagnosis_status: 'needs_human_review' } });
          expect(c.state).toMatchObject({ multi: faults, evidence_summary: { diagnosis_status: 'needs_human_review' } });
        }
        if (useLlm && faults.length) for (const fault of faults) expect(seen).toMatch(new RegExp(`multiple_faults[^\\]]*${fault}`));
      });
    });
  });

  it.each([
    ['sensor invalid', { broken: true }, 'sensor', 'sensor_bermasalah'],
    ['data basi', { age: 3600 }, 'tidak ada data', 'gagal'],
  ] as const)('%s: skor majemuk tidak dipakai', async (_name, how, state, status) => {
    raw = ml({ pump: .95, valve: .95 }, true);
    await fixture(async () => {
      expect((await monitor.computeStatus(PUMP))).toMatchObject({ state });
      const { c } = await report(false);
      expect(mod.get(MlService).predict).not.toHaveBeenCalled();
      expect(c.status).toBe(status);
      expect(c.state.plan ?? null).toBeNull();
      expect(await repairs()).toBe(0);
    }, how);
  });

  it('di luar rentang latih: gangguan majemuk tetap dieskalasi dan peringatannya tidak hilang', async () => {
    raw = ml({ pump: .95, valve: .95 }, true, ['PS1_mean']);
    await fixture(async () => {
      expect(await monitor.computeStatus(PUMP)).toMatchObject({ state: 'waspada', multiple_faults: ['pump', 'valve'], out_of_range: ['PS1_mean'] });
      const { c, assessment } = await report(false);
      expect(c.status).toBe('dieskalasi');
      expect(assessment).toMatchObject({ multiple_faults: ['pump', 'valve'], out_of_range: ['PS1_mean'], evidence: { model_reliability: 'out_of_training_range' } });
    });
  });
});
