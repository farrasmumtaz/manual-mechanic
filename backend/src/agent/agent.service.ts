import { BadRequestException, ForbiddenException, Injectable, Logger, Optional, ServiceUnavailableException } from '@nestjs/common';
import { canSupervise, type Role } from '../auth/auth.service';
import { ChatImageDto, type ChatLanguage, validateChatImage } from '../api/chat.dto';
import { CONFIG } from '../config';
import { DbService } from '../db/db.service';
import { visibleInventory } from '../procurement/visible-inventory';
import { asksForInformation, assessRisk, complaintFrom, FAULT_LABEL, FAULT_PART, FAULT_QUERY, FAULT_SKILL, KEYWORDS, NEGATORS, QUESTION, now, staleReading } from '../domain';
import { classifyStatusState, StatusStore } from '../monitor/status.store';
import { SimService } from '../sim/sim.service';
import { Hit, MIN_EVIDENCE_SCORE } from '../rag/rag.service';
import { ToolsService } from '../tools/tools.service';
import { askApproval, CaseStore, OPEN_STATUSES, Trace } from './case.store';
import {
  analyzeEvidence,
  type InvestigationMode,
  type MlExecutionStatus,
  type PreliminaryHypothesis,
  type SensorAvailability,
} from './evidence.analyzer';
import { LlmService } from './llm.service';
import { demoSessionId } from '../demo-scope';
import { MultiAgentOrchestrator } from './multi-agent/multi-agent.orchestrator';
import type { MultiAgentInput, MultiAgentRunResult } from './multi-agent/types';

const pct = (v: number) => `${(v * 100).toFixed(0)}%`;
const KEY_SENSORS: [string, string][] = [['PS1', 'tekanan'], ['EPS1', 'daya motor'], ['FS1', 'debit'], ['TS1', 'suhu'], ['VS1', 'getaran'], ['CE', 'efisiensi pendingin']];

/** Sesuaikan probabilitas dari kata kunci teknisi (dengan negasi sederhana). */
export function applyEvidence(probs: Record<string, number>, text: string): [Record<string, number>, string[]] {
  if (!text) return [probs, []];
  const t = text.toLowerCase();
  const notes: string[] = [];
  const p = { ...probs };
  for (const [fault, words] of Object.entries(KEYWORDS)) {
    for (const w of words) {
      const idx = t.indexOf(w);
      if (idx < 0) continue;
      const before = (t.slice(Math.max(0, idx - 28), idx).match(/[a-z0-9]+/g) || []).slice(-3);
      if (before.some((b) => NEGATORS.includes(b))) {
        p[fault] = (p[fault] ?? 0) * 0.35;
        notes.push(`'${w}' dinegasikan, menurunkan ${FAULT_LABEL[fault]}`);
      } else {
        p[fault] = (p[fault] ?? 0) * 3 + 0.02;
        notes.push(`'${w}' mendukung ${FAULT_LABEL[fault]}`);
      }
      break;
    }
  }
  const s = Object.values(p).reduce((a, b) => a + b, 0) || 1;
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(p)) out[k] = Math.round((v / s) * 10000) / 10000;
  return [out, notes];
}

