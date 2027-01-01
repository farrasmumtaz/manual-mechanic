import { Injectable, Logger, Optional } from '@nestjs/common';
import { CONFIG } from '../config';
import { assessRisk, COMP_KEYS, DISPLAY_SENSORS, FAULT_LABEL, FAULT_PART, FAULT_QUERY, planAdvice, supportingHits, type MaintenancePlan, asObj, now, readingTimeValid, staleReading } from '../domain';
import { DbService } from '../db/db.service';
import { demoScope, demoSessionId, EXAMPLE_TECHNICIANS, isExampleTechnician, technicianName } from '../demo-scope';
import { weighHypotheses } from '../agent/observation';
import { analyzeEvidence, type EvidenceSummary } from '../agent/evidence.analyzer';
import { highestRisk, isDangerInspection, isHeldRepair, isInspectionTitle, DANGER_HOLD, dangerPumps, DANGER_SQL, UNKNOWN_UNIT_ORDER, type Assessment, type WorkScope } from '../agent/assessment';
import { trustedHistorySql } from '../agent/history-trust';
import { randomUUID } from 'node:crypto';
import type { MachineView } from '../agent/answer-contract';
import { clarifyingQuestion, multipleFaults, nextStep, rank } from '../agent/decision.policy';
import { ManualsService } from '../manuals/manuals.service';
import { explainAssessment, predictionProvenance } from '../ml/explanation';
import { Analysis, MlService } from '../ml/ml.service';
import { ProcurementService } from '../procurement/procurement.service';
import { eligibleCompatibility } from '../procurement/component-compatibility';
import { RagService, type Hit } from '../rag/rag.service';
import { SimService } from '../sim/sim.service';
import { assignmentRequirements, technicianReason, unassignedReason } from './technician-assignment';

const S = { type: 'STRING' }, I = { type: 'INTEGER' }, B = { type: 'BOOLEAN' }, N = { type: 'NUMBER' };
interface ProductManual { title: string; notice: string; sections: string[]; results: Hit[] }
/** Batas tulis terakhir. Keyakinan model, argumen tool, atau ucapan LLM tidak pernah menggantikan keputusan supervisor yang tersimpan. */
const needsApproval = () => ({ error: 'Tindakan ini membutuhkan persetujuan supervisor.', requires_approval: true as const });
const obj = (properties: any, required: string[]) => ({ type: 'OBJECT', properties, required });

export const TOOL_SPECS: [string, string, any][] = [
  ['get_sensor_data', 'Ambil data sensor terbaru sebuah unit hidrolik (tekanan PS1, daya motor EPS1, debit FS1, suhu TS1, getaran VS1, CE, CP, SE).', obj({ pump_id: S, window: I }, ['pump_id'])],
  ['check_sensor_validity', 'Cek apakah sensor mengirim data valid (bukan nol, hilang, macet, atau di luar batas fisik).', obj({ pump_id: S }, ['pump_id'])],
  ['detect_anomaly', 'Jalankan model deteksi anomali (Isolation Forest) pada data terbaru unit.', obj({ pump_id: S }, ['pump_id'])],
  ['classify_fault', 'Klasifikasi gangguan (normal/pump/valve/cooler/accumulator) dengan probabilitas, dari model Random Forest per komponen.', obj({ pump_id: S }, ['pump_id'])],
  ['list_asset_components', 'Lihat ID instance, posisi, peran, dan identitas part pada satu HPU.', obj({ pump_id: S }, ['pump_id'])],
  ['search_manual', 'Cari manual yang berlaku; pilot ilmiah terkonfigurasi dapat mengembalikan scientific_results terpisah sebagai latar umum, bukan applicability aset.', obj({ query: S, scientific_query: S, pump_id: S, component_id: S }, ['query'])],
  ['search_history', 'Cari riwayat perbaikan terverifikasi; sertakan ID instance untuk riwayat khusus komponen. query mencari pengalaman serupa dari semua unit.', obj({ pump_id: S, component_id: S, fault: S, query: S }, [])],
  ['check_inventory', 'Cek stok part. Sertakan ID instance untuk mengecek kecocokan part pada unit.', obj({ part_name: S, component_id: S, required_qty: I }, ['part_name'])],
  ['check_procurement_readiness', 'Periksa kesiapan pengadaan read-only (identitas komponen, verifikasi teknis, kompatibilitas part, stok, penawaran supplier, dan konflik bukti).', obj({ pump_id: S, component_id: S, case_id: S, spare_part_id: S, required_qty: I }, ['pump_id'])],
  ['search_supplier_catalog', 'Cari penawaran katalog supplier untuk instance dan sparepart yang cocok.', obj({ component_id: S, spare_part_id: S, required_qty: I }, ['spare_part_id', 'component_id'])],
  ['compare_procurement_options', 'Bandingkan opsi pengadaan untuk instance yang ditentukan.', obj({ component_id: S, spare_part_id: S, required_qty: I, downtime_cost_per_hour_idr: N, operating_hours_per_day: I }, ['spare_part_id', 'component_id', 'required_qty'])],
  ['draft_purchase_order', 'Buat draf PO (status DRAFT) setelah kebutuhan sparepart terverifikasi teknisi dan penawaran masih berlaku.', obj({ pump_id: S, component_id: S, verification_id: S, offer_id: S, qty: I, recommendation_reason: S, case_id: S }, ['pump_id', 'component_id', 'verification_id', 'offer_id', 'qty', 'recommendation_reason'])],
  ['dispatch_supplier_po', 'Kirim PO ke tujuan demo HANYA setelah PO memiliki approval backend yang valid.', obj({ purchase_order_id: S, idempotency_key: S }, ['purchase_order_id'])],
  ['create_purchase_request', 'Buat permintaan pembelian part untuk work order yang memiliki instance dengan kompatibilitas aktif.', obj({ part_name: S, qty: I, reason: S, work_order_id: S }, ['part_name', 'qty', 'reason', 'work_order_id'])],
  ['create_work_order', "Buat work order. Selalu ditolak sampai supervisor menyetujui kasusnya.", obj({ pump_id: S, component_id: S, title: S, description: S, priority: S, part: S, risk: S }, ['pump_id', 'title', 'description', 'priority', 'risk'])],
  ['schedule_technician', 'Jadwalkan teknisi untuk work order. skill: mekanik atau listrik.', obj({ work_order_id: S, skill: S, senior: B }, ['work_order_id', 'skill'])],
  ['send_notification', 'Kirim notifikasi ke teknisi atau supervisor.', obj({ recipient: S, message: S }, ['recipient', 'message'])],
  ['escalate_to_senior', 'Eskalasi kasus ke teknisi senior dengan ringkasan.', obj({ pump_id: S, summary: S }, ['pump_id', 'summary'])],
];

/**
 * Semua tool yang dipanggil agent. Validasi input dan guardrail keselamatan ada di sini,
 * sehingga tetap berlaku walaupun keputusan datang dari LLM.
 */
@Injectable()
export class ToolsService {
  private readonly log = new Logger('Tools');
  private cache = new Map<string, { version: string | number; a: Analysis }>();
  private zeroable?: Map<string, number>;

  constructor(
    private db: DbService,
    private ml: MlService,
    private sim: SimService,
    private rag: RagService,
    @Optional() private procurement?: ProcurementService,
    @Optional() private manuals?: ManualsService,
  ) {}
  async refreshKnowledge() { await this.rag.build(); }

  get names(): Record<string, string> {
    const o: Record<string, string> = {};
    for (const [k, v] of Object.entries(this.sim.profiles.components)) o[k] = v.name;
    return o;
  }

  async getPump(id: string) { return this.db.one('SELECT * FROM pumps WHERE id=$1', [id]); }

