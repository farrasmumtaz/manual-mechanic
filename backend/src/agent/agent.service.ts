import { createHash } from 'node:crypto';
import { BadRequestException, ForbiddenException, Injectable, Logger, Optional, ServiceUnavailableException } from '@nestjs/common';
import { canSupervise, type Role } from '../auth/auth.service';
import { withHistoryTrust } from './history-trust';
import { ChatImageDto, type ChatLanguage, validateChatImage } from '../api/chat.dto';
import { CONFIG } from '../config';
import { DbService } from '../db/db.service';
import { visibleInventory } from '../procurement/visible-inventory';
import { asksForInformation, assessRisk, complaintFrom, FAULT_LABEL, FAULT_PART, FAULT_QUERY, FAULT_SKILL, planAdvice, QUESTION, UNIT_MENTION, now, staleReading, supportingHits } from '../domain';
import { classifyStatusState, StatusStore } from '../monitor/status.store';
import { SimService } from '../sim/sim.service';
import type { Hit } from '../rag/rag.service';
import { findManualPassages, hotAreaPassages, spokenToManualQuery } from './spoken-query';
import { ToolsService } from '../tools/tools.service';
import { askApproval, CaseStore, OPEN_STATUSES, Trace } from './case.store';
import { addAssessment, approvalView, type Assessment, assessmentsOf, changesSinceApprovedPlan, DANGER_HOLD, DANGER_SQL, highestRisk, type HoldCode, isDangerInspection, isInspectionTitle, readingIsFresh, UNKNOWN_UNIT_ORDER, latestAssessment, withLegacyAssessment } from './assessment';
import {
  analyzeEvidence,
  type InvestigationMode,
  type MlExecutionStatus,
  type PreliminaryHypothesis,
  type SensorAvailability,
} from './evidence.analyzer';
import { areaOutsideModel, clarifyingQuestion, escalationReason, ESCALATION_FAILED, inspectionOrder, multipleFaults, nextStep, rank, sensorNotice, sensorOrder, symptomUnexplained } from './decision.policy';
import { LlmService } from './llm.service';
import { adviceFor, assessDanger, canonical, DANGER, DANGER_UNIT, type DangerAssessment, type DangerKind, type DangerNow, INFO_ONLY, isHazard, isSupportedText, LANGUAGE_NOTICE, LOCKED, OTHER_UNIT, POTENTIAL, POTENTIAL_QUESTION, UNCLEAR, urgentSign } from './danger';
import { applyEvidence, type Area, HEAT_QUESTION, HEAT_SAFETY, heatTurn, readObservations, reportsSymptom, weighHypotheses } from './observation';
import { OBSERVATIONS, publicHit, showPassages } from './material';
import { NAME_UNIT, NOTE } from './answer-contract';
import { demoSessionId, shelfStock } from '../demo-scope';
import { demoStockChange } from '../procurement/visible-inventory';
import { MultiAgentOrchestrator } from './multi-agent/multi-agent.orchestrator';
import type { MultiAgentInput, MultiAgentRunResult } from './multi-agent/types';

const pct = (v: number) => `${(v * 100).toFixed(0)}%`;
const KEY_SENSORS: [string, string][] = [['PS1', 'tekanan'], ['EPS1', 'daya motor'], ['FS1', 'debit'], ['TS1', 'suhu'], ['VS1', 'getaran'], ['CE', 'efisiensi pendingin']];

export { applyEvidence };

export const PASSAGES_FOUND = 'Bagian manual yang paling cocok dengan pertanyaan ini:';
/** Notifikasi yang masuk antrean belum tentu sampai, dan yang disimulasikan pasti tidak sampai. */
export const REPORT_QUEUED = 'Laporan bahaya tercatat. Pesan ke supervisor masih dalam antrean dan belum tentu sudah dibaca. Hubungi supervisor langsung bila belum ada jawaban.';
export const REPORT_SIMULATED = 'Laporan bahaya tercatat di aplikasi, tetapi pesan ke supervisor tidak dikirim (simulasi). Hubungi supervisor langsung.';
export const REPORT_UNCONFIRMED = 'Belum bisa dipastikan apakah laporan tersimpan. Hubungi supervisor atau teknisi senior secara langsung, lalu kirim ulang laporannya.';
/** Peringatan tidak boleh menunggu database yang menggantung. */
const REPORT_WAIT_MS = 8000;
export const REPORT_UNKNOWN_UNIT = 'Mesinnya belum dikenali, jadi laporan dicatat tanpa nomor unit.';
export const STALE_NOTICE = 'Penilaian kasus ini memakai pembacaan sensor lama, bukan kondisi mesin sekarang.';
/** Label normal hanya berarti sensornya tidak menunjukkan gangguan. */
export const SENSOR_SCOPE = 'Status ini dari sensor, bukan bukti mesinnya aman.';
/** Indikasi dari AI pembaca gambar, bukan bahaya yang sudah dipastikan orang. */
export const PHOTO_SEEN = 'Terlihat di foto, belum dikonfirmasi orang:';
export const IMAGE_LANGUAGE = 'Pembahasan gambar baru tersedia dalam bahasa Indonesia dan Inggris. Tidak ada yang dianalisis dari gambar ini.';
export interface DangerReport { recorded: boolean | null; case_id: string | null; pump_id: string | null; level: 'aktif' | 'potensi'; notification: string | null }
const HAZARD_LABEL: Record<DangerKind | 'tidak_yakin', string> = {
  api_asap: 'Api atau asap', semburan: 'Semburan oli', injeksi: 'Orang terkena semburan bertekanan', selang: 'Selang atau pipa rusak', berputar: 'Bagian berputar terbuka', jepit: 'Orang di area jepit',
  akumulator: 'Akumulator bermasalah', tekanan: 'Tekanan tidak terkendali', listrik: 'Bahaya listrik', gerak_liar: 'Mesin bergerak sendiri', pengaman: 'Pengaman tidak berfungsi', panas: 'Panas berlebihan', cedera: 'Orang terluka', tidak_yakin: 'Belum yakin, tetapi tampak berbahaya',
};
const PHOTO_MESSAGE = '. Pesan: ';
const warningFor = (level: string) => level === 'potensi' ? POTENTIAL : DANGER;
const pumpName = (digits: string) => `Pump-${digits.padStart(2, '0')}`;
const unitsIn = (text: string) => [...new Set([...text.matchAll(new RegExp(UNIT_MENTION, 'gi'))].map((m) => pumpName(m[1])))];
/** Nama mesin yang terdaftar, ditulis longgar: "press 3" cocok dengan "Press-03". */
const nameOf = (id: string) => new RegExp(`(?<![\\w-])${id.split(/[\s-]+/).map((part) => /^\d+$/.test(part) ? `0*${Number(part)}` : part.replace(/[^\w]/g, '\\$&')).join('[\\s-]*')}(?![\\w])`, 'gi');
const ORDER_ID = /\bWO-[A-Z0-9]+(?:-[A-Z0-9]+)*\b/gi;
/** "Pump-01 berasap, Pump-02 normal": unit yang jelas disebut baik tidak ikut dilaporkan. Yang meragukan tetap ikut. */
const unitsAtRisk = (text: string) => {
  const parts = text.split(/[.;,\n]|\b(?:tapi|tetapi|sedangkan|namun|but|while)\b/i);
  return unitsIn(text).filter((unit) => { const own = parts.filter((part) => unitsIn(part).includes(unit)); return !own.every((part) => /\b(?:normal|aman|baik|tidak ada (?:masalah|gangguan))\b/.test(canonical(part)) && !isHazard(assessDanger(part).level)); });
};

/** "Stok selang tinggal yang 150 bar, boleh dipasang?" menanyakan keamanan, bukan jumlah barang. */
const asksAdvice = (message: string) => /\b(?:boleh|bisa|aman|(?:di)?pasang|(?:di)?pakai|(?:di)?pake|gimana|bagaimana|kenapa|mengapa|gpp|gapapa)\b/i.test(message) && !/\b(?:berapa|brp)\b/i.test(message);

@Injectable()
export class AgentService {
  private log = new Logger('Agent');
  constructor(private db: DbService, private tools: ToolsService, private cases: CaseStore, private llm: LlmService,
    private sim: SimService, private status: StatusStore,
    @Optional() private readonly multiAgent?: MultiAgentOrchestrator) { }

  /** Opt-in flag: defaults to false until explicitly approved for production. */
  isMultiAgentEnabled(optIn?: boolean): boolean {
    return optIn === true || process.env.MULTI_AGENT_ENABLED === 'true';
  }

  /** Opt-in flag for Mode D (LLM-centric adaptive multi-agent): defaults to false. */
  isLlmCentricEnabled(optIn?: boolean): boolean {
    return optIn === true || process.env.LLM_CENTRIC_ENABLED === 'true';
  }

  /** Explicit execution-mode precedence: llm_centric (opt-in) > multi_agent (opt-in) > llm > policy. */
  resolveExecutionMode(
    useLlm: boolean,
    optInMultiAgent?: boolean,
    optInLlmCentric?: boolean,
  ): 'llm_centric' | 'multi_agent' | 'llm' | 'policy' {
    if (this.isLlmCentricEnabled(optInLlmCentric)) return 'llm_centric';
    if (this.isMultiAgentEnabled(optInMultiAgent)) return 'multi_agent';
    if (useLlm && this.llm?.enabled) return 'llm';
    return 'policy';
  }

  private readonly activeMultiAgentCases = new Set<string>();

  /**
   * Opt-in runtime entry point for MultiAgentOrchestrator with recursion/duplicate guard.
   * Persists collaboration trace + adaptive plan in cases.state without creating
   * a second work-order/procurement execution pipeline.
   */
  async investigateMultiAgent(
    caseId: string,
    input: Omit<MultiAgentInput, 'case_id'>,
  ): Promise<MultiAgentRunResult> {
    if (!this.multiAgent) {
      throw new ServiceUnavailableException('MultiAgentOrchestrator tidak tersedia pada runtime ini.');
    }
    if (this.activeMultiAgentCases.has(caseId)) {
      throw new BadRequestException(`Investigasi multi-agent sedang berjalan untuk kasus ${caseId}.`);
    }
    this.activeMultiAgentCases.add(caseId);
    try {
      return await this.multiAgent.run({ ...input, case_id: caseId });
    } finally {
      this.activeMultiAgentCases.delete(caseId);
    }
  }

  // ------------------------------------------------------------ eksekusi rencana
  /** Hanya dipanggil approve(): rencana yang belum disetujui manusia tetap berupa rekomendasi. */
  private async execute(caseId: string, trace: Trace, state: any) {
    return this.db.transaction(async () => {
    const plan = state.plan;
    const pumpId = state.pump_id, label = plan.fault, risk = plan.risk;
    const component = await this.tools.componentForDiagnosis(pumpId, label, caseId);
    const candidate = FAULT_PART[label] ?? '';
    const inv = candidate && component ? await trace.tool('check_inventory', { part_name: candidate, component_id: component.id, case_id: caseId }) : { found: false };
    const part = inv.found && inv.compatible ? inv.part_id : '';
    const inStock = !!inv.available;
    let desc = `Diagnosis agent: ${FAULT_LABEL[label]} (keyakinan ${pct(plan.confidence)}). Dasar: ${plan.citation}. ${plan.advice}`;
    if (part && !inStock) desc += ` Stok ${part} kosong: lakukan tindakan sementara yang aman dan tunggu pengadaan.`;
    if (candidate && !part) desc += ' Identifikasi dan verifikasi part diperlukan sebelum pengadaan.';
    const wo = await trace.tool('create_work_order', {
      pump_id: pumpId, title: `${FAULT_LABEL[label]} pada ${pumpId}`, description: desc,
      priority: ['rendah', 'sedang', 'tinggi'].includes(risk) ? risk : 'sedang', part, component_id: component?.id, case_id: caseId, risk, approved: true,
    });
    const result: any = { work_order: wo.id ?? null, purchase_request: null, technician: null, notified: null };
    if (!wo.id) {
      trace.add('decision', 'Tindakan tidak dapat dijalankan', wo.error ?? 'work order gagal dibuat');
      const summary = this.summaryAfter(state, result);
      return { result, ok: false, summary };
    }
    if (part && !inStock) {
      const pr = await trace.tool('create_purchase_request', { part_name: part, qty: 1, reason: `Dibutuhkan untuk ${wo.id} (${FAULT_LABEL[label]} pada ${pumpId})`, work_order_id: wo.id });
      result.purchase_request = pr.id ?? null;
    }
    const sched = await trace.tool('schedule_technician', { work_order_id: wo.id, skill: FAULT_SKILL[label] ?? 'mekanik', senior: risk === 'tinggi' });
    if (!sched.scheduled) {
      trace.add('decision', 'Teknisi belum tersedia', 'Work order tetap terbuka dan masuk antrean; supervisor diberi tahu.');
      const n = await trace.tool('send_notification', { recipient: 'supervisor', message: `${wo.id} untuk ${pumpId} (${FAULT_LABEL[label]}) belum punya teknisi tersedia. Mohon alokasikan.` });
      result.notified = n.status;
      const summary = this.summaryAfter(state, result);
      return { result, ok: true, summary };
    }
    result.technician = sched.technician;
    const partStatus = part ? (inStock ? `${part} tersedia` : `${part} kosong; ${result.purchase_request ? 'permintaan pembelian tercatat' : 'permintaan pembelian tertahan'}`) : 'perlu identifikasi dan verifikasi';
    const msg = `${wo.id} ${pumpId}: ${FAULT_LABEL[label]} (risiko ${risk}). Jadwal ${sched.scheduled_at}. Part: ${partStatus}. Dasar: ${plan.citation}.`;
    result.notified = (await trace.tool('send_notification', { recipient: sched.technician, message: msg })).status;
    const summary = this.summaryAfter(state, result);
    return { result, ok: true, summary };
    });
  }

  private summaryAfter(state: any, r: any) {
    const p = state.plan;
    const acts: string[] = [];
    if (r.work_order) acts.push(`${r.work_order} dibuat`);
    if (r.technician) acts.push(`teknisi ${r.technician} dijadwalkan`);
    if (r.purchase_request) acts.push(`${r.purchase_request} dicatat sebagai permintaan pembelian internal karena stok kosong`);
    if (r.notified) acts.push(`notifikasi ${r.notified}`);
    return `Dugaan awal: ${FAULT_LABEL[p.fault]} (keyakinan model ${pct(p.confidence)}), risiko ${p.risk}.${acts.length ? ` Tindakan: ${acts.join(', ')}.` : ''} Dasar: ${p.citation}.`;
  }

