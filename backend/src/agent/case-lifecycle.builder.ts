import type { EvidenceSummary } from './evidence.analyzer';

export interface LifecycleEvent {
  id: string;
  ts: number;
  type:
    | 'case_created'
    | 'trace'
    | 'technical_verification'
    | 'work_order'
    | 'purchase_order'
    | 'po_approval'
    | 'goods_receipt'
    | 'audit_event'
    | 'maintenance_outcome';
  label: string;
  source: string;
  reference?: string | null;
  detail?: string | null;
}

export interface WorkflowNextAction {
  code:
    | 'INSPECT_SENSOR'
    | 'PROVIDE_CLARIFICATION'
    | 'SUPERVISOR_APPROVAL'
    | 'TECHNICAL_VERIFICATION'
    | 'CREATE_DRAFT_PO'
    | 'APPROVE_PURCHASE_ORDER'
    | 'COMPLETE_WORK_ORDER'
    | 'CASE_CLOSED';
  label: string;
  actor_role: 'teknisi' | 'supervisor' | 'none';
  reason: string;
  target_route: string | null;
  advisory_only: true;
}

export interface MaintenanceOutcome {
  id: string;
  work_order_id: string | null;
  ts: number;
  root_cause: string;
  action: string;
  part_used: string | null;
  post_check_result: string | null;
  verified: boolean;
  verified_by: string | null;
  verified_at: number | null;
  rag_eligible: boolean;
  rag_eligibility_note: string;
}

export interface LifecycleTimelineInput {
  kase: {
    id: string;
    created_at?: number | null;
    status?: string | null;
    trace?: Array<{ n?: number; kind?: string; title?: string; detail?: string; ts?: number }> | null;
  };
  verifications?: Array<{ id: string; status: string; confirmed_part_number?: string | null; created_at?: any }>;
  workOrders?: Array<{ id: string; title?: string | null; status?: string | null; created_at?: any; closed_at?: any }>;
  purchaseOrders?: Array<{
    id: string;
    po_number?: string | null;
    status: string;
    created_at?: any;
    approvals?: Array<{ id: string | number; decision?: string | null; decided_by?: string | null; decided_at?: any; created_at?: any }>;
    receipts?: Array<{ id: string; receipt_number?: string | null; received_at?: any; created_at?: any }>;
  }>;
  auditEvents?: Array<{ id: string | number | bigint; action: string; entity_type: string; entity_id: string; outcome?: string | null; reason?: string | null; created_at?: any }>;
  outcomes?: MaintenanceOutcome[];
}

export function normalizeUnixSeconds(v: unknown): number | null {
  if (v == null) return null;
  if (v instanceof Date) {
    const ms = v.getTime();
    return Number.isFinite(ms) && ms > 0 ? Math.floor(ms / 1000) : null;
  }
  if (typeof v === 'string') {
    const trimmed = v.trim();
    if (!trimmed) return null;
    const num = Number(trimmed);
    if (Number.isFinite(num) && num > 0) return num > 1e12 ? Math.floor(num / 1000) : Math.floor(num);
    const parsed = Date.parse(trimmed);
    return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed / 1000) : null;
  }
  if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
    return v > 1e12 ? Math.floor(v / 1000) : Math.floor(v);
  }
  return null;
}

const TYPE_ORDER: Record<LifecycleEvent['type'], number> = {
  case_created: 1,
  trace: 2,
  technical_verification: 3,
  work_order: 4,
  purchase_order: 5,
  po_approval: 6,
  goods_receipt: 7,
  audit_event: 8,
  maintenance_outcome: 9,
};

export function formatMaintenanceOutcomes(
  historyRows: Array<{
    id: string;
    work_order_id?: string | null;
    ts?: any;
    root_cause?: string | null;
    action?: string | null;
    part_used?: string | null;
    post_check_result?: string | null;
    verified?: boolean | null;
    verified_by?: string | null;
    verified_at?: any;
    demo_session_id?: string | null;
  }>,
  isDemoPump = false,
): MaintenanceOutcome[] {
  return (historyRows ?? []).map((h) => {
    const verified = h.verified === true;
    const verifiedAt = normalizeUnixSeconds(h.verified_at);
    const ragEligible =
      verified &&
      h.verified_by != null &&
      verifiedAt != null &&
      h.demo_session_id == null &&
      !isDemoPump;

    const ragEligibilityNote = ragEligible
      ? 'Terverifikasi dan memenuhi kebijakan RAG (non-demo).'
      : verified
        ? 'Terverifikasi, namun tidak masuk indeks RAG (sesi/aset demo atau metadata verifikasi belum lengkap).'
        : 'Tercatat sebagai riwayat kerja, belum terverifikasi untuk indeks RAG.';

    return {
      id: h.id,
      work_order_id: h.work_order_id ?? null,
      ts: normalizeUnixSeconds(h.ts) ?? 0,
      root_cause: h.root_cause ?? 'Tidak tercatat',
      action: h.action ?? 'Tidak tercatat',
      part_used: h.part_used ?? null,
      post_check_result: h.post_check_result ?? null,
      verified,
      verified_by: h.verified_by ?? null,
      verified_at: verifiedAt,
      rag_eligible: ragEligible,
      rag_eligibility_note: ragEligibilityNote,
    };
  });
}