  // ---------------------------------------------------------- sensor & ML
  async get_sensor_data(a: { pump_id: string; window?: number }) {
    if (!(await this.getPump(a.pump_id))) return { error: `unit tidak ditemukan: ${a.pump_id}` };
    const rawWindow = Math.trunc(Number(a.window ?? CONFIG.WINDOW));
    const n = Math.max(1, Math.min(Number.isFinite(rawWindow) && rawWindow > 0 ? rawWindow : CONFIG.WINDOW, 300));
    const read = await this.sim.recent(a.pump_id, Math.max(n, 5)), rows = read.slice(-n);
    if (!rows.length) return { error: 'belum ada data sensor' };
    const last = rows[rows.length - 1];
    const stale = staleReading(last.ts), suspect_sensors = this.suspects(read.slice(-5));
    return { pump_id: a.pump_id, n: rows.length, ...(suspect_sensors.length ? { suspect_sensors } : {}), ...(stale ? { stale: true, time_valid: readingTimeValid(last.ts), warning: stale } : {}), latest: this.sim.display(last.features), nominal: this.sim.nominalDisplay(), rows };
  }

  /**
   * Sensor yang di data nyata pernah tepat 0 (PS4 saat pendingin rusak) bukan bukti sensor mati.
   * Nilainya efisiensi pendingin (CE) tertinggi saat nol itu wajar; di atasnya, nol berarti sensor mati.
   */
  private zeroableSensors(): Map<string, number> {
    if (!this.zeroable) {
      const p = this.sim.profiles;
      const rows: number[][] = [...p.healthy];
      for (const comp of Object.values(p.banks)) for (const lv of Object.values(comp)) rows.push(...lv);
      const ce = p.features.indexOf('CE_mean');
      this.zeroable = new Map();
      p.features.forEach((n, j) => {
        const zero = n.endsWith('_mean') ? rows.filter((r) => r[j] === 0) : [];
        if (zero.length) this.zeroable!.set(n.replace('_mean', ''), Math.max(...zero.map((r) => r[ce])));
      });
    }
    return this.zeroable;
  }

  async check_sensor_validity(a: { pump_id: string }) {
    const rows = await this.sim.recent(a.pump_id, 5), last = rows.at(-1);
    const suspect_sensors = this.suspects(rows), stale = last && staleReading(last.ts);
    // Data lama atau kosong tidak membuktikan sensornya berfungsi sekarang.
    return { valid: suspect_sensors.length === 0, suspect_sensors, ...(!last ? { no_data: true } : stale ? { stale: true, warning: stale } : {}) };
  }

  private suspects(rows: { features: Record<string, number> }[]): string[] {
    const bad: string[] = [];
    if (rows.length) {
      const zeroable = this.zeroableSensors();
      const last = rows[rows.length - 1].features;
      for (const s of this.sim.profiles.features.filter((f) => f.endsWith('_mean')).map((f) => f.replace('_mean', ''))) {
        const vals = rows.map((r) => r.features[`${s}_mean`]);
        const missing = vals.some((v) => v == null || !Number.isFinite(v));
        const zeroAllowed = zeroable.has(s) && last.CE_mean <= zeroable.get(s)!;
        const allZero = !zeroAllowed && vals.every((v) => v === 0);
        // Sensor hidup selalu beriak: nilai sama persis tanpa simpangan pada 5 siklus berarti macet.
        const stuck = rows.length >= 5 && vals[0] !== 0 && vals.every((v) => v === vals[0]) && rows.every((r) => r.features[`${s}_std`] === 0);
        const { min = -Infinity, max = Infinity } = this.sim.profiles.sensors[s] ?? {};
        const latest = last[`${s}_mean`];
        if (missing || allZero || stuck || latest < min || latest > max) bad.push(s);
      }
    }
    return bad;
  }

  /** Keadaan mesin menurut server sendiri. Dipakai setiap jawaban AI, apa pun bukti yang dipilihnya. */
  async machineView(pump_id: string): Promise<MachineView> {
    const latest = await this.latestSnapshot(pump_id);
    if (!latest) return { pump_id, no_data: true };
    const stale = staleReading(latest.ts);
    if (stale) return { pump_id, stale };
    const { suspect_sensors } = await this.check_sensor_validity({ pump_id });
    if (suspect_sensors.length) return { pump_id, suspect_sensors };
    const found = await this.analyze(pump_id);
    if ('error' in found) return { pump_id };
    const faults = [...new Set([...(found.label === 'normal' ? [] : [found.label]), ...multipleFaults(found.components ?? {})])];
    return { pump_id, model: { faults, score: found.probs[found.label] ?? found.confidence, abnormal: faults.length > 0 || found.flags.length > 0 || found.is_anomaly, out_of_range: !!found.out_of_range?.length } };
  }

  private snapshotId(pumpId: string, reading: { id?: string; ts: number }) { return `${pumpId}:${reading.id ?? reading.ts}`; }
  /** Identitas pembacaan terbaru, untuk memastikan yang dinilai masih yang terbaru. */
  async latestSnapshot(pumpId: string) {
    const [reading] = await this.sim.recent(pumpId, 1);
    return reading ? { snapshot_id: this.snapshotId(pumpId, reading), ts: Number(reading.ts), features: reading.features } : null;
  }

  /** Bahaya berlaku per mesin, bukan per kasus, dan tetap aktif walau tiket atau notifikasinya gagal dibuat. */
  async dangerCases(pumpId: string, scope: string | null = demoSessionId()): Promise<string[]> {
    const rows = await this.db.q<{ id: string }>(`SELECT id FROM cases WHERE pump_id=$1 AND demo_session_id IS NOT DISTINCT FROM $2::text AND ${DANGER_SQL} ORDER BY created_at`, [pumpId, scope]);
    return rows.map((row) => row.id);
  }
  private async dangerHolds(order: { title: string | null; status: string | null; pump_id: string | null; demo_session_id: string | null }) {
    return !!order.pump_id && isHeldRepair(order, (await this.dangerCases(order.pump_id, order.demo_session_id)).length > 0);
  }
  /** Mesin yang bahayanya aktif pada lingkup permintaan ini. */
  async dangerUnits(): Promise<string[]> { return [...(await dangerPumps(this.db, demoSessionId())).keys()]; }
  async activeDanger(pumpId: string) { return (await this.dangerCases(pumpId)).length > 0; }

  /** Analisis ML untuk satu unit, di-cache per pembacaan terbaru. */
  async analyze(pump_id: string): Promise<Analysis | { error: string; stale?: boolean }> {
    if (!(await this.getPump(pump_id))) return { error: `unit tidak ditemukan: ${pump_id}` };
    const rows = await this.sim.recent(pump_id, 1);
    if (!rows.length) return { error: 'belum ada data sensor' };
    const stale = staleReading(rows[0].ts);
    if (stale) return { error: stale, stale: true };
    const version = rows[0].id ?? rows[0].ts;
    const key = `${pump_id}:${demoScope()?.scenario ?? ''}`;
    const hit = this.cache.get(key);
    if (hit && hit.version === version) return hit.a;
    const feats = rows[0].features;
    try {
      const raw = await this.ml.predict(feats);
      const analysis = this.ml.toAnalysis(raw, this.names);
      const a: Analysis = { ...analysis, provenance: predictionProvenance(raw, analysis.components, feats), reading: { snapshot_id: this.snapshotId(pump_id, rows[0]), ts: rows[0].ts, features: feats }, inferred_at: now() };
      this.cache.set(key, { version, a });
      return a;
    } catch (e: any) {
      // Rincian teknis hanya untuk log; kalimat ini dibaca teknisi.
      this.log.warn(`Prediksi ML ${pump_id} gagal: ${e?.message ?? e}`);
      return { error: 'layanan prediksi kerusakan sedang tidak merespons' };
    }
  }

  async detect_anomaly(a: { pump_id: string }) {
    const r: any = await this.analyze(a.pump_id);
    if (r.error) return r;
    return { pump_id: a.pump_id, is_anomaly: r.is_anomaly, anomaly_score: r.anomaly_score, threshold: r.threshold, out_of_range: r.out_of_range ?? [] };
  }