  // ------------------------------------------------------------ keputusan
  private async decide(caseId: string, trace: Trace, state: any): Promise<[string, string]> {
    const ranked = rank(state.probs ?? {});
    if (!ranked.length) {
      const s = 'Data probabilitas diagnosis tidak tersedia untuk dilanjutkan secara otomatis.';
      trace.add('decision', 'Eskalasi: data diagnosis tidak lengkap', s);
      return ['gagal', s];
    }
    const [label, weight] = ranked[0];
    const second = ranked[1] ?? ['normal', 0];
    const { risk, pump_id: pumpId } = state;
    trace.add('reasoning', 'Penalaran gabungan',
      `Hipotesis teratas: ${FAULT_LABEL[label]} (${pct(weight)}), berikutnya ${FAULT_LABEL[second[0]]} (${pct(second[1])}). Risiko dinilai ${risk}. Angka ini hanya urutan dugaan; perbaikan selalu menunggu persetujuan manusia.`);
    // Kasus lama belum menyimpan ringkasan bukti; tanpa itu keputusan tetap berakhir di manusia.
    const evidence = state.evidence_summary ?? analyzeEvidence({ pumpId, sensorValid: true, technicianText: state.complaint });
    const input = { probs: state.probs, risk, complaint: state.complaint ?? '', clarified: !!state.clarified, isAnomaly: state.evidence_context?.ml?.is_anomaly ?? true, multi: state.multi, evidence, danger: !!await this.tools.activeDanger(pumpId) };
    state.plan = null;
    state.investigated_area = areaOutsideModel(input.complaint);

    switch (nextStep(input)) {
      case 'normal':
      case 'monitor': {
        const s = 'Sinyal awal masih lemah dan belum cukup untuk tindakan. Agent terus memantau dan akan menganalisis ulang bila pola menguat.';
        trace.add('decision', 'Dipantau, belum bertindak', s);
        return ['dipantau', s];
      }
      case 'escalate': {
        const s = escalationReason(input, pumpId);
        trace.add('decision', 'Eskalasi ke teknisi senior', s);
        const saved = await trace.tool('escalate_to_senior', {
          pump_id: pumpId, case_id: caseId,
          summary: `${s} Keluhan: ${input.complaint || 'tidak ada'}. Hipotesis: ${ranked.slice(0, 3).map(([k, v]) => `${FAULT_LABEL[k]} ${pct(v)}`).join(', ')}.`,
        });
        if (!saved?.work_order?.id) return ['gagal', urgentSign(input.complaint) ? `${DANGER} ${ESCALATION_FAILED}` : ESCALATION_FAILED];
        return ['dieskalasi', s];
      }
      case 'clarify': {
        state.question = clarifyingQuestion(input);
        if (symptomUnexplained(input)) await trace.tool('create_work_order', inspectionOrder(pumpId, input.complaint), true);
        else if (label !== 'normal') state.plan = this.planFrom(state, label);
        trace.add('decision', 'Tanya balik ke teknisi', state.question);
        if (symptomUnexplained(input)) return ['menunggu_klarifikasi', `Model ML tidak melihat gangguan pada ${pumpId}, tetapi keluhan teknisi belum terjawab. Inspeksi fisik dibuka dan menunggu penugasan supervisor.`];
        return ['menunggu_klarifikasi', evidence.has_significant_conflict
          ? 'Konflik bukti signifikan terdeteksi. Agent meminta klarifikasi teknisi sebelum bertindak.'
          : 'Keyakinan belum cukup. Agent menunggu jawaban teknisi untuk membedakan hipotesis.'];
      }
      case 'approval': {
        const plan = state.plan = this.planFrom(state, label);
        trace.add('decision', 'Butuh persetujuan manusia', 'Keyakinan model bukan bukti kerusakan. Work order perbaikan, jadwal, dan pembelian tidak dijalankan sebelum supervisor menyetujui.');
        await askApproval(trace, pumpId, `${FAULT_LABEL[label]} (${pct(plan.confidence)}), risiko ${risk}`);
        return ['menunggu_persetujuan', `Dugaan awal: ${FAULT_LABEL[label]} (keyakinan model ${pct(plan.confidence)}), risiko ${risk}. Perbaikan menunggu persetujuan supervisor. Dasar: ${plan.citation}.`];
      }
    }
  }

  /**
   * Laporan bahaya ditangani sebelum sensor, ML, atau Gemini ditanya, supaya tidak hilang saat semuanya mati.
   * Hanya membuka inspeksi dan memberi tahu supervisor; tidak ada diagnosis atau perbaikan. Tanpa mesin yang dikenal, laporannya tetap dicatat.
   */
  private async reportDanger(pumpId: string | null, text: string, level: 'aktif' | 'potensi' = 'aktif', caseId?: string): Promise<any> {
    const warning = warningFor(level), failed = `${warning} ${ESCALATION_FAILED}`;
    let id: string;
    try {
      const reserved = pumpId ? await this.cases.reserve(pumpId, text) : caseId ? { id: caseId, existing: true } : await this.cases.reserveUnknownUnit(text);
      id = reserved.id;
      // Bahaya disimpan lebih dulu di transaksi sendiri: ia tetap memblokir perbaikan walau tiket atau notifikasinya gagal.
      const known = await this.db.transaction(async () => {
        const c = await this.lockCase(pumpId, id);
        const told: string[] = c.state.danger_reports ?? [];
        const active = c.state.danger_active === true || (c.state.danger_active === undefined && told.length > 0);
        // Laporan yang lebih ringan tidak menurunkan bahaya yang sudah aktif.
        const lighter = active && level === 'potensi' && c.state.danger_level !== 'potensi';
        if (lighter || (told.includes(text) && c.state.danger_active !== false && !(level === 'aktif' && c.state.danger_level === 'potensi'))) return c;
        const state = reserved.existing ? { ...c.state, complaint: [c.state.complaint, text].filter(Boolean).join(' | '), question: null } : {
          ...c.state, investigation_mode: 'observation_based' as InvestigationMode, sensor_availability: 'unknown' as SensorAvailability, ml_execution_status: 'not_run' as MlExecutionStatus,
          evidence_summary: analyzeEvidence({ pumpId: pumpId ?? 'unit belum dikenal', investigationMode: 'observation_based', sensorAvailability: 'unknown', mlExecutionStatus: 'not_run', sensorValid: false, ml: null, technicianText: text, risk: 'tinggi' }),
        };
        // Hasil inspeksi yang dicatat sebelum laporan ini tidak bisa menyelesaikannya.
        Object.assign(state, { danger_active: true, danger_level: level, danger_reported_at: now(), danger_inspection: null, highest_observed_risk: 'tinggi' });
        const trace = this.cases.trace(id, c.trace), from = trace.items.length;
        trace.add('reasoning', 'Bukti dari keluhan teknisi', text);
        trace.add('decision', 'Eskalasi ke teknisi senior', warning);
        await this.saveDanger(c, trace, from, 'gagal', state, failed);
        return null;
      });
      if (known) return { ...known, summary: known.state.danger_level === 'potensi' ? POTENTIAL : DANGER };
    } catch (error: unknown) {
      this.log.error(`Laporan bahaya gagal disimpan: ${error instanceof Error ? error.message : String(error)}`);
      return { error: failed };
    }
    try {
      return await this.db.transaction(async () => {
        const c = await this.lockCase(pumpId, id), state = c.state;
        const trace = this.cases.trace(id, c.trace), from = trace.items.length;
        const held = pumpId ? (await this.db.client.workOrder.findMany({ where: { pump_id: pumpId, demo_session_id: demoSessionId(), status: { notIn: ['selesai', 'dibatalkan'] } }, select: { id: true, title: true } })).filter((order) => !isInspectionTitle(order.title)) : [];
        const detail = `${warning} Keluhan: ${text}.${held.length ? ` Pekerjaan yang harus berhenti: ${held.map((order) => order.id).join(', ')}.` : ''}`;
        const saved = pumpId ? await trace.tool('escalate_to_senior', { pump_id: pumpId, summary: detail }) : await this.tools.escalateUnknownUnit(id, detail);
        const order: string | undefined = saved?.work_order?.id;
        if (order) {
          state.danger_reports = [...(state.danger_reports ?? []), text];
          if (!pumpId) trace.add('decision', 'Unit belum dikenal', `${order} dibuka tanpa nomor unit. Pastikan mesinnya di lapangan.`);
          // Tiket inspeksi lama yang dipakai kembali ikut naik; penugasan dan jadwalnya tidak disentuh.
          const raised = await this.db.client.workOrder.updateMany({ where: { id: order, OR: [{ priority: null }, { priority: { not: 'tinggi' } }] }, data: { priority: 'tinggi' } });
          if (raised.count) trace.add('decision', 'Prioritas tiket dinaikkan', `Prioritas ${order} menjadi tinggi karena laporan bahaya.`);
        }
        const summary = order ? warning : failed;
        await this.saveDanger(c, trace, from, order ? 'dieskalasi' : 'gagal', state, summary);
        return { ...(await this.cases.get(id)), summary, notified: order ? saved?.notification?.status ?? 'gagal' : null };
      });
    } catch (error: unknown) {
      this.log.error(`Eskalasi bahaya gagal: ${error instanceof Error ? error.message : String(error)}`);
      // Database bisa mati di antara dua langkah; peringatannya tetap harus kembali ke pengguna.
      const c = await this.cases.get(id).catch(() => null);
      return c ? { ...c, summary: failed } : { error: failed };
    }
  }

  /** Mesin disebut belakangan: laporan yang sama diberi nomor unit, bukan ditutup lalu diganti laporan baru. */
  private async identifyUnit(caseId: string, pumpId: string): Promise<any | null> {
    return this.db.transaction(async () => {
      const c = await this.lockCase(pumpId, caseId);
      if (!c || c.pump_id || c.state.danger_active !== true) return null;
      const title = `Eskalasi diagnosis ${pumpId}`;
      // Mesin itu sudah punya laporan sendiri: keduanya tetap terbuka dan diperiksa masing-masing.
      if (await this.db.client.workOrder.count({ where: { pump_id: pumpId, title, demo_session_id: demoSessionId(), status: { notIn: ['selesai', 'dibatalkan'] } } })) return null;
      const trace = this.cases.trace(caseId, c.trace), from = trace.items.length;
      await this.db.client.workOrder.updateMany({ where: { case_id: caseId, title: UNKNOWN_UNIT_ORDER, status: { notIn: ['selesai', 'dibatalkan'] } }, data: { pump_id: pumpId, title } });
      trace.add('decision', 'Unit disebut pelapor', `Pelapor menyebut ${pumpId}. Cocokkan dengan mesin di lapangan.`);
      await this.saveDanger(c, trace, from, c.status, { ...c.state, pump_id: pumpId }, c.summary);
      const told = await this.tools.send_notification({ recipient: 'supervisor', message: `Laporan bahaya ${caseId}: pelapor menyebut unit ${pumpId}.` });
      return { ...(await this.cases.get(caseId)), notified: 'status' in told ? told.status : 'gagal' };
    });
  }

  /** Tombol "Laporkan bahaya": pelapor sudah memilih jenisnya, jadi tidak ada kata yang perlu ditafsirkan. */
  async reportHazard({ kind, note = '', pump_id, location = '' }: { kind: DangerKind | 'tidak_yakin'; note?: string; pump_id?: string | null; location?: string }) {
    const level = kind === 'tidak_yakin' ? 'potensi' : 'aktif';
    const text = [`Tombol bahaya: ${HAZARD_LABEL[kind]}`, location.trim() && `Lokasi: ${location.trim()}`, note.trim()].filter(Boolean).join('. ');
    const kinds = kind === 'tidak_yakin' ? [] : [kind];
    return this.answerInTime(this.reportAll(pump_id ? [pump_id] : [], text, level, kinds, !pump_id), level, kinds);
  }

  /** Jawaban "ada" atau "belum yakin" langsung menjadi laporan bahaya, tanpa menunggu detektor bahasa. */
  async declareDanger(pumpId: string | null, declared: Exclude<DangerNow, 'tidak_ada'>, context: string, by: string): Promise<{ reply: string; case: any }> {
    const level = declared === 'ada' ? 'aktif' : 'potensi';
    const text = [`Pernyataan ${by}: ${declared === 'ada' ? 'ada bahaya sekarang' : 'belum yakin aman'}`, context.trim()].filter(Boolean).join('. ');
    return this.answerInTime(this.reportAll(pumpId ? [pumpId] : [], text, level, [], !pumpId), level, []);
  }
  async recordNoDanger(c: any, by: string, role: string) { if (c?.id) await this.audit(c, by, role, 'danger_declared', 'success', { changes: { danger_now: 'tidak_ada' } }); }

  async requestReview(pumpId: string, question = '') {
    if (!(await this.tools.getPump(pumpId))) return { error: `${pumpId} tidak terdaftar.` };
    const saved = await this.tools.escalate_to_senior({ pump_id: pumpId, summary: `Pengguna meminta tinjauan supervisor lewat asisten.${question.trim() ? ` Pertanyaan: ${question.trim()}` : ''}` });
    return 'error' in saved ? { error: 'Permintaan tinjauan belum tersimpan. Hubungi supervisor langsung.' } : { work_order_id: saved.work_order.id, notification: 'status' in saved.notification ? saved.notification.status : null };
  }

  /** Laporan tetap diproses di belakang; yang dijawab hanya hal yang sudah pasti. */
  private answerInTime(report: Promise<any>, level: 'aktif' | 'potensi', kinds: DangerKind[]): Promise<any> {
    let timer: NodeJS.Timeout;
    const late = new Promise((resolve) => { timer = setTimeout(() => resolve({
      reply: [warningFor(level), ...adviceFor(kinds), REPORT_UNCONFIRMED].join('\n\n'), case: null,
      danger_report: [{ recorded: null, case_id: null, pump_id: null, level, notification: null } satisfies DangerReport],
    }), REPORT_WAIT_MS); });
    return Promise.race([report, late]).finally(() => clearTimeout(timer));
  }

  /** Peringatan disusun sebelum menyentuh database, sehingga kegagalan apa pun hanya mengubah kalimat statusnya. */
  private async reportAll(units: string[], text: string, level: 'aktif' | 'potensi', kinds: DangerKind[], unknown: boolean, language: ChatLanguage = 'id'): Promise<any> {
    const results: any[] = [], reports: DangerReport[] = [];
    const warning = [warningFor(level), ...adviceFor(kinds)].join('\n\n');
    try {
      const registered: string[] = [];
      for (const unit of units) { if (await this.tools.getPump(unit)) registered.push(unit); else unknown = true; }
      for (const unit of [...registered, ...(unknown || !registered.length ? [null] : [])]) {
        const c = await this.reportDanger(unit, text, level);
        results.push(c);
        reports.push({ recorded: !c.error && c.status !== 'gagal', case_id: c.error ? null : c.id, pump_id: unit, level, notification: c.notified ?? null });
      }
    } catch (error: unknown) {
      this.log.error(`Laporan bahaya gagal diproses: ${error instanceof Error ? error.message : String(error)}`);
      results.push({ error: `${warningFor(level)} ${ESCALATION_FAILED}` });
      reports.push({ recorded: false, case_id: null, pump_id: null, level, notification: null });
    }
    const failed = results.find((c) => c.error || c.summary?.includes(ESCALATION_FAILED));
    const advice = adviceFor(kinds);
    if (failed) return { reply: [failed.error ?? failed.summary, ...advice].join('\n\n'), case: failed.error ? results.find((c) => !c.error) ?? null : failed, danger_report: reports };
    const told = reports.map((report) => report.notification).filter(Boolean);
    const status = told.length ? told.every((item) => item === 'diantrekan') ? REPORT_QUEUED : REPORT_SIMULATED : '';
    const nameless = reports.some((report) => !report.pump_id);
    const listed = reports.length > 1 ? `Dicatat untuk: ${reports.map((report) => `${report.pump_id ?? 'unit belum dikenal'} (${report.case_id})`).join(', ')}.` : '';
    return {
      reply: [warning, level === 'potensi' ? POTENTIAL_QUESTION : '', status, nameless ? REPORT_UNKNOWN_UNIT : '', nameless ? DANGER_UNIT : '', listed, language === 'id' || language === 'en' ? '' : LANGUAGE_NOTICE].filter(Boolean).join('\n\n'),
      case: results[0], danger_report: reports,
    };
  }

