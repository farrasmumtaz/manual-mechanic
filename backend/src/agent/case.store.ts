import { Injectable } from '@nestjs/common';
import { DbService } from '../db/db.service';
import { demoSessionId, technicianName } from '../demo-scope';
import { FAULT_LABEL, asObj, now } from '../domain';
import { ToolsService } from '../tools/tools.service';
import { assessmentsOf, DANGER_KEYS, DANGER_SQL, highestRisk, mergeAssessments } from './assessment';

export const OPEN_STATUSES = ['diproses', 'menunggu_klarifikasi', 'menunggu_persetujuan'];

function short(tool: string, res: any): string {
  if (!res || typeof res !== 'object') return String(res).slice(0, 120);
  if (res.error) return `galat: ${res.error}`;
  try {
    switch (tool) {
      case 'get_sensor_data': {
        const l = res.latest;
        return `tekanan ${l.PS1} bar, daya motor ${l.EPS1} W, debit ${l.FS1} L/mnt, suhu ${l.TS1} C, getaran ${l.VS1} mm/s, efisiensi pendingin ${l.CE}%`;
      }
      case 'check_sensor_validity': return res.valid ? 'semua sensor valid' : `sensor mencurigakan: ${res.suspect_sensors.join(', ')}`;
      case 'detect_anomaly': return `${res.is_anomaly ? 'ANOMALI' : 'normal'} (skor ${res.anomaly_score}, ambang ${res.threshold})`;
      case 'classify_fault':
        return Object.entries(res.probs as Record<string, number>).sort((a, b) => b[1] - a[1]).slice(0, 3)
          .map(([k, v]) => `${FAULT_LABEL[k] ?? k} ${(v * 100).toFixed(0)}%`).join(', ');
      case 'search_manual': return (res.results || []).slice(0, 2).map((h: any) => `${h.citation} (skor ${h.score})`).join('; ') || 'tidak ada hasil';
      case 'search_history': return `${res.cases.length} kasus serupa`;
      case 'check_inventory': return res.found ? `${res.name}: stok ${res.stock}` : 'part tidak ditemukan';
      case 'create_work_order': return `${res.id ?? ''}${res.duplicate ? ' (sudah ada)' : ` prioritas ${res.priority}`}`;
      // Antrean atau simulasi belum berarti pesannya sampai.
      case 'escalate_to_senior': return `${res.work_order.id}, notifikasi ${res.notification?.status ?? 'gagal'}`;
      case 'schedule_technician': return res.scheduled ? `${res.technician} pada ${res.scheduled_at}` : 'teknisi belum tersedia';
      case 'send_notification': return `${res.recipient}: ${res.status}`;
      case 'create_purchase_request': return `${res.id} ${res.part_name} x${res.qty}`;
    }
  } catch { /* jatuh ke JSON */ }
  return JSON.stringify(res).slice(0, 140);
}

const APPROVAL_PREFIX = 'PERSETUJUAN DIPERLUKAN';

export class Trace {
  items: any[];
  constructor(private tools: ToolsService, private db: DbService, public caseId: string, items: any[] = []) { this.items = items; }

  add(kind: string, title: string, detail = '', tool?: string, args?: any, result?: any) {
    const it: any = { n: this.items.length + 1, kind, title, detail, tool: tool ?? null, args: args ?? null, ts: now() };
    if (result !== undefined) it.result = tool ? short(tool, result) : String(result);
    this.items.push(it);
    return it;
  }

  /** `logged` dipakai bila argumennya memuat kata dari AI: yang tersimpan hanya bagian yang sudah dikenal server. */
  async tool(name: string, args: any = {}, inspection = false, logged?: any): Promise<any> {
    if (['create_work_order', 'escalate_to_senior', 'send_notification'].includes(name)) args = { ...args, case_id: this.caseId };
    const res = await this.tools.call(name, args, inspection);
    this.add('tool', `Memanggil ${name}`, short(name, res), name, logged ?? args, res);
    await this.db.x('INSERT INTO agent_logs (ts, case_id, step, tool, input, output) VALUES ($1,$2,$3,$4,$5,$6)',
      [now(), this.caseId || null, `step${this.items.length}`, name, JSON.stringify(logged ?? args), JSON.stringify(res, logged && ((key, value) => ['query', 'part_name'].includes(key) ? undefined : value)).slice(0, 2000)]);
    return res;
  }
}