  async classify_fault(a: { pump_id: string }) {
    const r: any = await this.analyze(a.pump_id);
    if (r.error) return r;
    const comps: any = {};
    const instances = await this.db.client.assetComponent.findMany({
      where: { pump_id: a.pump_id, ml_target: { not: null } },
      select: { id: true, ml_target: true, component_role: true },
    });
    for (const k of COMP_KEYS) {
      const c = r.components?.[k];
      const instance = instances.find((item) => item.ml_target === k);
      if (c) comps[k] = {
        level: c.level, severity: c.severity, confidence: c.confidence, p_degraded: c.p_degraded,
        component_id: instance?.id ?? null, component_role: instance?.component_role ?? null,
      };
    }
    return { pump_id: a.pump_id, label: r.label, confidence: r.confidence, probs: r.probs, components: comps, multiple_faults: multipleFaults(r.components ?? {}), out_of_range: r.out_of_range ?? [] };
  }

  /**
   * Satu-satunya penilaian kondisi terbaru: dipakai diagnosis, klarifikasi, dan persetujuan, dengan atau tanpa Gemini.
   * `risk` adalah risiko tertinggi yang pernah tercatat pada kasus, jadi risiko untuk keputusan tidak pernah turun.
   */
  async maintenancePlan(pumpId: string, { complaint = '', clarified = false, risk: knownRisk, caseId, kind = clarified ? 'clarification' : 'diagnosis', analysis: given }: {
    complaint?: string; clarified?: boolean; risk?: string | null; caseId?: string; kind?: Assessment['kind']; analysis?: Analysis;
  } = {}) {
    const latest = given?.reading ? null : await this.latestSnapshot(pumpId);
    const entry = (status: Assessment['status'], more: Partial<Assessment> = {}): Assessment => ({
      id: randomUUID(), version: 0, kind, status, snapshot_id: latest?.snapshot_id ?? null, features: latest?.features ?? null, reading_ts: latest?.ts ?? null, inferred_at: null, assessed_at: now(),
      model_version: null, suspect_sensors: [], ml_label: null, fault: null, confidence: null, weight: null, current_risk: null, highest_observed_risk: highestRisk(knownRisk),
      multiple_faults: [], out_of_range: [], plan: null, scope: null, evidence: null, normal_basis: null, changes: [], note: null, ...more,
    });
    const validity = given ? { valid: true, suspect_sensors: [] } : await this.check_sensor_validity({ pump_id: pumpId });
    if (!validity.valid) {
      const suspect_sensors = validity.suspect_sensors as string[];
      const evidence = analyzeEvidence({ pumpId, sensorValid: false, suspectSensors: suspect_sensors, technicianText: complaint });
      return { error: 'Sensor perlu diperiksa sebelum merencanakan perbaikan.', suspect_sensors, evidence, assessment: entry('sensor_invalid', { suspect_sensors, evidence }) };
    }
    const analysis = given ?? await this.analyze(pumpId);
    if ('error' in analysis) return { ...analysis, suspect_sensors: undefined, evidence: undefined, assessment: entry(analysis.stale ? 'stale' : 'unavailable', { note: analysis.error }) };
    const { probs } = weighHypotheses(analysis, complaint);
    const [fault, weight] = rank(probs)[0] as [MaintenancePlan['fault'], number];
    const currentRisk = assessRisk(fault, analysis.components, analysis.flags);
    const risk = highestRisk(knownRisk, currentRisk)!;
    const component = fault === 'normal' ? null : await this.componentForDiagnosis(pumpId, fault, caseId);
    const manual = fault === 'normal' ? { results: [] } : await this.search_manual({ query: FAULT_QUERY[fault], pump_id: pumpId, component_id: component?.id, k: 5 });
    const hits = supportingHits(manual.results, fault).slice(0, 3);
    const history = fault === 'normal' ? { cases: [] } : await this.search_history({ pump_id: pumpId, component_id: component?.id, fault, days: 90 });
    const verification = component && caseId ? await this.db.client.technicalVerification.findFirst({
      where: { case_id: caseId, component_id: component.id, status: 'confirmed_part', demo_session_id: demoSessionId() }, select: { id: true },
    }) : null;
    const multi = multipleFaults(analysis.components);
    const evidence: EvidenceSummary = analyzeEvidence({
      pumpId, sensorValid: true, ml: { label: analysis.label, confidence: analysis.confidence, is_anomaly: analysis.is_anomaly, out_of_range: analysis.out_of_range, probs },
      component, manualHits: hits, historyCases: history.cases, hasTechnicalVerification: !!verification, technicianText: complaint, clarified, risk, multipleFaults: multi,
    });
    const decision = { probs, risk, complaint, clarified, isAnomaly: analysis.is_anomaly, multi, evidence, danger: await this.activeDanger(pumpId) };
    const next = nextStep(decision);
    const confidence = analysis.probs[fault] ?? 0;
    const citation = hits[0]?.citation ?? 'belum ada sitasi';
    const citation_section = hits[0]?.heading;
    const advice = planAdvice(hits);
    const plan: MaintenancePlan | null = fault === 'normal' || next === 'escalate' ? null : { fault, confidence, risk, citation, citation_section, advice };
    let scope: WorkScope | null = null;
    if (fault !== 'normal') {
      const stock = component && FAULT_PART[fault] ? await this.check_inventory({ part_name: FAULT_PART[fault], component_id: component.id, case_id: caseId }) : null;
      const part = stock?.found && 'compatible' in stock && stock.compatible ? stock : null;
      scope = { component_id: component?.id ?? null, part_id: part?.part_id ?? null, needs_purchase: !!part && !part.available, action: `${citation}\n${advice}` };
    }
    const simulated = fault === 'normal' && (CONFIG.SIM_ENABLED || !!demoSessionId() || !!(await this.db.client.pump.findUnique({ where: { id: pumpId }, select: { is_demo: true } }))?.is_demo);
    const reading = analysis.reading ?? latest;
    const assessment = entry('complete', {
      snapshot_id: reading?.snapshot_id ?? null, features: reading?.features ?? null, reading_ts: reading?.ts ?? null, inferred_at: analysis.inferred_at ?? null, model_version: analysis.model_version ?? null, provenance: analysis.provenance ?? null,
      ml_label: analysis.label, fault, confidence, weight, current_risk: currentRisk, highest_observed_risk: risk, multiple_faults: multi, out_of_range: analysis.out_of_range ?? [],
      plan, scope, evidence, normal_basis: fault !== 'normal' ? null : simulated ? 'simulation' : 'sensor',
    });
    return { analysis, plan, fault, confidence, citation, citation_section, advice, decision, next, question: next === 'clarify' ? clarifyingQuestion(decision) : null, assessment };
  }

  /** SHAP dari pembacaan dan model penilaian itu sendiri. Bukan tool: AI hanya menerima hasilnya sebagai pilihan. */
  explainAssessment(entry: Assessment) {
    return explainAssessment(entry, async (features, components) => (await this.ml.explain(features, components)).local_shap_attribution);
  }

  // ---------------------------------------------------------- RAG
  async list_asset_components(a: { pump_id: string }) {
    const components = await this.db.client.assetComponent.findMany({
      where: { pump_id: a.pump_id },
      select: {
        id: true, position_code: true, name: true, component_key: true, component_role: true,
        manufacturer: true, model: true, series: true, installed_part_number: true,
        identity_status: true, identity_source: true, ml_target: true,
      },
    });
    return { pump_id: a.pump_id, components };
  }

  async componentForDiagnosis(pumpId: string, fault: string, caseId?: string) {
    const kase = caseId && await this.db.client.maintenanceCase.findUnique({ where: { id: caseId } });
    return this.db.client.assetComponent.findFirst({
      where: { pump_id: pumpId, ml_target: fault, ...(kase && kase.component_id ? { id: kase.component_id } : {}) },
    });
  }