  /** Urutan kunci selalu mesin lalu kasus, supaya laporan bahaya, jawaban, dan persetujuan tidak saling mengunci. */
  private async lockCase(pumpId: string | null, id: string) {
    if (pumpId) await this.db.q('SELECT id FROM pumps WHERE id=$1 FOR UPDATE', [pumpId]);
    await this.db.q('SELECT id FROM cases WHERE id=$1 FOR UPDATE', [id]);
    return this.cases.get(id);
  }

  private async saveDanger(c: any, trace: Trace, from: number, status: string, state: any, summary: string) {
    // CaseStore.save memakai tanda ini agar analisis yang selesai belakangan tidak menimpa laporan bahaya.
    for (const item of trace.items.slice(from)) item.danger = true;
    // Pekerjaan yang sudah disetujui tetap pada statusnya; peringatannya tercatat di jejak dan notifikasi.
    const keep = ['disetujui_dijalankan', 'selesai_otomatis'].includes(c.status);
    await this.cases.save(c.id, trace, keep ? c.status : status, state, { fault: c.fault, conf: c.confidence, risk: keep ? c.risk : 'tinggi', summary: keep ? c.summary : summary, danger: true });
  }

  /** Rekomendasi yang tertunda. confidence adalah peluang asli model, bukan bobot setelah keluhan. */
  private planFrom(state: any, label: string) {
    return { fault: label, confidence: Number((state.sensor_probs ?? state.probs)?.[label] ?? 0), risk: state.risk, citation: state.citations?.[0] ?? 'belum ada sitasi', citation_section: state.citation_section, advice: state.advice ?? '' };
  }

  /** Kolom kasus menyimpan peluang asli model untuk dugaan teratas. */
  private async saveDecision(caseId: string, trace: Trace, status: string, state: any, summary: string, assessment?: Assessment) {
    if (assessment) addAssessment(state, { ...assessment, plan: state.plan ?? null });
    const fault = rank(state.probs ?? {})[0]?.[0] ?? null;
    await this.cases.save(caseId, trace, status, state, { fault, conf: fault ? this.planFrom(state, fault).confidence : null, risk: state.risk, summary });
  }

  private adviceFrom(man: any): string {
    if (!man.results?.length) return '';
    return planAdvice(man.results);
  }

  private buildQualitativeHypotheses(
    text: string,
    hasManual: boolean,
    historyCases: Array<{ id: string; fault?: string | null }>,
  ): PreliminaryHypothesis[] {
    if (text.trim().length < 3) return [];
    const out: PreliminaryHypothesis[] = [];
    for (const [fault, { word, polarity }] of Object.entries(readObservations(text))) {
      if (polarity === 'normal') continue;
      const evidenceIds = ['EV-TECH'];
      if (hasManual) evidenceIds.push('EV-MANUAL');
      const histMatch = historyCases.find((h) => h.fault === fault);
      if (histMatch) evidenceIds.push('EV-HISTORY');
      out.push({
        fault,
        label: FAULT_LABEL[fault] ?? fault,
        status: 'unconfirmed',
        heuristic: true,
        evidence_ids: evidenceIds,
        rationale: `Laporan observasi menyebut gejala "${word}" yang relevan dengan ${FAULT_LABEL[fault] ?? fault}${histMatch ? ` (didukung riwayat terverifikasi ${histMatch.id})` : ''}.`,
        limitation: 'Hipotesis awal kualitatif berbasis heuristik kata kunci tanpa data ML/sensor; wajib dikonfirmasi pemeriksaan teknis.',
      });
    }
    return out.slice(0, 3);
  }

  private async diagnoseObservationBased(
    caseId: string,
    trace: Trace,
    pumpId: string,
    effectiveComplaint: string,
    sensorAvailability: SensorAvailability,
    mlExecutionStatus: MlExecutionStatus,
    observation?: { symptoms: string; component_id?: string; severity?: 'rendah' | 'sedang' | 'tinggi'; operating_condition?: string },
    validatedComponent?: any,
  ) {
    const risk = observation?.severity ?? 'sedang';
    const state: any = {
      pump_id: pumpId,
      complaint: effectiveComplaint,
      investigation_mode: 'observation_based' as InvestigationMode,
      sensor_availability: sensorAvailability,
      ml_execution_status: mlExecutionStatus,
      observation: observation ?? { symptoms: effectiveComplaint },
      risk,
    };

    trace.add(
      'reasoning',
      'Mode investigasi berbasis observasi',
      `Sensor: ${sensorAvailability}; ML: ${mlExecutionStatus}. Tidak menjalankan ML atau membuat pembacaan sensor buatan.`,
    );

    if (effectiveComplaint.length < 3) {
      const evidenceSummary = analyzeEvidence({
        pumpId,
        investigationMode: 'observation_based',
        sensorAvailability,
        mlExecutionStatus,
        sensorValid: sensorAvailability === 'available',
        ml: null,
        component: validatedComponent ?? null,
        manualHits: [],
        historyCases: [],
        hasTechnicalVerification: false,
        technicianText: effectiveComplaint,
        clarified: false,
        risk,
      });
      const q = 'Laporan observasi belum cukup rinci. Mohon jelaskan gejala spesifik yang terlihat/terdengar (misalnya kebocoran, suhu oli, suara pompa, atau gerak katup).';
      Object.assign(state, { preliminary_hypotheses: [], evidence_summary: evidenceSummary, question: q, citations: [] });
      trace.add('decision', 'Butuh rincian observasi', q);
      await this.cases.save(caseId, trace, 'menunggu_klarifikasi', state, {
        fault: null,
        conf: null,
        risk,
        summary: 'Investigasi berbasis observasi membutuhkan rincian gejala dari operator/teknisi.',
      });
      return this.cases.get(caseId);
    }

    const hist = await trace.tool('search_history', {
      pump_id: pumpId,
      component_id: validatedComponent?.id,
      days: 180,
    });
    const man = await trace.tool('search_manual', {
      pump_id: pumpId,
      component_id: validatedComponent?.id,
      query: effectiveComplaint.slice(0, 300),
      k: 3,
    });
    const manualResults = man.results ?? [];
    const cites = manualResults.map((h: any) => h.citation);
    const hypotheses = this.buildQualitativeHypotheses(effectiveComplaint, manualResults.length > 0, hist.cases ?? []);

    const techVerification = validatedComponent && this.db.client?.technicalVerification?.findFirst
      ? await this.db.client.technicalVerification.findFirst({
          where: { case_id: caseId, component_id: validatedComponent.id, status: 'confirmed_part', demo_session_id: demoSessionId() },
          select: { id: true },
        })
      : null;

    const evidenceContext = {
      pumpId,
      investigationMode: 'observation_based' as InvestigationMode,
      sensorAvailability,
      mlExecutionStatus,
      sensorValid: sensorAvailability === 'available',
      ml: null,
      component: validatedComponent ? {
        id: validatedComponent.id,
        name: validatedComponent.name,
        identity_status: validatedComponent.identity_status,
        manufacturer: validatedComponent.manufacturer,
        model: validatedComponent.model,
        series: validatedComponent.series,
      } : null,
      manualHits: manualResults.map(publicHit),
      historyCases: hist.cases ?? [],
      hasTechnicalVerification: !!techVerification,
      risk,
    };
    const evidenceSummary = analyzeEvidence({ ...evidenceContext, technicianText: effectiveComplaint, clarified: false });
    const q = hypotheses.length > 0
      ? `Berdasarkan observasi, muncul indikasi awal kualitatif (belum terkonfirmasi): ${hypotheses.map((h) => h.label).join(', ')}. ${QUESTION[hypotheses[0].fault] ?? 'Mohon lengkapi hasil pemeriksaan fisik di lapangan.'}`
      : 'Belum ada pola gejala yang cukup untuk menyusun hipotesis awal. Mohon jelaskan bagian yang terdampak dan kondisi operasi saat gangguan muncul.';

    Object.assign(state, {
      citations: cites,
      preliminary_hypotheses: hypotheses,
      evidence_context: evidenceContext,
      evidence_summary: evidenceSummary,
      question: q,
    });
    trace.add('decision', 'Menunggu klarifikasi & inspeksi observasi', q);
    await this.cases.save(caseId, trace, 'menunggu_klarifikasi', state, {
      fault: null,
      conf: null,
      risk,
      summary: `Investigasi berbasis observasi (${hypotheses.length} hipotesis awal kualitatif, tanpa confidence numerik ML). Menunggu klarifikasi lapangan.`,
    });
    return this.cases.get(caseId);
  }

  // ------------------------------------------------------------ diagnosis
  async diagnose(
    pumpId: string,
    complaint = '',
    trigger = 'manual',
    useLlm = false,
    opts?: {
      investigationMode?: 'auto' | 'sensor_based' | 'observation_based';
      observation?: { symptoms: string; component_id?: string; severity?: 'rendah' | 'sedang' | 'tinggi'; operating_condition?: string };
    },
  ) {
    const owned: { caseId?: string } = {};
    try { return await this.diagnoseInternal(pumpId, complaint, trigger, useLlm, owned, opts); }
    catch (error: unknown) {
      if (owned.caseId) {
        const current = await this.cases.get(owned.caseId);
        if (current?.status === 'diproses') await this.cases.save(current.id, this.cases.trace(current.id, current.trace), 'gagal', current.state, { summary: 'Analisis gagal; transaksi dibatalkan. Periksa layanan dan coba lagi.' });
      }
      throw error;
    }
  }