/** Kata obrolan yang tidak membawa topik; bila ikut dicari, bobot kata teknisnya turun. */
const FILLER = /\b(?:bagaimana|gimana|gmn|cara|caranya|apakah|udah|udh|gak|ga|nggak|enggak|kok|sih|nih|tuh|deh|dong|ya|aja|doang|banget|bgt|kayak|kayaknya|kalo|gitu|trus|biar|abis)\b/gi;
/** Ejaan lisan ke ejaan yang dipakai di manual. */
const SPOKEN = new Map([['cepet', 'cepat'], ['bener', 'benar'], ['merk', 'merek'], ['nyendat', 'tersendat'], ['olie', 'oli'], ['slang', 'selang'], ['klep', 'katup'], ['valve', 'katup']]);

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
  private async prewarmAnalysis(pumpId?: string | null) {
    if (!pumpId || typeof this.tools?.analyze !== 'function') return;
    await Promise.allSettled([this.tools.analyze(pumpId), this.tools.check_sensor_validity({ pump_id: pumpId })]);
  }

  private async execute(caseId: string, trace: Trace, state: any, approved = false, finalizeCase = false) {
    // Warm cached ML inference before opening the transaction so HTTP waits never hold DB locks.
    await this.prewarmAnalysis(state.pump_id);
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
      priority: ['rendah', 'sedang', 'tinggi'].includes(risk) ? risk : 'sedang', part, component_id: component?.id, case_id: caseId, risk, approved,
    });
    const result: any = { work_order: wo.id ?? null, purchase_request: null, technician: null, notified: null };
    if (!wo.id) {
      trace.add('decision', 'Tindakan tidak dapat dijalankan', wo.error ?? 'work order gagal dibuat');
      const summary = this.summaryAfter(state, result);
      if (finalizeCase) await this.cases.save(caseId, trace, 'gagal', state, { fault: label, conf: plan.confidence, risk, summary });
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
      if (finalizeCase) await this.cases.save(caseId, trace, 'selesai_otomatis', state, { fault: label, conf: plan.confidence, risk, summary });
      return { result, ok: true, summary };
    }
    result.technician = sched.technician;
    const partStatus = part ? (inStock ? `${part} tersedia` : `${part} kosong; ${result.purchase_request ? 'permintaan pembelian tercatat' : 'permintaan pembelian tertahan'}`) : 'perlu identifikasi dan verifikasi';
    const msg = `${wo.id} ${pumpId}: ${FAULT_LABEL[label]} (risiko ${risk}). Jadwal ${sched.scheduled_at}. Part: ${partStatus}. Dasar: ${plan.citation}.`;
    result.notified = (await trace.tool('send_notification', { recipient: sched.technician, message: msg })).status;
    const summary = this.summaryAfter(state, result);
    if (finalizeCase) await this.cases.save(caseId, trace, 'selesai_otomatis', state, { fault: label, conf: plan.confidence, risk, summary });
    return { result, ok: true, summary };
    });
  }

  private summaryAfter(state: any, r: any) {
    const p = state.plan;
    const acts: string[] = [];
    if (r.work_order) acts.push(`${r.work_order} dibuat`);
    if (r.technician) acts.push(`teknisi ${r.technician} dijadwalkan`);
    if (r.purchase_request) acts.push(`${r.purchase_request} diajukan karena stok kosong`);
    if (r.notified) acts.push(`notifikasi ${r.notified}`);
    return `Diagnosis: ${FAULT_LABEL[p.fault]} (keyakinan ${pct(p.confidence)}), risiko ${p.risk}.${acts.length ? ` Tindakan: ${acts.join(', ')}.` : ''} Dasar: ${p.citation}.`;
  }

  // ------------------------------------------------------------ keputusan
  private async decide(caseId: string, trace: Trace, state: any): Promise<[string, string, boolean]> {
    const ranked = Object.entries((state.probs ?? {}) as Record<string, number>).sort((a, b) => b[1] - a[1]);
    if (!ranked.length) {
      const s = 'Data probabilitas diagnosis tidak tersedia untuk dilanjutkan secara otomatis.';
      trace.add('decision', 'Eskalasi: data diagnosis tidak lengkap', s);
      return ['gagal', s, false];
    }
    const [label, conf] = ranked[0];
    const second = ranked[1] ?? ['normal', 0];
    const { risk, pump_id: pumpId } = state;
    trace.add('reasoning', 'Penalaran gabungan',
      `Hipotesis teratas: ${FAULT_LABEL[label]} (${pct(conf)}), berikutnya ${FAULT_LABEL[second[0]]} (${pct(second[1])}). Risiko dinilai ${risk}. Ambang eksekusi otomatis ${pct(CONFIG.CONF_ACT)}, ambang eskalasi ${pct(CONFIG.CONF_CONFIRM)}.`);

    if (label === 'normal') {
      const alt = ranked.find(([k]) => k !== 'normal');
      if (alt && alt[1] >= 0.15 && !state.clarified) {
        const [best, pf] = alt;
        const q = `Pembacaan masih mendekati normal, tetapi ada sinyal awal ${FAULT_LABEL[best]} (${pct(pf)}). Mohon bantu konfirmasi di lapangan: ${QUESTION[best]}`;
        state.question = q;
        trace.add('decision', 'Tanya balik ke teknisi', q);
        return ['menunggu_klarifikasi', 'Sinyal awal belum cukup kuat. Agent menunggu konfirmasi lapangan sebelum bertindak.', false];
      }
      const s = 'Sinyal awal masih lemah dan belum cukup untuk tindakan. Agent terus memantau dan akan menganalisis ulang bila pola menguat.';
      trace.add('decision', 'Dipantau, belum bertindak', s);
      state.plan = null;
      return ['dipantau', s, false];
    }

    if ((state.multi?.length ?? 0) >= 2) {
      const names = (state.multi as string[]).map((k) => FAULT_LABEL[k]).join(' dan ');
      const s = `Beberapa komponen menurun bersamaan (${names}). Kasus majemuk dieskalasi ke teknisi senior untuk inspeksi langsung.`;
      trace.add('decision', 'Eskalasi: gangguan majemuk', s);
      await trace.tool('escalate_to_senior', { pump_id: pumpId, case_id: caseId, summary: `Gangguan majemuk pada ${pumpId}: ${names}. Perlu inspeksi langsung.` });
      state.plan = null;
      return ['dieskalasi', s, false];
    }

    if (conf < CONFIG.CONF_CONFIRM) {
      const s = `Keyakinan ${pct(conf)} di bawah ambang eskalasi. Kasus dieskalasi ke teknisi senior dengan ringkasan data.`;
      trace.add('decision', 'Eskalasi ke teknisi senior', s);
      await trace.tool('escalate_to_senior', {
        pump_id: pumpId, case_id: caseId,
        summary: `Anomali pada ${pumpId}, hipotesis: ${ranked.slice(0, 3).map(([k, v]) => `${FAULT_LABEL[k]} ${pct(v)}`).join(', ')}. Perlu inspeksi langsung.`,
      });
      state.plan = null;
      return ['dieskalasi', s, false];
    }

    const cites: string[] = state.citations ?? [];
    const plan = { fault: label, confidence: conf, risk, citation: cites[0] ?? 'belum ada sitasi', advice: state.advice ?? '' };
    state.plan = plan;

    if (conf >= CONFIG.CONF_ACT && risk !== 'tinggi') {
      if (state.evidence_summary?.has_significant_conflict) {
        const conflictMsg = state.evidence_summary.conflicts.map((c: { message: string }) => c.message).join(' ');
        if (!state.clarified) {
          const q = `${conflictMsg} Mohon konfirmasi kondisi di lapangan: ${QUESTION[label]}`;
          state.question = q;
          trace.add('decision', 'Konflik bukti signifikan: butuh klarifikasi', q);
          return ['menunggu_klarifikasi', 'Konflik bukti signifikan terdeteksi. Agent meminta klarifikasi teknisi sebelum bertindak.', false];
        }
        trace.add('decision', 'Konflik bukti signifikan: butuh persetujuan manusia', conflictMsg);
        await askApproval(trace, pumpId, `${FAULT_LABEL[label]} (${pct(conf)}), bukti di lapangan bertentangan`);
        return ['menunggu_persetujuan', `Diagnosis: ${FAULT_LABEL[label]} (${pct(conf)}), namun terdapat konflik bukti signifikan yang memerlukan persetujuan manusia.`, false];
      }
      trace.add('decision', 'Eksekusi otomatis', 'Keyakinan tinggi dan risiko tidak tinggi, agent menjalankan rantai tindakan tanpa menunggu manusia.');
      await this.cases.save(caseId, trace, 'diproses', state, { fault: label, conf, risk });
      const { ok, summary } = await this.execute(caseId, trace, state, false, true);
      return [ok ? 'selesai_otomatis' : 'gagal', summary, true];
    }

    if (risk === 'tinggi') {
      trace.add('decision', 'Butuh persetujuan manusia', 'Risiko tinggi: agent hanya merekomendasikan dan tidak menjalankan tindakan sebelum supervisor menyetujui.');
      await askApproval(trace, pumpId, `${FAULT_LABEL[label]} (${pct(conf)}), risiko tinggi`);
      return ['menunggu_persetujuan', `Diagnosis: ${FAULT_LABEL[label]} (keyakinan ${pct(conf)}), risiko tinggi. Menunggu persetujuan supervisor. Dasar: ${plan.citation}.`, false];
    }

    if (!state.clarified) {
      const [a, b] = [ranked[0][0], second[0]];
      const q = b === 'normal'
        ? `Gejala awal mengarah ke ${FAULT_LABEL[a]} (${pct(ranked[0][1])}), tetapi belum cukup kuat dibanding kondisi normal (${pct(second[1])}). Mohon bantu konfirmasi di lapangan: ${QUESTION[a]}`
        : `Gejala mengarah ke ${FAULT_LABEL[a]} (${pct(ranked[0][1])}) dan ${FAULT_LABEL[b]} (${pct(second[1])}). Untuk membedakan, pertama ${QUESTION[a]} Kedua, ${QUESTION[b]}`;
      state.question = q;
      trace.add('decision', 'Tanya balik ke teknisi', q);
      return ['menunggu_klarifikasi', 'Keyakinan belum cukup. Agent menunggu jawaban teknisi untuk membedakan hipotesis.', false];
    }
    trace.add('decision', 'Minta konfirmasi', 'Setelah klarifikasi keyakinan masih di bawah ambang otomatis, jadi tindakan menunggu konfirmasi manusia.');
    return ['menunggu_persetujuan', `Diagnosis: ${FAULT_LABEL[label]} (keyakinan ${pct(conf)}). Menunggu konfirmasi sebelum tindakan dijalankan.`, false];
  }

  /** Potong teks di batas kalimat/kata agar tidak berhenti di tengah kata. */
  private clip(s: string, n: number): string {
    if (s.length <= n) return s;
    const cut = s.slice(0, n);
    const dot = cut.lastIndexOf('. ');
    return dot > 60 ? cut.slice(0, dot + 1) : `${cut.slice(0, cut.lastIndexOf(' '))}…`;
  }

  private adviceFrom(man: any): string {
    if (!man.results?.length) return '';
    const specific = man.results.find((hit: { scope?: string }) => hit.scope === 'specific');
    if (!specific) return 'Referensi umum tersedia. Periksa identitas komponen dan manual yang berlaku bersama teknisi.';
    const m = specific.text.match(/Tindakan:\s*([\s\S]*?)(?:\sSpare part|\sRisiko|$)/);
    return m ? this.clip(m[1].trim(), 260) : '';
  }

  private buildQualitativeHypotheses(
    text: string,
    hasManual: boolean,
    historyCases: Array<{ id: string; fault?: string | null }>,
  ): PreliminaryHypothesis[] {
    const clean = text.trim().toLowerCase();
    if (clean.length < 3) return [];
    const out: PreliminaryHypothesis[] = [];
    for (const [fault, words] of Object.entries(KEYWORDS)) {
      for (const w of words) {
        const idx = clean.indexOf(w);
        if (idx < 0) continue;
        const before = (clean.slice(Math.max(0, idx - 28), idx).match(/[a-z0-9]+/g) || []).slice(-3);
        if (before.some((b) => NEGATORS.includes(b))) continue;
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
          rationale: `Laporan observasi menyebut gejala "${w}" yang relevan dengan ${FAULT_LABEL[fault] ?? fault}${histMatch ? ` (didukung riwayat terverifikasi ${histMatch.id})` : ''}.`,
          limitation: 'Hipotesis awal kualitatif berbasis heuristik kata kunci tanpa data ML/sensor; wajib dikonfirmasi pemeriksaan teknis.',
        });
        break;
      }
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
      manualHits: manualResults,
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
    if (!(await this.tools.getPump(pumpId))) return { error: `unit tidak ditemukan: ${pumpId}` };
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
      const wo = await trace.tool('create_work_order', {
        pump_id: pumpId, title: `Periksa sensor ${bad} pada ${pumpId}`,
        description: `Sensor ${bad} mengirim nilai nol, hilang, macet, atau di luar batas fisik. Verifikasi kabel dan sensor, bandingkan dengan pengukuran manual (panduan bagian 1.5).`,
        priority: 'sedang', case_id: caseId, risk: 'sedang',
      }, true);
      if (wo.id) {
        const sched = await trace.tool('schedule_technician', { work_order_id: wo.id, skill: 'listrik' });
        if (sched.scheduled) await trace.tool('send_notification', { recipient: sched.technician, message: `${wo.id}: periksa sensor ${bad} pada ${pumpId}. Jadwal ${sched.scheduled_at}.` });
      }
      await this.cases.save(caseId, trace, 'sensor_bermasalah', state, { risk: 'rendah', summary: `Sensor ${bad} pada ${pumpId} diduga bermasalah. Tiket pemeriksaan sensor dibuat.` });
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
      await this.cases.save(caseId, trace, 'gagal', state, { summary: `Analisis ML gagal (sensor tetap valid): ${an.error}` });
      return this.cases.get(caseId);
    }
    state.ml_execution_status = 'executed';

    let probs: Record<string, number> = { ...an.probs };
    if (an.is_anomaly && an.label === 'normal') {
      probs.normal = (probs.normal ?? 0) * 0.25;
      const tot = Object.values(probs).reduce((a, b) => a + b, 0) || 1;
      for (const k of Object.keys(probs)) probs[k] = Math.round((probs[k] / tot) * 10000) / 10000;
      trace.add('reasoning', 'Detektor berselisih, hipotesis normal diturunkan',
        'Detektor anomali menandai data abnormal sedangkan classifier memilih normal. Pola ini khas tahap awal gangguan, jadi probabilitas normal dikalikan 0,25 sebelum menimbang hipotesis lain.');
    }
    if (complaint) {
      const [p2, notes] = applyEvidence(probs, complaint);
      probs = p2;
      if (notes.length) trace.add('reasoning', 'Bukti dari keluhan teknisi', notes.join('; '));
    }
    state.sensor_probs = an.probs;

    if (an.label === 'normal' && !an.is_anomaly && (!complaint || (probs.normal ?? 0) >= 0.8)) {
      state.evidence_summary = analyzeEvidence({
        pumpId,
        sensorValid: true,
        ml: { label: an.label, confidence: an.confidence, is_anomaly: an.is_anomaly, probs },
        technicianText: complaint,
        risk: 'rendah',
      });
      let summary = `Tidak ada gangguan terdeteksi pada cakupan model untuk ${pumpId}.`;
      if (complaint) {
        summary += ' Karena ada keluhan, disarankan inspeksi fisik untuk memastikan.';
        await trace.tool('create_work_order', { pump_id: pumpId, title: `Inspeksi visual ${pumpId}`, description: `Keluhan teknisi: ${complaint}. Sensor normal, lakukan inspeksi fisik.`, priority: 'rendah', case_id: caseId, risk: 'rendah' }, true);
      }
      trace.add('decision', 'Tidak ada tindakan korektif', summary);
      await this.cases.save(caseId, trace, 'tidak_ada_gangguan', state, { fault: 'normal', conf: an.confidence, risk: 'rendah', summary });
      return this.cases.get(caseId);
    }

    const label = Object.entries(probs).sort((a, b) => b[1] - a[1])[0][0];
    const flags: string[] = an.flags;
    if (flags.length) trace.add('reasoning', 'Komponen mendekati gagal total', flags.join('; '));
    const risk = assessRisk(label, an.components, flags);
    const multi = ['pump', 'valve', 'cooler', 'accumulator'].filter((k) => (an.components[k]?.p_degraded ?? 0) >= 0.8);
    if (multi.length >= 2) {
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
    if (!rec.cases?.length && elsewhere) trace.add('reasoning', 'Pengalaman terverifikasi dari unit lain', `${elsewhere.citation} (${elsewhere.pump_id}): ${elsewhere.text}`);

    const man = await trace.tool('search_manual', { pump_id: pumpId, component_id: component?.id, query: FAULT_QUERY[label] ?? 'anomali unit hidrolik', k: 5 });
    man.results = [...(man.results ?? [])].sort((a: any, b: any) => (a.text.includes('Tindakan:') ? 0 : 1) - (b.text.includes('Tindakan:') ? 0 : 1)).slice(0, 3);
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
      ml: { label: an.label, confidence: an.confidence, is_anomaly: an.is_anomaly, probs },
      component: component ? {
        id: component.id, name: component.name, identity_status: component.identity_status,
        manufacturer: component.manufacturer, model: component.model, series: component.series,
      } : null,
      manualHits: man.results ?? [],
      historyCases: rec.cases ?? [],
      hasTechnicalVerification: !!techVerification,
      risk,
    };
    const evidenceSummary = analyzeEvidence({ ...evidenceContext, technicianText: complaint, clarified: false });
    if (evidenceSummary.gaps.length || evidenceSummary.conflicts.length) {
      trace.add('reasoning', 'Penilaian bukti terstruktur',
        `Celah: ${evidenceSummary.gaps.map((g) => g.code).join(', ') || 'tidak ada'}; Konflik: ${evidenceSummary.conflicts.map((c) => c.code).join(', ') || 'tidak ada'}.`);
    }
    Object.assign(state, { probs, risk, citations: cites, evidence_context: evidenceContext, evidence_summary: evidenceSummary });
    const adv = this.adviceFrom(man);
    if (adv) state.advice = state.advice ? `${state.advice} ${this.clip(adv, 200)}` : adv;

    const [status, summary, alreadySaved] = await this.decide(caseId, trace, state);
    if (!alreadySaved) {
      const ranked = Object.entries(state.probs as Record<string, number>).sort((a, b) => b[1] - a[1]);
      await this.cases.save(caseId, trace, status, state, { fault: ranked[0]?.[0] ?? null, conf: ranked[0]?.[1] ?? null, risk, summary });
    }
    return this.cases.get(caseId);
  }

  async continueCase(caseId: string, text: string) {
    const initial = await this.cases.get(caseId);
    if (initial?.pump_id) await this.prewarmAnalysis(initial.pump_id);
    return this.db.transaction(async () => {
      await this.db.q('SELECT id FROM cases WHERE id=$1 FOR UPDATE', [caseId]);
      const c = await this.cases.get(caseId);
      if (!c) return { error: 'kasus tidak ditemukan' };
      if (c.mode === 'llm') return { error: 'kasus mode LLM harus dilanjutkan melalui chat' };
      if (c.status !== 'menunggu_klarifikasi') return { error: `kasus berstatus ${c.status}, tidak menunggu klarifikasi` };
      const state = c.state;
      const trace = this.cases.trace(caseId, c.trace);
      trace.add('reasoning', 'Jawaban teknisi', text);
      const combinedText = [state.complaint, text].filter(Boolean).join(' | ');
      if (state.investigation_mode === 'observation_based') {
        const ctx = state.evidence_context ?? {
          pumpId: state.pump_id,
          investigationMode: 'observation_based' as InvestigationMode,
          sensorAvailability: state.sensor_availability ?? 'unknown',
          mlExecutionStatus: state.ml_execution_status ?? 'skipped_observation_mode',
          sensorValid: state.sensor_availability === 'available',
          ml: null,
        };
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
      const [probs, notes] = applyEvidence(state.probs ?? {}, text);
      trace.add('reasoning', 'Pembaruan hipotesis', notes.length ? notes.join('; ') : 'Jawaban tidak mengandung bukti yang dikenali, keyakinan tidak berubah.');
      const evidenceSummary = analyzeEvidence({
        ...(state.evidence_context ?? { pumpId: state.pump_id, sensorValid: true }),
        technicianText: combinedText,
        clarified: true,
        risk: state.risk,
      });
      trace.add('reasoning', 'Pembaruan penilaian bukti', `Status bukti: ${evidenceSummary.diagnosis_status}; Konflik signifikan: ${evidenceSummary.has_significant_conflict ? 'ya' : 'tidak'}.`);
      Object.assign(state, { probs, clarified: true, question: null, evidence_summary: evidenceSummary });
      const [status, summary, alreadySaved] = await this.decide(caseId, trace, state);
      if (!alreadySaved) {
        const ranked = Object.entries(state.probs as Record<string, number>).sort((a, b) => b[1] - a[1]);
        await this.cases.save(caseId, trace, status, state, { fault: ranked[0]?.[0] ?? null, conf: ranked[0]?.[1] ?? null, risk: state.risk, summary });
      }
      return this.cases.get(caseId);
    });
  }

  async approve(caseId: string, by = 'supervisor') {
    const pre = await this.cases.get(caseId);
    if (pre?.pump_id) await this.prewarmAnalysis(pre.pump_id);
    return this.db.transaction(async () => {
      await this.db.q('SELECT id FROM cases WHERE id=$1 FOR UPDATE', [caseId]);
      const c = await this.cases.get(caseId);
      if (!c || c.status !== 'menunggu_persetujuan') return { error: 'kasus tidak menunggu persetujuan' };
      if (!c.state?.plan) return { error: 'kasus ini tidak memiliki rencana tindakan untuk disetujui' };
      c.state.approved_by = by;
      c.state.approved_evidence_assessed_at = c.state.evidence_summary?.assessed_at ?? null;
      await this.cases.save(caseId, this.cases.trace(caseId, c.trace), c.status, c.state, { fault: c.fault, conf: c.confidence, risk: c.risk, summary: c.summary });
      const trace = this.cases.trace(caseId, c.trace);
      trace.add('decision', 'Disetujui supervisor', `Tindakan dijalankan setelah persetujuan manusia (${by}).`);
      const { result, ok } = await this.execute(caseId, trace, c.state, true);
      await this.cases.save(caseId, trace, ok ? 'disetujui_dijalankan' : 'gagal', c.state, {
        fault: c.fault, conf: c.confidence, risk: c.risk,
        summary: ok ? this.summaryAfter(c.state, result) : 'Persetujuan diberikan tetapi tindakan gagal dijalankan.',
      });
      return this.cases.get(caseId);
    });
  }

  async reject(caseId: string, note = '') {
    return this.db.transaction(async () => {
      await this.db.q('SELECT id FROM cases WHERE id=$1 FOR UPDATE', [caseId]);
      const c = await this.cases.get(caseId);
      if (!c || !['menunggu_klarifikasi', 'menunggu_persetujuan'].includes(c.status)) return { error: 'kasus tidak dapat ditolak' };
      if ((c.risk === 'tinggi' || c.state?.plan?.risk === 'tinggi') && !note.trim()) return { error: 'alasan penolakan wajib diisi untuk risiko tinggi' };
      const trace = this.cases.trace(caseId, c.trace);
      trace.add('decision', 'Ditolak supervisor', note.trim() || 'Tidak ada tindakan dijalankan.');
      await this.cases.save(caseId, trace, 'ditolak', c.state, { fault: c.fault, conf: c.confidence, risk: c.risk, summary: 'Rekomendasi ditolak oleh supervisor. Tidak ada tindakan dijalankan.' });
      return this.cases.get(caseId);
    });
  }

  async completeWorkOrder(
    woId: string,
    rootCause = '',
    action = '',
    durationMin = 60,
    actor?: { userId: string; role: Role },
    v2Meta?: { partUsed?: string; partInstalled?: boolean; postCheckResult?: string; verifiedForRag?: boolean },
  ) {
    const result = await this.db.transaction(async () => {
      await this.db.q('SELECT id FROM work_orders WHERE id=$1 FOR UPDATE', [woId]);
      const wo = await this.db.one('SELECT * FROM work_orders WHERE id=$1', [woId]);
      if (!wo) return { error: 'work order tidak ditemukan' };
      if (actor && !canSupervise(actor.role)) {
        const technician = await this.db.client.technician.findFirst({ where: { id: wo.technician_id ?? '__unassigned__', userId: actor.userId, user: { active: true, role: 'teknisi' } } });
        if (!technician) throw new ForbiddenException('Anda hanya dapat menyelesaikan pekerjaan yang ditugaskan kepada akun Anda.');
      }
      const linkedCase = wo.case_id ? await this.cases.get(wo.case_id) : null;
      const componentId = wo.component_id ?? linkedCase?.component_id ?? null;
      const instance = componentId ? await this.db.client.assetComponent.findUnique({
        where: { id: componentId }, select: { ml_target: true, pump_id: true },
      }) : null;
      const fault = wo.pump_id && this.sim.state?.[wo.pump_id]?.fault;
      const canRecover = !!wo.pump_id && (!componentId || (instance?.pump_id === wo.pump_id && !!instance.ml_target && (!fault || instance.ml_target === fault)));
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
          where: { status: 'active', demo_session_id: null, OR: [{ work_order_id: woId }, ...(wo.case_id ? [{ work_order_id: null, case_id: wo.case_id }] : [])] },
          data: { status: 'released', released_at: new Date() },
        });
      }
      await this.db.client.inventoryReservation.updateMany({ where: { id: { in: usage.reservationIds } }, data: { status: 'consumed', released_at: new Date() } });
      if (wo.technician_id) {
        const remaining = await this.db.client.workOrder.count({ where: { technician_id: wo.technician_id, demo_session_id: null, status: { notIn: ['selesai', 'dibatalkan'] } } });
        if (!remaining) await this.db.x('UPDATE technicians SET available=true WHERE id=$1', [wo.technician_id]);
      }
      const c = linkedCase;
      const historyId = await this.db.nextId('H', 'case_history');
      // Unverified closure notes stay out of RAG until explicitly verified.
      const verified = v2Meta?.verifiedForRag === true;
      await this.db.client.caseHistory.create({
        data: {
          id: historyId, work_order_id: woId, ts: now(),
          pump_id: wo.pump_id, component_id: componentId,
          symptoms: (c?.summary || wo.title).slice(0, 200), fault: c?.fault || 'normal',
          root_cause: rootCause || 'Sesuai diagnosis agent', action: action || String(wo.description).slice(0, 200), duration_min: durationMin,
          part_used: v2Meta?.partUsed || usage.parts.map((item) => item.part_id).join(', ') || null,
          post_check_result: v2Meta?.postCheckResult || null,
          verified,
          verified_by: verified ? (actor?.userId ?? 'technician') : null,
          verified_at: verified ? new Date() : null,
          demo_session_id: (wo as any).demo_session_id ?? null,
        }
      });
      if (c && ['selesai_otomatis', 'disetujui_dijalankan', 'dieskalasi', 'selesai_llm', 'sensor_bermasalah', 'tidak_ada_gangguan'].includes(c.status)) {
        const trace = this.cases.trace(c.id, c.trace);
        trace.add('action', 'Pekerjaan selesai', `${woId} ditutup. Hasil disimpan ke riwayat kasus (${verified ? 'terverifikasi untuk RAG' : 'menunggu verifikasi untuk RAG'}).`);
        await this.cases.save(c.id, trace, 'selesai', c.state, { fault: c.fault, conf: c.confidence, risk: c.risk, summary: c.summary });
      }
      const recovery = canRecover && this.simulatesRecovery ? await this.sim.recover(wo.pump_id) : [];
      return { ok: true as const, work_order: woId, case_history_id: historyId, verified_for_rag: verified, pump_id: wo.pump_id, recovery };
    });
    if ('ok' in result && result.ok) {
      if (result.pump_id && result.recovery.length) this.sim.applyRecovery(result.pump_id, result.recovery);
      try { await this.tools.refreshKnowledge(); }
      catch { this.log.warn(`Work order ${woId} selesai; pembaruan indeks panduan tertunda.`); }
      if (v2Meta && (v2Meta.partUsed !== undefined || v2Meta.postCheckResult !== undefined || v2Meta.verifiedForRag !== undefined)) {
        return { ok: true, work_order: woId, case_history_id: result.case_history_id, verified_for_rag: result.verified_for_rag };
      }
      return { ok: true, work_order: woId };
    }
    return result;
  }

  /** Data sensor sehat buatan hanya boleh ditulis pada simulator atau demo yang memintanya secara eksplisit. */
  private get simulatesRecovery() { return CONFIG.SIM_ENABLED || CONFIG.SIMULATE_RECOVERY; }

  /**
   * Part yang dipakai saat WO ditutup: sebesar reservasi milik WO/kasusnya, atau 1 unit untuk part WO tanpa reservasi.
   * Stok yang direservasi pekerjaan lain tidak boleh ikut terpakai. Dipanggil di dalam transaksi penutupan.
   */
  private async partUsage(woId: string, caseId: string | null, listedPart?: string): Promise<{ error: string } | { parts: { part_id: string; qty: number; stock: number }[]; reservationIds: string[] }> {
    const cutoff = new Date(Date.now() - CONFIG.RESERVATION_TTL_HOURS * 3600_000);
    const live = { status: 'active', demo_session_id: null, OR: [{ work_order_id: { not: null } }, { created_at: { gte: cutoff } }] };
    const own = await this.db.client.inventoryReservation.findMany({
      where: { AND: [live, { OR: [{ work_order_id: woId }, ...(caseId ? [{ work_order_id: null, case_id: caseId }] : [])] }] },
    });
    const wanted = new Map<string, number>();
    for (const item of own) wanted.set(item.part_id, (wanted.get(item.part_id) ?? 0) + item.qty);
    if (listedPart && !wanted.has(listedPart)) wanted.set(listedPart, 1);
    const reservationIds = own.map((item) => item.id);
    const parts: { part_id: string; qty: number; stock: number }[] = [];
    for (const part_id of [...wanted.keys()].sort()) {
      const qty = wanted.get(part_id)!;
      const row = await this.db.one<{ stock: number | null }>('SELECT stock FROM inventory WHERE part_id=$1 FOR UPDATE', [part_id]);
      const stock = Number(row?.stock ?? 0);
      if (stock < 1) return { error: 'Stok part WO kosong. Tambahkan stok sebelum menyelesaikan pekerjaan.' };
      const others = await this.db.client.inventoryReservation.aggregate({ where: { AND: [live, { part_id, id: { notIn: reservationIds } }] }, _sum: { qty: true } });
      const free = stock - Number(others._sum.qty ?? 0);
      if (free < qty) return { error: `Stok ${part_id} tidak cukup: butuh ${qty}, tersedia ${Math.max(0, free)} dari ${stock} karena sisanya direservasi untuk pekerjaan lain.` };
      parts.push({ part_id, qty, stock });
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
          threshold: an.threshold, is_anomaly: an.is_anomaly, probs: an.probs, flags: an.flags, components: an.components, latest,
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
    const attachment = validateChatImage(image);
    // Kasus sesi demo dan kasus operasional tidak boleh saling dibuka, apa pun ID yang dikirim klien.
    if (caseId && ((await this.cases.get(caseId))?.demo_session_id ?? null) !== demoSessionId()) caseId = null;
    if (attachment && (!useLlm || !this.llm.enabled)) throw new BadRequestException('Aktifkan Mode LLM yang sudah dikonfigurasi untuk membaca gambar.');
    if (caseId && !attachment) {
      const current = await this.cases.get(caseId);
      const explicit = message.match(/\b(?:pump|pompa|unit)[\s-]*0*(\d+)\b/i);
      const sameUnit = !explicit || current?.pump_id === `Pump-${explicit[1].padStart(2, '0')}`;
      if (!sameUnit) caseId = null;
      if (sameUnit && caseId && !asksForInformation(message) && current?.mode !== 'llm' && current?.status === 'menunggu_klarifikasi') {
        const result = await this.continueCase(caseId, message);
        if (result?.error) return { reply: `Klarifikasi tidak dapat diproses: ${result.error}`, case: await this.cases.get(caseId) };
        return { reply: result.summary || 'Jawaban diterima.', case: result };
      }
    }
    if (!attachment && /^(?:(?:cek|lihat|berapa)\s+)?(?:stok|stock|persediaan)\b/i.test(message.trim())) {
      const result = await this.chatPolicy(message, caseId);
      return { ...result, case: caseId ? await this.cases.get(caseId) : null };
    }
    // LLM bekerja per unit, jadi ringkasan semua mesin dibaca langsung dari status.
    if (!attachment && /\b(?:status|kondisi)\b.*\b(?:semua|seluruh|setiap|tiap)\s+(?:mesin|unit|pompa)\b/i.test(message)) return { reply: await this.fleetStatus(), case: null };
    if (useLlm && this.llm.enabled && (message || '').trim()) {
      try { return await this.llm.chat(message.trim(), history, attachment, caseId, language); }
      catch (e: any) {
        const err = String(e?.message ?? e).slice(0, 200);
        this.log.warn(`Mode LLM gagal pada chat: ${err}`);
        if (attachment) throw new ServiceUnavailableException('Gambar belum berhasil dianalisis. Coba kirim ulang.');
        const hasUnit = /\b(?:pump|pompa|unit)[\s-]*0*\d+\b/i.test(message) || (caseId && (await this.cases.get(caseId))?.pump_id);
        if (!hasUnit) return { reply: await this.answerFromManual(message) ?? 'Jawaban LLM belum tersedia. Coba lagi nanti; tidak ada tindakan dijalankan.', case: null, llm_error: err };
        return { ...(await this.chatPolicy(message, caseId)), llm_error: err };
      }
    }
    return this.chatPolicy(message, caseId);
  }

  /** Kutipan manual apa adanya, tanpa LLM. Null bila tidak ada bukti yang cukup relevan. */
  private async answerFromManual(question: string): Promise<string | null> {
    const quote = (hits: Hit[]) => hits.map((hit, i) => `${i + 1}. ${hit.text}\nSumber: ${hit.citation}`).join('\n\n');
    const product = await this.tools.productManual(question);
    if (product) {
      // Satu manual produk hanya berisi beberapa bagian, jadi kecocokan yang lebih lemah masih berguna.
      const relevant = product.results.filter((hit) => hit.score >= 0.05);
      return `${product.notice}\n\n${relevant.length ? quote(relevant) : `Bagian yang cocok dengan pertanyaan ini belum ditemukan. Manual tersebut memuat:\n${product.sections.map((heading) => `- ${heading}`).join('\n')}`}`;
    }
    // Kata tanya muncul di banyak bagian manual, jadi dibuang agar tidak mengalahkan isi pertanyaan.
    const topic = question.toLowerCase().replace(FILLER, ' ').replace(/([a-z]{5,})nya\b/g, '$1')
      .replace(/[a-z]+/g, (word) => SPOKEN.get(word) ?? word).trim() || question;
    const { results: hits = [] } = await this.tools.search_manual({ query: topic });
    if (!hits.length || hits[0].score < MIN_EVIDENCE_SCORE) return null;
    return `Bagian manual yang paling cocok:\n\n${quote(hits)}\n\nUntuk pekerjaan pada peralatan bertekanan, ikuti manual pabrikan dan teknisi berkualifikasi.`;
  }

  private async fleetStatus(): Promise<string> {
    const pumps = await this.db.q('SELECT id FROM pumps ORDER BY id');
    await this.ensureStatuses(pumps);
    const summary = pumps.map((p: any) => `${p.id} ${this.status.map[p.id]?.state ?? 'tidak ada data'}`);
    return summary.length ? 'Status unit: ' + summary.join('; ') : 'Belum ada unit terdaftar.';
  }

  private async chatPolicy(message: string, caseId?: string | null): Promise<any> {
    const msg = (message || '').trim();
    if (!msg) return { reply: 'Tulis pertanyaan atau keluhan, misalnya: "Unit 3 oli cepat panas dan tekanan sulit naik".', case: null };
    const low = msg.toLowerCase();
    if (['stok', 'stock', 'persediaan'].some((w) => low.includes(w))) {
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
        const reasons = c.trace.filter((item: { kind: string; title: string; detail: string }) => item.kind === 'reasoning' && item.title !== 'Pemicu analisis').slice(-3).map((item: { detail: string }) => item.detail);
        return { reply: `${c.summary || 'Keputusan mengikuti bukti pada kasus ini.'}\n\nDasar keputusan:\n${reasons.length ? reasons.join('\n') : 'Bukti terperinci belum tersedia; buka jejak kasus untuk memeriksa diagnosis dan rencana.'}`, case: c };
      }
      if (c && c.status === 'menunggu_klarifikasi' && !asksForInformation(msg)) {
        const r = await this.continueCase(caseId, msg);
        if (r?.error) return { reply: `Klarifikasi tidak dapat diproses: ${r.error}`, case: await this.cases.get(caseId) };
        return { reply: r.summary || 'Jawaban diterima.', case: r };
      }
    }
    const m = low.match(/\b(?:pompa|pump|unit)[\s-]*0*(\d+)\b/);
    if (m) {
      const pid = `Pump-${m[1].padStart(2, '0')}`;
      if (!(await this.tools.getPump(pid))) return { reply: `${pid} tidak terdaftar.`, case: null };
      const complaint = complaintFrom(msg);
      if (!complaint && /\b(?:status|kondisi(?:nya)?)\b/.test(low)) {
        await this.ensureStatuses([{ id: pid }]);
        const st = this.status.map[pid];
        const detail = st?.stale_reason ?? st?.error ?? (st?.suspect?.length ? `sensor ${st.suspect.join(', ')} mencurigakan` : st?.label ? `${FAULT_LABEL[st.label] ?? st.label}, keyakinan ${pct(st.confidence ?? 0)}` : '');
        return { reply: `Status ${pid}: ${st?.state ?? 'tidak ada data'}${detail ? ` (${detail})` : ''}. Tulis "analisis unit ${Number(m[1])}" untuk menjalankan diagnosis.`, case: null };
      }
      const r = await this.diagnose(pid, complaint);
      return { reply: r.summary || 'Analisis selesai.', case: r };
    }
    if (['prioritas', 'triage', 'semua unit', 'semua pompa'].some((w) => low.includes(w)) || /\burutan (?:unit|pompa|perbaikan|penanganan)\b/.test(low)) {
      const t = await this.triage();
      const unknown = t.unavailable.length ? `\nKondisi belum diketahui (data sensor atau ML tidak tersedia): ${t.unavailable.join(', ')}.` : '';
      if (!t.ranking.length) return { reply: unknown ? `Tidak ada gangguan pada unit yang datanya tersedia.${unknown}` : 'Semua unit dalam kondisi normal.', case: null };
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