  async search_manual(a: { query: string; scientific_query?: string; k?: number; pump_id?: string; component_id?: string }): Promise<{
    error?: string; query?: string; component_id?: string | null; results?: Hit[];
    scientific_results?: Hit[]; scientific_abstained?: boolean;
  }> {
    if (!a.query?.trim()) return { error: 'query kosong' };
    const component = a.component_id && a.pump_id ? await this.db.client.assetComponent.findFirst({
      where: { id: a.component_id, pump_id: a.pump_id },
    }) : null;
    if (a.component_id && !component) return { error: 'Instance komponen tidak ditemukan pada unit.' };
    const results = await this.rag.search(a.query, a.k ?? 3, 'manual', component ?? undefined);
    const research = this.rag.getScientificPilotReport?.()
      ? await this.rag.retrieveEvidence((a.scientific_query ?? a.query).slice(0, 300), { purpose: 'research', k: 2 }) : null;
    return { query: a.query, component_id: component?.id ?? null, results,
      ...(research ? { scientific_results: research.hits, scientific_abstained: research.abstained } : {}) };
  }

  /**
   * Referensi baca-saja dari manual pabrikan yang produk atau mereknya disebut pengguna (contoh: HAB, PGH, Rexroth).
   * Sengaja bukan tool dan terpisah dari search_manual: hasilnya tidak pernah menjadi dasar diagnosis atau work order.
   */
  async productManual(mention: string, query = mention, k = 3): Promise<ProductManual | null> {
    const [own, builtIn] = [await this.manuals?.mentioned(mention, query, k) ?? [], await this.builtInManual(mention, query, k)];
    if (!own.length) return builtIn;
    const title = [...new Set(own.map((hit) => hit.source))].join('; ') + (builtIn ? `; ${builtIn.title}` : '');
    return { title, notice: `Khusus ${title}. Belum tentu cocok dengan unit Anda: cocokkan tipe pada pelat unit dan ikuti manual resmi pabrikan.`, sections: builtIn?.sections ?? [], results: [...own, ...builtIn?.results ?? []].slice(0, k) };
  }

  /** Manual unggahan yang dikaitkan dengan mesin ini. Hanya untuk dirujuk di chat, tidak pernah menjadi bukti diagnosis. */
  async unitManuals(pumpId: string, query: string, k = 3): Promise<Hit[]> {
    return await this.manuals?.forPump(pumpId, query, k) ?? [];
  }

  private async builtInManual(mention: string, query: string, k: number): Promise<ProductManual | null> {
    const named = (word: string) => new RegExp(`\\b${word}(?![a-z])`, 'i').test(mention);
    const documents = (await this.rag.listKnowledgeDocuments()).filter((doc) => doc.scope === 'specific').map((doc) => ({
      ...doc, codes: [/\b([A-Z]{3,})(?:\.*-| )\d+X\b/.exec(doc.title)?.[1] ?? '', ...doc.product_names].filter(Boolean), brand: (doc.manufacturer ?? '').split(/\s+/).filter((word) => word.length > 3),
    }));
    const byCode = documents.filter((doc) => doc.codes.some(named));
    const matches = byCode.length ? byCode : documents.filter((doc) => doc.brand.some(named));
    if (!matches.length) return null;
    // Nama produk ada di semua bagian manualnya, jadi dibuang agar skor mencerminkan isi pertanyaan.
    const content = query.replace(new RegExp(`\\b(?:${matches.flatMap((doc) => [...doc.codes, ...doc.brand]).join('|')})(?![a-z])`, 'gi'), ' ');
    const ranked = (await Promise.all(matches.map((doc) => this.rag.exploreKnowledge(content, { document_number: doc.document_number ?? undefined, scope: 'specific', source_kind: 'manual', k }))))
      .flatMap((found) => found.hits).sort((a, b) => b.score - a.score);
    // Bagian yang tidak cocok kata ikut di belakang (skor 0): istilah manual bisa berbeda, misalnya "shaft sealing ring" untuk seal poros.
    const found = new Set(ranked.map((hit) => hit.citation));
    const rest = (await Promise.all(matches.map((doc) => this.rag.readManual(doc.file)))).flat().filter((hit) => !found.has(hit.citation));
    const results = [...ranked, ...rest].slice(0, k);
    // Satu merek bisa punya banyak manual, jadi label hanya menyebut manual yang benar-benar cocok dengan pertanyaan.
    const cited = new Set(results.filter((hit) => hit.score >= 0.05).map((hit) => hit.source));
    const title = matches.map((doc) => doc.title).filter((name) => !cited.size || cited.has(name)).join('; ');
    return {
      title, results, sections: matches.flatMap((doc) => doc.sections.map((section) => section.heading)),
      notice: `Khusus ${title}. Belum tentu cocok dengan unit Anda: cocokkan tipe pada pelat unit dan ikuti manual resmi pabrikan.`,
    };
  }

  /** Acuan manual untuk komponen simulasi, khusus tampilan. Bukan tool dan tidak pernah masuk bukti kasus. */
  async simulationReference(pumpId: string, componentId: string | null, fault: string | null) {
    const component = await this.db.client.assetComponent.findFirst({
      where: { pump_id: pumpId, ...(componentId ? { id: componentId } : { ml_target: fault ?? '' }) },
    });
    return component && this.rag.simulationReference(FAULT_QUERY[component.component_key] ?? component.name, component);
  }

  /** cases: riwayat unit/gangguan dari database. similar: pengalaman terverifikasi dari semua unit lewat indeks RAG. */
  async search_history(a: { pump_id?: string; component_id?: string; fault?: string; days?: number; query?: string }) {
    const demo = demoSessionId();
    const params: any[] = [now() - (a.days ?? 365) * 86400, demo];
    let sql = `SELECT h.* FROM case_history h WHERE h.ts >= $1 AND ${trustedHistorySql('h')} AND h.demo_session_id IS NOT DISTINCT FROM $2::text`;
    if (a.pump_id) { params.push(a.pump_id); sql += ` AND pump_id=$${params.length}`; }
    if (a.fault) { params.push(a.fault); sql += ` AND fault=$${params.length}`; }
    if (a.component_id) { params.push(a.component_id); sql += ` AND component_id=$${params.length}`; }
    const query = a.query?.trim() || FAULT_QUERY[a.fault ?? ''];
    return { pump_id: a.pump_id, component_id: a.component_id, fault: a.fault, cases: await this.db.q(sql + ' ORDER BY ts DESC', params), similar: query && !demo ? await this.rag.search(query, 3, 'history') : [] };
  }

  // ---------------------------------------------------------- inventory & procurement
  private escapeLike(value: string): string { return value.toLowerCase().replace(/[\\%_]/g, '\\$&'); }

  private async compatiblePart(componentId: string, partId: string, caseId?: string | null) {
    const component = await this.db.client.assetComponent.findUnique({ where: { id: componentId }, include: { pump: true } });
    if (!component) return null;
    const compatibility = await this.db.client.componentPartCompatibility.findFirst({
      where: { ...eligibleCompatibility(component), spare_part_id: partId },
      include: { sparePart: true },
    });
    if (!compatibility?.sparePart.part_number || compatibility.part_number !== compatibility.sparePart.part_number) return null;
    if (caseId !== undefined && !component.pump.is_demo) {
      if (!caseId) return null;
      const verification = await this.db.client.technicalVerification.findFirst({
        where: { case_id: caseId, component_id: componentId, demo_session_id: demoSessionId() },
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      });
      if (verification?.status !== 'confirmed_part' || verification.confirmed_spare_part_id !== partId
        || verification.confirmed_part_number !== compatibility.part_number) return null;
    }
    return compatibility;
  }

  async check_inventory(a: { part_name: string; required_qty?: number; component_id?: string; case_id?: string }) {
    const query = a.part_name?.trim();
    if (!query) return { error: 'nama part kosong' };
    if (this.procurement) {
      const stock = await this.procurement.checkInventory(query, a.required_qty ?? 1, demoSessionId());
      const match = stock.found && stock.part_id && a.component_id ? await this.compatiblePart(a.component_id, stock.part_id, a.case_id) : null;
      return { ...stock, compatible: !!match, compatibility_status: match?.verification_status ?? 'unknown' };
    }
    const r = await this.db.one("SELECT * FROM inventory WHERE part_id=$1 OR LOWER(name) LIKE $2 ESCAPE '\\' ORDER BY CASE WHEN part_id=$1 THEN 0 WHEN LOWER(name)=LOWER($1) THEN 1 ELSE 2 END, part_id LIMIT 1", [query, `%${this.escapeLike(query)}%`]);
    if (!r) return { found: false, part_name: a.part_name };
    const stock = Number(r.stock);
    return {
      found: true, part_id: r.part_id, name: r.name, part_number: r.part_number ?? null, stock, physical_stock: stock,
      reserved_stock: 0, available_stock: stock, required_qty: a.required_qty ?? 1,
      on_order_qty: 0, available: stock > 0, sufficient: stock >= (a.required_qty ?? 1), location: r.location,
    };
  }

