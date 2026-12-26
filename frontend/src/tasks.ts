import { useCallback } from 'react';
import { api } from './api';
import { usePolling } from './usePolling';
import type { Case, Pump, PurchaseOrder, Role, TechnicalVerification, WorkOrder } from './types';
import { FAULT, guessText, nextStep, problemText, problemTitle, rupiah, when } from './plain';

export type UiRole = Role | 'procurement';
type Tone = 'ok' | 'warn' | 'bad' | 'info' | 'acc';
export type TaskTarget = { to: 'case'; id: string } | { to: 'assign'; id: string } | { to: 'po'; id: string } | { to: 'work'; order: WorkOrder } | { to: 'need'; pumpId: string; componentId: string; caseId?: string } | { to: 'machine'; id: string };
export interface Task {
  key: string; plates: string[]; badge: [Tone, string]; title: string; text: string;
  rows: [string, string][]; action: string; short: string; target: TaskTarget;
  /** Set when the case's machine reads normal again and the case can still be closed without action. */
  closeCase?: string;
}

export const poOpenQty = (po: PurchaseOrder) => (po.lines ?? []).reduce((sum, line) => sum + line.remaining_qty, 0);
export const poReceived = (po: PurchaseOrder) => po.status === 'DISPATCHED' && (po.lines ?? []).length > 0 && poOpenQty(po) === 0;
export const poName = (po: PurchaseOrder) => po.lines?.[0]?.part_name ?? 'suku cadang';
const poStep: Record<string, string> = { DRAFT: 'Pengajuan belum dikirim', PENDING_APPROVAL: 'Menunggu persetujuan supervisor', APPROVED: 'Disetujui, menunggu dipesan', DISPATCHED: 'Dalam perjalanan' };

/** Where a job stands after the technician's last report: still to do, waiting on a part, or waiting on the supervisor. */
export type JobStage =
  | { kind: 'need'; part: string; componentId: string }
  | { kind: 'ordered'; part: string; step: string }
  | { kind: 'arrived'; part: string }
  | { kind: 'supervisor' };
export function jobStage(order: WorkOrder, checks: TechnicalVerification[], pos: PurchaseOrder[]): JobStage | null {
  // Verifications come newest first; the latest one for this job's case (or machine part) is the technician's last report.
  const last = checks.find(v => v.pump_id === order.pump_id && (order.case_id ? v.case_id === order.case_id : !!order.component_id && v.component_id === order.component_id));
  if (!last) return null;
  if (last.status === 'needs_investigation') return { kind: 'supervisor' };
  if (last.status !== 'confirmed_part') return null;
  const part = last.confirmed_part_name ?? last.confirmed_part_number ?? 'suku cadang';
  const po = pos.find(o => !['REJECTED', 'CANCELLED'].includes(o.status) && (o.work_order_id === order.id || o.verification_id === last.id || o.component_id === last.component_id));
  if (!po) return { kind: 'need', part, componentId: last.component_id };
  if (poReceived(po)) return { kind: 'arrived', part: poName(po) };
  return { kind: 'ordered', part: poName(po), step: poStep[po.status] ?? po.status };
}
const lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);
const qty = (po: PurchaseOrder) => `${(po.lines ?? []).reduce((sum, line) => sum + line.qty, 0) || 1} buah, ${rupiah(po.total_idr)}`;
const faultOf = (title: string) => Object.entries({ pendingin: 'cooler', katup: 'valve', akumulator: 'accumulator', pompa: 'pump' }).find(([word]) => title.toLowerCase().includes(word))?.[1];
export const jobTitle = (order: Pick<WorkOrder, 'title'>) => { const fault = faultOf(order.title); return fault ? FAULT[fault].job : order.title.replace(/^Eskalasi diagnosis (.+)$/, 'Periksa $1 lebih lanjut'); };
export const jobFault = (order: Pick<WorkOrder, 'title'>) => faultOf(order.title) ?? null;
/** Inspection tickets; on a machine with an active danger report these need a final check and a second reviewer. */
export const isInspection = (title: string) => /^(Inspeksi visual|Eskalasi diagnosis)/.test(title);
export const riskBadge = (risk: string | null | undefined): [Tone, string] => risk === 'tinggi' ? ['bad', 'Mendesak'] : risk === 'sedang' ? ['warn', 'Perlu segera'] : ['info', 'Tidak mendesak'];

