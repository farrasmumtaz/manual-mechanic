import { buildCaseReport, CASE_REPORT_SCHEMA_VERSION } from '../src/agent/case-report.builder';
import { analyzeEvidence } from '../src/agent/evidence.analyzer';
import { ApiController } from '../src/api/api.controller';

describe('Phase H1.3: Deterministic Case Report (JSON + Markdown + Read-Only)', () => {
  it('1. Kasus lengkap menghasilkan laporan deterministik dengan sitasi aktual dan struktur lengkap', () => {
    const ev = analyzeEvidence({
      pumpId: 'Pump-01',
      sensorValid: true,
      ml: { label: 'pump', confidence: 0.91, is_anomaly: true },
      component: { id: 'Pump-01:pump', name: 'Pompa Utama', identity_status: 'verified', manufacturer: 'Bosch Rexroth', model: 'PGH', series: '3X' },
      manualHits: [{ source: 'PGH', locator: 'bagian 9.1', citation: 'RE 10227-B, rev. 07.09, bagian 9.1', scope: 'specific' }],
      historyCases: [{ id: 'H-001', fault: 'pump' }],
      hasTechnicalVerification: true,
      technicianText: 'pompa berisik',
      risk: 'sedang',
      assessedAt: 1797400000,
    });
    const input = {
      kase: {
        id: 'C-100',
        pump_id: 'Pump-01',
        status: 'disetujui_dijalankan',
        fault: 'pump',
        confidence: 0.91,
        summary: 'Indikasi kebocoran internal pompa terdeteksi.',
        created_at: 1797399000,
        updated_at: 1797400500,
        state: {
          citations: ['RE 10227-B, rev. 07.09, bagian 9.1'],
          approved_by: 'supervisor-1',
          approved_evidence_assessed_at: 1797400000,
        },
        evidence_summary: ev,
      },
      pump: { id: 'Pump-01', name: 'HPU Press Line 1', is_demo: false },
      component: { id: 'Pump-01:pump', name: 'Pompa Utama', manufacturer: 'Bosch Rexroth', model: 'PGH', series: '3X', identity_status: 'verified' },
      procurementReadiness: {
        status: 'ready_for_draft_po' as const,
        part_id: 'SP-PGH-SEAL',
        required_qty: 1,
        checks: [],
        blockers: [],
      },
      workOrders: [{ id: 'WO-10', title: 'Periksa pompa', status: 'proses', part: 'SP-PGH-SEAL' }],
      purchaseRequests: [{ id: 'PR-10', part_name: 'SP-PGH-SEAL', qty: 1, status: 'menunggu persetujuan' }],
      purchaseOrders: [{ id: 'PO-10', po_number: 'PO-2026-010', status: 'DRAFT' }],
      verifications: [{ id: 'VER-1', status: 'confirmed_part', confirmed_part_number: 'R901-SEAL' }],
      isSimulation: false,
      generatedAt: 1797401000,
    };

    const r1 = buildCaseReport(input);
    const r2 = buildCaseReport(input);
    expect(r1).toEqual(r2);
    expect(r1.schema_version).toBe(CASE_REPORT_SCHEMA_VERSION);
    expect(r1.environment).toBe('production');
    expect(r1.citations).toEqual(['RE 10227-B, rev. 07.09, bagian 9.1']);
    expect(r1.human_approval.approved_by).toBe('supervisor-1');
    expect(r1.human_approval.is_stale).toBe(false);
    expect(r1.markdown).toContain('# MANUALMECHANIC');
    expect(r1.markdown).toContain('RE 10227-B, rev. 07.09, bagian 9.1');
    expect(r1.markdown).toContain('WO-10');
    expect(r1.markdown).toContain('PO-2026-010');
  });

  it('2. Kasus lama tanpa evidence_summary ditandai eksplisit tanpa error', () => {
    const r = buildCaseReport({
      kase: { id: 'C-OLD', pump_id: 'Pump-01', status: 'selesai', fault: 'valve', confidence: 0.85, state: {} },
      generatedAt: 1797401000,
    });
    expect(r.evidence.legacy_without_evidence_summary).toBe(true);
    expect(r.evidence.missing_or_unverified[0]).toContain('sebelum Phase H1.1');
    expect(r.limitations.some((l) => l.includes('sebelum H1.1'))).toBe(true);
  });

  it('3 & 4. Evidence conflict heuristik dan approval kedaluwarsa (stale) tercatat eksplisit', () => {
    const ev = analyzeEvidence({
      pumpId: 'Pump-02',
      sensorValid: true,
      ml: { label: 'cooler', confidence: 0.9, is_anomaly: true },
      technicianText: 'tidak ada masalah pendingin, katup macet',
      assessedAt: 200,
    });
    const r = buildCaseReport({
      kase: {
        id: 'C-CONF',
        pump_id: 'Pump-02',
        status: 'menunggu_klarifikasi',
        fault: 'cooler',
        confidence: 0.9,
        state: { approved_by: 'sup', approved_evidence_assessed_at: 100 },
        evidence_summary: ev,
      },
      pump: { id: 'Pump-02', name: 'HPU Simulator 02', is_demo: true },
      isSimulation: true,
      generatedAt: 300,
    });
    expect(r.environment).toBe('simulation');
    expect(r.evidence.conflicts[0].code).toBe('ML_VS_TECHNICIAN_OBSERVATION');
    expect(r.evidence.conflicts[0].heuristic).toBe(true);
    expect(r.human_approval.is_stale).toBe(true);
    expect(r.markdown).toContain('KEDALUWARSA');
    expect(r.markdown).toContain('deteksi heuristik');
  });

  it('5 & 6. Procurement blocked (identitas unverified) vs stock_sufficient', () => {
    const blocked = buildCaseReport({
      kase: { id: 'C-BLK', status: 'menunggu_persetujuan' },
      procurementReadiness: {
        status: 'blocked',
        part_id: null,
        required_qty: 1,
        checks: [],
        blockers: ['Identitas komponen belum terverifikasi.'],
      },
      generatedAt: 300,
    });
    expect(blocked.markdown).toContain('Status: Tertahan.');
    expect(blocked.markdown).toContain('Identitas komponen belum terverifikasi.');

    const sufficient = buildCaseReport({
      kase: { id: 'C-STK', status: 'selesai' },
      procurementReadiness: {
        status: 'stock_sufficient',
        part_id: 'SP-1',
        required_qty: 1,
        checks: [],
        blockers: [],
      },
      generatedAt: 300,
    });
    expect(sufficient.markdown).toContain('Status: Stok mencukupi.');
  });

  it('7. Data kosong tidak mengarang diagnosis, confidence, atau sitasi', () => {
    const r = buildCaseReport({
      kase: { id: 'C-EMPTY', status: 'gagal', state: {} },
      generatedAt: 300,
    });
    expect(r.ml_assessment.fault).toBeNull();
    expect(r.ml_assessment.confidence).toBeNull();
    expect(r.citations).toEqual([]);
    expect(r.human_approval.approved_by).toBeNull();
    expect(r.markdown).toContain('Confidence model: Tidak tersedia');
    expect(r.markdown).toContain('Belum ada sitasi manual yang tercatat');
  });

  it('8. ApiController.caseReport bersifat read-only, menjaga demo isolation, dan menolak kasus tak ditemukan', async () => {
    const dbCalls: string[] = [];
    const whereCaptured: any[] = [];
    const db: any = {
      x: async () => { throw new Error('must not write'); },
      client: {
        pump: { findUnique: async () => ({ id: 'Pump-01', name: 'HPU-01', is_demo: false }) },
        assetComponent: { findFirst: async () => null },
        workOrder: {
          findMany: async (arg: any) => { whereCaptured.push(arg.where); return []; },
        },
        purchaseRequest: { findMany: async () => [] },
        purchaseOrder: {
          findMany: async (arg: any) => { whereCaptured.push(arg.where); return []; },
        },
        technicalVerification: {
          findMany: async (arg: any) => { whereCaptured.push(arg.where); return []; },
        },
      },
    };
    const cases: any = {
      get: async (id: string) => {
        dbCalls.push(id);
        return id === 'C-1' ? { id: 'C-1', pump_id: 'Pump-01', status: 'diproses', state: {} } : null;
      },
    };
    const tools: any = {
      check_procurement_readiness: async () => ({ status: 'blocked', part_id: null, required_qty: 1, checks: [], blockers: [] }),
    };

    const controller = new ApiController(db, {} as any, cases, {} as any, {} as any, {} as any, {} as any, {} as any, {} as any, tools);
    await expect(controller.caseReport('MISSING')).rejects.toMatchObject({ status: 404 });

    const report = await controller.caseReport('C-1');
    expect(report.case_id).toBe('C-1');
    expect(whereCaptured.every((w) => w.demo_session_id === null)).toBe(true);
  });
});