  private async diagnoseInternal(
    pumpId: string,
    complaint = '',
    trigger = 'manual',
    useLlm = false,
    owned: { caseId?: string } = {},
    opts?: {
      investigationMode?: 'auto' | 'sensor_based' | 'observation_based';
      observation?: { symptoms: string; component_id?: string; severity?: 'rendah' | 'sedang' | 'tinggi'; operating_condition?: string };
    },
  ): Promise<any> {
    const said = [...new Set([complaint, opts?.observation?.symptoms, opts?.observation?.operating_condition].filter(Boolean))].join(' | ');
    const danger = assessDanger(said);
    if (danger.level === 'aktif' || danger.level === 'potensi') {
      let known = false;
      try { known = !!(await this.tools.getPump(pumpId)); } catch { return { error: `${warningFor(danger.level)} ${ESCALATION_FAILED}` }; }
      return known ? this.reportDanger(pumpId, said, danger.level) : this.reportDanger(null, `${pumpId}: ${said}`, danger.level);
    }
    if (!(await this.tools.getPump(pumpId))) return { error: `unit tidak ditemukan: ${pumpId}` };
    // Selama bahaya aktif, AI tidak ikut menilai mesin itu.
    if (useLlm && await this.tools.activeDanger(pumpId)) useLlm = false;
    const validatedComponent = opts?.observation?.component_id && this.db.client?.assetComponent?.findFirst
      ? await this.db.client.assetComponent.findFirst({ where: { id: opts.observation.component_id, pump_id: pumpId } })
      : null;
    if (opts?.observation?.component_id && !validatedComponent) {
      return { error: `Instance komponen ${opts.observation.component_id} tidak sesuai dengan aset ${pumpId}.` };
    }
    const existing = await this.cases.openFor(pumpId);
    if (existing) return this.cases.get(existing.id);

    const requestedMode = opts?.investigationMode ?? 'auto';
    const effectiveComplaint = (opts?.observation?.symptoms || complaint || '').trim();

    let note = '';
    if (useLlm && this.llm.enabled && requestedMode !== 'observation_based') {
      try { return await this.llm.diagnose(pumpId, effectiveComplaint); }
      catch (e: any) { note = `Mode LLM gagal (${String(e?.message ?? e).slice(0, 160)}); beralih ke mode policy.`; this.log.warn(note); }
    }

    const reservation = await this.cases.reserve(pumpId, effectiveComplaint);
    if (reservation.existing) return this.cases.get(reservation.id);
    const caseId = reservation.id;
    owned.caseId = caseId;
    const trace = this.cases.trace(caseId);
    if (note) trace.add('reasoning', 'Peralihan mode', note);
    trace.add('reasoning', 'Pemicu analisis', `${trigger === 'auto' ? 'Otomatis oleh monitor' : 'Diminta pengguna'} untuk ${pumpId} (mode diminta: ${requestedMode}).${effectiveComplaint ? ` Keluhan: "${effectiveComplaint}".` : ''}`);

    if (requestedMode === 'observation_based') {
      return this.diagnoseObservationBased(
        caseId,
        trace,
        pumpId,
        effectiveComplaint,
        'unknown',
        'skipped_observation_mode',
        opts?.observation,
        validatedComponent,
      );
    }

    const data = await trace.tool('get_sensor_data', { pump_id: pumpId, window: CONFIG.WINDOW });
    const state: any = {
      pump_id: pumpId,
      complaint: effectiveComplaint,
      investigation_mode: 'sensor_based' as InvestigationMode,
      sensor_availability: 'available' as SensorAvailability,
      ml_execution_status: 'not_run' as MlExecutionStatus,
    };
    if (data.error) {
      if (requestedMode === 'auto' && effectiveComplaint.length >= 3) {
        return this.diagnoseObservationBased(
          caseId,
          trace,
          pumpId,
          effectiveComplaint,
          'unavailable',
          'not_run',
          opts?.observation,
          validatedComponent,
        );
      }
      state.sensor_availability = 'unavailable';
      state.evidence_summary = analyzeEvidence({
        pumpId,
        investigationMode: 'sensor_based',
        sensorAvailability: 'unavailable',
        mlExecutionStatus: 'not_run',
        sensorValid: false,
        technicianText: effectiveComplaint,
      });
      trace.add('decision', 'Data tidak tersedia', data.error);
      await this.cases.save(caseId, trace, 'gagal', state, { summary: data.error });
      return this.cases.get(caseId);
    }
    if (data.stale) {
      trace.add('decision', 'Diagnosis ditunda', `${data.warning}. Agent tidak menyimpulkan kondisi terkini dari data lama.`);
      await this.cases.save(caseId, trace, 'gagal', state, { summary: `Diagnosis ${pumpId} ditunda: ${data.warning}. Periksa pengiriman data sensor, lalu ulangi.` });
      return this.cases.get(caseId);
    }
    const dev = KEY_SENSORS.map(([k, n]) => `${n} ${(((data.latest[k] / data.nominal[k]) - 1) * 100).toFixed(0)}%`).join(', ');
    trace.add('reasoning', 'Perbandingan dengan kondisi sehat', `Deviasi pembacaan terbaru terhadap rata-rata kondisi sehat: ${dev}.`);

    const valid = await trace.tool('check_sensor_validity', { pump_id: pumpId });
    if (!valid.valid) {
      const bad = valid.suspect_sensors.join(', ');
      state.sensor_availability = 'invalid';
      state.evidence_summary = analyzeEvidence({
        pumpId,
        investigationMode: 'sensor_based',
        sensorAvailability: 'invalid',
        mlExecutionStatus: 'not_run',
        sensorValid: false,
        suspectSensors: valid.suspect_sensors,
        technicianText: effectiveComplaint,
      });
      trace.add('decision', 'Sensor mencurigakan, diagnosis ditunda',
        `Sensor ${bad} mengirim nilai nol, hilang, macet, atau di luar batas fisik. Agent tidak menyimpulkan kerusakan mesin dari sensor yang diragukan.`);
      const wo = await trace.tool('create_work_order', sensorOrder(pumpId, bad), true);
      if (wo.id) await trace.tool('send_notification', { recipient: 'supervisor', message: sensorNotice(wo.id, pumpId, bad) });
      await this.cases.save(caseId, trace, wo.id ? 'sensor_bermasalah' : 'gagal', state, { risk: 'rendah', summary: wo.id ? `Sensor ${bad} pada ${pumpId} diduga bermasalah. Tiket pemeriksaan sensor dibuat.` : `Sensor ${bad} pada ${pumpId} diduga bermasalah. Tiket pemeriksaan sensor gagal dibuat; hubungi supervisor langsung.` });
      return this.cases.get(caseId);
    }

    const an: any = await this.tools.analyze(pumpId);
    await trace.tool('detect_anomaly', { pump_id: pumpId });
    await trace.tool('classify_fault', { pump_id: pumpId });
    if (an.error) {
      state.sensor_availability = 'available';
      state.ml_execution_status = 'failed_service_unavailable';
      state.evidence_summary = analyzeEvidence({
        pumpId,
        investigationMode: 'sensor_based',
        sensorAvailability: 'available',
        mlExecutionStatus: 'failed_service_unavailable',
        sensorValid: true,
        ml: null,
        technicianText: effectiveComplaint,
      });
      trace.add('decision', 'Analisis ML tidak tersedia', an.error);
      await this.cases.save(caseId, trace, 'gagal', state, { summary: `Sensor terbaca, tetapi kondisi mesin belum bisa dinilai: ${an.error}` });
      return this.cases.get(caseId);
    }
    state.ml_execution_status = 'executed';

    const { probs, notes, doubted } = weighHypotheses(an, complaint);
    if (doubted) trace.add('reasoning', 'Detektor berselisih, hipotesis normal diturunkan',
      'Detektor anomali menandai data abnormal sedangkan classifier memilih normal. Pola ini khas tahap awal gangguan, jadi probabilitas normal dikalikan 0,25 sebelum menimbang hipotesis lain.');
    if (notes.length) trace.add('reasoning', 'Bukti dari keluhan teknisi', notes.join('; '));
    state.sensor_probs = an.probs;
    const mlEvidence = { label: an.label, confidence: an.confidence, is_anomaly: an.is_anomaly, out_of_range: an.out_of_range, probs };
    const multi = multipleFaults(an.components);
    const normalEvidence = analyzeEvidence({ pumpId, sensorValid: true, ml: mlEvidence, multipleFaults: multi, technicianText: complaint, risk: 'rendah' });

    if (nextStep({ probs, risk: 'rendah', complaint, clarified: false, isAnomaly: an.is_anomaly, multi, evidence: normalEvidence, danger: !!await this.tools.activeDanger(pumpId) }) === 'normal') {
      state.evidence_summary = normalEvidence;
      state.current_risk = 'rendah';
      addAssessment(state, (await this.tools.maintenancePlan(pumpId, { complaint, caseId, analysis: an })).assessment);
      let summary = `Tidak ada gangguan terdeteksi pada cakupan model untuk ${pumpId}. Hasil sensor bukan bukti mesinnya aman.`;
      if (complaint) {
        summary += ' Karena ada keluhan, disarankan inspeksi fisik untuk memastikan.';
        await trace.tool('create_work_order', inspectionOrder(pumpId, complaint), true);
      }
      trace.add('decision', 'Tidak ada tindakan korektif', summary);
      await this.cases.save(caseId, trace, 'tidak_ada_gangguan', state, { fault: 'normal', conf: an.confidence, risk: 'rendah', summary });
      return this.cases.get(caseId);
    }

    const label = rank(probs)[0][0];
    const flags: string[] = an.flags;
    if (flags.length) trace.add('reasoning', 'Komponen mendekati gagal total', flags.join('; '));
    const risk = assessRisk(label, an.components, flags);
    if (multi.length) {
      state.multi = multi;
      trace.add('reasoning', 'Gangguan majemuk terdeteksi', `Model menilai ${multi.length} komponen menurun bersamaan: ${multi.map((k) => FAULT_LABEL[k]).join(', ')}.`);
    }

    const component = await this.tools.componentForDiagnosis(pumpId, label, caseId);
    const rec = await trace.tool('search_history', { pump_id: pumpId, component_id: component?.id, fault: label !== 'normal' ? label : undefined, days: 90 });
    if (component && rec.cases?.length) {
      const c = rec.cases[0];
      trace.add('reasoning', 'Kemungkinan kegagalan berulang', `${c.id} (kasus serupa pada unit ini): penyebab sebelumnya "${c.root_cause}". Selain tindakan standar, periksa akar masalah tersebut.`);
      state.advice = `Kasus serupa sebelumnya (${c.id}): ${c.root_cause}. Periksa akar masalah ini agar tidak berulang.`;
    }

    const elsewhere = (rec.similar ?? []).find((h: { fault?: string; pump_id?: string }) => h.fault === label && h.pump_id !== pumpId);
    if (!rec.cases?.length && elsewhere) trace.add('reasoning', 'Pengalaman terverifikasi dari unit lain', `${elsewhere.citation} (${elsewhere.pump_id}).`);

    const man = await trace.tool('search_manual', { pump_id: pumpId, component_id: component?.id, query: FAULT_QUERY[label] ?? 'anomali unit hidrolik', k: 5 });
    man.results = supportingHits<Hit>(man.results, label).slice(0, 3);
    const cites = man.results.map((h: any) => h.citation);
    const techVerification = component && this.db.client?.technicalVerification?.findFirst
      ? await this.db.client.technicalVerification.findFirst({
          where: { case_id: caseId, component_id: component.id, status: 'confirmed_part', demo_session_id: demoSessionId() },
          select: { id: true },
        })
      : null;
    const evidenceContext = {
      pumpId,
      sensorValid: true,
      ml: mlEvidence,
      multipleFaults: multi,
      component: component ? {
        id: component.id, name: component.name, identity_status: component.identity_status,
        manufacturer: component.manufacturer, model: component.model, series: component.series,
      } : null,
      manualHits: (man.results ?? []).map(publicHit),
      historyCases: rec.cases ?? [],
      hasTechnicalVerification: !!techVerification,
      risk,
    };
    const evidenceSummary = analyzeEvidence({ ...evidenceContext, technicianText: complaint, clarified: false });
    if (evidenceSummary.gaps.length || evidenceSummary.conflicts.length) {
      trace.add('reasoning', 'Penilaian bukti terstruktur',
        `Celah: ${evidenceSummary.gaps.map((g) => g.code).join(', ') || 'tidak ada'}; Konflik: ${evidenceSummary.conflicts.map((c) => c.code).join(', ') || 'tidak ada'}.`);
    }
    Object.assign(state, { probs, risk, current_risk: risk, citations: cites, citation_section: man.results[0]?.heading, evidence_context: evidenceContext, evidence_summary: evidenceSummary });
    const adv = this.adviceFrom(man);
    if (adv) state.advice = state.advice ? `${state.advice} ${adv}` : adv;

    const { assessment } = await this.tools.maintenancePlan(pumpId, { complaint, caseId, analysis: an });
    const [status, summary] = await this.decide(caseId, trace, state);
    await this.saveDecision(caseId, trace, status, state, summary, assessment);
    return this.cases.get(caseId);
  }

  /** Memindahkan penilaian terbaru ke keputusan kasus. Penilaian sebelumnya tetap di state.assessments. */
  private applyEvaluation(state: any, evaluation: Extract<Awaited<ReturnType<ToolsService['maintenancePlan']>>, { decision: unknown }>) {
    const { analysis, decision, assessment } = evaluation;
    Object.assign(state, {
      probs: decision.probs, sensor_probs: analysis.probs, risk: decision.risk, current_risk: assessment.current_risk, multi: decision.multi, citations: [evaluation.citation], citation_section: evaluation.citation_section, advice: evaluation.advice,
      evidence_summary: decision.evidence, ml_execution_status: 'executed', sensor_availability: 'available',
      evidence_context: { ...state.evidence_context, pumpId: state.pump_id, sensorValid: true, risk: decision.risk, ml: { label: analysis.label, confidence: analysis.confidence, is_anomaly: analysis.is_anomaly, out_of_range: analysis.out_of_range, probs: decision.probs } },
    });
  }

  /** fromChat: kasus Gemini boleh dilanjutkan jalur ini saat Gemini mati atau dimatikan; keputusannya memakai penilaian yang sama. */
  /** Jawaban teknisi berisi bahaya. Kasus tanpa nomor mesin menjadi laporannya sendiri, lalu mesin yang disebut ikut dikunci. */
  private async dangerAnswer(c: any, text: string, level: 'aktif' | 'potensi'): Promise<any> {
    if (c.pump_id) return this.reportDanger(c.pump_id, text, level);
    const saved = await this.reportDanger(null, text, level, c.status === 'menunggu_klarifikasi' ? c.id : undefined);
    if (saved.error) return saved;
    const units: string[] = [];
    for (const unit of await this.namedUnits(text)) if (await this.tools.getPump(unit)) units.push(unit);
    if (units.length === 1) { const named = await this.identifyUnit(saved.id, units[0]); if (named) return named; }
    for (const unit of units) await this.reportDanger(unit, text, level);
    return saved;
  }

  async continueCase(caseId: string, text: string, fromChat = false) {
    const initial = await this.cases.get(caseId);
    const danger = assessDanger(text, [initial?.state?.complaint ?? '']);
    if (initial && (danger.level === 'aktif' || danger.level === 'potensi')) return this.dangerAnswer(initial, text, danger.level);
    const combinedText = [initial?.state?.complaint, text].filter(Boolean).join(' | ');
    // Dihitung sebelum transaksi supaya panggilan ML tidak menahan kunci database.
    const evaluation = initial?.pump_id && initial.status === 'menunggu_klarifikasi' && initial.state?.investigation_mode !== 'observation_based'
      ? await this.tools.maintenancePlan(initial.pump_id, { complaint: combinedText, clarified: true, risk: highestRisk(initial.state.highest_observed_risk, initial.risk), caseId }) : null;
    return this.db.transaction(async () => {
      const c = await this.lockCase(initial?.pump_id ?? null, caseId);
      if (!c) return { error: 'kasus tidak ditemukan' };
      if (c.mode === 'llm' && !fromChat && this.llm.enabled) return { error: 'kasus mode LLM harus dilanjutkan melalui chat' };
      if (c.status !== 'menunggu_klarifikasi') return { error: `kasus berstatus ${c.status}, tidak menunggu klarifikasi` };
      const state = withLegacyAssessment(c.state);
      const trace = this.cases.trace(caseId, c.trace);
      trace.add('reasoning', 'Jawaban teknisi', text);
      if (state.investigation_mode === 'observation_based') {
        const stored = state.evidence_context ?? {
          pumpId: state.pump_id,
          investigationMode: 'observation_based' as InvestigationMode,
          sensorAvailability: state.sensor_availability ?? 'unknown',
          mlExecutionStatus: state.ml_execution_status ?? 'skipped_observation_mode',
          sensorValid: state.sensor_availability === 'available',
          ml: null,
        };
        // Kasus lama bisa menyimpan riwayat yang pengesahannya tidak sah.
        const ctx = { ...stored, historyCases: (await withHistoryTrust<any>(this.db, stored.historyCases ?? [])).filter((row) => row.verified) };
        const hypotheses = this.buildQualitativeHypotheses(combinedText, (ctx.manualHits?.length ?? 0) > 0, ctx.historyCases ?? []);
        const evidenceSummary = analyzeEvidence({
          ...ctx,
          investigationMode: 'observation_based',
          technicianText: combinedText,
          clarified: true,
          risk: state.risk,
        });
        trace.add('reasoning', 'Pembaruan penilaian bukti observasi', `Mode tetap observation_based; hipotesis kualitatif: ${hypotheses.length}.`);
        Object.assign(state, { clarified: true, question: null, preliminary_hypotheses: hypotheses, evidence_summary: evidenceSummary });
        const summary = `Klarifikasi observasi diterima (${hypotheses.length} hipotesis kualitatif unconfirmed, tanpa confidence ML). Pemeriksaan teknis dan persetujuan manusia tetap diperlukan.`;
        await askApproval(trace, state.pump_id, 'hasil pengamatan teknisi perlu ditinjau');
        await this.cases.save(caseId, trace, 'menunggu_persetujuan', state, { fault: null, conf: null, risk: state.risk ?? 'sedang', summary });
        return this.cases.get(caseId);
      }
      if (!evaluation) return { error: 'Kondisi terbaru belum bisa dinilai. Coba lagi.' };
      Object.assign(state, { complaint: combinedText, clarified: true, question: null });
      if (evaluation.error !== undefined) return this.continueWithoutAnalysis(c, trace, state, evaluation);
      const { assessment } = evaluation;
      assessment.changes = changesSinceApprovedPlan(state, assessment);
      const notes = applyEvidence(evaluation.analysis.probs, text)[1];
      trace.add('reasoning', 'Pembaruan hipotesis', notes.length ? notes.join('; ') : 'Jawaban tidak mengandung bukti yang dikenali.');
      trace.add('reasoning', 'Kondisi terbaru dinilai ulang', `Pembacaan terbaru: ${FAULT_LABEL[assessment.fault!]} (keyakinan model ${pct(assessment.confidence!)}). Penilaian sebelumnya tetap tersimpan.`);
      this.applyEvaluation(state, evaluation);
      trace.add('reasoning', 'Pembaruan penilaian bukti', `Status bukti: ${state.evidence_summary.diagnosis_status}; Konflik signifikan: ${state.evidence_summary.has_significant_conflict ? 'ya' : 'tidak'}.`);
      const [status, summary] = await this.decide(caseId, trace, state);
      await this.saveDecision(caseId, trace, status, state, summary, assessment);
      return this.cases.get(caseId);
    });
  }