const caseTask = (c: Case, action: string, short: string, pumps: Pump[] = []): Task => {
  const [step, who] = nextStep(c);
  const base: Task = {
    key: `case:${c.id}`, plates: [c.pump_id, c.id].filter((v): v is string => !!v), badge: riskBadge(c.risk), title: problemTitle(c), text: problemText(c),
    rows: [['Langkah berikutnya', step], ['Yang bertindak', who], ['Skor model (eksperimental)', guessText(c.confidence)]], action, short, target: { to: 'case', id: c.id },
  };
  // The case stays open until someone decides on it, even after the machine reads normal again; say so, and offer to close it where the backend allows.
  const pump = pumps.find(p => p.id === c.pump_id);
  if (pump?.danger_case) return c.id === pump.danger_case ? { ...base, badge: ['bad', 'Bahaya belum selesai'] } : base;
  if (pump?.status.state !== 'normal' || pump.status.stale) return base;
  const closable = c.status === 'menunggu_persetujuan' || (c.status === 'dieskalasi' && !pump.open_work_orders);
  return {
    ...base, badge: ['ok', 'Mesin sudah normal'],
    text: `${base.text} Data terbaru ${c.pump_id} sudah normal kembali, tetapi kasus ini masih terbuka sampai Anda memutuskannya.`,
    rows: [['Kondisi sekarang', 'Normal'], ...base.rows.slice(0, 2), ...(closable ? [['Pilihan', 'Tutup kasus jika tidak perlu tindakan'] as [string, string]] : [])],
    ...(closable ? { closeCase: c.id } : {}),
  };
};