/** Memberi tahu supervisor sekali per kasus. Penerimanya peran, karena nama orang bisa berganti. */
export async function askApproval(trace: Pick<Trace, 'items' | 'tool'>, pumpId: string, reason: string) {
  if (trace.items.some((i) => i.tool === 'send_notification' && String(i.args?.message).startsWith(APPROVAL_PREFIX))) return;
  await trace.tool('send_notification', { recipient: 'supervisor', message: `${APPROVAL_PREFIX} ${pumpId}: ${reason}. Buka dashboard untuk menyetujui atau menolak.` });
}

@Injectable()
export class CaseStore {
  constructor(private db: DbService, private tools: ToolsService) {}

  async reserve(pumpId: string, complaint = '') {
    return this.db.transaction(async () => {
      await this.db.q('SELECT id FROM pumps WHERE id=$1 FOR UPDATE', [pumpId]);
      const existing = await this.db.client.maintenanceCase.findFirst({ where: { pump_id: pumpId, demo_session_id: demoSessionId(), status: { in: OPEN_STATUSES } } });
      if (existing) return { id: existing.id, existing: true };
      const activeOrder = await this.db.client.workOrder.findFirst({ where: { pump_id: pumpId, demo_session_id: demoSessionId(), case_id: { not: null }, status: { notIn: ['selesai', 'dibatalkan'] } }, select: { case_id: true } });
      if (activeOrder?.case_id) return { id: activeOrder.case_id, existing: true };
      const id = await this.db.nextId('C', 'cases');
      await this.db.client.maintenanceCase.create({ data: { id, pump_id: pumpId, demo_session_id: demoSessionId(), status: 'diproses', state: { pump_id: pumpId, complaint }, trace: [], created_at: now(), updated_at: now(), mode: 'policy' } });
      return { id, existing: false };
    });
  }

  /** Laporan bahaya tanpa mesin yang dikenal. Hanya laporan dengan kalimat yang sama persis yang dianggap laporan ulang. */
  async reserveUnknownUnit(complaint: string) {
    return this.db.transaction(async () => {
      const [same] = await this.db.q<{ id: string }>(`SELECT id FROM cases WHERE pump_id IS NULL AND demo_session_id IS NOT DISTINCT FROM $1::text AND ${DANGER_SQL} AND state->>'complaint'=$2 ORDER BY created_at LIMIT 1`, [demoSessionId(), complaint]);
      if (same) return { id: same.id, existing: true };
      const id = await this.db.nextId('C', 'cases');
      await this.db.client.maintenanceCase.create({ data: { id, pump_id: null, demo_session_id: demoSessionId(), status: 'diproses', state: { pump_id: null, complaint }, trace: [], created_at: now(), updated_at: now(), mode: 'policy' } });
      return { id, existing: false };
    });
  }

  trace(caseId: string, items: any[] = []) { return new Trace(this.tools, this.db, caseId, items); }

  async save(caseId: string, trace: Trace, status: string, state: any, o: { fault?: string | null; conf?: number | null; risk?: string | null; summary?: string | null; mode?: string; /** Hanya laporan bahaya dan penyelesaiannya. */ danger?: boolean } = {}) {
    const t = now();
    return this.db.transaction(async () => {
    const stored = await this.db.one('SELECT status, risk, summary, trace, state FROM cases WHERE id=$1 FOR UPDATE', [caseId]);
    let items = trace.items;
    // Penulis yang membaca kasus sebelum laporan bahaya masuk tidak boleh menghapus atau menurunkannya.
    const key = (i: any) => `${i.ts}|${i.title}|${i.detail}`, known = new Set(items.map(key));
    const missed = asObj(stored?.trace, []).filter((i: any) => i.danger && !known.has(key(i)));
    if (stored && missed.length) {
      const saved = asObj(stored.state, {});
      items = [...items, ...missed].sort((a, b) => a.ts - b.ts).map((i, n) => ({ ...i, n: n + 1 }));
      state = { ...state, complaint: saved.complaint, plan: saved.plan ?? null, question: null };
      status = stored.status; o = { ...o, risk: stored.risk, summary: stored.summary };
    }
    const before = asObj(stored?.state, {});
    state = { ...state, highest_observed_risk: highestRisk(before.highest_observed_risk, before.risk, stored?.risk, state?.highest_observed_risk, state?.risk, o.risk) };
    // Digabung di dalam kunci baris: penulis yang membaca versi lama tidak bisa menghapus penilaian penulis lain.
    const history = mergeAssessments(assessmentsOf(before), assessmentsOf(state));
    if (history.length) state.assessments = history;
    if (!o.danger) for (const name of DANGER_KEYS) { if (before[name] === undefined) delete state[name]; else state[name] = before[name]; }
    if (!stored) {
      await this.db.x('INSERT INTO cases (id,pump_id,status,fault,confidence,risk,summary,trace,state,created_at,updated_at,mode,demo_session_id) VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9::jsonb,$10,$11,$12,$13)',
        [caseId, state?.pump_id ?? null, status, o.fault ?? null, o.conf ?? null, o.risk ?? null, o.summary ?? null,
          JSON.stringify(items), JSON.stringify(state ?? {}), t, t, o.mode ?? 'policy', demoSessionId()]);
    } else {
      await this.db.x('UPDATE cases SET status=$1, fault=$2, confidence=$3, risk=$4, summary=$5, trace=$6::jsonb, state=$7::jsonb, updated_at=$8, pump_id=$10, mode=COALESCE($11,mode) WHERE id=$9',
        [status, o.fault ?? null, o.conf ?? null, o.risk ?? null, o.summary ?? null, JSON.stringify(items), JSON.stringify(state ?? {}), t, caseId, state?.pump_id ?? null, o.mode ?? null]);
    }
    });
  }