  async search_supplier_catalog(a: { spare_part_id: string; required_qty?: number; component_id?: string }) {
    if (!this.procurement) return { error: 'layanan procurement belum tersedia' };
    return this.procurement.searchSupplierCatalog(a.spare_part_id, a.required_qty ?? 1, false, a.component_id);
  }

  async compare_procurement_options(a: {
    spare_part_id: string; component_id?: string; required_qty: number; downtime_cost_per_hour_idr?: number; operating_hours_per_day?: number;
  }) {
    if (!this.procurement) return { error: 'layanan procurement belum tersedia' };
    return this.procurement.compareOptions({
      spare_part_id: a.spare_part_id,
      component_id: a.component_id,
      required_qty: a.required_qty ?? 1,
      downtime_cost_per_hour_idr: a.downtime_cost_per_hour_idr,
      operating_hours_per_day: a.operating_hours_per_day,
    });
  }

  private isStaleApproval(state: any): boolean {
    const approvedAt = state?.approved_evidence_assessed_at;
    const assessedAt = state?.evidence_summary?.assessed_at;
    return assessedAt != null && approvedAt !== assessedAt;
  }

  /** Hanya AgentService.approve yang menulis approved_by, di dalam transaksi dengan status ini. */
  private isApproved(kase: { status: string | null; state: unknown } | null | undefined): boolean {
    const state = asObj(kase?.state, {});
    return !!state.approved_by && kase?.status === 'menunggu_persetujuan' && !!state.plan && !this.isStaleApproval(state);
  }
  private async caseApproved(caseId?: string | null): Promise<boolean> {
    return !!caseId && this.isApproved(await this.db.client.maintenanceCase.findUnique({ where: { id: caseId } }));
  }

  /** Aturan yang sama dengan create_purchase_request: konflik bukti menahan permintaan pembelian walau perbaikannya disetujui. */
  purchaseRequestHeld(state: any): boolean { return this.hasUnresolvedConflict(state, false); }

  private hasUnresolvedConflict(state: any, approved: boolean): boolean {
    if (!state?.evidence_summary?.has_significant_conflict) return false;
    return !approved || this.isStaleApproval(state);
  }

  async check_procurement_readiness(a: {
    pump_id: string;
    component_id?: string;
    case_id?: string;
    spare_part_id?: string;
    required_qty?: number;
  }) {
    const requiredQty = Math.max(1, Math.trunc(Number(a.required_qty ?? 1) || 1));
    const checks: Array<{ key: string; label: string; ok: boolean; detail: string }> = [];
    const blockers: string[] = [];

    const kase = a.case_id && this.db.client?.maintenanceCase?.findUnique
      ? await this.db.client.maintenanceCase.findUnique({ where: { id: a.case_id } })
      : null;
    const caseState = asObj(kase?.state, {});
    const componentId = a.component_id ?? kase?.component_id ?? null;

    const component = componentId && this.db.client?.assetComponent?.findFirst
      ? await this.db.client.assetComponent.findFirst({
          where: { id: componentId, pump_id: a.pump_id },
          include: { pump: true },
        })
      : null;

    const identityOk = !!component && component.identity_status === 'verified';
    checks.push({
      key: 'component_identity',
      label: 'Identitas komponen terverifikasi',
      ok: identityOk,
      detail: !component
        ? 'Komponen target belum dipilih pada unit ini.'
        : identityOk
          ? `${component.name} terverifikasi.`
          : `Status identitas komponen masih ${component.identity_status}.`,
    });
    if (!identityOk) blockers.push('Identitas komponen belum terverifikasi.');

    const caseApproved = !!caseState.approved_by && !this.isStaleApproval(caseState);
    const conflictBlocked = this.hasUnresolvedConflict(caseState, caseApproved);
    checks.push({
      key: 'evidence_conflict',
      label: 'Tidak ada konflik bukti signifikan',
      ok: !conflictBlocked,
      detail: conflictBlocked
        ? 'Terdapat konflik bukti signifikan atau persetujuan lama sudah kedaluwarsa setelah pembaruan bukti.'
        : 'Tidak ada konflik bukti signifikan yang menahan pengadaan.',
    });
    if (conflictBlocked) blockers.push('Konflik bukti signifikan belum diselesaikan.');

    const verification = componentId && a.case_id && this.db.client?.technicalVerification?.findFirst
      ? await this.db.client.technicalVerification.findFirst({
          where: {
            case_id: a.case_id,
            component_id: componentId,
            ...(component?.pump?.is_demo && !demoSessionId() ? {} : { demo_session_id: demoSessionId() }),
          },
          orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        })
      : null;
    const verifiedPartId = verification?.status === 'confirmed_part' ? verification.confirmed_spare_part_id : null;
    const verificationOk = !!verifiedPartId;
    checks.push({
      key: 'technical_verification',
      label: 'Verifikasi teknis part tercatat',
      ok: verificationOk,
      detail: verificationOk
        ? `Part terkonfirmasi oleh teknisi (${verification?.confirmed_part_number ?? verifiedPartId}).`
        : 'Belum ada verifikasi teknis (confirmed_part) untuk komponen dan kasus ini.',
    });
    if (!verificationOk) blockers.push('Verifikasi teknis teknisi belum tersedia.');

    const targetPartId = a.spare_part_id ?? verifiedPartId ?? null;
    const compat = componentId && targetPartId
      ? await this.compatiblePart(componentId, targetPartId, a.case_id ?? null)
      : null;
    const compatOk = !!compat;
    checks.push({
      key: 'part_compatibility',
      label: 'Kompatibilitas part terverifikasi',
      ok: compatOk,
      detail: compatOk
        ? `Part ${compat?.part_number ?? targetPartId} kompatibel untuk komponen ini.`
        : 'Part belum terpetakan atau belum lolos verifikasi kompatibilitas.',
    });
    if (!compatOk) blockers.push('Kompatibilitas part belum terverifikasi.');

    const stock: any = targetPartId ? await this.check_inventory({ part_name: targetPartId, required_qty: requiredQty }) : null;
    const stockSufficient = !!(stock?.found && stock.sufficient);
    checks.push({
      key: 'inventory_stock',
      label: 'Ketersediaan stok internal',
      ok: stockSufficient,
      detail: !targetPartId
        ? 'Part target belum ditentukan.'
        : !stock?.found
          ? `Part ${targetPartId} belum tercatat di inventaris.`
          : stockSufficient
            ? `Stok mencukupi (${stock.available_stock ?? stock.stock} tersedia, butuh ${requiredQty}).`
            : `Stok tidak mencukupi (${stock.available_stock ?? stock.stock} tersedia, butuh ${requiredQty}).`,
    });

    let offersOk = false;
    if (!stockSufficient && targetPartId && this.procurement) {
      const cat: any = await this.procurement.searchSupplierCatalog(targetPartId, requiredQty, false, componentId ?? undefined);
      const offersCount = Array.isArray(cat?.offers) ? cat.offers.length : 0;
      offersOk = offersCount > 0;
      checks.push({
        key: 'supplier_offers',
        label: 'Penawaran supplier aktif',
        ok: offersOk,
        detail: offersOk
          ? `${offersCount} penawaran supplier aktif ditemukan.`
          : 'Belum ada penawaran supplier aktif yang memenuhi kebutuhan.',
      });
      if (!offersOk) blockers.push('Penawaran supplier aktif belum tersedia.');
    }

    const corePassed = identityOk && !conflictBlocked && verificationOk && compatOk;
    const status: 'ready_for_draft_po' | 'stock_sufficient' | 'blocked' = !corePassed
      ? 'blocked'
      : stockSufficient
        ? 'stock_sufficient'
        : offersOk
          ? 'ready_for_draft_po'
          : 'blocked';

    return {
      status,
      pump_id: a.pump_id,
      component_id: componentId,
      part_id: targetPartId,
      required_qty: requiredQty,
      checks,
      blockers,
    };
  }