  /** Sensor rusak menjadi tiket sensor; data basi atau ML mati dieskalasi. Hasil lama tidak dipakai sebagai kondisi sekarang. */
  private async continueWithoutAnalysis(c: any, trace: Trace, state: any, evaluation: { error: string; evidence?: unknown; suspect_sensors?: string[]; assessment: Assessment }) {
    const pumpId = c.pump_id as string, bad = evaluation.suspect_sensors?.join(', ');
    addAssessment(state, evaluation.assessment);
    Object.assign(state, {
      plan: null, probs: null, sensor_probs: null, current_risk: null, multi: [], sensor_availability: bad ? 'invalid' : 'unavailable', ml_execution_status: bad ? 'not_run' : 'failed_service_unavailable',
      evidence_summary: evaluation.evidence ?? analyzeEvidence({ pumpId, sensorAvailability: 'unavailable', mlExecutionStatus: 'failed_service_unavailable', sensorValid: false, ml: null, technicianText: state.complaint, clarified: true }),
    });
    let status: string, summary: string;
    if (bad) {
      trace.add('decision', 'Sensor mencurigakan, diagnosis ditunda', `Sensor ${bad} mengirim nilai nol, hilang, macet, atau di luar batas fisik. Agent tidak menyimpulkan kerusakan mesin dari sensor yang diragukan.`);
      const order = await this.openSensorTicket(trace, pumpId, bad);
      status = order ? 'sensor_bermasalah' : 'gagal';
      summary = order ? `Sensor ${bad} pada ${pumpId} diduga bermasalah. Tiket pemeriksaan sensor dibuat.` : `Sensor ${bad} pada ${pumpId} diduga bermasalah. Tiket pemeriksaan sensor gagal dibuat; hubungi supervisor langsung.`;
    } else {
      summary = `Kondisi terbaru ${pumpId} belum bisa dinilai: ${evaluation.error}. Kasus diteruskan ke teknisi senior untuk inspeksi langsung.`;
      trace.add('decision', 'Eskalasi ke teknisi senior', summary);
      const saved = await trace.tool('escalate_to_senior', { pump_id: pumpId, summary: `${summary} Keluhan: ${state.complaint || 'tidak ada'}.` });
      status = saved?.work_order?.id ? 'dieskalasi' : 'gagal';
      if (status === 'gagal') summary = ESCALATION_FAILED;
    }
    await this.cases.save(c.id, trace, status, state, { fault: null, conf: null, risk: highestRisk(state.highest_observed_risk, c.risk), summary });
    return this.cases.get(c.id);
  }

  private async openSensorTicket(trace: Trace, pumpId: string, bad: string): Promise<string | undefined> {
    const order = await trace.tool('create_work_order', sensorOrder(pumpId, bad), true);
    if (order.id && !order.duplicate) await trace.tool('send_notification', { recipient: 'supervisor', message: sensorNotice(order.id, pumpId, bad) });
    return order.id;
  }

  private async audit(c: any, actor: string, role: string, action: string, outcome: 'success' | 'denied' | 'failed', more: { version?: number | null; changes?: object; reason?: string } = {}) {
    await this.db.client.auditEvent.create({ data: {
      actor, actor_role: role, action, entity_type: 'case', entity_id: c.id, demo_session_id: c.demo_session_id ?? null, outcome,
      version: more.version ?? null, changes: more.changes ? JSON.parse(JSON.stringify(more.changes)) : undefined, reason: more.reason ?? null,
    } });
  }

  /**
   * Persetujuan hanya berlaku untuk versi penilaian yang dilihat supervisor, dan kondisinya dinilai ulang sebelum apa pun dijalankan.
   * Tanpa versi, atau bila tombolnya memang belum aktif, panggilan ini hanya memeriksa kondisi terbaru.
   */
  async approve(caseId: string, by = 'supervisor', version: number | null = null, role = 'supervisor'): Promise<any> {
    for (let attempt = 0; attempt < 2; attempt++) {
      const seen = await this.cases.get(caseId);
      const refused = this.approvalRefusal(seen, version);
      if (refused) return refused;
      // Dihitung sebelum transaksi supaya panggilan ML tidak menahan kunci database.
      const evaluation = await this.tools.maintenancePlan(seen.pump_id, { complaint: seen.state.complaint ?? '', clarified: true, risk: highestRisk(seen.state.highest_observed_risk, seen.risk, seen.state.plan?.risk), caseId, kind: 'approval_check' });
      const settled = await this.db.transaction(async () => {
        const c = await this.lockCase(seen.pump_id, caseId);
        const changed = this.approvalRefusal(c, version);
        if (changed) return changed;
        const moved = latestAssessment(c.state)?.id !== latestAssessment(seen.state)?.id || c.state.complaint !== seen.state.complaint
          || (evaluation.assessment.snapshot_id ?? null) !== ((await this.tools.latestSnapshot(c.pump_id))?.snapshot_id ?? null);
        if (!moved) return this.settleApproval(c, evaluation, by, role, version);
        if (attempt === 0) return null;
        const { assessment } = evaluation;
        return this.holdApproval(c, withLegacyAssessment(c.state), { ...assessment, status: 'unavailable', changes: [], note: 'Pembacaan terus berganti selama pemeriksaan.' }, 'unavailable', by, role, version);
      });
      if (settled) return settled;
    }
  }

  private approvalRefusal(c: any, version: number | null) {
    // Klik ganda pada versi yang sudah dijalankan mendapat hasil yang sama, tanpa tindakan kedua.
    if (version != null && c?.status === 'disetujui_dijalankan' && c.state.executed_version === version) return c;
    if (!c || c.status !== 'menunggu_persetujuan') return { error: 'kasus tidak menunggu persetujuan' };
    if (!c.state?.plan && !assessmentsOf(c.state).length) return { error: 'kasus ini tidak memiliki rencana tindakan untuk disetujui' };
    return null;
  }

  /** Dipanggil di dalam kunci mesin dan kasus, setelah dipastikan penilaiannya memakai pembacaan terbaru. */
  private async settleApproval(c: any, evaluation: Awaited<ReturnType<ToolsService['maintenancePlan']>>, by: string, role: string, version: number | null) {
    const state = withLegacyAssessment(c.state), { assessment } = evaluation;
    const danger = !!await this.tools.activeDanger(c.pump_id);
    if (danger) return this.holdApproval(c, state, assessment, 'danger', by, role, version);
    if (evaluation.error !== undefined) return this.holdApproval(c, state, assessment, assessment.status as HoldCode, by, role, version);
    assessment.changes = changesSinceApprovedPlan(state, assessment);
    if (assessment.fault === 'normal') {
      this.applyEvaluation(state, evaluation);
      state.plan = null;
      return this.holdApproval(c, state, assessment, 'recovered', by, role, version);
    }
    if (evaluation.next === 'escalate') {
      const trace = this.cases.trace(c.id, c.trace);
      const message = 'Kondisi terbaru tidak lagi mendukung rencana ini. Tidak ada perbaikan yang dijalankan.';
      trace.add('decision', 'Persetujuan ditahan', message);
      this.applyEvaluation(state, evaluation);
      const [status, summary] = await this.decide(c.id, trace, state);
      await this.saveDecision(c.id, trace, status, state, summary, assessment);
      await this.audit(c, by, role, 'case_approval_held', 'denied', { version, changes: assessment.changes, reason: 'escalated' });
      return { ...(await this.approvalResult(c.id)), hold: 'changed', message };
    }
    const shown = approvalView({ status: c.status, state }, danger);
    if (assessment.changes.length || !shown.ready || version !== shown.version) {
      this.applyEvaluation(state, evaluation);
      state.plan = evaluation.plan;
      return this.holdApproval(c, state, assessment, assessment.changes.length ? 'changed' : 'unversioned', by, role, version);
    }
    addAssessment(state, assessment);
    Object.assign(state, { current_risk: assessment.current_risk, approved_by: by, approved_evidence_assessed_at: state.evidence_summary?.assessed_at ?? null, executed_version: version });
    const meta = { fault: c.fault, conf: c.confidence, risk: c.risk };
    await this.cases.save(c.id, this.cases.trace(c.id, c.trace), c.status, state, { ...meta, summary: c.summary });
    const trace = this.cases.trace(c.id, c.trace);
    trace.add('decision', 'Disetujui supervisor', `Tindakan dijalankan setelah persetujuan manusia (${by}).`);
    const { result, ok } = await this.execute(c.id, trace, state);
    if (!ok) for (const key of ['approved_by', 'approved_evidence_assessed_at', 'executed_version']) delete state[key];
    await this.cases.save(c.id, trace, ok ? 'disetujui_dijalankan' : 'gagal', state, { ...meta, summary: ok ? this.summaryAfter(state, result) : 'Persetujuan diberikan tetapi tindakan gagal dijalankan.' });
    await this.audit(c, by, role, 'case_approved', ok ? 'success' : 'failed', { version, changes: { snapshot_id: assessment.snapshot_id, work_order: result.work_order } });
    return this.approvalResult(c.id);
  }

  /** Persetujuan ditahan: kasus tetap menunggu, tidak ada perbaikan, dan persetujuan lama tidak ikut ke rencana baru. */
  private async holdApproval(c: any, state: any, assessment: Assessment, hold: HoldCode, by: string, role: string, version: number | null) {
    const pumpId = c.pump_id as string, trace = this.cases.trace(c.id, c.trace);
    for (const key of ['approved_by', 'approved_evidence_assessed_at', 'executed_version']) delete state[key];
    addAssessment(state, { ...assessment, plan: state.plan ?? null });
    state.current_risk = assessment.current_risk;
    const bad = assessment.suspect_sensors.join(', ');
    const reason: Record<HoldCode, string> = {
      danger: `Laporan bahaya pada ${pumpId} belum selesai diperiksa. Hanya inspeksi yang diizinkan.`,
      sensor_invalid: `Sensor ${bad} tidak valid. Hanya inspeksi yang diizinkan sampai sensornya diperiksa.`,
      stale: 'Data sensor terlalu lama untuk memastikan kondisi mesin. Hanya inspeksi yang diizinkan.',
      unavailable: 'Kondisi terbaru belum bisa dipastikan. Coba lagi.',
      recovered: `Pembacaan terbaru normal${assessment.normal_basis === 'simulation' ? ' (data simulasi)' : ''}. Ini bukan bukti mesin sudah diperbaiki, jadi kasus tetap terbuka.`,
      changed: 'Kondisi mesin berubah sejak rencana dibuat. Tinjau rencana terbaru sebelum menyetujui.',
      unversioned: 'Kondisi terbaru sudah diperiksa. Tinjau rencananya, lalu setujui.',
      no_plan: 'Belum ada rencana untuk disetujui.',
    };
    trace.add('decision', hold === 'unversioned' ? 'Kondisi terbaru diperiksa' : 'Persetujuan ditahan', reason[hold]);
    if (hold === 'sensor_invalid') await this.openSensorTicket(trace, pumpId, bad);
    if (hold === 'stale') await trace.tool('create_work_order', { ...inspectionOrder(pumpId, ''), description: 'Data sensor terlalu lama untuk memastikan kondisi mesin. Periksa mesin dan pengiriman data sensornya.' }, true);
    if (hold === 'danger' && !await this.db.client.workOrder.findFirst({ where: { pump_id: pumpId, demo_session_id: c.demo_session_id ?? null, status: { notIn: ['selesai', 'dibatalkan'] }, OR: [{ title: { startsWith: 'Inspeksi visual' } }, { title: { startsWith: 'Eskalasi diagnosis' } }] }, select: { id: true } })) {
      await trace.tool('escalate_to_senior', { pump_id: pumpId, summary: reason.danger });
    }
    const top = rank(state.probs ?? {})[0]?.[0] ?? c.fault, plan = state.plan;
    const fresh = ['changed', 'unversioned', 'recovered'].includes(hold);
    const summary = !fresh ? c.summary : plan ? `Dugaan awal: ${FAULT_LABEL[plan.fault]} (keyakinan model ${pct(plan.confidence)}), risiko ${plan.risk}. Perbaikan menunggu persetujuan supervisor. Dasar: ${plan.citation}.` : reason.recovered;
    await this.cases.save(c.id, trace, 'menunggu_persetujuan', state, { fault: top, conf: fresh ? this.planFrom(state, top).confidence : c.confidence, risk: highestRisk(state.risk, c.risk), summary });
    await this.audit(c, by, role, hold === 'unversioned' ? 'case_approval_checked' : 'case_approval_held', 'denied', { version, changes: { hold, changes: assessment.changes, snapshot_id: assessment.snapshot_id, status: assessment.status }, reason: hold });
    return { ...(await this.approvalResult(c.id)), hold, message: reason[hold] };
  }

  /** Kasus beserta boleh tidaknya tombol persetujuan aktif. */
  async withApproval(c: any) { return c && { ...c, approval: c.status === 'menunggu_persetujuan' ? approvalView(c, !!(c.pump_id && await this.tools.activeDanger(c.pump_id))) : null, assessments: assessmentsOf(c.state).map(({ features: _features, evidence: _evidence, ...item }) => ({ ...item, stale_reason: item.reading_ts == null ? null : staleReading(item.reading_ts) })) }; }
  private async approvalResult(id: string) { return this.withApproval(await this.cases.get(id)); }

  async reject(caseId: string, note = '', by = 'supervisor', role = 'supervisor') {
    return this.db.transaction(async () => {
      await this.db.q('SELECT p.id FROM pumps p JOIN cases c ON c.pump_id=p.id WHERE c.id=$1 FOR UPDATE OF p', [caseId]);
      await this.db.q('SELECT id FROM cases WHERE id=$1 FOR UPDATE', [caseId]);
      const c = await this.cases.get(caseId);
      const escalated = c?.status === 'dieskalasi';
      if (!c || !(escalated || ['menunggu_klarifikasi', 'menunggu_persetujuan'].includes(c.status))) return { error: 'kasus tidak dapat ditolak' };
      if (escalated) {
        const blocked = await this.escalationStillOpen(c, note);
        if (blocked) return { error: blocked };
      }
      if (highestRisk(c.risk, c.state?.plan?.risk, c.state?.highest_observed_risk) === 'tinggi' && !note.trim()) return { error: 'alasan penolakan wajib diisi untuk risiko tinggi' };
      const trace = this.cases.trace(caseId, c.trace);
      trace.add('decision', escalated ? 'Kasus ditutup supervisor' : 'Ditolak supervisor', note.trim() || 'Tidak ada tindakan dijalankan.');
      await this.cases.save(caseId, trace, 'ditolak', c.state, { fault: c.fault, conf: c.confidence, risk: c.risk, summary: escalated ? 'Kasus eskalasi ditutup supervisor. Tidak ada tindakan dijalankan.' : 'Rekomendasi ditolak oleh supervisor. Tidak ada tindakan dijalankan.' });
      await this.audit(c, by, role, 'case_rejected', 'success', { version: latestAssessment(c.state)?.version, reason: note.trim() || undefined });
      return this.cases.get(caseId);
    });
  }