  async get(caseId: string): Promise<any | null> {
    const c = await this.db.one('SELECT * FROM cases WHERE id=$1', [caseId]);
    if (!c) return null;
    const state = asObj(c.state, {});
    // Kasus AI sebelum kontrak jawaban berisi kalimat AI. Datanya tidak diubah, tetapi tampil dengan label.
    return { ...c, legacy_ai_text: c.mode === 'llm' && !state.answer_contract, state, trace: asObj(c.trace, []), confidence: c.confidence == null ? null : Number(c.confidence), created_at: Number(c.created_at), updated_at: Number(c.updated_at), question: c.status === 'menunggu_klarifikasi' ? state.question ?? null : null, plan: c.status === 'menunggu_persetujuan' ? state.plan ?? null : null, probs: state.probs ?? null, evidence_summary: state.evidence_summary ?? null, investigation_mode: state.investigation_mode ?? 'sensor_based', sensor_availability: state.sensor_availability ?? null, ml_execution_status: state.ml_execution_status ?? null, preliminary_hypotheses: state.preliminary_hypotheses ?? null };
  }

  async list(limit = 30, demoSessionId: string | null = null) {
    const rows = await this.db.q("SELECT id, pump_id, status, fault, confidence, risk, summary, created_at, mode FROM cases WHERE demo_session_id IS NOT DISTINCT FROM $2::text AND (pump_id IS NOT NULL OR mode IS DISTINCT FROM 'llm' OR EXISTS (SELECT 1 FROM work_orders WHERE case_id=cases.id)) ORDER BY created_at DESC LIMIT $1", [limit, demoSessionId]);
    return rows.map((r: any) => ({ ...r, confidence: r.confidence == null ? null : Number(r.confidence), created_at: Number(r.created_at) }));
  }

  async actionSummary(caseId: string) {
    const current = await this.db.client.maintenanceCase.findUnique({ where: { id: caseId }, select: { id: true, status: true, _count: { select: { orders: true } } } });
    if (!current) return null;
    const orders = await this.db.client.workOrder.findMany({ where: { case_id: caseId }, orderBy: [{ created_at: 'desc' }, { id: 'desc' }], take: 10, select: { id: true, status: true, technician: { select: { id: true, name: true } }, scheduled_at: true, purchases: { select: { id: true, part_name: true, qty: true, status: true }, orderBy: { id: 'asc' }, take: 10 } } });
    return { case_id: current.id, status: current.status, checked_at: now(), order_count: current._count.orders, orders: orders.map(({ technician, ...order }) => ({ ...order, technician: technicianName(technician) })) };
  }

  openFor(pumpId: string) {
    return this.db.one("SELECT id FROM cases WHERE pump_id=$1 AND demo_session_id IS NOT DISTINCT FROM $2::text AND status IN ('diproses','menunggu_klarifikasi','menunggu_persetujuan') ORDER BY created_at DESC", [pumpId, demoSessionId()]);
  }
}