  async draft_purchase_order(a: {
    pump_id: string; component_id: string; verification_id: string; offer_id: string;
    qty: number; recommendation_reason: string; case_id?: string;
  }) {
    if (!this.procurement) return { error: 'layanan procurement belum tersedia' };
    if (a.case_id && this.db.client?.maintenanceCase?.findUnique) {
      const kase = await this.db.client.maintenanceCase.findUnique({ where: { id: a.case_id } });
      const caseState = asObj(kase?.state, {});
      if (this.hasUnresolvedConflict(caseState, false)) {
        return { error: 'Pengadaan tertahan: konflik bukti signifikan pada kasus belum diselesaikan.', requires_approval: true };
      }
    }
    return this.procurement.draftPurchaseOrder(a, { username: 'agent', role: 'teknisi', demoSessionId: null });
  }

  async dispatch_supplier_po(a: { purchase_order_id: string; idempotency_key?: string }) {
    if (!this.procurement) return { error: 'layanan procurement belum tersedia' };
    // Agent/LLM cannot self-authorize PO dispatch without backend approval; service enforces APPROVED status & RBAC.
    return { error: 'Pengiriman PO memerlukan persetujuan supervisor melalui antarmuka approval backend.', requires_approval: true, purchase_order_id: a.purchase_order_id };
  }

  async create_purchase_request(a: { part_name: string; qty: number; reason: string; work_order_id?: string }) {
    const qty = Number(a.qty);
    if (!Number.isInteger(qty) || qty < 1 || qty > 50) return { error: 'qty harus bilangan bulat 1-50' };
    return this.db.transaction(async () => {
      if (!a.work_order_id) return { error: 'Permintaan pembelian memerlukan work order dengan instance komponen.' };
      const order = await this.db.one('SELECT component_id, case_id, part FROM work_orders WHERE id=$1 FOR UPDATE', [a.work_order_id]);
      if (!order) return { error: 'work order tidak ditemukan' };
      if (order.case_id && this.db.client?.maintenanceCase?.findUnique) {
        const kase = await this.db.client.maintenanceCase.findUnique({ where: { id: order.case_id } });
        const caseState = asObj(kase?.state, {});
        if (this.purchaseRequestHeld(caseState)) {
          return { error: 'Permintaan pembelian tertahan: konflik bukti signifikan pada kasus belum diselesaikan.', requires_approval: true };
        }
      }
      if (!await this.caseApproved(order.case_id)) return needsApproval();
      const inventory = await this.check_inventory({ part_name: a.part_name });
      if (!order.component_id || !inventory.found || !inventory.part_id
        || order.part !== inventory.part_id || !await this.compatiblePart(order.component_id, inventory.part_id, order.case_id ?? null)) {
        return { error: 'Pengadaan tertahan. Identifikasi dan verifikasi part untuk instance pada work order terlebih dahulu.' };
      }
      const duplicate = await this.db.client.purchaseRequest.findFirst({ where: { work_order_id: a.work_order_id, part_name: inventory.part_id, status: 'menunggu persetujuan' } });
      if (duplicate) return { id: duplicate.id, duplicate: true };
      const id = await this.db.nextId('PR', 'purchase_requests');
      await this.db.client.purchaseRequest.create({ data: { id, part_name: inventory.part_id, qty, reason: a.reason, work_order_id: a.work_order_id, status: 'menunggu persetujuan', created_at: now() } });
      return { id, part_name: inventory.part_id, qty, status: 'menunggu persetujuan' };
    });
  }

  async create_work_order(a: { pump_id: string; component_id?: string; title: string; description: string; priority: string; part?: string; case_id?: string; risk?: string; approved?: boolean }, inspection = false) {
    if (!['rendah', 'sedang', 'tinggi'].includes(a.priority)) return { error: 'priority harus rendah|sedang|tinggi' };
    if (!a.title || !a.description) return { error: 'title dan description wajib' };
    if (a.risk && !['rendah', 'sedang', 'tinggi'].includes(a.risk)) return { error: 'risk harus rendah|sedang|tinggi' };
    // Tool arguments cannot grant approval: verify the decision persisted by the supervisor endpoint.
    const approvedCase = a.case_id ? await this.db.client.maintenanceCase.findUnique({ where: { id: a.case_id } }) : null;
    const state = asObj(approvedCase?.state, {});
    if (a.case_id && (!approvedCase || approvedCase.pump_id !== a.pump_id || state.pump_id !== a.pump_id)) return { error: 'kasus tidak sesuai dengan unit tindakan' };
    const componentId = a.component_id ?? approvedCase?.component_id ?? null;
    const component = componentId ? await this.db.client.assetComponent.findFirst({ where: { id: componentId, pump_id: a.pump_id } }) : null;
    if (componentId && (!component || (approvedCase?.component_id && approvedCase.component_id !== componentId))) {
      return { error: 'Instance pada work order tidak sesuai dengan unit atau kasus.' };
    }
    if (!inspection) {
      if (await this.activeDanger(a.pump_id)) return { error: DANGER_HOLD, requires_approval: true };
      const approved = a.approved === true && this.isApproved(approvedCase);
      const analysis = await this.analyze(a.pump_id);
      // Persetujuan tidak menggantikan data yang segar: data basi hanya mengizinkan inspeksi.
      if ('error' in analysis) return { error: `Tindakan ditunda: ${analysis.error}` };
      if (!(await this.check_sensor_validity({ pump_id: a.pump_id })).valid) return { error: 'Sensor perlu diperiksa sebelum perbaikan.' };
      if (component && component.ml_target !== (state.plan?.fault ?? analysis.label)) {
        return { error: 'Diagnosis ML tidak mencakup instance ini. Gunakan pemeriksaan teknis.' };
      }
      if (!approved) {
        const highRisk = [a.risk, approvedCase?.risk, state.risk, state.plan?.risk, assessRisk(analysis.label, analysis.components, analysis.flags)].includes('tinggi');
        if (highRisk) return { error: 'tindakan berisiko tinggi membutuhkan persetujuan manusia', requires_approval: true };
        if (this.hasUnresolvedConflict(state, approved)) {
          return { error: 'Konflik bukti signifikan memerlukan klarifikasi atau persetujuan manusia sebelum perbaikan otomatis.', requires_approval: true };
        }
        const confidence = state.plan?.confidence ?? analysis.confidence;
        if (confidence < CONFIG.CONF_ACT) return { error: 'Keyakinan diagnosis belum cukup untuk perbaikan otomatis. Minta klarifikasi atau eskalasi inspeksi.', requires_clarification: true };
        if (analysis.label === 'normal' && (!state.plan?.fault || state.plan.fault === 'normal')) return { error: 'Belum ada diagnosis gangguan untuk perbaikan. Gunakan jalur inspeksi.' };
        return needsApproval();
      }
      // Supervisor belum melihat peringatan ini saat menyetujui.
      if (analysis.out_of_range?.length && !state.evidence_summary?.out_of_range?.length) return { error: 'Pembacaan terbaru jauh di luar rentang data latih. Analisis ulang sebelum menyetujui perbaikan.', requires_approval: true };
    }
    let resolvedPart = '';
    const rawPart = String(a.part ?? '').trim();
    if (rawPart && !/^(-|none|n\/a|tidak ada|kosong)$/i.test(rawPart)) {
      if (typeof this.db.q === 'function') {
        const byId = await this.db.q<{ part_id: string; name: string | null }>('SELECT part_id, name FROM inventory WHERE part_id=$1 ORDER BY part_id', [rawPart]);
        if (byId.length === 1) resolvedPart = byId[0].part_id;
        else {
          const exact = await this.db.q<{ part_id: string; name: string | null }>('SELECT part_id, name FROM inventory WHERE LOWER(name)=LOWER($1) ORDER BY part_id', [rawPart]);
          if (exact.length === 1) resolvedPart = exact[0].part_id;
          else if (exact.length > 1) return { error: 'Nama part cocok dengan beberapa item inventaris. Gunakan ID part dari check_inventory.' };
          else {
            const partial = await this.db.q<{ part_id: string; name: string | null }>("SELECT part_id, name FROM inventory WHERE LOWER(name) LIKE $1 ESCAPE '\\' ORDER BY part_id", [`%${this.escapeLike(rawPart)}%`]);
            if (partial.length === 1) resolvedPart = partial[0].part_id;
            else return { error: 'Part tidak ditemukan secara unik di inventaris. Periksa nama atau ID part melalui check_inventory.' };
          }
        }
      } else resolvedPart = rawPart;
      if (!componentId || !await this.compatiblePart(componentId, resolvedPart, a.case_id ?? null)) {
        return { error: 'Part belum disetujui untuk instance ini. Buat work order pemeriksaan tanpa part.' };
      }
    }
    return this.db.transaction(async () => {
      if (!await this.db.one('SELECT id FROM pumps WHERE id=$1 FOR UPDATE', [a.pump_id])) return { error: 'unit tidak ditemukan' };
      if (a.case_id && componentId) {
        const linked = await this.db.client.maintenanceCase.updateMany({
          where: { id: a.case_id, OR: [{ component_id: null }, { component_id: componentId }] },
          data: { component_id: componentId },
        });
        if (!linked.count) return { error: 'Kasus merujuk ke instance komponen lain.' };
      }
      // Tiket inspeksi dan perbaikan tidak saling menggantikan, dan pemeriksaan sensor bukan inspeksi mesin.
      const open = await this.db.client.workOrder.findMany({ where: { pump_id: a.pump_id, demo_session_id: demoSessionId(), component_id: componentId, OR: [{ title: a.title }, ...(a.case_id ? [{ case_id: a.case_id }] : [])], status: { notIn: ['selesai', 'dibatalkan'] } }, orderBy: { created_at: 'asc' } });
      const kind = (title: string | null) => !isInspectionTitle(title) ? 'perbaikan' : isDangerInspection(title) ? 'inspeksi' : 'sensor';
      const duplicate = open.find((order) => order.title === a.title) ?? open.find((order) => kind(order.title) === kind(a.title));
      if (duplicate) return { id: duplicate.id, duplicate: true };
      const id = await this.db.nextId('WO', 'work_orders');
      await this.db.client.workOrder.create({ data: { id, pump_id: a.pump_id, demo_session_id: demoSessionId(), component_id: componentId, case_id: a.case_id || null, title: a.title, description: a.description, priority: a.priority, status: 'terbuka', part: resolvedPart, created_at: now() } });
      return { id, pump_id: a.pump_id, priority: a.priority, status: 'terbuka' };
    });
  }