  /** Eskalasi biasanya selesai lewat tiketnya. Supervisor hanya boleh menutup kasus yang tidak punya tiket lagi, dan tidak pernah laporan bahaya. */
  private async escalationStillOpen(c: { id: string; pump_id: string | null; demo_session_id?: string | null }, note: string): Promise<string | null> {
    if (!note.trim()) return 'alasan wajib diisi untuk menutup kasus eskalasi';
    // Laporan bahaya tanpa nomor unit tidak punya pump_id, jadi diperiksa dari kasusnya sendiri sebelum jalan pintas di bawah.
    if (await this.db.one(`SELECT id FROM cases WHERE id=$1 AND ${DANGER_SQL}`, [c.id])) return 'Laporan bahaya ini belum selesai diperiksa. Kasus hanya bisa ditutup lewat inspeksi oleh dua orang.';
    if (!c.pump_id) {
      const open = await this.db.client.workOrder.findFirst({ where: { case_id: c.id, status: { notIn: ['selesai', 'dibatalkan'] } }, select: { id: true } });
      return open ? `Masih ada perintah kerja ${open.id} untuk kasus ini. Selesaikan dulu sebelum menutup kasus.` : null;
    }
    const scope = c.demo_session_id ?? null;
    if ((await this.tools.dangerCases(c.pump_id, scope)).length) return 'Laporan bahaya pada mesin ini belum selesai diperiksa. Kasus tidak dapat ditutup.';
    const active = await this.db.client.workOrder.findFirst({ where: { pump_id: c.pump_id, demo_session_id: scope, status: { notIn: ['selesai', 'dibatalkan'] } }, select: { id: true } });
    return active ? `Masih ada perintah kerja ${active.id} di mesin ini. Selesaikan dulu sebelum menutup kasus.` : null;
  }

  async completeWorkOrder(
    woId: string,
    rootCause = '',
    action = '',
    durationMin = 60,
    actor?: { userId: string; role: Role },
    v2Meta?: { partUsed?: string; partInstalled?: boolean; postCheckResult?: string; verifiedForRag?: boolean },
  ) {
    // Di sesi demo, stok, kesediaan teknisi, dan pembacaan sensor asli tidak boleh ikut berubah.
    const demo = demoSessionId();
    const result = await this.db.transaction(async () => {
      await this.db.q('SELECT p.id FROM pumps p JOIN work_orders w ON w.pump_id=p.id WHERE w.id=$1 FOR UPDATE OF p', [woId]);
      await this.db.q('SELECT id FROM work_orders WHERE id=$1 FOR UPDATE', [woId]);
      const wo = await this.db.one('SELECT * FROM work_orders WHERE id=$1', [woId]);
      if (!wo || ((wo as any).demo_session_id ?? null) !== demo) return { error: 'work order tidak ditemukan' };
      if (demo && actor && !canSupervise(actor.role)) {
        if (actor.role !== 'teknisi' || !wo.technician_id) throw new ForbiddenException('Pekerjaan ini belum ditugaskan ke teknisi.');
      } else if (actor && !canSupervise(actor.role)) {
        const technician = await this.db.client.technician.findFirst({ where: { id: wo.technician_id ?? '__unassigned__', userId: actor.userId, user: { active: true, role: 'teknisi' } } });
        if (!technician) throw new ForbiddenException('Anda hanya dapat menyelesaikan pekerjaan yang ditugaskan kepada akun Anda.');
      }
      const linkedCase = wo.case_id ? await this.cases.get(wo.case_id) : null;
      const componentId = wo.component_id ?? linkedCase?.component_id ?? null;
      const instance = componentId ? await this.db.client.assetComponent.findUnique({
        where: { id: componentId }, select: { ml_target: true, pump_id: true },
      }) : null;
      const fault = wo.pump_id && this.sim.state?.[wo.pump_id]?.fault;
      const canRecover = !demo && !!wo.pump_id && (!componentId || (instance?.pump_id === wo.pump_id && !!instance.ml_target && (!fault || instance.ml_target === fault)));
      if (wo.status === 'selesai') {
        if (!canRecover || !wo.closed_at) return { error: 'work order sudah selesai' };
        const latest = await this.db.one<{ ts: number }>('SELECT ts FROM sensor_readings WHERE pump_id=$1 ORDER BY id DESC LIMIT 1', [wo.pump_id]);
        // Repair old demo completions only when no sensor reading followed the closure.
        if (!this.simulatesRecovery || (latest && Number(latest.ts) >= Number(wo.closed_at))) return { error: 'work order sudah selesai' };
        const recovery = await this.sim.recover(wo.pump_id);
        if (!recovery.length) return { error: 'work order sudah selesai' };
        await this.db.client.agentLog.create({
          data: {
            ts: now(), case_id: wo.case_id || null, step: 'recovery_reconciliation', tool: 'recover_demo_readings',
            input: JSON.stringify({ work_order_id: woId, pump_id: wo.pump_id }), output: JSON.stringify({ readings: recovery.length }),
          }
        });
        return { ok: true as const, work_order: woId, pump_id: wo.pump_id, recovery };
      }
      const dangers = wo.status === 'dibatalkan' ? [] : wo.pump_id ? await this.tools.dangerCases(wo.pump_id, (wo as any).demo_session_id ?? null) : linkedCase?.state?.danger_active === true ? [linkedCase.id] : [];
      // Peran apa pun: selama bahaya aktif, perbaikan tidak bisa dinyatakan selesai lewat jalur ini.
      if (dangers.length && !isInspectionTitle(wo.title)) return { error: DANGER_HOLD };
      const resolving = dangers.length > 0 && isDangerInspection(wo.title);
      const findings = { root_cause: rootCause.trim(), action: action.trim(), post_check_result: v2Meta?.postCheckResult?.trim() ?? '' };
      if (resolving) {
        const pending = await this.recordDangerInspection(woId, dangers, findings, actor);
        if (pending) return pending;
      }
      // The listed part is only a plan. A technician who did not install it must not consume stock or be blocked by an empty shelf.
      const notInstalled = v2Meta?.partInstalled === false;
      const partName = notInstalled ? '' : String(wo.part ?? '').trim();
      let parts: { part_id: string; stock: number | null }[] = [];
      if (partName) {
        const byId = await this.db.q<{ part_id: string; stock: number | null }>('SELECT part_id, stock FROM inventory WHERE part_id=$1 ORDER BY part_id FOR UPDATE', [partName]);
        parts = byId.length ? byId : await this.db.q<{ part_id: string; stock: number | null }>('SELECT part_id, stock FROM inventory WHERE LOWER(name)=LOWER($1) ORDER BY part_id FOR UPDATE', [partName]);
      }
      if (partName && parts.length !== 1) return { error: 'Part WO tidak ditemukan secara unik di inventaris. Periksa nama atau ID part sebelum menyelesaikan pekerjaan.' };
      const part = parts[0];
      const usage = notInstalled ? { parts: [], reservationIds: [] } : await this.partUsage(woId, wo.case_id, part?.part_id);
      if ('error' in usage) return usage;
      const closed = await this.db.one<{ id: string }>("UPDATE work_orders SET status='selesai', closed_at=$1, part_consumed_qty=$3 WHERE id=$2 AND status NOT IN ('selesai','dibatalkan') RETURNING id", [now(), woId, usage.parts.reduce((sum, item) => sum + item.qty, 0)]);
      if (!closed) return { error: 'work order sudah selesai atau dibatalkan' };
      for (const item of usage.parts) {
        if (demo) {
          if (!item.reserved) await this.db.client.inventoryReservation.create({ data: { id: `wo-complete:${woId}:${item.part_id}`, actor: 'work-order', part_id: item.part_id, qty: item.qty, case_id: wo.case_id, work_order_id: woId, demo_session_id: demo, status: 'consumed', released_at: new Date() } });
          continue;
        }
        const balance = item.stock - item.qty;
        await this.db.client.inventory.update({ where: { part_id: item.part_id }, data: { stock: balance } });
        await this.db.client.stockMovement.create({
          data: {
            id: item.part_id === part?.part_id ? `wo-complete:${woId}` : `wo-complete:${woId}:${item.part_id}`,
            partId: item.part_id, delta: -item.qty, balance, reason: `Pemakaian part ${woId}`, actor: 'work-order',
          }
        });
      }
      if (notInstalled) {
        // Held for this job but never used: back on the shelf, including parts reserved from the case before the order existed.
        await this.db.client.inventoryReservation.updateMany({
          where: { status: 'active', demo_session_id: demo, OR: [{ work_order_id: woId }, ...(wo.case_id ? [{ work_order_id: null, case_id: wo.case_id }] : [])] },
          data: { status: 'released', released_at: new Date() },
        });
      }
      await this.db.client.inventoryReservation.updateMany({ where: { id: { in: usage.reservationIds } }, data: { status: 'consumed', released_at: new Date() } });
      if (!demo && wo.technician_id) {
        const remaining = await this.db.client.workOrder.count({ where: { technician_id: wo.technician_id, demo_session_id: null, status: { notIn: ['selesai', 'dibatalkan'] } } });
        if (!remaining) await this.db.x('UPDATE technicians SET available=true WHERE id=$1', [wo.technician_id]);
      }
      const c = linkedCase;
      const simulated = canRecover && this.simulatesRecovery;
      const historyId = await this.db.nextId('H', 'case_history');
      // Unverified closure notes stay out of RAG until explicitly verified.
      // Teknisi tidak boleh mengesahkan catatannya sendiri sebagai bukti untuk Asisten; itu tugas supervisor atau owner.
      const verified = v2Meta?.verifiedForRag === true && (!actor || canSupervise(actor.role));
      await this.db.client.caseHistory.create({
        data: {
          id: historyId, work_order_id: woId, ts: now(),
          pump_id: wo.pump_id, component_id: componentId,
          // Ringkasan AI tidak boleh kembali sebagai bukti lewat riwayat.
          symptoms: ((c?.mode === 'llm' ? c.state?.complaint : c?.summary) || wo.title).slice(0, 200), fault: c?.fault || 'normal',
          root_cause: rootCause || 'Sesuai diagnosis agent', action: action || String(wo.description).slice(0, 200), duration_min: durationMin,
          part_used: v2Meta?.partUsed || usage.parts.map((item) => item.part_id).join(', ') || null,
          post_check_result: v2Meta?.postCheckResult || null,
          verified,
          verified_by: verified ? (actor?.userId ?? 'technician') : null,
          verified_at: verified ? new Date() : null,
          demo_session_id: (wo as any).demo_session_id ?? null,
        }
      });
      if (resolving) await this.resolveDanger(woId, dangers, findings, actor!);
      else if (c && dangers.includes(c.id)) {
        const trace = this.cases.trace(c.id, c.trace);
        trace.add('action', 'Pekerjaan selesai', `${woId} ditutup. Kasus tetap terbuka karena laporan bahayanya belum selesai diperiksa.`);
        await this.cases.save(c.id, trace, c.status, c.state, { fault: c.fault, conf: c.confidence, risk: c.risk, summary: c.summary });
      } else if (c && ['selesai_otomatis', 'disetujui_dijalankan', 'dieskalasi', 'selesai_llm', 'sensor_bermasalah', 'tidak_ada_gangguan', 'menunggu_klarifikasi'].includes(c.status)) {
        const trace = this.cases.trace(c.id, c.trace);
        trace.add('action', 'Pekerjaan selesai', `${woId} ditutup. Hasil disimpan ke riwayat kasus (${verified ? 'terverifikasi untuk RAG' : 'menunggu verifikasi untuk RAG'}).${simulated ? ' Data sensor sehat sesudahnya adalah data simulasi, bukan bukti perbaikan berhasil.' : ''}`);
        await this.cases.save(c.id, trace, 'selesai', c.state, { fault: c.fault, conf: c.confidence, risk: c.risk, summary: c.summary });
      }
      const recovery = simulated ? await this.sim.recover(wo.pump_id) : [];
      return { ok: true as const, work_order: woId, case_history_id: historyId, verified_for_rag: verified, pump_id: wo.pump_id, recovery };
    });
    if ('pending_review' in result) return result;
    if ('ok' in result && result.ok) {
      if (result.pump_id && result.recovery.length) this.sim.applyRecovery(result.pump_id, result.recovery);
      if (!demo) try { await this.tools.refreshKnowledge(); }
      catch { this.log.warn(`Work order ${woId} selesai; pembaruan indeks panduan tertunda.`); }
      if (v2Meta && (v2Meta.partUsed !== undefined || v2Meta.postCheckResult !== undefined || v2Meta.verifiedForRag !== undefined)) {
        return { ok: true, work_order: woId, case_history_id: result.case_history_id, verified_for_rag: result.verified_for_rag };
      }
      return { ok: true, work_order: woId };
    }
    return result;
  }

  /**
   * Siapa pun yang berwenang atas tiketnya boleh mencatat hasil inspeksi, tetapi bahaya baru selesai setelah supervisor atau owner
   * yang BUKAN pencatatnya meninjau. Mengembalikan jawaban bila tiket masih harus menunggu tinjauan itu.
   */
  private async recordDangerInspection(woId: string, caseIds: string[], findings: { root_cause: string; action: string; post_check_result: string }, actor?: { userId: string; role: Role }) {
    if (!actor) return { error: 'Inspeksi laporan bahaya hanya bisa dicatat dan ditutup lewat akun yang masuk.' };
    if (!findings.root_cause || !findings.action || !findings.post_check_result) return { error: 'Inspeksi laporan bahaya wajib berisi penyebab, tindakan, dan hasil pemeriksaan akhir.' };
    const dangers = await Promise.all(caseIds.map((id) => this.cases.get(id)));
    const inspected = dangers.every((c) => c.state.danger_inspection?.work_order === woId);
    if (inspected && canSupervise(actor.role) && dangers.every((c) => c.state.danger_inspection.by !== actor.userId)) return null;
    for (const c of dangers) {
      const trace = this.cases.trace(c.id, c.trace);
      trace.add('action', 'Hasil inspeksi bahaya dicatat', `${woId}: ${findings.root_cause}. ${findings.action}. Pemeriksaan akhir: ${findings.post_check_result}. Menunggu tinjauan supervisor atau owner lain.`);
      await this.cases.save(c.id, trace, c.status, { ...c.state, danger_active: true, danger_inspection: { ...findings, work_order: woId, by: actor.userId, role: actor.role, at: now() } }, { fault: c.fault, conf: c.confidence, risk: c.risk, summary: c.summary, danger: true });
      await this.audit(c, actor.userId, actor.role, 'danger_inspection_recorded', 'success', { changes: { work_order: woId, ...findings } });
    }
    return { ok: true as const, work_order: woId, pending_review: true as const, message: 'Hasil inspeksi tercatat. Bahaya tetap aktif sampai supervisor atau owner lain meninjau dan menutup tiket ini.' };
  }

