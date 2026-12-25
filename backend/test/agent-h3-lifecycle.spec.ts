import {
  buildCaseLifecycleTimeline,
  computeNextAction,
  formatMaintenanceOutcomes,
} from '../src/agent/case-lifecycle.builder';
import { buildCaseReport } from '../src/agent/case-report.builder';
import { ApiController } from '../src/api/api.controller';

describe('Phase H3.1: Unified Case Lifecycle Timeline, Next Action, & Maintenance Outcome Feedback', () => {
  it('1. Kasus baru dengan event minimal menghasilkan timeline tanpa timestamp palsu', () => {
    const timeline = buildCaseLifecycleTimeline({
      kase: {
        id: 'C-NEW',
        created_at: 1797400000,
        status: 'diproses',
        trace: [{ n: 1, kind: 'reasoning', title: 'Pemicu', ts: 1797400001 }], // reasoning not milestone
      },
      workOrders: [{ id: 'WO-1', title: 'Periksa', status: 'terbuka', created_at: null, closed_at: null }], // missing ts skipped
    });
    expect(timeline).toHaveLength(1);
    expect(timeline[0].id).toBe('case_created:C-NEW');
  });

  it('2 & 3. Kasus lengkap dengan beberapa WO, beberapa PO, approval, receipt, dan outcome terurut deterministik tanpa duplikasi', () => {
    const outcomes = formatMaintenanceOutcomes(
      [
        {
          id: 'H-1',
          work_order_id: 'WO-2',
          ts: 1797400700,
          root_cause: 'Seal poros aus',
          action: 'Ganti seal poros PGH',
          part_used: 'SP-PGH-SEAL',
          post_check_result: 'Tekanan stabil 150 bar',
          verified: true,
          verified_by: 'tech-1',
          verified_at: new Date(1797400710 * 1000),
          demo_session_id: null,
        },
      ],
      false,
    );

    const timeline = buildCaseLifecycleTimeline({
      kase: {
        id: 'C-FULL',
        created_at: 1797400000,
        status: 'selesai',
        trace: [
          { n: 1, kind: 'decision', title: 'Butuh klarifikasi', ts: 1797400050 },
          { n: 2, kind: 'decision', title: 'Disetujui supervisor', ts: 1797400100 },
        ],
      },
      verifications: [{ id: 'VER-1', status: 'confirmed_part', confirmed_part_number: 'R901-SEAL', created_at: new Date(1797400150 * 1000) }],
      workOrders: [
        { id: 'WO-1', title: 'Inspeksi awal', status: 'selesai', created_at: 1797400200, closed_at: 1797400250 },
        { id: 'WO-2', title: 'Penggantian seal', status: 'selesai', created_at: 1797400200, closed_at: 1797400650 }, // same created_at as WO-1!
      ],
      purchaseOrders: [
        {
          id: 'PO-1',
          po_number: 'PO-001',
          status: 'CANCELLED',
          created_at: new Date(1797400300 * 1000),
          approvals: [{ id: 'APR-1', decision: 'REJECTED', decided_by: 'sup-1', decided_at: new Date(1797400350 * 1000) }],
        },
        {
          id: 'PO-2',
          po_number: 'PO-002',
          status: 'RECEIVED',
          created_at: new Date(1797400400 * 1000),
          approvals: [{ id: 'APR-2', decision: 'APPROVED', decided_by: 'sup-1', decided_at: new Date(1797400450 * 1000) }],
          receipts: [{ id: 'GR-1', receipt_number: 'GR-001', received_at: new Date(1797400550 * 1000) }],
        },
      ],
      auditEvents: [
        { id: 10n, action: 'po_approved', entity_type: 'purchase_order', entity_id: 'PO-2', outcome: 'success', created_at: new Date(1797400450 * 1000) },
      ],
      outcomes,
    });

    const ids = timeline.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toContain('wo_created:WO-1');
    expect(ids).toContain('wo_created:WO-2');
    expect(ids).toContain('po_approval:APR-1');
    expect(ids).toContain('goods_receipt:GR-1');
    expect(ids[0]).toBe('case_created:C-FULL');
    expect(ids[ids.length - 1]).toBe('case_history:H-1');
    // Same timestamp deterministic tie-break: WO-1 before WO-2
    expect(ids.indexOf('wo_created:WO-1')).toBeLessThan(ids.indexOf('wo_created:WO-2'));
  });

  it('4. computeNextAction mencakup seluruh status utama termasuk konflik, stale approval, dan procurement', () => {
    expect(computeNextAction({ caseId: 'C1', status: 'sensor_bermasalah' }).code).toBe('INSPECT_SENSOR');
    expect(computeNextAction({ caseId: 'C1', status: 'menunggu_klarifikasi' }).code).toBe('PROVIDE_CLARIFICATION');
    expect(
      computeNextAction({
        caseId: 'C1',
        status: 'diproses',
        evidenceSummary: { has_significant_conflict: true, assessed_at: 200 } as any,
      }).code,
    ).toBe('PROVIDE_CLARIFICATION');
    expect(
      computeNextAction({
        caseId: 'C1',
        status: 'disetujui_dijalankan',
        approvedBy: 'sup',
        approvedEvidenceAssessedAt: 100,
        evidenceSummary: { has_significant_conflict: false, assessed_at: 200 } as any,
      }).code,
    ).toBe('SUPERVISOR_APPROVAL');
    expect(
      computeNextAction({
        caseId: 'C1',
        status: 'disetujui_dijalankan',
        procurementReadiness: { status: 'blocked', blockers: ['Verifikasi teknis teknisi belum tersedia.'] },
      }).code,
    ).toBe('TECHNICAL_VERIFICATION');
    expect(
      computeNextAction({
        caseId: 'C1',
        status: 'disetujui_dijalankan',
        procurementReadiness: { status: 'ready_for_draft_po', blockers: [] },
      }).code,
    ).toBe('CREATE_DRAFT_PO');
    expect(
      computeNextAction({
        caseId: 'C1',
        status: 'disetujui_dijalankan',
        purchaseOrders: [{ id: 'PO-1', status: 'DRAFT' }],
      }).code,
    ).toBe('APPROVE_PURCHASE_ORDER');
    expect(
      computeNextAction({
        caseId: 'C1',
        status: 'disetujui_dijalankan',
        workOrders: [{ id: 'WO-1', status: 'terbuka' }],
      }).code,
    ).toBe('COMPLETE_WORK_ORDER');
    expect(computeNextAction({ caseId: 'C1', status: 'selesai' }).code).toBe('CASE_CLOSED');
  });

  it('5. Outcome membedakan tercatat, terverifikasi, dan RAG-eligible (demo ditolak dari RAG) serta tampil di CaseReport', () => {
    const prodOutcomes = formatMaintenanceOutcomes(
      [
        { id: 'H-UNV', work_order_id: 'WO-1', ts: 100, root_cause: 'A', action: 'B', verified: false },
        { id: 'H-VER', work_order_id: 'WO-2', ts: 200, root_cause: 'Seal aus', action: 'Ganti seal', part_used: 'SP-1', post_check_result: 'OK', verified: true, verified_by: 'u1', verified_at: 210, demo_session_id: null },
      ],
      false,
    );
    expect(prodOutcomes[0].verified).toBe(false);
    expect(prodOutcomes[0].rag_eligible).toBe(false);
    expect(prodOutcomes[1].verified).toBe(true);
    expect(prodOutcomes[1].rag_eligible).toBe(true);

    const demoOutcomes = formatMaintenanceOutcomes(
      [{ id: 'H-DEMO', work_order_id: 'WO-3', ts: 300, root_cause: 'Demo', action: 'Test', verified: true, verified_by: 'u1', verified_at: 310, demo_session_id: 'sess-1' }],
      true,
    );
    expect(demoOutcomes[0].verified).toBe(true);
    expect(demoOutcomes[0].rag_eligible).toBe(false);

    const report = buildCaseReport({
      kase: { id: 'C-OUT', status: 'selesai', state: {} },
      outcomes: prodOutcomes,
      generatedAt: 1797401000,
    });
    expect(report.outcomes).toHaveLength(2);
    expect(report.markdown).toContain('Hasil Perbaikan & Riwayat Terverifikasi');
    expect(report.markdown).toContain('Terverifikasi dan memenuhi kebijakan RAG');
  });

  it('6. ApiController.caseContext & caseReport read-only, menjaga demo isolation, dan tidak membocorkan data lintas kasus', async () => {
    const whereCaptured: any[] = [];
    const db: any = {
      x: async () => { throw new Error('must not write'); },
      q: async () => [],
      client: {
        maintenanceCase: { findMany: async () => [] },
        pump: { findUnique: async () => ({ id: 'Pump-01', name: 'HPU-01', is_demo: false }) },
        assetComponent: { findFirst: async () => null },
        workOrder: {
          findMany: async (arg: any) => {
            if (arg.where?.case_id) whereCaptured.push(arg.where);
            return [{ id: 'WO-C1', title: 'Cek', status: 'selesai', created_at: 100, closed_at: 200 }];
          },
        },
        technicalVerification: { findMany: async (arg: any) => { whereCaptured.push(arg.where); return []; } },
        purchaseRequest: { findMany: async () => [] },
        purchaseOrder: { findMany: async (arg: any) => { whereCaptured.push(arg.where); return []; } },
        auditEvent: { findMany: async (arg: any) => { whereCaptured.push(arg.where); return []; } },
        caseHistory: { findMany: async (arg: any) => { whereCaptured.push(arg.where); return []; } },
      },
    };
    const cases: any = {
      get: async (id: string) => ({ id, pump_id: 'Pump-01', status: 'disetujui_dijalankan', created_at: 90, state: {}, trace: [] }),
    };
    const tools: any = {
      check_procurement_readiness: async () => ({ status: 'blocked', part_id: null, required_qty: 1, checks: [], blockers: ['Verifikasi teknis teknisi belum tersedia.'] }),
    };
    const controller = new ApiController(db, {} as any, cases, {} as any, {} as any, {} as any, {} as any, {} as any, {} as any, tools);
    const ctx: any = await controller.caseContext('C-ISO');
    expect(ctx.next_action.code).toBe('TECHNICAL_VERIFICATION');
    expect(ctx.lifecycle_timeline.length).toBeGreaterThanOrEqual(2);
    expect(whereCaptured.every((w) => w.demo_session_id === null)).toBe(true);
    expect(whereCaptured.some((w) => w.case_id === 'C-ISO')).toBe(true);
  });
});