  async assignmentOptions(id: string) {
    const demo = demoSessionId();
    const order = await this.db.client.workOrder.findUnique({ where: { id }, include: { case: true } });
    if (!order || order.demo_session_id !== demo) return { error: 'Work order tidak ditemukan.', code: 404 };
    if (await this.dangerHolds(order)) return { error: DANGER_HOLD, code: 409 };
    const needs = assignmentRequirements(order, order.case);
    const technicians = (await this.db.client.technician.findMany({ orderBy: { name: 'asc' }, include: { user: { select: { role: true, active: true } } } }))
      .filter((t) => !demo || isExampleTechnician(t.id)).map((t) => ({ ...t, available: !!demo || t.available }));
    const activeAccount = (t: typeof technicians[number]) => !!demo || process.env.AUTH_ENABLED === 'false' || (t.user?.active === true && t.user.role === 'teknisi');
    const active = await this.db.client.workOrder.findMany({ where: { technician_id: { not: null }, demo_session_id: demo, id: { not: id }, status: { notIn: ['selesai', 'dibatalkan'] } }, select: { technician_id: true } });
    const busy = new Set(active.map(item => item.technician_id));
    const candidates = technicians.map(t => {
      const current = t.id === order.technician_id;
      const reason = current ? null : technicianReason({ ...t, busy: busy.has(t.id), accountActive: activeAccount(t) }, needs);
      return { id: t.id, name: technicianName(t), skill: t.skill, level: t.level, current, eligible: !reason, reason };
    });
    return { work_order_id: id, current_technician_id: order.technician_id, status: order.status, requirements: needs, reason: order.technician_id ? null : unassignedReason(technicians.map(t => ({ ...t, busy: busy.has(t.id), accountActive: activeAccount(t) })), needs), technicians: candidates };
  }

  async assignWorkOrder(id: string, technicianId: string | null, expectedTechnicianId: string | null, actor: string) {
    const demo = demoSessionId();
    if (demo && technicianId && !isExampleTechnician(technicianId)) return { error: 'Teknisi tidak ditemukan.', code: 404 };
    return this.db.transaction(async () => {
      const order = await this.db.client.workOrder.findUnique({ where: { id }, include: { case: true } });
      if (!order || order.demo_session_id !== demo) return { error: 'Work order tidak ditemukan.', code: 404 };
      const needs = assignmentRequirements(order, order.case);
      const result = await this.schedule_technician({ work_order_id: id, ...needs }, { technicianId, expectedTechnicianId });
      if (!demo && result.scheduled && !('duplicate' in result && result.duplicate)) {
        // Audit independent of the case FK avoids reversing the work-order/case lock order.
        await this.db.client.agentLog.create({ data: { ts: now(), step: 'manual_assignment', tool: 'schedule_technician', input: JSON.stringify({ actor, work_order_id: id, case_id: order.case_id, previous_technician_id: expectedTechnicianId }), output: JSON.stringify(result) } });
      }
      return result;
    });
  }