  private async resolveDanger(woId: string, caseIds: string[], findings: object, actor: { userId: string; role: Role }) {
    for (const id of caseIds) {
      const c = await this.cases.get(id), trace = this.cases.trace(id, c.trace);
      const otherWork = await this.db.client.workOrder.count({ where: { case_id: id, id: { not: woId }, status: { notIn: ['selesai', 'dibatalkan'] } } });
      const inspection = c.state.danger_inspection;
      trace.add('decision', 'Laporan bahaya diselesaikan', `${woId} ditinjau dan ditutup ${actor.role}. Laporan bahaya dan risiko tertingginya tetap tersimpan di riwayat.`);
      await this.cases.save(id, trace, ['dieskalasi', 'gagal'].includes(c.status) && !otherWork ? 'selesai' : c.status,
        { ...c.state, danger_active: false, danger_resolution: { ...findings, work_order: woId, inspected_by: inspection.by, reviewed_by: actor.userId, at: now() } },
        { fault: c.fault, conf: c.confidence, risk: c.risk, summary: c.summary, danger: true });
      await this.audit(c, actor.userId, actor.role, 'danger_resolved', 'success', { changes: { work_order: woId, inspected_by: inspection.by, ...findings } });
    }
  }

  /** Data sensor sehat buatan hanya boleh ditulis pada simulator atau demo yang memintanya secara eksplisit. */
  private get simulatesRecovery() { return CONFIG.SIM_ENABLED || CONFIG.SIMULATE_RECOVERY; }

  /**
   * Part yang dipakai saat WO ditutup: sebesar reservasi milik WO/kasusnya, atau 1 unit untuk part WO tanpa reservasi.
   * Stok yang direservasi pekerjaan lain tidak boleh ikut terpakai. Dipanggil di dalam transaksi penutupan.
   */
  private async partUsage(woId: string, caseId: string | null, listedPart?: string): Promise<{ error: string } | { parts: { part_id: string; qty: number; stock: number; reserved: boolean }[]; reservationIds: string[] }> {
    const demo = demoSessionId(), change = await demoStockChange(this.db, demo);
    const cutoff = new Date(Date.now() - CONFIG.RESERVATION_TTL_HOURS * 3600_000);
    const live = { status: 'active', demo_session_id: demo, OR: [{ work_order_id: { not: null } }, { created_at: { gte: cutoff } }] };
    const own = await this.db.client.inventoryReservation.findMany({
      where: { AND: [live, { OR: [{ work_order_id: woId }, ...(caseId ? [{ work_order_id: null, case_id: caseId }] : [])] }] },
    });
    const wanted = new Map<string, number>();
    for (const item of own) wanted.set(item.part_id, (wanted.get(item.part_id) ?? 0) + item.qty);
    if (listedPart && !wanted.has(listedPart)) wanted.set(listedPart, 1);
    const reservationIds = own.map((item) => item.id);
    const parts: { part_id: string; qty: number; stock: number; reserved: boolean }[] = [];
    for (const part_id of [...wanted.keys()].sort()) {
      const qty = wanted.get(part_id)!;
      const row = await this.db.one<{ stock: number | null }>('SELECT stock FROM inventory WHERE part_id=$1 FOR UPDATE', [part_id]);
      const stock = shelfStock({ part_id, stock: row?.stock ?? 0 }) + (change.get(part_id) ?? 0);
      if (stock < 1) return { error: 'Stok part WO kosong. Tambahkan stok sebelum menyelesaikan pekerjaan.' };
      const others = await this.db.client.inventoryReservation.aggregate({ where: { AND: [live, { part_id, id: { notIn: reservationIds } }] }, _sum: { qty: true } });
      const free = stock - Number(others._sum.qty ?? 0);
      if (free < qty) return { error: `Stok ${part_id} tidak cukup: butuh ${qty}, tersedia ${Math.max(0, free)} dari ${stock} karena sisanya direservasi untuk pekerjaan lain.` };
      parts.push({ part_id, qty, stock, reserved: own.some((item) => item.part_id === part_id) });
    }
    return { parts, reservationIds };
  }

  // ------------------------------------------------------------ triage & chat
  private async ensureStatuses(pumps: { id: string }[]) {
    if (CONFIG.SIM_ENABLED && pumps.every((p) => this.status.map[p.id])) return;
    if (typeof this.sim?.recent !== 'function' || typeof this.tools?.analyze !== 'function') return;
    for (let i = 0; i < pumps.length; i += 3) {
      await Promise.all(pumps.slice(i, i + 3).map(async (p) => {
        const rows = await this.sim.recent(p.id, 1);
        if (!rows.length) { this.status.map[p.id] = { state: 'tidak ada data' }; return; }
        const latest = this.sim.display(rows[0].features);
        const stale = staleReading(rows[0].ts);
        if (stale) { this.status.map[p.id] = { state: 'tidak ada data', stale: true, stale_reason: stale, latest }; return; }
        const valid = await this.tools.check_sensor_validity({ pump_id: p.id });
        if (!valid.valid) { this.status.map[p.id] = { state: 'sensor', label: 'sensor', confidence: 0, suspect: valid.suspect_sensors, latest }; return; }
        const an: any = await this.tools.analyze(p.id);
        if (an.error) { this.status.map[p.id] = { state: 'ml_error', error: an.error, latest }; return; }
        this.status.map[p.id] = {
          state: classifyStatusState(an), label: an.label, confidence: an.confidence, anomaly_score: an.anomaly_score,
          threshold: an.threshold, is_anomaly: an.is_anomaly, probs: an.probs, flags: an.flags, components: an.components, multiple_faults: multipleFaults(an.components), out_of_range: an.out_of_range, latest,
        };
      }));
    }
  }

  async triage(trigger = 'manual') {
    const crit: Record<string, number> = { tinggi: 2, sedang: 1 };
    const pumps = await this.db.q('SELECT * FROM pumps ORDER BY id');
    await this.ensureStatuses(pumps);
    const ranking: any[] = [];
    // Tanpa data segar atau ML, kondisi unit tidak diketahui: laporkan, jangan buat kasus gagal dan jangan sebut normal.
    const unavailable: string[] = [];
    for (const p of pumps) {
      const st = this.status.map[p.id];
      if (!st || st.state === 'tidak ada data' || st.state === 'ml_error') { unavailable.push(p.id); continue; }
      if (st.state === 'normal') continue;
      const score = (st.state === 'kritis' ? 2 : 1) * 10 + (crit[p.criticality] ?? 0) * 3 + (st.confidence ?? 0);
      ranking.push({ pump_id: p.id, state: st.state, label: st.label, criticality: p.criticality, score: Math.round(score * 100) / 100 });
    }
    ranking.sort((a, b) => b.score - a.score);
    const cases: any[] = [];
    for (const r of ranking) {
      const c = await this.diagnose(r.pump_id, '', trigger);
      cases.push({ pump_id: r.pump_id, case_id: c.id, status: c.status });
    }
    return { ranking, cases, unavailable };
  }

  async chat(message: string, caseId?: string | null, useLlm = false, history: { from: string; text: string }[] = [], image?: ChatImageDto, language: ChatLanguage = 'id'): Promise<any> {
    // Dinilai sebelum database, sensor, atau AI disentuh.
    const { danger, said } = this.dangerIn(message, history);
    if (danger.level === 'aktif' || danger.level === 'potensi') return this.answerInTime(this.dangerChat(danger, said, message, caseId, history, language), danger.level, danger.kinds);
    try {
      // Kasus sesi demo dan kasus operasional tidak boleh saling dibuka, apa pun ID yang dikirim klien.
      if (caseId && ((await this.cases.get(caseId))?.demo_session_id ?? null) !== demoSessionId()) caseId = null;
      const locked = await this.lockedReply(message, caseId, history);
      if (locked) return locked;
    } catch (error: unknown) {
      // Status bahaya tidak terbaca: percakapan yang tadi membahas bahaya tidak boleh berubah menjadi galat kosong.
      if (!history.some((item) => item.from === 'user' && isHazard(assessDanger(item.text).level))) throw error;
      this.log.error(`Status bahaya tidak terbaca: ${error instanceof Error ? error.message : String(error)}`);
      return { reply: `${LOCKED}\n\n${ESCALATION_FAILED}`, case: null };
    }
    if (danger.level === 'ambigu') return { reply: UNCLEAR, case: null };
    const readable = (language === 'id' || language === 'en') && isSupportedText(message);
    if (!readable && image) return { reply: `${IMAGE_LANGUAGE}\n\n${LANGUAGE_NOTICE}`, case: null };
    const answer = await this.answerChat(message, caseId, useLlm && readable, history, image, language);
    const last = answer.case?.pump_id ? latestAssessment(answer.case.state) : null;
    if (answer.danger_report) return answer;
    const old = last?.reading_ts != null ? staleReading(last.reading_ts) : null;
    const stale = old && !answer.reply.includes(old) ? `${STALE_NOTICE} Alasannya: ${old}.` : '';
    return { ...answer, reply: [danger.level === 'edukatif' ? INFO_ONLY : '', readable ? '' : LANGUAGE_NOTICE, stale, answer.reply].filter(Boolean).join('\n\n') };
  }

  /** Bahaya pada pesan ini, termasuk jawaban singkat atas pertanyaan keselamatan sebelumnya. */
  private dangerIn(message: string, history: { from: string; text: string }[]): { danger: DangerAssessment; said: string } {
    const users = history.filter((item) => item.from === 'user').map((item) => item.text), before = users.at(-1) ?? '';
    const last = history.at(-1), asked = last && last.from !== 'user' ? last.text : '';
    const own = unitsIn(message), earlier = [...users].reverse().map(unitsIn).find((list) => list.length) ?? [];
    // Pembicaraan tentang mesin lain tidak ikut dinilai.
    const same = !own.length || !earlier.length || own.some((unit) => earlier.includes(unit));
    const direct = assessDanger(message, same ? users : []);
    const joined = [before, message].filter(Boolean).join(' | ');
    if (isHazard(direct.level)) return { danger: direct, said: message };
    if (asked.includes(DANGER_UNIT) && (UNIT_MENTION.test(message) || OTHER_UNIT.test(message)) && same) {
      const previous = assessDanger(before);
      if (isHazard(previous.level)) return { danger: previous, said: joined };
      if (asked.includes(PHOTO_SEEN)) return { danger: { level: 'potensi', kinds: [], reasons: ['pelapor menyebut mesin dari foto yang menunjukkan tanda bahaya'] }, said: joined };
    }
    const reply = canonical(message), denies = /\b(?:tidak ada|sudah (?:hilang|tidak|nol|dibuang|matikan|kunci|mati)|aman)\b/.test(reply);
    if (asked.includes(POTENTIAL_QUESTION) && !denies && /\b(?:masih|iya|ya|yes|betul|benar|ada|makin)\b/.test(reply)) return { danger: { level: 'aktif', kinds: assessDanger(before).kinds, reasons: ['pelapor membenarkan tandanya masih ada'] }, said: joined };
    if (asked.includes(UNCLEAR) && /\b(?:belum|masih|tidak|ada)\b/.test(reply) && !denies) return { danger: { level: 'aktif', kinds: ['tekanan'], reasons: ['pekerjaan akan dimulai sebelum isolasi energi dipastikan'] }, said: joined };
    return { danger: direct, said: message };
  }

  /** Mesin yang disebut: nomor pompa, nama mesin lain yang terdaftar, atau mesin milik WO yang disebut. Tidak pernah ditebak. */
  private async namedUnits(text: string): Promise<string[]> {
    const pumps = await this.db.q<{ id: string }>('SELECT id FROM pumps ORDER BY id');
    const named = [...new Set([...unitsIn(text), ...pumps.map(({ id }) => id).filter((id) => id.length > 2 && nameOf(id).test(text))])];
    if (named.length) return named;
    const ids = [...text.matchAll(ORDER_ID)].map(([id]) => id.toUpperCase());
    if (!ids.length) return [];
    const orders = await this.db.client.workOrder.findMany({ where: { id: { in: ids }, demo_session_id: demoSessionId(), pump_id: { not: null } }, select: { pump_id: true } });
    return [...new Set(orders.map((order) => order.pump_id!))];
  }

  private async dangerChat(danger: DangerAssessment, said: string, message: string, caseId: string | null | undefined, history: { from: string; text: string }[], language: ChatLanguage, photo = false): Promise<any> {
    const level = danger.level as 'aktif' | 'potensi';
    // Fotonya bisa milik mesin mana pun yang disebut, walau pengirimnya menulis "aman kan?".
    let units = photo ? unitsIn(said) : unitsAtRisk(said);
    // "Mesin 3" yang tidak terdaftar jangan ditebak sebagai Pump-03.
    let rest = said.replace(new RegExp(UNIT_MENTION, 'gi'), ' ').replace(ORDER_ID, ' '), unknown = OTHER_UNIT.test(rest);
    try {
      const kase = caseId ? await this.cases.get(caseId) : null;
      const current = kase && (kase.demo_session_id ?? null) === demoSessionId() ? kase : null;
      const fine = unitsIn(said).filter((unit) => !units.includes(unit));
      units = (await this.namedUnits(said)).filter((unit) => !fine.includes(unit));
      for (const unit of units) rest = rest.replace(nameOf(unit), ' ');
      unknown = OTHER_UNIT.test(rest);
      if (!units.length && !unknown && current?.pump_id) units = [current.pump_id];
      // Laporan tanpa unit dari percakapan yang sama diberi nomor, bukan dicatat dua kali.
      const pending = await this.unknownReport(current, history);
      if (pending && units.length === 1 && await this.tools.getPump(units[0])) {
        const c = await this.identifyUnit(pending, units[0]);
        if (c) return { reply: [warningFor(c.state.danger_level), c.notified === 'diantrekan' ? REPORT_QUEUED : REPORT_SIMULATED].join('\n\n'), case: c, danger_report: [{ recorded: true, case_id: c.id, pump_id: units[0], level, notification: c.notified }] };
      }
    } catch (error: unknown) {
      this.log.error(`Mesin pada laporan bahaya gagal dibaca: ${error instanceof Error ? error.message : String(error)}`);
      unknown ||= !units.length;
    }
    return this.reportAll(units, said, level, danger.kinds, unknown, language);
  }

  private async unknownReport(current: any, history: { from: string; text: string }[]): Promise<string | null> {
    if (current && !current.pump_id && current.state?.danger_active === true) return current.id;
    const texts = history.filter((item) => item.from === 'user').map((item) => item.text);
    if (!texts.length) return null;
    const rows = await this.db.q<{ id: string; reports: string[] }>(`SELECT id, state->'danger_reports' AS reports FROM cases WHERE pump_id IS NULL AND demo_session_id IS NOT DISTINCT FROM $1::text AND ${DANGER_SQL} ORDER BY created_at DESC LIMIT 20`, [demoSessionId()]);
    const last = texts.at(-1)!;
    return rows.find((row) => (row.reports ?? []).some((report) => report === last || report.endsWith(`${PHOTO_MESSAGE}${last}`)))?.id ?? null;
  }