export function buildCaseLifecycleTimeline(input: LifecycleTimelineInput): LifecycleEvent[] {
  const byId = new Map<string, LifecycleEvent>();
  const add = (ev: LifecycleEvent | null) => {
    if (!ev || ev.ts <= 0 || byId.has(ev.id)) return;
    byId.set(ev.id, ev);
  };

  const caseTs = normalizeUnixSeconds(input.kase.created_at);
  if (caseTs) {
    add({
      id: `case_created:${input.kase.id}`,
      ts: caseTs,
      type: 'case_created',
      label: `Kasus ${input.kase.id} dibuat`,
      source: 'cases',
      reference: input.kase.id,
      detail: input.kase.status ?? null,
    });
  }

  for (const t of input.kase.trace ?? []) {
    if (!t || !['decision', 'action'].includes(String(t.kind ?? ''))) continue;
    const ts = normalizeUnixSeconds(t.ts);
    if (!ts) continue;
    const n = t.n ?? 0;
    add({
      id: `trace:${input.kase.id}:${n}`,
      ts,
      type: 'trace',
      label: t.title || 'Langkah agent',
      source: 'cases.trace',
      reference: input.kase.id,
      detail: t.detail ?? null,
    });
  }

  for (const v of input.verifications ?? []) {
    const ts = normalizeUnixSeconds(v.created_at);
    if (!ts) continue;
    add({
      id: `verification:${v.id}`,
      ts,
      type: 'technical_verification',
      label: `Verifikasi teknis (${v.status})`,
      source: 'technical_verifications',
      reference: v.id,
      detail: v.confirmed_part_number ? `Part: ${v.confirmed_part_number}` : null,
    });
  }

  for (const w of input.workOrders ?? []) {
    const createdTs = normalizeUnixSeconds(w.created_at);
    if (createdTs) {
      add({
        id: `wo_created:${w.id}`,
        ts: createdTs,
        type: 'work_order',
        label: `Work order ${w.id} dibuat`,
        source: 'work_orders',
        reference: w.id,
        detail: w.title ?? w.status ?? null,
      });
    }
    const closedTs = normalizeUnixSeconds(w.closed_at);
    if (closedTs) {
      add({
        id: `wo_closed:${w.id}`,
        ts: closedTs,
        type: 'work_order',
        label: `Work order ${w.id} ditutup (${w.status ?? 'selesai'})`,
        source: 'work_orders',
        reference: w.id,
        detail: w.title ?? null,
      });
    }
  }

  for (const po of input.purchaseOrders ?? []) {
    const poTs = normalizeUnixSeconds(po.created_at);
    if (poTs) {
      add({
        id: `po_created:${po.id}`,
        ts: poTs,
        type: 'purchase_order',
        label: `Purchase order ${po.po_number ?? po.id} (${po.status})`,
        source: 'purchase_orders',
        reference: po.id,
      });
    }
    for (const a of po.approvals ?? []) {
      const aTs = normalizeUnixSeconds(a.decided_at ?? a.created_at);
      if (!aTs) continue;
      add({
        id: `po_approval:${String(a.id)}`,
        ts: aTs,
        type: 'po_approval',
        label: `Keputusan PO ${po.po_number ?? po.id}: ${a.decision ?? 'diproses'}`,
        source: 'po_approvals',
        reference: String(a.id),
        detail: a.decided_by ? `Oleh ${a.decided_by}` : null,
      });
    }
    for (const gr of po.receipts ?? []) {
      const grTs = normalizeUnixSeconds(gr.received_at ?? gr.created_at);
      if (!grTs) continue;
      add({
        id: `goods_receipt:${gr.id}`,
        ts: grTs,
        type: 'goods_receipt',
        label: `Penerimaan barang ${gr.receipt_number ?? gr.id}`,
        source: 'goods_receipts',
        reference: gr.id,
      });
    }
  }

  for (const ae of input.auditEvents ?? []) {
    const aeTs = normalizeUnixSeconds(ae.created_at);
    if (!aeTs) continue;
    add({
      id: `audit:${String(ae.id)}`,
      ts: aeTs,
      type: 'audit_event',
      label: `${ae.action} (${ae.outcome ?? 'recorded'})`,
      source: 'audit_events',
      reference: ae.entity_id,
      detail: ae.reason ?? null,
    });
  }

  for (const out of input.outcomes ?? []) {
    if (!out.ts || out.ts <= 0) continue;
    add({
      id: `case_history:${out.id}`,
      ts: out.ts,
      type: 'maintenance_outcome',
      label: `Hasil perbaikan ${out.id} (${out.verified ? 'terverifikasi' : 'tercatat'})`,
      source: 'case_history',
      reference: out.id,
      detail: out.root_cause,
    });
  }

  return Array.from(byId.values()).sort(
    (a, b) => a.ts - b.ts || TYPE_ORDER[a.type] - TYPE_ORDER[b.type] || a.id.localeCompare(b.id),
  );
}