/** Everything that waits for the signed-in role, most urgent first. `me` is the actor name the backend records. */
export function useTasks(role: UiRole, demo: boolean, me: string, pumps: Pump[] = []) {
  const boss = role === 'owner' || role === 'supervisor';
  const tech = role === 'teknisi';
  const page = (status: string, size = 5) => (signal: AbortSignal) => api.casesPage(new URLSearchParams({ status, pageSize: String(size) }), signal);
  const decisions = usePolling(useCallback(page('group:keputusan'), []), 30000, boss, ['cases', 'task-decisions']);
  const escalated = usePolling(useCallback(page('group:eskalasi'), []), 30000, boss, ['cases', 'task-escalations']);
  const questions = usePolling(useCallback(page('menunggu_klarifikasi'), []), 30000, tech, ['cases', 'task-questions']);
  const demoCases = usePolling(useCallback(page(''), []), 30000, demo && role !== 'procurement', ['cases', 'task-demo']);
  const unassigned = usePolling(useCallback((signal: AbortSignal) => api.workOrdersPage(new URLSearchParams({ status: 'group:active', technician: 'unassigned', pageSize: '5' }), signal), []), 30000, boss, ['work-orders', 'task-unassigned']);
  const running = usePolling(useCallback((signal: AbortSignal) => api.workOrdersPage(new URLSearchParams({ status: 'terjadwal', pageSize: '5' }), signal), []), 30000, boss, ['work-orders', 'task-running']);
  const mine = usePolling(useCallback((signal: AbortSignal) => api.workOrdersPage(new URLSearchParams({ mine: 'true', status: 'group:active', pageSize: '10' }), signal), []), 30000, tech, ['work-orders', 'task-mine']);
  const finished = usePolling(useCallback((signal: AbortSignal) => api.workOrdersPage(new URLSearchParams({ mine: 'true', status: 'selesai', pageSize: '5' }), signal), []), 30000, tech, ['work-orders', 'task-finished']);
  const parts = usePolling(api.inventory, 60000, tech && !!mine.data?.items.some(w => w.part), ['inventory']);
  const orders = usePolling(api.purchaseOrders, 30000, true, ['purchase-orders']);
  const checks = usePolling(useCallback((signal: AbortSignal) => api.verifications({}, signal), []), 30000, tech && !!mine.data?.items.length, ['verifications', 'task-mine']);

  const pos = orders.data ?? [];
  // Only the procurement role, a supervisor or the owner may send an order; outside the demo there is no procurement account.
  const buyer = role === 'procurement' || (boss && !demo);
  const poTask = (po: PurchaseOrder, part: Pick<Task, 'badge' | 'title' | 'text' | 'action' | 'short'>, step: string): Task => ({
    key: `po:${po.id}`, plates: [po.pump_id, po.po_number], ...part,
    rows: [['Langkah berikutnya', step], ['Supplier', po.supplier_name], ['Jumlah dan total', qty(po)], ...(po.approved_by ? [['Disetujui oleh', personName(po.approved_by)] as [string, string]] : [])],
    target: { to: 'po', id: po.id },
  });
  const part = (po: PurchaseOrder) => lower(poName(po));
  const approvals = boss ? pos.filter(po => po.status === 'PENDING_APPROVAL' && po.created_by !== me) : [];
  const send = buyer ? pos.filter(po => po.status === 'APPROVED') : [];
  const receive = buyer ? pos.filter(po => po.status === 'DISPATCHED' && !poReceived(po)) : [];
  const drafts = pos.filter(po => po.status === 'DRAFT' && po.created_by === me);
  const livePump = new Set(pos.filter(po => !['REJECTED', 'CANCELLED'].includes(po.status)).map(po => po.component_id));
  const needs = tech ? (demoCases.data?.items ?? []).filter(c => c.mode === 'demo_sandbox' && c.pump_id && c.status !== 'sensor_bermasalah' && !livePump.has(`${c.pump_id}:${c.fault}`)) : [];
  const sensors = tech ? (demoCases.data?.items ?? []).filter(c => c.status === 'sensor_bermasalah') : [];

  // The system opens no case while automatic monitoring is off, so a critical machine nobody handles is a task by itself.
  const unhandled = boss && !demo ? pumps.filter(p => p.status.state === 'kritis' && !p.status.stale && !p.open_case && !p.open_work_orders) : [];

  const stages = new Map((mine.data?.items ?? []).map(w => [w.id, jobStage(w, checks.data ?? [], pos)] as const));
  const jobTask = (w: WorkOrder): Task => {
    const fault = jobFault(w), stage = stages.get(w.id);
    const base = { key: `wo:${w.id}`, plates: [w.pump_id, w.id], title: jobTitle(w), target: { to: 'work', order: w } as TaskTarget };
    if (w.danger_hold) return { ...base, badge: ['bad', 'Ditahan'], text: 'Laporan bahaya di mesin ini belum selesai diperiksa. Hentikan perbaikan ini dulu.', rows: [['Langkah berikutnya', 'Tunggu laporan bahayanya ditutup'], ['Yang bertindak', 'Supervisor']], action: 'Lihat pekerjaan', short: 'Lihat' };
    if (stage?.kind === 'need') return { ...base, badge: ['warn', 'Perlu suku cadang'], text: `Laporan Anda sudah masuk. Ambil ${lower(stage.part)} dari gudang atau ajukan pembelian, lalu pasang.`, rows: [['Langkah berikutnya', 'Siapkan suku cadang'], ['Yang bertindak', 'Anda']], action: 'Lanjutkan pekerjaan', short: 'Lanjutkan' };
    if (stage?.kind === 'arrived') return { ...base, badge: ['ok', 'Suku cadang tiba'], text: `${stage.part} sudah diterima. Pasang lalu tutup pekerjaan ini.`, rows: [['Langkah berikutnya', 'Pasang suku cadang dan tutup pekerjaan'], ['Yang bertindak', 'Anda']], action: 'Pasang suku cadang & tutup pekerjaan', short: 'Pasang' };
    if (stage?.kind === 'ordered') return { ...base, badge: ['info', 'Menunggu suku cadang'], text: `Pembelian ${lower(stage.part)} sedang diproses. Tugas ini berubah saat barangnya tiba.`, rows: [['Status pembelian', stage.step], ['Yang bertindak', 'Bagian pembelian']], action: 'Lihat pekerjaan', short: 'Lihat' };
    if (stage?.kind === 'supervisor') return { ...base, badge: ['info', 'Menunggu supervisor'], text: 'Laporan Anda sudah masuk. Supervisor sedang menentukan langkah berikutnya.', rows: [['Langkah berikutnya', 'Supervisor meninjau laporan Anda'], ['Yang bertindak', 'Supervisor']], action: 'Lihat pekerjaan', short: 'Lihat' };
    return {
      ...base, badge: riskBadge(w.priority), text: fault ? FAULT[fault].symptom : w.description || w.title,
      rows: [['Jadwal', when(w.scheduled_at)], ...(w.part ? [['Suku cadang', parts.data?.find(p => p.part_id === w.part)?.name ?? w.part] as [string, string]] : [])], action: 'Mulai pekerjaan', short: 'Mulai',
    };
  };
  const held = (w: WorkOrder) => w.danger_hold || ['ordered', 'supervisor'].includes(stages.get(w.id)?.kind ?? '');
  // Jobs waiting on someone else are listed apart, so they never sit on top or count as work for the technician.
  const blocked = (mine.data?.items ?? []).filter(held).map(jobTask);

  const items: Task[] = [
    ...(mine.data?.items ?? []).filter(w => !held(w)).map(jobTask),
    ...(questions.data?.items ?? []).map(c => caseTask(c, 'Jawab pertanyaan', 'Jawab')),
    ...unhandled.map((p): Task => {
      const fault = p.status.label ? FAULT[p.status.label] : undefined;
      return {
        key: `pump:${p.id}`, plates: [p.id], badge: ['bad', 'Mesin kritis'], title: fault?.problem ?? `Periksa ${p.name}`, text: fault?.symptom ?? 'Kondisi mesin ini kritis dan belum ada yang menanganinya.',
        rows: [['Langkah berikutnya', 'Periksa mesin ini lewat sistem'], ['Yang bertindak', 'Anda'], ['Skor model (eksperimental)', guessText(p.status.confidence)]], action: `Buka ${p.id}`, short: 'Buka', target: { to: 'machine', id: p.id },
      };
    }),
    ...(decisions.data?.items ?? []).map(c => caseTask(c, 'Baca dan tugaskan teknisi', 'Baca', pumps)),
    ...(unassigned.data?.items ?? []).filter(w => !w.danger_hold).map((w): Task => ({
      key: `wo:${w.id}`, plates: [w.pump_id, w.id], badge: riskBadge(w.priority), title: jobTitle(w), text: 'Pekerjaan sudah dibuat, tetapi belum ada teknisi yang mengerjakannya.',
      rows: [['Langkah berikutnya', 'Pilih teknisi'], ['Yang bertindak', 'Anda'], ...(w.assignment_reason ? [['Keterangan', w.assignment_reason] as [string, string]] : [])], action: 'Tugaskan teknisi', short: 'Tugaskan', target: { to: 'assign', id: w.id },
    })),
    ...approvals.map(po => poTask(po, { badge: ['warn', 'Perlu persetujuan'], title: `Setujui pembelian ${part(po)}`, text: 'Belum ada yang dibayar. Pesanan baru dikirim setelah Anda setuju.', action: 'Periksa pembelian', short: 'Periksa' }, 'Periksa lalu setujui atau tolak')),
    ...send.map(po => poTask(po, { badge: ['ok', 'Sudah disetujui'], title: `Pesan ${part(po)}`, text: 'Pembelian sudah disetujui. Pesanan tinggal dikirim ke supplier.', action: 'Buka dan kirim pesanan', short: 'Kirim' }, 'Kirim pesanan ke supplier')),
    ...receive.map(po => poTask(po, { badge: ['acc', 'Dalam perjalanan'], title: `Terima ${part(po)}`, text: `Perkiraan sampai ${po.estimated_delivery_days} hari setelah dikirim. Catat begitu barang tiba.`, action: 'Catat barang diterima', short: 'Catat' }, 'Catat barang saat sudah tiba')),
    ...needs.map((c): Task => ({ ...caseTask(c, 'Periksa kebutuhan suku cadang', 'Periksa'), target: { to: 'need', pumpId: c.pump_id!, componentId: `${c.pump_id}:${c.fault}`, caseId: c.id } })),
    ...sensors.map(c => caseTask(c, 'Lihat masalahnya', 'Lihat')),
    ...drafts.map(po => poTask(po, { badge: ['info', 'Belum dikirim'], title: `Lanjutkan pembelian ${part(po)}`, text: 'Pengajuan ini belum dikirim untuk disetujui.', action: 'Lanjutkan pengajuan', short: 'Lanjutkan' }, 'Ajukan untuk disetujui')),
    ...(escalated.data?.items ?? []).filter(c => !unassigned.data?.items.some(w => w.case_id === c.id)).map(c => caseTask(c, 'Lihat tindak lanjut', 'Lihat', pumps)),
  ];
  const beyond = (queues: { data: { total: number; items: unknown[] } | null }[]) => queues.reduce((sum, q) => sum + Math.max(0, (q.data?.total ?? 0) - (q.data?.items.length ?? 0)), 0);
  const moreCases = beyond([decisions, escalated, questions]), moreOrders = beyond([unassigned, mine]);
  const waiting = pos.filter(po => (po.status === 'PENDING_APPROVAL' && !approvals.includes(po)) || (po.status === 'APPROVED' && !send.includes(po)) || (po.status === 'DISPATCHED' && !poReceived(po) && !receive.includes(po)));
  const active = [...(boss ? [decisions, unassigned, escalated, running] : []), ...(tech ? [questions, mine, finished] : []), ...(demo && role !== 'procurement' ? [demoCases] : []), orders];
  return {
    items, blocked, stage: (id: string) => stages.get(id) ?? null, total: items.length + moreCases + moreOrders, moreCases, moreOrders, waiting, running: running.data?.items ?? [], finished: finished.data?.items ?? [], mine: mine.data?.items ?? null,
    ready: active.every(q => q.data || q.error), failed: active.filter(q => q.error), refresh: () => { active.forEach(q => void q.refresh()); },
  };
}

/** Demo actors are stored as "demo:SESSION:role"; show the role instead. */
export const personName = (actor: string) => {
  const demo = actor.match(/^(?:demo:[^:]+:|local-)(\w+)$/);
  return demo ? ({ teknisi: 'Teknisi demo', supervisor: 'Supervisor demo', procurement: 'Pengadaan demo' } as Record<string, string>)[demo[1]] ?? demo[1] : actor;
};
