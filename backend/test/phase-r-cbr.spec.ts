import { buildCaseReport } from '../src/agent/case-report.builder';
import {
  filterEligibleCbrCases,
  retrieveSimilarCases,
  type CbrCaseRecord,
  type CbrQueryContext,
} from '../src/agent/cbr/cbr.engine';
import { ApiController } from '../src/api/api.controller';

/** Clearly labeled synthetic fixtures (NOT real industrial maintenance cases). */
const FIXTURES: CbrCaseRecord[] = [
  {
    case_id: 'FX-01',
    pump_id: 'Pump-01',
    component_id: 'Pump-01:cooler',
    manufacturer: 'Bosch Rexroth',
    model: 'HAB-4X',
    sensor_snapshot: { PS1: 155, TS1: 52, CE: 22 },
    symptoms: 'oli cepat panas efisiensi pendingin menurun tekanan normal',
    failure_mode: 'cooler',
    root_cause: 'fouling pada elemen pendingin',
    maintenance_action: 'bersihkan atau ganti elemen pendingin',
    operating_condition: 'high_load_summer',
    verified: true,
    outcome_status: 'successful',
    provenance: 'synthetic_fixture',
  },
  {
    case_id: 'FX-02',
    pump_id: 'Pump-01',
    component_id: 'Pump-01:valve',
    manufacturer: 'Bosch Rexroth',
    model: '4WRPEH',
    sensor_snapshot: { PS1: 140, TS1: 49, CE: 41 },
    symptoms: 'oli cepat panas respon katup lambat tekanan turun',
    failure_mode: 'valve',
    root_cause: 'spool katup proporsional aus',
    maintenance_action: 'ganti kumparan katup proporsional',
    operating_condition: 'normal_load',
    verified: true,
    outcome_status: 'successful',
    provenance: 'synthetic_fixture',
  },
  {
    case_id: 'FX-03',
    pump_id: 'Pump-01',
    component_id: 'Pump-01:cooler',
    manufacturer: 'Bosch Rexroth',
    model: 'HAB-4X',
    sensor_snapshot: { PS1: 155, TS1: 40, CE: 25 },
    symptoms: 'efisiensi pendingin turun ringan',
    failure_mode: 'cooler',
    root_cause: 'udara terperangkap di jalur pendingin',
    maintenance_action: 'bleeding jalur pendingin',
    operating_condition: 'low_load_winter',
    verified: true,
    outcome_status: 'unsuccessful',
    provenance: 'synthetic_fixture',
  },
  {
    case_id: 'FX-04-UNVERIFIED',
    pump_id: 'Pump-01',
    component_id: 'Pump-01:cooler',
    symptoms: 'oli cepat panas efisiensi pendingin menurun',
    failure_mode: 'cooler',
    verified: false,
    outcome_status: 'successful',
    provenance: 'synthetic_fixture',
  },
  {
    case_id: 'FX-05-UNKNOWN-OUTCOME',
    pump_id: 'Pump-01',
    component_id: 'Pump-01:cooler',
    symptoms: 'oli cepat panas',
    failure_mode: 'cooler',
    verified: true,
    outcome_status: 'unknown',
    provenance: 'synthetic_fixture',
  },
  {
    case_id: 'FX-06-DEMO',
    pump_id: 'Pump-01',
    component_id: 'Pump-01:cooler',
    symptoms: 'oli cepat panas efisiensi pendingin menurun',
    failure_mode: 'cooler',
    verified: true,
    outcome_status: 'successful',
    is_demo: true,
    demo_session_id: 'DEMO-99',
    provenance: 'synthetic_fixture',
  },
  {
    case_id: 'FX-07-UNAUTH-PUMP',
    pump_id: 'Pump-SECRET',
    component_id: 'Pump-SECRET:cooler',
    symptoms: 'oli cepat panas efisiensi pendingin menurun',
    failure_mode: 'cooler',
    verified: true,
    outcome_status: 'successful',
    provenance: 'synthetic_fixture',
  },
  {
    case_id: 'FX-08-TIE-A',
    pump_id: 'Pump-02',
    component_id: 'Pump-02:pump',
    symptoms: 'getaran tinggi kebisingan pompa',
    failure_mode: 'pump',
    verified: true,
    outcome_status: 'successful',
    provenance: 'synthetic_fixture',
  },
  {
    case_id: 'FX-09-TIE-B',
    pump_id: 'Pump-02',
    component_id: 'Pump-02:pump',
    symptoms: 'getaran tinggi kebisingan pompa',
    failure_mode: 'pump',
    verified: true,
    outcome_status: 'successful',
    provenance: 'synthetic_fixture',
  },
];

