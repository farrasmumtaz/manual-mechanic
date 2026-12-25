import { AgentService } from '../src/agent/agent.service';
import { CaseStore } from '../src/agent/case.store';
import { analyzeEvidence, EVIDENCE_SCHEMA_VERSION } from '../src/agent/evidence.analyzer';
import { ToolsService } from '../src/tools/tools.service';

describe('Phase H1.1: Structured Evidence Analyzer, Gaps, Conflicts & Guardrail (12 Scenarios)', () => {
  it('1. Evidence lengkap menghasilkan status ready tanpa gap atau konflik', () => {
    const res = analyzeEvidence({
      pumpId: 'Pump-01',
      sensorValid: true,
      ml: { label: 'pump', confidence: 0.91, is_anomaly: true },
      component: { id: 'Pump-01:pump', name: 'Pompa Utama', identity_status: 'verified', manufacturer: 'Bosch Rexroth', model: 'PGH', series: '3X' },
      manualHits: [{ source: 'PGH', locator: 'bagian 9.1', citation: 'RE 10227-B, bagian 9.1', scope: 'specific' }],
      historyCases: [{ id: 'H-001', fault: 'pump', root_cause: 'seal aus' }],
      hasTechnicalVerification: true,
      technicianText: 'tekanan turun dan pompa berisik',
      risk: 'sedang',
    });
    expect(res.schema_version).toBe(EVIDENCE_SCHEMA_VERSION);
    expect(res.diagnosis_status).toBe('ready');
    expect(res.ml_confidence).toBe(0.91);
    expect(res.gaps).toEqual([]);
    expect(res.conflicts).toEqual([]);
    expect(res.has_significant_conflict).toBe(false);
    expect(res.items).toHaveLength(6);
  });

  it('2. Identitas komponen belum terverifikasi memicu gap procurement tanpa memblokir diagnosis', () => {
    const res = analyzeEvidence({
      pumpId: 'Pump-02',
      sensorValid: true,
      ml: { label: 'cooler', confidence: 0.88, is_anomaly: true },
      component: { id: 'Pump-02:cooler', name: 'Pendingin Oli', identity_status: 'unverified' },
      manualHits: [{ source: 'Umum', locator: 'bagian 1', citation: 'Manual Umum', scope: 'general' }],
      historyCases: [{ id: 'H-002', fault: 'cooler' }],
      hasTechnicalVerification: true,
      risk: 'sedang',
    });
    const gap = res.gaps.find((g) => g.code === 'COMPONENT_IDENTITY_UNVERIFIED');
    expect(gap).toBeDefined();
    expect(gap?.affected_decision).toBe('procurement');
    expect(res.diagnosis_status).toBe('ready');
  });

  it('3. Manual spesifik tidak applicable mencatat gap info maintenance_review tanpa memblokir workflow', () => {
    const res = analyzeEvidence({
      pumpId: 'Pump-01',
      sensorValid: true,
      ml: { label: 'accumulator', confidence: 0.85, is_anomaly: true },
      component: { id: 'Pump-01:acc', identity_status: 'verified' },
      manualHits: [{ source: 'Umum', locator: 'bagian 2', citation: 'Panduan Umum', scope: 'general' }],
      historyCases: [{ id: 'H-003', fault: 'accumulator' }],
      hasTechnicalVerification: true,
      risk: 'sedang',
    });
    const gap = res.gaps.find((g) => g.code === 'NO_SPECIFIC_MANUAL_APPLICABLE');
    expect(gap?.severity).toBe('info');
    expect(gap?.affected_decision).toBe('maintenance_review');
    expect(res.diagnosis_status).toBe('ready');
  });

  it('4. Technical verification belum tersedia menandai gap procurement', () => {
    const res = analyzeEvidence({
      pumpId: 'Pump-01',
      sensorValid: true,
      ml: { label: 'valve', confidence: 0.87, is_anomaly: true },
      component: { id: 'Pump-01:valve', identity_status: 'verified' },
      manualHits: [{ source: 'M', locator: '1', citation: 'M1', scope: 'specific' }],
      historyCases: [{ id: 'H-004', fault: 'valve' }],
      hasTechnicalVerification: false,
      risk: 'sedang',
    });
    const gap = res.gaps.find((g) => g.code === 'TECHNICAL_VERIFICATION_MISSING');
    expect(gap?.severity).toBe('warning');
    expect(gap?.affected_decision).toBe('procurement');
  });

  it('5. Riwayat kosong dicatat sebagai info maintenance_review tanpa memblokir', () => {
    const res = analyzeEvidence({
      pumpId: 'Pump-03',
      sensorValid: true,
      ml: { label: 'pump', confidence: 0.84, is_anomaly: true },
      component: { id: 'Pump-03:pump', identity_status: 'verified' },
      manualHits: [{ source: 'M', locator: '1', citation: 'M1', scope: 'specific' }],
      historyCases: [],
      hasTechnicalVerification: true,
      risk: 'sedang',
    });
    const gap = res.gaps.find((g) => g.code === 'VERIFIED_HISTORY_EMPTY');
    expect(gap?.severity).toBe('info');
    expect(gap?.affected_decision).toBe('maintenance_review');
    expect(res.diagnosis_status).toBe('ready');
  });

  it('6. Sensor invalid memblokir diagnosis (blocked_sensor + SENSOR_INVALID)', () => {
    const res = analyzeEvidence({
      pumpId: 'Pump-04',
      sensorValid: false,
      suspectSensors: ['PS1', 'TS1'],
    });
    expect(res.diagnosis_status).toBe('blocked_sensor');
    const gap = res.gaps.find((g) => g.code === 'SENSOR_INVALID');
    expect(gap?.severity).toBe('blocking');
    expect(gap?.affected_decision).toBe('diagnosis');
  });

  it('7. Anomaly dan classifier bertentangan terdeteksi sebagai ANOMALY_VS_CLASSIFIER non-heuristik', () => {
    const res = analyzeEvidence({
      pumpId: 'Pump-01',
      sensorValid: true,
      ml: { label: 'normal', confidence: 0.72, is_anomaly: true },
    });
    const cf = res.conflicts.find((c) => c.code === 'ANOMALY_VS_CLASSIFIER');
    expect(cf).toBeDefined();
    expect(cf?.heuristic).toBe(false);
    expect(cf?.evidence_ids).toEqual(['EV-ML']);
  });

  it('8. Riwayat gangguan berbeda bukan konflik langsung', () => {
    const res = analyzeEvidence({
      pumpId: 'Pump-02',
      sensorValid: true,
      ml: { label: 'cooler', confidence: 0.89, is_anomaly: true },
      component: { id: 'Pump-02:cooler', identity_status: 'verified' },
      manualHits: [{ source: 'M', locator: '1', citation: 'M1', scope: 'specific' }],
      historyCases: [{ id: 'H-OLD', fault: 'valve', root_cause: 'spool macet 6 bulan lalu' }],
      hasTechnicalVerification: true,
      risk: 'sedang',
    });
    expect(res.conflicts).toEqual([]);
    expect(res.has_significant_conflict).toBe(false);
  });

  it('9. Klarifikasi memperbarui evidence_summary melalui continueCase', async () => {
    const saved: Record<string, any> = {
      'C-H1': {
        id: 'C-H1',
        pump_id: 'Pump-02',
        status: 'menunggu_klarifikasi',
        fault: 'cooler',
        confidence: 0.88,
        risk: 'sedang',
        summary: 'Konflik',
        mode: 'policy',
        trace: [],
        state: {
          pump_id: 'Pump-02',
          complaint: 'suhu tidak panas',
          probs: { cooler: 0.88, pump: 0.06, valve: 0.03, accumulator: 0.02, normal: 0.01 },
          risk: 'sedang',
          citations: ['Manual Umum'],
          evidence_context: {
            pumpId: 'Pump-02',
            sensorValid: true,
            ml: { label: 'cooler', confidence: 0.88, is_anomaly: true },
            component: { id: 'Pump-02:cooler', identity_status: 'verified' },
            manualHits: [],
            historyCases: [],
            hasTechnicalVerification: false,
            risk: 'sedang',
          },
          evidence_summary: { has_significant_conflict: true },
        },
        created_at: 1000,
        updated_at: 1000,
      },
    };
    const db: any = {
      transaction: async (fn: any) => fn(),
      q: async () => [],
      x: async () => {},
      one: async (_sql: string, [id]: string[]) => saved[id] ?? null,
    };
    const tools: any = {
      activeDanger: async () => false,
      maintenancePlan: async (_id: string, { complaint }: any) => {
        const { state } = saved['C-H1'];
        return {
          analysis: { label: 'cooler', confidence: 0.88, probs: state.probs, is_anomaly: true }, plan: null, next: 'approve',
          decision: { probs: state.probs, risk: 'sedang', multi: [], complaint, clarified: true, isAnomaly: true, evidence: analyzeEvidence({ ...state.evidence_context, technicianText: complaint, clarified: true }) },
          assessment: { id: 'A-1', kind: 'clarification', status: 'complete', fault: 'cooler', confidence: 0.88, weight: 0.88, current_risk: 'sedang', multiple_faults: [], out_of_range: [], changes: [] },
        };
      },
      componentForDiagnosis: async () => ({ id: 'Pump-02:cooler' }),
      call: async (name: string) => (name === 'check_inventory' ? { found: false } : { id: 'WO-1' }),
    };
    const cases: any = {
      get: async (id: string) => {
        const c = saved[id];
        return c ? { ...c, evidence_summary: c.state?.evidence_summary ?? null } : null;
      },
      trace: (_id: string, items: any[] = []) => ({
        items: [...items],
        add(kind: string, title: string, detail: string) { this.items.push({ n: this.items.length + 1, kind, title, detail }); },
        tool: async (name: string, args: any) => tools.call(name, args),
      }),
      save: async (id: string, tr: any, status: string, st: any, o: any) => {
        saved[id] = { ...saved[id], status, state: st, trace: tr.items, summary: o.summary };
      },
    };
    const agent = new AgentService(db, tools, cases, { enabled: false } as any, {} as any, { map: {} } as any);
    const updated = await agent.continueCase('C-H1', 'memang oli panas dan pendingin kotor');
    expect(updated.evidence_summary).toBeDefined();
    expect(updated.evidence_summary.items.find((i: any) => i.id === 'EV-TECH')?.summary).toContain('pendingin kotor');
  });

  it('10. Kasus lama tanpa evidence_summary tetap kompatibel (evidence_summary: null)', async () => {
    const db: any = {
      one: async () => ({
        id: 'C-LEGACY',
        pump_id: 'Pump-01',
        status: 'selesai',
        fault: 'pump',
        confidence: 0.9,
        risk: 'sedang',
        summary: 'Kasus lama',
        trace: [],
        state: { pump_id: 'Pump-01' },
        created_at: 100,
        updated_at: 100,
      }),
    };
    const store = new CaseStore(db, {} as any);
    const legacy = await store.get('C-LEGACY');
    expect(legacy).not.toBeNull();
    expect(legacy.evidence_summary).toBeNull();
  });

  it('11 & 12. Konflik signifikan mencegah eksekusi otomatis di AgentService & ditolak guardrail create_work_order', async () => {
    const conflictSummary = analyzeEvidence({
      pumpId: 'Pump-02',
      sensorValid: true,
      ml: { label: 'cooler', confidence: 0.9, is_anomaly: true },
      technicianText: 'tidak ada masalah pendingin, katup macet',
      risk: 'sedang',
    });
    expect(conflictSummary.has_significant_conflict).toBe(true);
    expect(conflictSummary.conflicts[0].heuristic).toBe(true);

    // Guardrail in ToolsService.create_work_order cannot be bypassed by policy agent or LLM
    const tools = new ToolsService(
      {
        one: async () => ({ id: 'Pump-02' }),
        q: async () => [],
        client: {
          maintenanceCase: {
            findUnique: async () => ({
              id: 'C-CONFLICT',
              pump_id: 'Pump-02',
              component_id: null,
              status: 'menunggu_klarifikasi',
              risk: 'sedang',
              state: {
                pump_id: 'Pump-02',
                risk: 'sedang',
                evidence_summary: conflictSummary,
              },
            }),
          },
          assetComponent: { findFirst: async () => null },
        },
      } as any,
      { predict: async () => ({}), toAnalysis: () => ({}) } as any,
      {
        recent: async () => [{ id: 1, ts: 100, features: { PS1_mean: 150 } }],
        profiles: { features: ['PS1_mean'], healthy: [[150]], banks: {}, components: {} },
      } as any,
      {} as any,
    );
    jest.spyOn(tools, 'analyze').mockResolvedValue({
      label: 'cooler',
      confidence: 0.9,
      is_anomaly: true,
      anomaly_score: -0.2,
      threshold: -0.1,
      probs: { cooler: 0.9, normal: 0.1 },
      flags: [],
      components: { cooler: { level: 'normal', severity: 0, confidence: 0.9, p_degraded: 0.1 } },
    } as any);
    jest.spyOn(tools, 'check_sensor_validity').mockResolvedValue({ valid: true, suspect_sensors: [] });

    const blocked = await tools.create_work_order({
      pump_id: 'Pump-02',
      case_id: 'C-CONFLICT',
      title: 'Perbaiki pendingin',
      description: 'Mencoba bypass konflik signifikan',
      priority: 'sedang',
      risk: 'sedang',
      approved: true, // even if LLM passes approved=true, backend checks state.approved_by & status
    });
    expect(blocked.error).toContain('Konflik bukti signifikan');
    expect((blocked as any).requires_approval).toBe(true);
  });
});
