import { AgentService } from '../src/agent/agent.service';
import { buildCaseReport } from '../src/agent/case-report.builder';
import { ToolsService } from '../src/tools/tools.service';

function makeHarness(options?: {
  sensorRows?: any[];
  sensorValid?: boolean;
  mlError?: string;
  component?: any;
  historyCases?: any[];
  manualResults?: any[];
}) {
  const saved: Record<string, any> = {};
  const mlPredictCalls: any[] = [];
  const sensorWrites: any[] = [];

  const db: any = {
    transaction: async (fn: any) => fn(),
    q: async () => [],
    x: async (sql: string) => {
      if (sql.toLowerCase().includes('sensor_readings')) sensorWrites.push(sql);
    },
    one: async (_sql: string, [id]: string[]) => saved[id] ?? null,
    client: {
      assetComponent: {
        findFirst: async ({ where }: any) => {
          if (options?.component === null) return null;
          if (options?.component && options.component.pump_id === where.pump_id && options.component.id === where.id) {
            return options.component;
          }
          return null;
        },
      },
      technicalVerification: { findFirst: async () => null },
    },
  };

  const tools: any = {
    getPump: async (id: string) => ({ id, name: `HPU ${id}`, is_demo: false }),
    analyze: async () => {
      mlPredictCalls.push('analyze');
      if (options?.mlError) return { error: options.mlError };
      return {
        label: 'pump',
        confidence: 0.9,
        is_anomaly: true,
        probs: { pump: 0.9, normal: 0.1 },
        flags: [],
        components: { pump: { level: 'normal', severity: 0, confidence: 0.9, p_degraded: 0.1 } },
      };
    },
    check_sensor_validity: async () => ({
      valid: options?.sensorValid ?? true,
      suspect_sensors: options?.sensorValid === false ? ['PS1'] : [],
    }),
    componentForDiagnosis: async () => options?.component ?? null,
    call: async (name: string) => {
      if (name === 'get_sensor_data') {
        const rows = options?.sensorRows ?? [];
        if (!rows.length) return { error: 'belum ada data sensor' };
        return { pump_id: 'Pump-01', n: rows.length, latest: { PS1: 150, EPS1: 2200, FS1: 8, TS1: 42, VS1: 0.5, CE: 40 }, nominal: { PS1: 150, EPS1: 2200, FS1: 8, TS1: 42, VS1: 0.5, CE: 40 }, rows };
      }
      if (name === 'check_sensor_validity') {
        return { valid: options?.sensorValid ?? true, suspect_sensors: options?.sensorValid === false ? ['PS1'] : [] };
      }
      if (name === 'detect_anomaly') return options?.mlError ? { error: options.mlError } : { is_anomaly: true, anomaly_score: -0.2, threshold: -0.1 };
      if (name === 'classify_fault') return options?.mlError ? { error: options.mlError } : { label: 'pump', confidence: 0.9, probs: { pump: 0.9, normal: 0.1 } };
      if (name === 'search_history') return { cases: options?.historyCases ?? [] };
      if (name === 'search_manual') return { results: options?.manualResults ?? [] };
      if (name === 'create_work_order') return { id: 'WO-INSPECT-1', priority: 'sedang' };
      if (name === 'schedule_technician') return { scheduled: false };
      if (name === 'send_notification') return { status: 'disimulasikan' };
      return {};
    },
  };

  let counter = 1;
  const cases: any = {
    openFor: async () => null,
    reserve: async (pumpId: string, complaint: string) => {
      const id = `C-H2-${counter++}`;
      saved[id] = { id, pump_id: pumpId, status: 'diproses', state: { pump_id: pumpId, complaint }, trace: [], created_at: 1000, updated_at: 1000 };
      return { id, existing: false };
    },
    get: async (id: string) => {
      const c = saved[id];
      if (!c) return null;
      const st = c.state ?? {};
      return {
        ...c,
        question: c.status === 'menunggu_klarifikasi' ? st.question ?? null : null,
        evidence_summary: st.evidence_summary ?? null,
        investigation_mode: st.investigation_mode ?? 'sensor_based',
        sensor_availability: st.sensor_availability ?? null,
        ml_execution_status: st.ml_execution_status ?? null,
        preliminary_hypotheses: st.preliminary_hypotheses ?? null,
      };
    },
    trace: (_id: string, items: any[] = []) => ({
      items: [...items],
      add(kind: string, title: string, detail: string) { this.items.push({ n: this.items.length + 1, kind, title, detail }); },
      tool: async (name: string, args: any) => tools.call(name, args),
    }),
    save: async (id: string, tr: any, status: string, st: any, o: any) => {
      saved[id] = { ...saved[id], status, fault: o.fault ?? null, confidence: o.conf ?? null, risk: o.risk ?? null, summary: o.summary ?? null, state: st, trace: tr.items };
    },
  };

  const agent = new AgentService(db, tools, cases, { enabled: false } as any, {} as any, { map: {} } as any);
  return { agent, mlPredictCalls, sensorWrites, saved };
}