  async schedule_technician(a: { work_order_id: string; skill: string; senior?: boolean }, manual?: { technicianId: string | null; expectedTechnicianId: string | null }) {
    // Tanpa pilihan supervisor (manual), jadwal hanya boleh mengikuti kasus yang baru disetujui.
    // Pada sesi demo, teknisi hanya dicatat di work order demo; kesediaan dan beban kerja aslinya tidak berubah.
    const demo = demoSessionId();
    return this.db.transaction(async () => {
      // Kunci mesin lebih dulu, sama seperti laporan bahaya, supaya keduanya tidak saling mendahului.
      await this.db.q('SELECT p.id FROM pumps p JOIN work_orders w ON w.pump_id=p.id WHERE w.id=$1 FOR UPDATE OF p', [a.work_order_id]);
      await this.db.q('SELECT id FROM work_orders WHERE id=$1 FOR UPDATE', [a.work_order_id]);
      const wo = await this.db.client.workOrder.findUnique({ where: { id: a.work_order_id }, include: { technician: true } });
      if (!wo || ['selesai', 'dibatalkan'].includes(wo.status ?? '')) return { error: 'work order tidak tersedia', scheduled: false };
      if (await this.dangerHolds(wo)) return { error: DANGER_HOLD, code: 409, scheduled: false };
      if (manual && wo.technician_id !== manual.expectedTechnicianId) return { error: 'Penugasan sudah berubah. Perbarui pilihan sebelum menyimpan.', code: 409, scheduled: false };
      if (wo.technician && (!manual?.technicianId || manual.technicianId === wo.technician_id)) return { scheduled: true, technician: technicianName(wo.technician), technician_id: wo.technician.id, scheduled_at: wo.scheduled_at, duplicate: true };
      if (!manual && !await this.caseApproved(wo.case_id)) return { ...needsApproval(), scheduled: false };
      const candidates = manual?.technicianId
        ? await this.db.q('SELECT * FROM technicians WHERE id=$1 FOR UPDATE', [manual.technicianId])
        : await this.db.q("SELECT * FROM technicians t WHERE (available=true OR $4::text IS NOT NULL) AND ($4::text IS NULL OR t.id = ANY($5::text[])) AND skill=$1 AND ($2=false OR level='senior') AND ($3=true OR EXISTS (SELECT 1 FROM app_users u WHERE u.id=t.\"userId\" AND u.active=true AND u.role='teknisi')) AND NOT EXISTS (SELECT 1 FROM work_orders w WHERE w.technician_id=t.id AND w.demo_session_id IS NOT DISTINCT FROM $4::text AND w.status NOT IN ('selesai','dibatalkan')) ORDER BY id LIMIT 1 FOR UPDATE SKIP LOCKED", [a.skill, !!a.senior, !!demo || process.env.AUTH_ENABLED === 'false', demo, Object.keys(EXAMPLE_TECHNICIANS)]);
      const technician = candidates[0];
      if (!technician) return { error: manual?.technicianId ? 'Teknisi tidak ditemukan.' : `Tidak ada teknisi ${a.senior ? 'senior ' : ''}${a.skill} yang tersedia saat ini. Perbarui pilihan atau coba lagi setelah teknisi tersedia.`, scheduled: false };
      if (!demo && process.env.AUTH_ENABLED !== 'false') {
        const account = await this.db.client.user.findFirst({ where: { technician: { id: technician.id }, role: 'teknisi', active: true } });
        if (!account) return { error: 'Profil belum memiliki akun teknisi aktif. Hubungkan akun melalui Kelola tim.', scheduled: false };
      }
      const active = await this.db.one("SELECT id FROM work_orders WHERE technician_id=$1 AND id<>$2 AND demo_session_id IS NOT DISTINCT FROM $3::text AND status NOT IN ('selesai','dibatalkan')", [technician.id, wo.id, demo]);
      const reason = technicianReason({ ...technician, available: !!demo || technician.available, busy: !!active }, { skill: a.skill, senior: !!a.senior });
      if (reason) return { error: reason, scheduled: false };
      const when = new Date(Date.now() + (wo.priority === 'tinggi' ? 2 * 3600e3 : (wo.priority === 'sedang' ? 1 : 2) * 86400e3));
      // Server produksi memakai UTC; jadwal dibaca teknisi dalam waktu pabrik.
      const local = new Intl.DateTimeFormat('sv-SE', { timeZone: CONFIG.PLANT_TIMEZONE, dateStyle: 'short', timeStyle: 'short' }).format(when);
      const scheduled_at = wo.priority === 'tinggi' ? local : `${local.slice(0, 10)} 08:00`;
      if (!demo) await this.db.client.technician.update({ where: { id: technician.id }, data: { available: false } });
      await this.db.client.workOrder.update({ where: { id: wo.id }, data: { technician_id: technician.id, scheduled_at, status: 'terjadwal' } });
      if (!demo && wo.technician_id && wo.technician_id !== technician.id) {
        const remaining = await this.db.client.workOrder.count({ where: { technician_id: wo.technician_id, demo_session_id: null, status: { notIn: ['selesai', 'dibatalkan'] } } });
        if (!remaining) await this.db.client.technician.update({ where: { id: wo.technician_id }, data: { available: true } });
      }
      return { scheduled: true, technician: technicianName(technician), technician_id: technician.id, contact: demo ? null : technician.contact, scheduled_at };
    });
  }

  // ---------------------------------------------------------- notifikasi
  async send_notification(a: { recipient: string; message: string; channel?: string; case_id?: string }) {
    if (!a.message) return { error: 'pesan kosong' };
    // Supervisor boleh dikabari untuk memutuskan; pesan ke teknisi sudah berarti penugasan.
    if (a.recipient !== 'supervisor' && !await this.caseApproved(a.case_id)) return needsApproval();
    const channel = a.channel ?? 'telegram';
    if (demoSessionId()) return { recipient: a.recipient, status: 'disimulasikan', detail: 'Sesi demo tidak mengirim atau mencatat notifikasi.' };
    const enabled = channel === 'telegram' && !!CONFIG.TELEGRAM_BOT_TOKEN && !!CONFIG.TELEGRAM_CHAT_ID;
    const status = enabled ? 'diantrekan' : 'disimulasikan';
    const row = await this.db.client.notification.create({ data: { ts: now(), recipient: a.recipient, channel, message: a.message, status, detail: enabled ? 'Menunggu pengiriman setelah transaksi commit.' : 'Telegram belum dikonfigurasi; pesan hanya dicatat.' } });
    return { id: Number(row.id), recipient: a.recipient, status, detail: row.detail };
  }

  async escalate_to_senior(a: { pump_id: string; summary: string; case_id?: string }) {
    return this.db.transaction(async () => {
      const wo: any = await this.create_work_order({ pump_id: a.pump_id, title: `Eskalasi diagnosis ${a.pump_id}`, description: `Inspeksi oleh teknisi senior; perbaikan berisiko tetap membutuhkan persetujuan supervisor. ${a.summary}`, priority: 'tinggi', case_id: a.case_id, risk: 'sedang' }, true);
      if (!wo.id) return { error: wo.error ?? 'work order eskalasi gagal dibuat', work_order: wo };
      // Inspeksi hanya dibuka; teknisinya dipilih supervisor.
      const n = await this.send_notification({ recipient: 'supervisor', message: `ESKALASI ${a.pump_id}: ${a.summary}` });
      return { work_order: wo, schedule: { ...needsApproval(), scheduled: false }, notification: n };
    });
  }

  /** Laporan bahaya tanpa mesin yang dikenal. Bukan tool AI: hanya dipanggil penerima laporan bahaya. */
  async escalateUnknownUnit(caseId: string, summary: string) {
    return this.db.transaction(async () => {
      const open = await this.db.client.workOrder.findFirst({ where: { case_id: caseId, title: UNKNOWN_UNIT_ORDER, status: { notIn: ['selesai', 'dibatalkan'] } }, select: { id: true } });
      const id = open?.id ?? await this.db.nextId('WO', 'work_orders');
      if (!open) await this.db.client.workOrder.create({ data: { id, pump_id: null, demo_session_id: demoSessionId(), case_id: caseId, title: UNKNOWN_UNIT_ORDER, description: `Inspeksi oleh teknisi senior; mesinnya harus dipastikan di lapangan. ${summary}`, priority: 'tinggi', status: 'terbuka', part: '', created_at: now() } });
      const notification = await this.send_notification({ recipient: 'supervisor', message: `ESKALASI unit belum dikenal: ${summary}` });
      return { work_order: { id, duplicate: !!open }, notification };
    });
  }

  // ---------------------------------------------------------- riwayat
  async save_case_history(a: { pump_id: string; symptoms: string; fault: string; root_cause: string; action: string; duration_min?: number }) {
    const id = await this.db.nextId('H', 'case_history');
    await this.db.x('INSERT INTO case_history (id,pump_id,ts,symptoms,fault,root_cause,action,duration_min) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)', [id, a.pump_id, now(), a.symptoms, a.fault, a.root_cause, a.action, a.duration_min ?? 0]);
    await this.rag.build();
    return { id, saved: true };
  }

  // ---------------------------------------------------------- registri
  async call(name: string, args: any, inspection = false): Promise<any> {
    const fn = (this as any)[name];
    if (!TOOL_SPECS.some((t) => t[0] === name) || typeof fn !== 'function') return { error: `tool tidak dikenal: ${name}` };
    try {
      const res = await fn.call(this, args || {}, name === 'create_work_order' && inspection);
      if (name === 'get_sensor_data' && res && typeof res === 'object') { const { rows, ...rest } = res; return rest; }
      return res;
    } catch (e: any) {
      const code = typeof e?.code === 'string' ? e.code : '';
      const isDbError = /^P\d{4}$/.test(code) || /^[0-9A-Z]{5}$/.test(code) || String(e?.name ?? '').startsWith('Prisma');
      if (this.db.inTransaction && isDbError) throw e;
      this.log.error(`Tool ${name} gagal: ${e instanceof Error ? e.message : String(e)}`);
      return { error: `Tool ${name} gagal dijalankan.` };
    }
  }
}

export { FAULT_LABEL, DISPLAY_SENSORS, asObj };