export function computeNextAction(input: {
  caseId: string;
  status: string;
  evidenceSummary?: EvidenceSummary | null;
  approvedBy?: string | null;
  approvedEvidenceAssessedAt?: number | null;
  procurementReadiness?: { status: 'ready_for_draft_po' | 'stock_sufficient' | 'blocked'; blockers: string[] } | null;
  workOrders?: Array<{ id: string; status?: string | null }>;
  purchaseOrders?: Array<{ id: string; status: string }>;
}): WorkflowNextAction {
  const { caseId, status, evidenceSummary, procurementReadiness } = input;
  const openWo = (input.workOrders ?? []).find((w) => !['selesai', 'dibatalkan'].includes(String(w.status ?? '')));
  const pendingPo = (input.purchaseOrders ?? []).find((p) => ['DRAFT', 'PENDING_APPROVAL'].includes(p.status));

  const isStaleApproval =
    input.approvedBy != null &&
    input.approvedEvidenceAssessedAt != null &&
    evidenceSummary?.assessed_at != null &&
    input.approvedEvidenceAssessedAt !== evidenceSummary.assessed_at;

  if (['selesai', 'tidak_ada_gangguan', 'ditolak'].includes(status)) {
    return {
      code: 'CASE_CLOSED',
      label: 'Kasus telah ditutup',
      actor_role: 'none',
      reason: `Status kasus saat ini ${status}. Tidak ada tindakan lanjutan yang tertunda.`,
      target_route: null,
      advisory_only: true,
    };
  }

  if (status === 'sensor_bermasalah') {
    return {
      code: 'INSPECT_SENSOR',
      label: 'Periksa sensor & kabel unit',
      actor_role: 'teknisi',
      reason: 'Sensor mengirim nilai nol/invalid; periksa fisik sensor sebelum diagnosis mekanis.',
      target_route: '/work-orders',
      advisory_only: true,
    };
  }

  if (status === 'menunggu_klarifikasi' || (evidenceSummary?.has_significant_conflict && !input.approvedBy)) {
    return {
      code: 'PROVIDE_CLARIFICATION',
      label: 'Berikan klarifikasi pengamatan lapangan',
      actor_role: 'teknisi',
      reason: evidenceSummary?.has_significant_conflict
        ? 'Terdapat konflik bukti signifikan yang memerlukan klarifikasi teknisi.'
        : 'Agent membutuhkan konfirmasi lapangan untuk memperjelas hipotesis.',
      target_route: `/cases/${caseId}`,
      advisory_only: true,
    };
  }

  if (status === 'menunggu_persetujuan' || isStaleApproval) {
    return {
      code: 'SUPERVISOR_APPROVAL',
      label: isStaleApproval ? 'Tinjau ulang persetujuan supervisor' : 'Tinjau & putuskan persetujuan supervisor',
      actor_role: 'supervisor',
      reason: isStaleApproval
        ? 'Bukti berubah setelah persetujuan sebelumnya; diperlukan persetujuan ulang supervisor.'
        : 'Rencana tindakan menunggu persetujuan atau penolakan supervisor.',
      target_route: `/cases/${caseId}`,
      advisory_only: true,
    };
  }

  if (pendingPo) {
    return {
      code: 'APPROVE_PURCHASE_ORDER',
      label: 'Tinjau & setujui Purchase Order',
      actor_role: 'supervisor',
      reason: `PO ${pendingPo.id} berstatus ${pendingPo.status} dan menunggu proses approval/dispatch supervisor.`,
      target_route: '/procurement',
      advisory_only: true,
    };
  }

  if (procurementReadiness?.status === 'blocked') {
    return {
      code: 'TECHNICAL_VERIFICATION',
      label: 'Lakukan pemeriksaan & verifikasi teknis komponen',
      actor_role: 'teknisi',
      reason: procurementReadiness.blockers[0] ?? 'Persyaratan pengadaan (identitas/verifikasi teknis) belum terpenuhi.',
      target_route: '/procurement',
      advisory_only: true,
    };
  }

  if (procurementReadiness?.status === 'ready_for_draft_po') {
    return {
      code: 'CREATE_DRAFT_PO',
      label: 'Bandingkan penawaran & buat draf PO',
      actor_role: 'teknisi',
      reason: 'Verifikasi teknis dan kompatibilitas terpenuhi, stok internal kurang, dan penawaran supplier aktif tersedia.',
      target_route: '/procurement',
      advisory_only: true,
    };
  }

  if (openWo) {
    return {
      code: 'COMPLETE_WORK_ORDER',
      label: `Selesaikan work order ${openWo.id}`,
      actor_role: 'teknisi',
      reason: `Work order ${openWo.id} masih terbuka; catat hasil perbaikan dan verifikasi pasca-perbaikan saat menutup.`,
      target_route: '/work-orders',
      advisory_only: true,
    };
  }

  return {
    code: 'TECHNICAL_VERIFICATION',
    label: 'Lanjutkan pemeriksaan teknis unit',
    actor_role: 'teknisi',
    reason: 'Periksa unit di lapangan dan catat hasil pemeriksaan atau kebutuhan sparepart.',
    target_route: '/procurement',
    advisory_only: true,
  };
}