  /** Selama bahaya mesinnya aktif, jawabannya dari server. Null bila percakapan ini tidak menyangkut mesin itu. */
  private async lockedReply(message: string, caseId: string | null | undefined, history: { from: string; text: string }[]): Promise<any | null> {
    const current = caseId ? await this.cases.get(caseId) : null;
    const named = await this.namedUnits(message);
    let earlier: string[] = [];
    if (!named.length && !current?.pump_id) for (const item of [...history].reverse()) if (item.from === 'user' && (earlier = await this.namedUnits(item.text)).length) break;
    const units = named.length ? named : current?.pump_id ? [current.pump_id] : earlier;
    const pending = named.length || current?.pump_id ? null : await this.unknownReport(current, history);
    const held: string[] = [];
    for (const unit of units) if (await this.tools.activeDanger(unit)) held.push(unit);
    if (!held.length && !pending) return null;
    // Stok dan daftar pekerjaan dibaca apa adanya dari data, bukan izin mengerjakan mesin.
    if (!named.length && (this.asksStock(message) || this.asksOrders(message))) return null;
    // Jawaban teknisi atas klarifikasi tetap masuk ke kasusnya; keputusannya dihitung server dan berakhir eskalasi.
    if (current?.status === 'menunggu_klarifikasi' && held.includes(current.pump_id) && !asksForInformation(message)) {
      const saved = await this.continueCase(current.id, message, true).catch((error: unknown) => ({ error: String(error) }));
      if (saved?.error) this.log.warn(`Jawaban teknisi pada ${current.id} belum tersimpan: ${saved.error}`);
    }
    const id = pending ?? (current?.pump_id === held[0] ? current.id : (await this.tools.dangerCases(held[0]))[0]);
    return { reply: `${held.length ? `${held.join(', ')}: ` : ''}${LOCKED}`, case: await this.cases.get(id) };
  }
  private asksStock(message: string) { return /^(?:(?:cek|lihat|berapa)\s+)?(?:stok|stock|persediaan)\b/i.test(message.trim()) && !asksAdvice(message); }
  private asksOrders(message: string) {
    return /\b(?:work order|wo)\b/i.test(message) && /\b(?:terbuka|kebuka|aktif|berjalan|daftar|apa (?:aja|saja)|belum (?:selesai|beres|kelar))\b/i.test(message)
      && !/\b(?:buat|buatkan|bikin|tutup|jadwalkan)\b/i.test(message) && !UNIT_MENTION.test(message);
  }

  private async answerChat(message: string, caseId: string | null | undefined, useLlm: boolean, history: { from: string; text: string }[], image: ChatImageDto | undefined, language: ChatLanguage): Promise<any> {
    const attachment = validateChatImage(image);
    if (attachment && (!useLlm || !this.llm.enabled)) throw new BadRequestException('Aktifkan Mode LLM yang sudah dikonfigurasi untuk membaca gambar.');
    if (caseId && !attachment) {
      const current = await this.cases.get(caseId);
      const explicit = message.match(UNIT_MENTION);
      const sameUnit = !explicit || current?.pump_id === `Pump-${explicit[1].padStart(2, '0')}`;
      if (!sameUnit) caseId = null;
      if (sameUnit && caseId && !asksForInformation(message) && current?.mode !== 'llm' && current?.status === 'menunggu_klarifikasi') {
        const result = await this.continueCase(caseId, message);
        if (result?.error) return { reply: `Klarifikasi tidak dapat diproses: ${result.error}`, case: await this.cases.get(caseId) };
        return { reply: result.summary || 'Jawaban diterima.', case: result };
      }
    }
    if (!attachment && (this.asksOrders(message) || this.asksStock(message))) {
      const result = await this.chatPolicy(message, caseId);
      return { ...result, case: caseId ? await this.cases.get(caseId) : null };
    }
    // LLM bekerja per unit, jadi ringkasan semua mesin dibaca langsung dari status.
    if (!attachment && /\b(?:status|kondisi)\b.*\b(?:semua|seluruh|setiap|tiap)\s+(?:mesin|unit|pompa)\b/i.test(message)) return { reply: await this.fleetStatus(), case: null };
    // Unit yang sudah diketahui dinilai lewat data sensornya; tanpa unit, lokasi panas ditanyakan dulu.
    const llmAnswers = useLlm && this.llm.enabled;
    const heat = attachment || UNIT_MENTION.test(message) || (caseId && llmAnswers) ? null : heatTurn(message, history);
    if (heat) return { reply: await this.heatReply(heat, message), case: null };
    if (useLlm && this.llm.enabled && (message || '').trim()) {
      let hazards: string[] = [];
      try {
        const answer = await this.llm.chat(message.trim(), history, attachment, caseId, (codes) => { hazards = codes; });
        return hazards.length ? await this.photoDanger(hazards, message, attachment!, caseId, history, language) : answer;
      } catch (e: any) {
        // Tanda bahayanya sudah terbaca; kegagalan sesudahnya tidak boleh menghilangkannya.
        if (hazards.length) return this.photoDanger(hazards, message, attachment!, caseId, history, language);
        const err = String(e?.message ?? e).slice(0, 200);
        this.log.warn(`Mode LLM gagal pada chat: ${err}`);
        if (attachment) throw new ServiceUnavailableException('Gambar belum berhasil dianalisis. Coba kirim ulang.');
        const hasUnit = UNIT_MENTION.test(message) || (caseId && (await this.cases.get(caseId))?.pump_id);
        if (!hasUnit) return { reply: await this.answerFromManual(message) ?? 'Jawaban LLM belum tersedia. Coba lagi nanti; tidak ada tindakan dijalankan.', case: null, llm_error: err };
        return { ...(await this.chatPolicy(message, caseId)), llm_error: err };
      }
    }
    return this.chatPolicy(message, caseId);
  }

  /**
   * Tanda bahaya yang dilihat AI di foto masuk lewat laporan bahaya yang sama, sebagai kemungkinan.
   * Kalimat "tercatat" hanya berasal dari reportAll, setelah laporan dan tiketnya tersimpan.
   */
  private async photoDanger(codes: string[], message: string, image: ChatImageDto, caseId: string | null | undefined, history: { from: string; text: string }[], language: ChatLanguage): Promise<any> {
    const seen = codes.map((code) => OBSERVATIONS[code]), kinds = seen.map((item) => item.danger!);
    // Sidik fotonya membedakan foto baru dari foto yang terkirim dua kali. Fotonya sendiri tidak disimpan.
    const said = `Indikasi dari foto ${createHash('sha256').update(image.data).digest('hex').slice(0, 8)}, belum dikonfirmasi: ${seen.map((item) => item.text).join(', ')}${PHOTO_MESSAGE}${message}`;
    const saved = await this.answerInTime(this.dangerChat({ level: 'potensi', kinds, reasons: [] }, said, message, caseId, history, language, true), 'potensi', kinds);
    return { ...saved, reply: `${saved.reply}\n\n${PHOTO_SEEN}\n${seen.map((item) => `- ${item.text}`).join('\n')}` };
  }

  /** Kutipan manual apa adanya, tanpa LLM. Null bila tidak ada bukti yang cukup relevan. */
  private async answerFromManual(question: string): Promise<string | null> {
    const product = await this.tools.productManual(question, spokenToManualQuery(question));
    if (product) {
      // Satu manual produk hanya berisi beberapa bagian, jadi kecocokan yang lebih lemah masih berguna.
      const relevant = product.results.filter((hit) => hit.score >= 0.05);
      return `${PASSAGES_FOUND}\n\n${product.notice}\n\n${relevant.length ? showPassages(relevant) : `Bagian yang cocok dengan pertanyaan ini belum ditemukan. Manual tersebut memuat:\n${product.sections.map((heading) => `- ${heading}`).join('\n')}`}\n\n${NOTE}`;
    }
    const hits = await findManualPassages(this.tools, question);
    if (!hits.length) return null;
    return [PASSAGES_FOUND, showPassages(hits), ...(reportsSymptom(question) ? [NAME_UNIT] : []), NOTE].join('\n\n');
  }

  private async heatReply(heat: NonNullable<ReturnType<typeof heatTurn>>, message: string): Promise<string> {
    const text = heat.step === 'area' ? await this.areaReply(heat.area) : heat.step === 'ask' ? HEAT_QUESTION
      : 'Sumber panas belum bisa dipastikan lewat chat. Minta teknisi memeriksa langsung di mesin, dan sebutkan nomor unitnya agar data sensor bisa diperiksa.';
    return [...(urgentSign(message) ? [DANGER] : []), text, HEAT_SAFETY].join('\n\n');
  }

  private async areaReply(area: Area): Promise<string> {
    const manual = hotAreaPassages(await findManualPassages(this.tools, `${area.name} panas`, 10), area).slice(0, 3);
    const source = manual.length ? showPassages(manual) : 'Manual yang tersedia belum membahas panas pada bagian ini, jadi penyebabnya belum bisa dipastikan.';
    return `Bagian yang dilaporkan panas: ${area.name}.\n\n${source}\n\nSebutkan suhu yang terbaca, alarm yang muncul, dan nomor unitnya. Batas suhu mengikuti pelat nama atau manual pabrikan.`;
  }

  private async fleetStatus(): Promise<string> {
    const pumps = await this.db.q('SELECT id FROM pumps ORDER BY id');
    await this.ensureStatuses(pumps);
    const dangers = new Set(await this.tools.dangerUnits());
    const summary = pumps.map((p: any) => `${p.id} ${dangers.has(p.id) ? 'BAHAYA AKTIF, belum selesai diperiksa' : this.status.map[p.id]?.state ?? 'tidak ada data'}`);
    return summary.length ? 'Status unit: ' + summary.join('; ') + `\n${SENSOR_SCOPE}` : 'Belum ada unit terdaftar.';
  }

  private async chatPolicy(message: string, caseId?: string | null): Promise<any> {
    const msg = (message || '').trim();
    if (!msg) return { reply: 'Tulis pertanyaan atau keluhan, misalnya: "Unit 3 oli cepat panas dan tekanan sulit naik".', case: null };
    const low = msg.toLowerCase();
    if (['stok', 'stock', 'persediaan'].some((w) => low.includes(w)) && !asksAdvice(low)) {
      const items = await visibleInventory(this.db);
      const toks = low.match(/[a-z0-9]{4,}/g) || [];
      const hit = items.filter((item) => toks.some((token) => [item.name, item.part_number, item.part_id].join(' ').toLowerCase().includes(token)));
      const balances = (hit.length ? hit : items).map((item) =>
        `${item.name ?? item.part_id} = ${item.stock} (${item.part_number || 'nomor part belum teridentifikasi'})`);
      return { reply: 'Stok: ' + balances.join('; '), case: null };
    }
    if (caseId) {
      const c = await this.cases.get(caseId);
      if (c && /^(?:kenapa|mengapa|jelaskan|apa alasan(?:nya)?)\b/i.test(msg)) {
        const reasons = c.trace.filter((item: { kind: string; title: string; detail: string }) => item.kind === 'reasoning' && !['Pemicu analisis', 'Penalaran LLM', 'Pilihan AI'].includes(item.title)).slice(-3).map((item: { detail: string }) => item.detail);
        return { reply: `${(!c.legacy_ai_text && c.summary) || 'Keputusan mengikuti bukti pada kasus ini.'}\n\nDasar keputusan:\n${reasons.length ? reasons.join('\n') : 'Bukti terperinci belum tersedia; buka jejak kasus untuk memeriksa diagnosis dan rencana.'}`, case: c };
      }
      if (c && c.status === 'menunggu_klarifikasi' && !asksForInformation(msg)) {
        const r = await this.continueCase(caseId, msg, true);
        if (r?.error) return { reply: `Klarifikasi tidak dapat diproses: ${r.error}`, case: await this.cases.get(caseId) };
        return { reply: r.summary || 'Jawaban diterima.', case: r };
      }
    }
    const m = low.match(UNIT_MENTION);
    if (m) {
      const pid = `Pump-${m[1].padStart(2, '0')}`;
      if (!(await this.tools.getPump(pid))) return { reply: `${pid} tidak terdaftar.`, case: null };
      const complaint = complaintFrom(msg);
      if (!complaint && /\b(?:status|kondisi(?:nya)?)\b/.test(low)) {
        await this.ensureStatuses([{ id: pid }]);
        const st = this.status.map[pid];
        const detail = st?.stale_reason ?? st?.error ?? (st?.suspect?.length ? `sensor ${st.suspect.join(', ')} mencurigakan` : st?.label ? `${FAULT_LABEL[st.label] ?? st.label}, keyakinan ${pct(st.confidence ?? 0)}` : '');
        return { reply: `Status ${pid}: ${st?.state ?? 'tidak ada data'}${detail ? ` (${detail})` : ''}. Tulis "analisis unit ${Number(m[1])}" untuk menjalankan diagnosis.\n${SENSOR_SCOPE}`, case: null };
      }
      const r = await this.diagnose(pid, complaint);
      return { reply: r.summary || 'Analisis selesai.', case: r };
    }
    if (['prioritas', 'triage', 'semua unit', 'semua pompa'].some((w) => low.includes(w)) || /\burutan (?:unit|pompa|perbaikan|penanganan)\b/.test(low)) {
      const t = await this.triage();
      const unknown = t.unavailable.length ? `\nKondisi belum diketahui (data sensor atau ML tidak tersedia): ${t.unavailable.join(', ')}.` : '';
      const dangers = await this.tools.dangerUnits();
      if (dangers.length) return { reply: `Laporan bahaya aktif, dahulukan inspeksinya: ${dangers.join(', ')}.${t.ranking.length ? `\nUrutan prioritas lainnya:\n${t.ranking.filter((r) => !dangers.includes(r.pump_id)).map((r, i) => `${i + 1}. ${r.pump_id} (${r.state}, ${FAULT_LABEL[r.label] ?? r.label})`).join('\n')}` : ''}${unknown}`, case: null };
      if (!t.ranking.length) return { reply: unknown ? `Tidak ada gangguan pada unit yang datanya tersedia.${unknown}\n${SENSOR_SCOPE}` : `Sensor semua unit tidak menunjukkan gangguan.\n${SENSOR_SCOPE}`, case: null };
      return { reply: 'Urutan prioritas penanganan:\n' + t.ranking.map((r, i) => `${i + 1}. ${r.pump_id} (${r.state}, ${FAULT_LABEL[r.label] ?? r.label})`).join('\n') + unknown, case: null };
    }
    if (low.includes('work order') || /\bwo\b/.test(low)) {
      const wos = await this.db.q("SELECT * FROM work_orders WHERE demo_session_id IS NOT DISTINCT FROM $1::text AND status NOT IN ('selesai','dibatalkan') ORDER BY created_at DESC LIMIT 8", [demoSessionId()]);
      return { reply: wos.length ? 'Work order terbuka: ' + wos.map((w: any) => `${w.id} ${w.pump_id} (${w.status})`).join('; ') : 'Tidak ada work order terbuka.', case: null };
    }
    if (low.includes('status') || low.includes('kondisi')) {
      return { reply: await this.fleetStatus(), case: null };
    }
    const manual = await this.answerFromManual(msg);
    if (manual) return { reply: manual, case: null };
    return { reply: 'Saya bisa menganalisis unit (contoh: "Unit 3 oli cepat panas"), menampilkan prioritas, stok part, atau work order terbuka.', case: null };
  }
}