describe('Phase H2.1: Observation-Based Investigation Mode', () => {
  it('1. Mode observation_based dipilih eksplisit walau sensor tersedia: tidak memanggil ML, tidak menulis sensor, confidence null, sensor_availability unknown', async () => {
    const { agent, mlPredictCalls, sensorWrites } = makeHarness({
      sensorRows: [{ ts: 100, features: { PS1_mean: 150 } }],
      manualResults: [{ source: 'Umum', locator: 'bagian 1', citation: 'Panduan Umum HPU', scope: 'general' }],
    });
    const res = await agent.diagnose('Pump-01', '', 'manual', false, {
      investigationMode: 'observation_based',
      observation: { symptoms: 'pompa berisik dan tekanan sulit naik', severity: 'sedang' },
    });
    expect(mlPredictCalls).toEqual([]);
    expect(sensorWrites).toEqual([]);
    expect(res.investigation_mode).toBe('observation_based');
    expect(res.sensor_availability).toBe('unknown');
    expect(res.ml_execution_status).toBe('skipped_observation_mode');
    expect(res.confidence).toBeNull();
    expect(res.fault).toBeNull();
    expect(res.status).toBe('menunggu_klarifikasi');
    expect(res.preliminary_hypotheses.length).toBeGreaterThan(0);
    expect(res.preliminary_hypotheses[0].status).toBe('unconfirmed');
    expect(res.preliminary_hypotheses[0].heuristic).toBe(true);
  });

  it('2. Sensor valid tetapi FastAPI ML offline: sensor_availability tetap available dan ml_execution_status failed_service_unavailable', async () => {
    const { agent } = makeHarness({
      sensorRows: [{ ts: 100, features: { PS1_mean: 150 } }],
      sensorValid: true,
      mlError: 'connect ECONNREFUSED 127.0.0.1:8001',
    });
    const res = await agent.diagnose('Pump-01', 'oli panas', 'manual', false, { investigationMode: 'auto' });
    expect(res.status).toBe('gagal');
    expect(res.sensor_availability).toBe('available');
    expect(res.ml_execution_status).toBe('failed_service_unavailable');
    expect(res.evidence_summary.sensor_availability).toBe('available');
    expect(res.evidence_summary.ml_execution_status).toBe('failed_service_unavailable');
  });

  it('3. Sensor invalid tidak disamarkan sebagai unavailable (tetap sensor_bermasalah + sensor_availability invalid)', async () => {
    const { agent } = makeHarness({
      sensorRows: [{ ts: 100, features: { PS1_mean: 0 } }],
      sensorValid: false,
    });
    const res = await agent.diagnose('Pump-01', 'pompa berisik', 'manual', false, { investigationMode: 'auto' });
    expect(res.status).toBe('sensor_bermasalah');
    expect(res.sensor_availability).toBe('invalid');
    expect(res.evidence_summary.gaps.some((g: any) => g.code === 'SENSOR_INVALID')).toBe(true);
  });

  it('4. Laporan kosong / tidak cukup informatif pada observation_based meminta klarifikasi tanpa memaksakan hipotesis', async () => {
    const { agent } = makeHarness();
    const res = await agent.diagnose('Pump-01', '', 'manual', false, {
      investigationMode: 'observation_based',
      observation: { symptoms: 'ok' },
    });
    expect(res.status).toBe('menunggu_klarifikasi');
    expect(res.preliminary_hypotheses).toEqual([]);
    expect(res.confidence).toBeNull();
  });

  it('5. Component ID yang tidak sesuai aset ditolak', async () => {
    const { agent } = makeHarness({ component: null });
    const res = await agent.diagnose('Pump-01', '', 'manual', false, {
      investigationMode: 'observation_based',
      observation: { symptoms: 'oli panas sekali', component_id: 'Pump-99:cooler' },
    });
    expect(res.error).toContain('tidak sesuai dengan aset');
  });

  it('6. Klarifikasi pada mode observation_based memperbarui evidence tanpa mengubah mode menjadi sensor_based', async () => {
    const { agent } = makeHarness();
    const created = await agent.diagnose('Pump-01', '', 'manual', false, {
      investigationMode: 'observation_based',
      observation: { symptoms: 'bunyi aneh di unit' },
    });
    const updated = await agent.continueCase(created.id, 'pompa berisik dan tekanan sulit naik');
    expect(updated.investigation_mode).toBe('observation_based');
    expect(updated.confidence).toBeNull();
    expect(updated.status).toBe('menunggu_persetujuan');
    expect(updated.preliminary_hypotheses.length).toBeGreaterThan(0);
    expect(updated.evidence_summary.investigation_mode).toBe('observation_based');
  });

  it('7. Case Report H1.3 menampilkan ML tidak dijalankan tanpa confidence palsu pada mode observasi', async () => {
    const { agent } = makeHarness();
    const created = await agent.diagnose('Pump-01', '', 'manual', false, {
      investigationMode: 'observation_based',
      observation: { symptoms: 'oli panas di pendingin' },
    });
    const report = buildCaseReport({ kase: created, generatedAt: 1797401000 });
    expect(report.investigation_mode).toBe('observation_based');
    expect(report.ml_assessment.confidence).toBeNull();
    expect(report.markdown).toContain('Tidak dijalankan (mode investigasi berbasis observasi)');
    expect(report.markdown).toContain('Confidence model: Tidak tersedia');
  });

  it('8. Guardrail write tools tetap menolak bypass tanpa technical verification meskipun mode observasi', async () => {
    const tools = new ToolsService(
      {
        one: async () => ({ id: 'Pump-01' }),
        q: async () => [],
        client: {
          maintenanceCase: {
            findUnique: async () => ({
              id: 'C-OBS',
              pump_id: 'Pump-01',
              component_id: 'Pump-01:pump',
              status: 'menunggu_persetujuan',
              risk: 'sedang',
              state: { pump_id: 'Pump-01', investigation_mode: 'observation_based', approved_by: 'supervisor' },
            }),
          },
          assetComponent: { findFirst: async () => ({ id: 'Pump-01:pump', pump_id: 'Pump-01', ml_target: 'pump' }) },
        },
      } as any,
      { predict: async () => ({}), toAnalysis: () => ({}) } as any,
      {
        recent: async () => [],
        profiles: { features: ['PS1_mean'], healthy: [[150]], banks: {}, components: {} },
      } as any,
      {} as any,
    );
    const wo = await tools.create_work_order({
      pump_id: 'Pump-01',
      component_id: 'Pump-01:pump',
      case_id: 'C-OBS',
      title: 'Ganti part tanpa sensor',
      description: 'Coba bypass ML/verifikasi',
      priority: 'sedang',
      risk: 'sedang',
      approved: true,
    });
    expect(wo.error).toBeDefined();
  });
});