describe('Phase R — Case-Based Reasoning (CBR)', () => {
  test('R.3: enforces deterministic eligibility (verified, outcome known, demo & pump isolation)', () => {
    const q: CbrQueryContext = { case_id: 'C-Q', pump_id: 'Pump-01', is_demo: false, allowed_pump_ids: ['Pump-01', 'Pump-02'] };
    const { eligible, excludedCount } = filterEligibleCbrCases(FIXTURES, q);
    const ids = eligible.map((e) => e.case_id);
    expect(ids).toContain('FX-01');
    expect(ids).toContain('FX-03'); // verified unsuccessful allowed as negative experience
    expect(ids).not.toContain('FX-04-UNVERIFIED');
    expect(ids).not.toContain('FX-05-UNKNOWN-OUTCOME');
    expect(ids).not.toContain('FX-06-DEMO');
    expect(ids).not.toContain('FX-07-UNAUTH-PUMP');
    expect(excludedCount).toBe(4);
  });

  test('R.4–R.8: handles exact match, negative experience, observation mode, invalid numbers, tie-break, and abstention', () => {
    // Exact match ranks FX-01 first; FX-03 marked negative_experience.
    const res = retrieveSimilarCases(
      {
        case_id: 'C-EXACT',
        pump_id: 'Pump-01',
        component_id: 'Pump-01:cooler',
        manufacturer: 'Bosch Rexroth',
        model: 'HAB-4X',
        sensor_snapshot: { PS1: 155, TS1: 52, CE: 22 },
        symptoms: 'oli cepat panas efisiensi pendingin menurun',
        failure_mode: 'cooler',
        operating_condition: 'high_load_summer',
        allowed_pump_ids: ['Pump-01', 'Pump-02'],
      },
      FIXTURES,
    );
    expect(res.abstained).toBe(false);
    expect(res.matches[0].case_id).toBe('FX-01');
    expect(res.matches[0].overall_similarity).toBeGreaterThan(0.9);
    const neg = res.matches.find((m) => m.case_id === 'FX-03');
    expect(neg?.experience_type).toBe('negative_experience');
    expect(res.disclaimer).toContain('bukan probabilitas');

    // Observation-based ignores sensor values even if invalid NaN/Infinity passed.
    const obs = retrieveSimilarCases(
      {
        investigation_mode: 'observation_based',
        sensor_snapshot: { PS1: Number.NaN, TS1: Number.POSITIVE_INFINITY },
        symptoms: 'oli cepat panas efisiensi pendingin menurun',
        allowed_pump_ids: ['Pump-01'],
      },
      FIXTURES,
    );
    expect(obs.matches[0].breakdown.sensor).toBeNull();
    expect(obs.matches[0].applicability_limitations.some((l) => l.includes('observasi'))).toBe(true);

    // Deterministic tie-breaking by case_id ascending.
    const tie = retrieveSimilarCases(
      { symptoms: 'getaran tinggi kebisingan pompa', failure_mode: 'pump', component_id: 'Pump-02:pump', allowed_pump_ids: ['Pump-02'] },
      FIXTURES,
    );
    expect(tie.matches.map((m) => m.case_id)).toEqual(['FX-08-TIE-A', 'FX-09-TIE-B']);

    // Explicit abstention when no relevant case exists.
    const none = retrieveSimilarCases(
      { symptoms: 'konektor listrik terbakar korslet', failure_mode: 'electrical', allowed_pump_ids: ['Pump-01'] },
      FIXTURES,
    );
    expect(none.abstained).toBe(true);
    expect(none.abstention_reason).toBeTruthy();
    expect(none.matches).toEqual([]);
  });

  test('R.11: comparative evaluation (A text-only vs B structured vs C hybrid CBR)', () => {
    const evalQueries: Array<{ query: CbrQueryContext; expectedTop: string | null }> = [
      {
        query: {
          pump_id: 'Pump-01',
          component_id: 'Pump-01:cooler',
          manufacturer: 'Bosch Rexroth',
          model: 'HAB-4X',
          sensor_snapshot: { PS1: 155, TS1: 52, CE: 22 },
          symptoms: 'oli cepat panas efisiensi pendingin menurun',
          failure_mode: 'cooler',
          operating_condition: 'high_load_summer',
          allowed_pump_ids: ['Pump-01', 'Pump-02'],
        },
        expectedTop: 'FX-01',
      },
      {
        query: {
          pump_id: 'Pump-01',
          component_id: 'Pump-01:valve',
          manufacturer: 'Bosch Rexroth',
          model: '4WRPEH',
          sensor_snapshot: { PS1: 140, TS1: 49, CE: 41 },
          symptoms: 'oli cepat panas respon katup lambat tekanan turun',
          failure_mode: 'valve',
          operating_condition: 'normal_load',
          allowed_pump_ids: ['Pump-01', 'Pump-02'],
        },
        expectedTop: 'FX-02',
      },
      {
        query: { symptoms: 'gangguan tidak dikenal sama sekali', failure_mode: 'unknown_xyz', allowed_pump_ids: ['Pump-01', 'Pump-02'] },
        expectedTop: null,
      },
    ];

    const runMode = (mode: 'text_only' | 'structured_only' | 'hybrid') => {
      const t0 = Date.now();
      let top1 = 0;
      let rr = 0;
      let abstentionOk = 0;
      let avgCoverage = 0;
      for (const q of evalQueries) {
        const res = retrieveSimilarCases(q.query, FIXTURES, { mode, topK: 3 });
        if (q.expectedTop === null) {
          if (res.abstained) abstentionOk += 1;
        } else {
          const rank = res.matches.findIndex((m) => m.case_id === q.expectedTop);
          if (rank === 0) top1 += 1;
          if (rank >= 0) rr += 1 / (rank + 1);
          avgCoverage += res.matches[0]?.feature_coverage ?? 0;
        }
      }
      return {
        top1_accuracy: `${top1}/2`,
        mrr: Math.round((rr / 2) * 1000) / 1000,
        abstention_accuracy: `${abstentionOk}/1`,
        avg_coverage: Math.round((avgCoverage / 2) * 1000) / 1000,
        latency_ms: Date.now() - t0,
      };
    };

    const report = {
      A_text_only: runMode('text_only'),
      B_structured_only: runMode('structured_only'),
      C_hybrid_cbr: runMode('hybrid'),
      weights_provisional: true,
    };
    console.log('PHASE_R_EVAL:', JSON.stringify(report));
    expect(report.C_hybrid_cbr.top1_accuracy).toBe('2/2');
    expect(report.C_hybrid_cbr.abstention_accuracy).toBe('1/1');
  });

  test('R.12: GET /cases/:id/cbr enforces 404 and CaseReportBuilder includes additive cbr_evidence', async () => {
    const cases = {
      get: jest.fn(async (id: string) =>
        id === 'C-1' ? { id: 'C-1', pump_id: 'Pump-01', fault: 'cooler', summary: 'oli cepat panas', state: {} } : null,
      ),
    } as any;
    const db = {
      q: async () => [{ id: 'H-1' }],
      client: {
        pump: { findUnique: jest.fn(async () => ({ id: 'Pump-01', is_demo: false })) },
        caseHistory: {
          findMany: jest.fn(async () => [
            { id: 'H-1', pump_id: 'Pump-01', fault: 'cooler', symptoms: 'oli cepat panas', root_cause: 'fouling', action: 'clean', verified: true, verified_by: 'spv-1', demo_session_id: null },
          ]),
        },
      },
    } as any;
    const ctrl = new ApiController(db, {} as any, cases, {} as any, {} as any, {} as any, {} as any, {} as any, {} as any);
    await expect(ctrl.caseCbr('C-404')).rejects.toMatchObject({ status: 404 });
    const cbr = await ctrl.caseCbr('C-1');
    expect(cbr.matches[0].case_id).toBe('H-1');

    const report = buildCaseReport({
      kase: { id: 'C-1', pump_id: 'Pump-01', status: 'menunggu_persetujuan', confidence: 0.9 },
      cbrSummary: cbr,
      generatedAt: 1700000000,
    });
    expect(report.cbr_evidence?.top_case_ids).toEqual(['H-1']);
    expect(report.ml_assessment.confidence).toBe(0.9);
  });
});
