import { Body, Controller, Get, Headers, HttpException, Param, Post, Query, Req, ServiceUnavailableException, SetMetadata, UseFilters, UsePipes, ValidationPipe } from '@nestjs/common';
import type { Request } from 'express';
import { AuthService, canSupervise, type Role } from '../auth/auth.service';
import { isExampleTechnician, technicianName } from '../demo-scope';
import { CompleteWorkOrderDto } from './complete-work-order.dto';
import { ChatDto } from './chat.dto';
import { DangerReportDto } from './danger-report.dto';
import { DangerWarningFilter } from './danger-warning.filter';
import { RatePolicy } from '../security/rate-policy';
import { DANGER_NOW, DANGER_NOW_REQUIRED } from '../agent/danger';
import { AnswerDto, AutoDto, DiagnoseDto, DropoutDto, FaultDto, ApproveDto, RejectDto, ReviewRequestDto } from './operations.dto';
import { AgentService } from '../agent/agent.service';
import { buildCaseLifecycleTimeline, computeNextAction, formatMaintenanceOutcomes } from '../agent/case-lifecycle.builder';
import { retrieveSimilarCases, type CbrCaseRecord } from '../agent/cbr/cbr.engine';
import { assessLearningFeedback } from '../agent/learning/learning.agent';
import { assessmentsOf, dangerPumps, isHeldRepair } from '../agent/assessment';
import { withHistoryTrust } from '../agent/history-trust';
import { buildCaseReport } from '../agent/case-report.builder';
import { CaseStore } from '../agent/case.store';
import { LlmService } from '../agent/llm.service';
import { CONFIG } from '../config';
import { DbService } from '../db/db.service';
import { visibleInventory } from '../procurement/visible-inventory';
import { DISPLAY_SENSORS, FAULT_LABEL, FAULT_PART, FAULT_SKILL } from '../domain';
import { explainAssessment, unexplained } from '../ml/explanation';
import { MlService } from '../ml/ml.service';
import { MonitorService } from '../monitor/monitor.service';
import { StatusStore } from '../monitor/status.store';
import { SimService } from '../sim/sim.service';
import { ToolsService } from '../tools/tools.service';

const bad = (msg: string, code = 400) => new HttpException({ detail: msg }, code);
/** Sesi demo (dipasang AuthGuard) hanya boleh membaca datanya sendiri; null = data operasional. */
const demoId = (req?: Request): string | null => (req as any)?.demoSession?.id ?? null;
const num = (v: any) => (v == null ? v : Number(v));

@Controller()
@UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }))
export class ApiController {
  constructor(private db: DbService, private agent: AgentService, private cases: CaseStore, private llm: LlmService,
    private sim: SimService, private ml: MlService, private monitor: MonitorService, private status: StatusStore, private auth: AuthService,
    private tools?: ToolsService) {}

  private fail<T>(r: T): T {
    if (r && typeof r === 'object' && (r as any).error) throw bad((r as any).error);
    return r;
  }
  /** Keputusan hanya boleh diambil pada kasus milik lingkup yang sama: sesi demo ini, atau data operasional. */
  private async ownCase(id: string, req?: Request) {
    const current = await this.cases.get(id);
    if (current && (current.demo_session_id ?? null) !== demoId(req)) throw bad('kasus tidak ditemukan', 404);
  }
  /** Kasus untuk dibaca. Milik lingkup lain dijawab sama dengan yang tidak ada: nomor kasus berurutan dan mudah ditebak. */
  private async visibleCase(id: string, req?: Request) {
    const c = await this.cases.get(id);
    if (!c || (c.demo_session_id ?? null) !== demoId(req)) throw bad('kasus tidak ditemukan', 404);
    return c;
  }
  /** Peran demo (header x-role). Bukan autentikasi sungguhan; hanya memisahkan hak persetujuan. */
  private needSupervisor(role?: string) {
    if (!canSupervise(role)) throw bad('Hanya owner atau supervisor yang dapat menyetujui atau menolak.', 403);
  }
  private needSimulation(role?: string) {
    this.needSupervisor(role);
    if (!CONFIG.SCENARIO_CONTROLS_ENABLED) throw bad('Kontrol simulator dinonaktifkan pada lingkungan ini.', 403);
  }

  @Get('health')
  @SetMetadata('public', true)
  health() { return { ok: true, db: this.db.mode, time: Date.now() / 1000 }; }

  @Get('overview')
  async overview(@Req() req?: Request) {
    const [pumps, wos, openCases, dangers, meta] = await Promise.all([
      this.db.q('SELECT * FROM pumps ORDER BY id'),
      this.db.q("SELECT pump_id, COUNT(*) AS n FROM work_orders WHERE demo_session_id IS NOT DISTINCT FROM $1::text AND status NOT IN ('selesai','dibatalkan') GROUP BY pump_id", [demoId(req)]),
      this.db.q("SELECT DISTINCT ON (pump_id) id, pump_id FROM cases WHERE demo_session_id IS NOT DISTINCT FROM $1::text AND status IN ('diproses','menunggu_klarifikasi','menunggu_persetujuan') ORDER BY pump_id, created_at DESC, id DESC", [demoId(req)]),
      dangerPumps(this.db, demoId(req)),
      this.ml.meta(),
      CONFIG.SIM_ENABLED ? Promise.resolve() : this.monitor.refreshOnRead(),
    ]);
    const wmap = Object.fromEntries(wos.map((w: any) => [w.pump_id, Number(w.n)]));
    const out: any[] = [];
    for (const p of pumps) {
      const oc = openCases.find(c => c.pump_id === p.id);
      out.push({ ...p, status: this.status.map[p.id] ?? { state: 'tidak ada data' }, open_work_orders: wmap[p.id] ?? 0, open_case: oc?.id ?? null, danger_case: dangers.get(p.id) ?? null });
    }
    return {
      pumps: out, auto: this.status.auto.enabled, llm_available: this.llm.enabled, llm_model: this.llm.enabled ? CONFIG.GEMINI_MODEL : null,
      db: this.db.mode, tick_seconds: CONFIG.TICK_SECONDS, simulator: CONFIG.SIM_ENABLED || CONFIG.SIM_ON_READ,
      scenario_controls_enabled: CONFIG.SCENARIO_CONTROLS_ENABLED,
      ml: meta.error ? { ok: false, error: meta.error } : { ok: true, source: meta.source, trained_at: meta.trained_at },
      fault_labels: FAULT_LABEL,
    };
  }

  @Get('ml/meta')
  mlMeta() { return this.ml.meta(); }

  @Get('pumps/:id/readings')
  async readings(@Param('id') id: string, @Query('limit') limit = '60') {
    const p = await this.db.one('SELECT * FROM pumps WHERE id=$1', [id]);
    if (!p) throw bad('unit tidak ditemukan', 404);
    const rawLimit = Math.trunc(Number(limit));
    const n = Math.max(2, Math.min(Number.isFinite(rawLimit) && rawLimit > 0 ? rawLimit : 60, 240));
    const rawRows = await this.sim.recent(id, n);
    const rows = rawRows.map((r) => ({ ts: r.ts, ...this.sim.display(r.features) }));
    if ((!CONFIG.SIM_ENABLED || !this.status.map[id]) && typeof this.monitor?.computeStatus === 'function') {
      this.status.map[id] = await this.monitor.computeStatus(id);
    }
    const sensors = DISPLAY_SENSORS.map((s) => ({ key: s, ...this.sim.profiles.sensors[s] }));
    const all_sensors = Object.entries(this.sim.profiles.sensors).map(([key, meta]) => ({ key, ...meta }));
    const latestRow = rawRows[rawRows.length - 1];
    const latest_features = latestRow?.features ?? null;
    const latest_ts = latestRow ? latestRow.ts : null;
    const nominal_features = this.sim.nominalMap;
    return {
      pump: p,
      sensors,
      all_sensors,
      nominal: this.sim.nominalDisplay(),
      nominal_features,
      latest_features,
      latest_ts,
      readings: rows,
      status: this.status.map[id] ?? null,
      components: this.sim.profiles.components,
    };
  }

  @Post('diagnose')
  @RatePolicy('ai')
  @UseFilters(DangerWarningFilter)
  async diagnose(@Body() b: DiagnoseDto, @Req() req?: Request) {
    if (!DANGER_NOW.includes(b.danger_now)) throw bad(DANGER_NOW_REQUIRED);
    const actor = await this.actor(req, 'pelapor');
    if (b.danger_now !== 'tidak_ada') return this.locked(await this.agent.declareDanger(b.pump_id, b.danger_now, [b.complaint, b.observation?.symptoms].filter(Boolean).join(' | '), actor.name));
    const c = this.fail(await this.agent.diagnose(b.pump_id, b.complaint, 'manual', b.use_llm, {
      investigationMode: b.investigation_mode,
      observation: b.observation,
    }));
    await this.agent.recordNoDanger(c, actor.name, actor.role);
    return c;
  }

  /** Laporan yang tidak tersimpan tidak boleh terlihat seperti berhasil. */
  private locked(report: { reply: string; case: any }) {
    if (!report.case?.id) throw new ServiceUnavailableException(report.reply);
    return report.case;
  }

  /** Tombol "Minta tinjauan supervisor". Memakai alur eskalasi yang sudah ada. */
  @Post('review-requests')
  @RatePolicy('ai')
  async requestReview(@Body() b: ReviewRequestDto) { return this.fail(await this.agent.requestReview(b.pump_id, b.question)); }

  /** Tidak memakai kuota AI: melaporkan bahaya tidak boleh tertolak karena terlalu banyak bertanya. */
  @Post('danger-reports')
  @UseFilters(DangerWarningFilter)
  dangerReport(@Body() b: DangerReportDto) { return this.agent.reportHazard(b); }

  @Post('chat')
  @RatePolicy('ai')
  @UseFilters(DangerWarningFilter)
  @UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }))
  async chat(@Body() b: ChatDto) {
    const result = await this.agent.chat(b.message, b.case_id ?? null, b.use_llm, b.history, b.image, b.language);
    if (!result.case?.id) return result;
    try { return { ...result, action_summary: await this.cases.actionSummary(result.case.id) }; }
    // A summary read failure must not encourage retrying an action that already succeeded.
    catch { return { ...result, action_summary_error: 'Ringkasan hasil belum dapat dimuat. Periksa jejak kasus sebelum mengulang tindakan.' }; }
  }

  @Post('triage')
  @RatePolicy('ai')
  async triage() {
    if (!CONFIG.SIM_ENABLED && typeof this.monitor?.refreshStatus === 'function') await this.monitor.refreshStatus();
    return this.agent.triage('manual');
  }

  @Get('cases')
  listCases(@Req() req?: Request) { return this.cases.list(40, demoId(req)); }

  @Get('cases/:id')
  async getCase(@Param('id') id: string, @Req() req?: Request) {
    const c = await this.visibleCase(id, req);
    return this.agent.withApproval(c);
  }

  @Get('cases/:id/context')
  async caseContext(@Param('id') id: string, @Req() req?: Request) {
    const c = await this.visibleCase(id, req);
    const demo_session_id = demoId(req);
    if (!c.pump_id) return { related: [], orders: [], recent_closed: [], preview: null };
    const related = await this.db.client.maintenanceCase.findMany({ where: { pump_id: c.pump_id, demo_session_id, id: { not: id } }, orderBy: [{ created_at: 'desc' }, { id: 'desc' }], take: 10, select: { id: true, status: true, fault: true, created_at: true } });
    const orders = await this.db.client.workOrder.findMany({ where: { pump_id: c.pump_id, demo_session_id, status: { notIn: ['selesai', 'dibatalkan'] } }, orderBy: [{ created_at: 'desc' }, { id: 'desc' }], take: 50, include: { technician: { select: { id: true, name: true } } } });
    const recentClosed = await this.db.client.workOrder.findMany({ where: { pump_id: c.pump_id, demo_session_id, status: { in: ['selesai', 'dibatalkan'] } }, orderBy: [{ created_at: 'desc' }, { id: 'desc' }], take: 10, include: { technician: { select: { id: true, name: true } } } });
    const danger = (await dangerPumps(this.db, demo_session_id)).has(c.pump_id);
    const plan = c.plan;
    let preview: { title: string; priority: string; part: string | null; stock: number | null; inventory_found: boolean; skill: string; senior: boolean; existing_order: string | null; purchase_request: 'will_create' | 'held' | null } | null = null;
    if (plan && FAULT_LABEL[plan.fault]) {
      const component = await this.tools?.componentForDiagnosis(c.pump_id, plan.fault, id);
      const candidate = FAULT_PART[plan.fault];
      const stock = component && candidate ? await this.tools?.check_inventory({ part_name: candidate, component_id: component.id, case_id: id }) : null;
      const inventory = stock?.found && 'compatible' in stock && stock.compatible ? stock : null;
      const part = inventory?.name ?? null;
      const title = `${FAULT_LABEL[plan.fault]} pada ${c.pump_id}`;
      const existing = await this.db.client.workOrder.findFirst({ where: { pump_id: c.pump_id, demo_session_id, title, status: { notIn: ['selesai', 'dibatalkan'] } }, select: { id: true } });
      preview = { title, priority: ['rendah', 'sedang', 'tinggi'].includes(plan.risk) ? plan.risk : 'sedang', part: part || null, stock: inventory ? Number(inventory.stock) : null, inventory_found: !!inventory, skill: FAULT_SKILL[plan.fault] ?? 'mekanik', senior: plan.risk === 'tinggi', existing_order: existing?.id ?? null, purchase_request: !inventory || inventory.available ? null : this.tools?.purchaseRequestHeld(c.state) ? 'held' : 'will_create' };
    }
    let procurement_readiness: any = null;
    if (this.tools && typeof this.tools.check_procurement_readiness === 'function') {
      try {
        procurement_readiness = await this.tools.check_procurement_readiness({
          pump_id: c.pump_id,
          component_id: c.component_id ?? undefined,
          case_id: id,
          spare_part_id: preview?.part ?? undefined,
          required_qty: 1,
        });
      } catch {
        procurement_readiness = null;
      }
    }

    const pump = c.pump_id && this.db.client?.pump?.findUnique
      ? await this.db.client.pump.findUnique({ where: { id: c.pump_id }, select: { id: true, is_demo: true } })
      : null;
    const isDemo = Boolean(pump?.is_demo);
    const demoFilter = isDemo ? {} : { demo_session_id: null };

    const caseOrders = this.db.client?.workOrder?.findMany
      ? await this.db.client.workOrder.findMany({
          where: { case_id: id, ...demoFilter },
          orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
          take: 20,
          select: { id: true, title: true, status: true, created_at: true, closed_at: true },
        })
      : [];
    const caseVerifications = this.db.client?.technicalVerification?.findMany
      ? await this.db.client.technicalVerification.findMany({
          where: { case_id: id, ...demoFilter },
          orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
          take: 10,
          select: { id: true, status: true, confirmed_part_number: true, created_at: true },
        })
      : [];
    const casePos = this.db.client?.purchaseOrder?.findMany
      ? await this.db.client.purchaseOrder.findMany({
          where: { case_id: id, ...demoFilter },
          orderBy: { created_at: 'desc' },
          take: 20,
          include: {
            approvals: { select: { id: true, decision: true, created_at: true } },
            receipts: { select: { id: true, received_at: true } },
          },
        })
      : [];
    const caseAudits = this.db.client?.auditEvent?.findMany
      ? await this.db.client.auditEvent.findMany({
          where: { entity_id: id, ...demoFilter },
          orderBy: { created_at: 'desc' },
          take: 20,
          select: { id: true, action: true, entity_type: true, entity_id: true, outcome: true, reason: true, created_at: true },
        })
      : [];
    const woIdsCtx = caseOrders.map((w) => w.id);
    const historyRowsCtx = woIdsCtx.length && this.db.client?.caseHistory?.findMany
      ? await this.db.client.caseHistory.findMany({
          where: { work_order_id: { in: woIdsCtx }, ...demoFilter },
          orderBy: { ts: 'desc' },
          take: 20,
        })
      : [];
    const outcomes = formatMaintenanceOutcomes(await withHistoryTrust(this.db, historyRowsCtx), isDemo);
    const lifecycle_timeline = buildCaseLifecycleTimeline({
      kase: c,
      verifications: caseVerifications,
      workOrders: caseOrders,
      purchaseOrders: casePos,
      auditEvents: caseAudits,
      outcomes,
    });
    // Dibaca saat ditampilkan dan tidak disimpan ke kasus, jadi tidak ikut bukti, keyakinan, atau persetujuan.
    const simulation_reference = isDemo && c.pump_id && this.tools?.simulationReference
      ? await this.tools.simulationReference(c.pump_id, c.component_id ?? null, c.fault ?? null) : null;
    const next_action = computeNextAction({
      caseId: id,
      status: c.status,
      evidenceSummary: c.evidence_summary ?? null,
      approvedBy: c.state?.approved_by ?? null,
      approvedEvidenceAssessedAt: c.state?.approved_evidence_assessed_at ?? null,
      procurementReadiness: procurement_readiness,
      workOrders: caseOrders,
      purchaseOrders: casePos,
    });

    return { related, orders: orders.map((order) => ({ ...order, danger_hold: isHeldRepair(order, danger), technician: technicianName(order.technician) })), recent_closed: recentClosed.map((order) => ({ ...order, technician: technicianName(order.technician) })), preview, procurement_readiness, lifecycle_timeline, next_action, outcomes, simulation_reference };
  }

  @Get('cases/:id/learning')
  async caseLearning(@Param('id') id: string, @Req() req?: Request) {
    const c = await this.visibleCase(id, req);
    const pump = c.pump_id && this.db.client?.pump?.findUnique
      ? await this.db.client.pump.findUnique({ where: { id: c.pump_id }, select: { id: true, is_demo: true } })
      : null;
    const isDemo = Boolean(pump?.is_demo);
    const histRows = this.db.client?.caseHistory?.findMany
      ? await this.db.client.caseHistory.findMany({
          where: { ...(c.pump_id ? { pump_id: c.pump_id } : {}), demo_session_id: c.demo_session_id ?? null },
          take: 1,
        })
      : [];
    const [h] = await withHistoryTrust(this.db, histRows);
    const assessment = assessLearningFeedback({
      feedback_id: h?.id ? `FB-${h.id}` : `FB-${id}`,
      case_id: id,
      asset_id: c.pump_id ?? 'unknown',
      component_id: c.component_id ?? h?.component_id ?? null,
      investigation_mode: c.state?.investigation_mode ?? 'sensor_based',
      original_ml_prediction: c.fault ?? null,
      symptoms: c.state?.complaint ?? c.summary ?? null,
      verified_failure_mode: h?.fault ?? null,
      verified_root_cause: h?.root_cause ?? null,
      performed_action: h?.action ?? null,
      post_maintenance_outcome: h?.verified && h?.verified_by ? 'successful' : 'unknown',
      verification_status: h?.verified && h?.verified_by ? 'verified' : h ? 'pending' : 'unverified',
      verified_by: h?.verified_by ?? null,
      verified_at: h?.verified_at ? Math.floor(h.verified_at.getTime() / 1000) : null,
      is_demo: isDemo,
    });
    return assessment;
  }

  @Get('cases/:id/cbr')
  async caseCbr(@Param('id') id: string, @Req() req?: Request) {
    const c = await this.visibleCase(id, req);
    const pump = c.pump_id && this.db.client?.pump?.findUnique
      ? await this.db.client.pump.findUnique({ where: { id: c.pump_id }, select: { id: true, is_demo: true } })
      : null;
    const isDemo = Boolean(pump?.is_demo);
    const rows = this.db.client?.caseHistory?.findMany
      ? await this.db.client.caseHistory.findMany({
          where: { demo_session_id: c.demo_session_id ?? null },
          take: 200,
        })
      : [];
    const candidates: CbrCaseRecord[] = (await withHistoryTrust(this.db, rows ?? [])).map((r: any) => ({
      case_id: String(r.id ?? r.case_id ?? ''),
      pump_id: String(r.pump_id ?? ''),
      component_id: r.component_id ?? null,
      symptoms: r.symptoms ?? null,
      failure_mode: r.fault ?? null,
      root_cause: r.root_cause ?? null,
      maintenance_action: r.action ?? null,
      spare_parts_used: r.part_used ? [String(r.part_used)] : [],
      verified: Boolean(r.verified),
      verified_at: r.verified_at ?? null,
      outcome_status: r.outcome_status === 'unsuccessful' || r.outcome_status === 'partial' ? r.outcome_status : r.verified && r.verified_by ? 'successful' : 'unknown',
      is_demo: Boolean(r.demo_session_id),
      demo_session_id: r.demo_session_id ?? null,
      provenance: 'case_history',
    }));
    const result = retrieveSimilarCases(
      {
        case_id: c.id,
        pump_id: c.pump_id ?? null,
        component_id: c.component_id ?? c.state?.evidence_context?.component?.id ?? null,
        investigation_mode: c.state?.investigation_mode ?? 'sensor_based',
        symptoms: c.state?.complaint ?? c.summary ?? null,
        failure_mode: c.fault ?? null,
        is_demo: isDemo,
      },
      candidates,
    );
    return {
      case_id: c.id,
      pump_id: c.pump_id ?? null,
      investigation_mode: c.state?.investigation_mode ?? 'sensor_based',
      ...result,
    };
  }

  @Get('cases/:id/collaboration')
  async caseCollaboration(@Param('id') id: string, @Req() req?: Request) {
    const c = await this.visibleCase(id, req);
    const trace = Array.isArray(c.state?.multi_agent_trace) ? c.state.multi_agent_trace : [];
    const adaptivePlan = c.state?.adaptive_plan ?? null;
    return {
      case_id: id,
      investigation_id: c.state?.investigation_id ?? null,
      pump_id: c.pump_id,
      investigation_mode: c.state?.investigation_mode ?? 'sensor_based',
      execution_mode: c.state?.execution_mode ?? null,
      adaptive_plan: adaptivePlan,
      communication_summary: c.state?.communication_summary ?? null,
      strategic_decisions: Array.isArray(c.state?.strategic_decisions) ? c.state.strategic_decisions : [],
      termination_status: c.state?.termination_status ?? null,
      collaboration_trace: trace,
      availability: trace.length > 0 ? 'available' : 'unavailable',
      authority_notice:
        'Validasi deterministik dan otorisasi manusia selalu menjadi otoritas akhir; keluaran multi-agent tidak dapat melewati guardrail.',
    };
  }

  /** Penjelasan SHAP satu penilaian; tanpa `version` berarti yang terakhir. Tidak pernah beralih ke penilaian atau sensor lain. */
  @Get('cases/:id/explanation')
  async caseExplanation(@Param('id') id: string, @Query('version') version?: string, @Req() req?: Request) {
    const c = await this.visibleCase(id, req);
    const list = assessmentsOf(c.state);
    const entry = version === undefined ? list.at(-1) ?? null : list.find((item) => String(item.version) === version) ?? null;
    if (version !== undefined && !entry) throw bad('penilaian tidak ditemukan', 404);
    const result = c.state?.investigation_mode === 'observation_based' ? unexplained('observation_only')
      : await explainAssessment(entry, async (features, components) => (await this.ml.explain(features, components)).local_shap_attribution);
    return { case_id: id, version: entry?.version ?? null, ...result };
  }

  @Get('cases/:id/report')
  async caseReport(@Param('id') id: string, @Req() req?: Request) {
    const c = await this.visibleCase(id, req);

    const pump = c.pump_id && this.db.client?.pump?.findUnique
      ? await this.db.client.pump.findUnique({ where: { id: c.pump_id }, select: { id: true, name: true, is_demo: true } })
      : null;
    const isDemo = Boolean(pump?.is_demo);
    const demoFilter = isDemo ? {} : { demo_session_id: null };

    const componentId = c.component_id ?? c.state?.evidence_context?.component?.id ?? null;
    const component = componentId && this.db.client?.assetComponent?.findFirst
      ? await this.db.client.assetComponent.findFirst({
          where: { id: componentId, ...(c.pump_id ? { pump_id: c.pump_id } : {}) },
          select: { id: true, name: true, manufacturer: true, model: true, series: true, identity_status: true },
        })
      : null;

    const workOrders = this.db.client?.workOrder?.findMany
      ? await this.db.client.workOrder.findMany({
          where: { case_id: id, ...demoFilter },
          orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
          take: 20,
          select: { id: true, title: true, status: true, priority: true, part: true },
        })
      : [];

    const woIds = workOrders.map((w) => w.id);
    const purchaseRequests = woIds.length && this.db.client?.purchaseRequest?.findMany
      ? await this.db.client.purchaseRequest.findMany({
          where: { work_order_id: { in: woIds } },
          orderBy: { id: 'asc' },
          take: 20,
          select: { id: true, part_name: true, qty: true, status: true },
        })
      : [];

    const purchaseOrders = this.db.client?.purchaseOrder?.findMany
      ? await this.db.client.purchaseOrder.findMany({
          where: { case_id: id, ...demoFilter },
          orderBy: { created_at: 'desc' },
          take: 20,
          select: { id: true, po_number: true, status: true },
        })
      : [];

    const verifications = this.db.client?.technicalVerification?.findMany
      ? await this.db.client.technicalVerification.findMany({
          where: { case_id: id, ...demoFilter },
          orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
          take: 10,
          select: { id: true, status: true, confirmed_part_number: true, created_at: true },
        })
      : [];

    const historyRows = woIds.length && this.db.client?.caseHistory?.findMany
      ? await this.db.client.caseHistory.findMany({
          where: { work_order_id: { in: woIds }, ...demoFilter },
          orderBy: { ts: 'desc' },
          take: 20,
        })
      : [];
    const outcomes = formatMaintenanceOutcomes(await withHistoryTrust(this.db, historyRows), isDemo);

    let procurementReadiness: any = null;
    if (c.pump_id && this.tools && typeof this.tools.check_procurement_readiness === 'function') {
      try {
        procurementReadiness = await this.tools.check_procurement_readiness({
          pump_id: c.pump_id,
          component_id: componentId ?? undefined,
          case_id: id,
          required_qty: 1,
        });
      } catch {
        procurementReadiness = null;
      }
    }

    return buildCaseReport({
      kase: c,
      pump,
      component,
      procurementReadiness,
      workOrders,
      purchaseRequests,
      purchaseOrders,
      verifications,
      outcomes,
      isSimulation: CONFIG.SIM_ENABLED || isDemo,
    });
  }

  @Post('cases/:id/answer')
  async answer(@Param('id') id: string, @Body() b: AnswerDto, @Req() req?: Request) {
    await this.ownCase(id, req);
    return this.fail(await this.agent.continueCase(id, b.text));
  }

  /** Pelaku untuk catatan audit: akun yang masuk, atau peran demo. */
  private async actor(req?: Request, role?: string) {
    const user = req && typeof this.auth?.current === 'function' ? await this.auth.current(req) : null;
    return { name: user?.username ?? (role || 'supervisor'), role: user?.role ?? (role || 'supervisor') };
  }

  @Post('cases/:id/approve')
  @UseFilters(DangerWarningFilter)
  @SetMetadata('roles', ['supervisor'])
  async approve(@Param('id') id: string, @Headers('x-role') role?: string, @Req() req?: Request, @Body() b?: ApproveDto) {
    this.needSupervisor(role);
    await this.ownCase(id, req);
    const actor = await this.actor(req, role), version = b?.version ?? null, declared = b?.danger_now;
    if (version !== null && !declared) throw bad(DANGER_NOW_REQUIRED);
    const c = declared ? await this.cases.get(id) : null;
    if (declared && declared !== 'tidak_ada') {
      const report = await this.agent.declareDanger(c?.pump_id ?? null, declared, `Dinyatakan saat menyetujui kasus ${id}`, actor.name);
      this.locked(report);
      return { ...await this.agent.withApproval(await this.cases.get(id)), hold: 'danger', message: report.reply };
    }
    if (c) await this.agent.recordNoDanger(c, actor.name, actor.role);
    return this.fail(await this.agent.approve(id, actor.name, version, actor.role));
  }

  @Post('cases/:id/reject')
  @SetMetadata('roles', ['supervisor'])
  async reject(@Param('id') id: string, @Body() b: RejectDto, @Headers('x-role') role?: string, @Req() req?: Request) {
    this.needSupervisor(role);
    await this.ownCase(id, req);
    const actor = await this.actor(req, role);
    return this.fail(await this.agent.reject(id, b?.note ?? '', actor.name, actor.role));
  }

  @Get('work-orders')
  async workOrders(@Req() req?: Request) {
    const r = await this.db.q('SELECT w.*, t.name AS technician FROM work_orders w LEFT JOIN technicians t ON t.id = w.technician_id WHERE w.demo_session_id IS NOT DISTINCT FROM $1::text ORDER BY w.created_at DESC LIMIT 60', [demoId(req)]);
    return r.map((w: any) => ({ ...w, technician: technicianName(w.technician_id && { id: w.technician_id, name: w.technician }), created_at: num(w.created_at), closed_at: num(w.closed_at) }));
  }

  @Post('work-orders/:id/complete')
  @UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }))
  async complete(@Param('id') id: string, @Body() b: CompleteWorkOrderDto, @Req() req: Request) {
    const demo = demoId(req), role = req.headers['x-role'] as Role;
    const user = this.auth.enabled && !demo ? await this.auth.current(req) : null;
    if (this.auth.enabled && !demo && !user) throw bad('Sesi berakhir. Silakan masuk kembali.', 401);
    // Tiap peran demo dihitung sebagai orang berbeda, supaya aturan dua orang pada laporan bahaya tetap berlaku.
    const actor = demo ? { userId: `demo:${demo}:${role}`, role } : user ? { userId: await this.auth.accountId(req), role: user.role } : undefined;
    return this.fail(await this.agent.completeWorkOrder(
      id,
      b.root_cause.trim(),
      b.action.trim(),
      b.duration_min ?? 60,
      actor,
      { partUsed: b.part_used?.trim(), partInstalled: b.part_installed, postCheckResult: b.post_check_result?.trim(), verifiedForRag: b.verified_for_rag },
    ));
  }

  @Get('inventory')
  inventory() { return visibleInventory(this.db); }

  @Get('technicians')
  async technicians(@Req() req?: Request) {
    const rows = await this.db.q('SELECT id, name, skill, level, available, contact FROM technicians ORDER BY id');
    return demoId(req) ? rows.filter((t: any) => isExampleTechnician(t.id)).map((t: any) => ({ ...t, name: technicianName(t), available: true, contact: null })) : rows;
  }

  @Get('purchase-requests')
  async purchases(@Req() req?: Request) {
    const demo = demoId(req);
    // Permintaan dianggap terpenuhi selama ada pesanan yang masih berlaku untuk pekerjaan yang sama. Dihitung saat dibaca,
    // jadi permintaan terbuka lagi dengan sendirinya bila pesanannya ditolak atau dibatalkan.
    const ordered = `(SELECT COALESCE(SUM(l.qty), 0) FROM purchase_orders o JOIN purchase_order_lines l ON l.purchase_order_id = o.id
      WHERE o.status NOT IN ('REJECTED', 'CANCELLED') AND l.spare_part_id = p.part_name
        AND (o.work_order_id = w.id OR (o.work_order_id IS NULL AND o.case_id = w.case_id AND o.component_id = w.component_id)))`;
    const r = await this.db.q(`SELECT p.*, ${ordered} AS ordered_qty FROM purchase_requests p LEFT JOIN work_orders w ON w.id = p.work_order_id WHERE ${demo ? 'w.demo_session_id = $1' : '$1::text IS NULL AND w.demo_session_id IS NULL'} ORDER BY p.created_at DESC LIMIT 40`, [demo]);
    return r.map(({ ordered_qty, ...x }: any) => ({
      ...x, created_at: num(x.created_at),
      status: x.status === 'menunggu persetujuan' && Number(ordered_qty) >= (x.qty ?? 1) ? 'pembelian sudah dibuat' : x.status,
    }));
  }

  @Get('notifications')
  async notifications(@Req() req?: Request) {
    // Sesi demo tidak mencatat notifikasi; pesan simulasinya dibaca dari jejak kasus. Notifikasi PO demo ada di detail PO.
    if (demoId(req)) {
      const cases = await this.db.client.maintenanceCase.findMany({ where: { demo_session_id: demoId(req) }, select: { id: true, trace: true } });
      return cases.flatMap(({ id, trace }) => (Array.isArray(trace) ? trace as { tool?: string; ts: number; args?: { recipient: string; message: string } }[] : [])
        .filter((step) => step.tool === 'send_notification' && step.args).map((step) => ({ ts: step.ts, recipient: step.args!.recipient, message: step.args!.message, status: 'disimulasikan', case_id: id })))
        .sort((a, b) => b.ts - a.ts).map((item, index, all) => ({ id: all.length - index, ...item }));
    }
    const r = await this.db.q('SELECT * FROM notifications ORDER BY id DESC LIMIT 40');
    return r.map((x: any) => ({ ...x, id: num(x.id), ts: num(x.ts) }));
  }

  @Post('auto')
  @SetMetadata('roles', ['supervisor'])
  async setAuto(@Body() b: AutoDto, @Headers('x-role') role?: string) { this.needSupervisor(role); await this.monitor.setAuto(b.enabled, role ?? 'supervisor'); return { auto: this.status.auto.enabled }; }

  @Post('scenario/start')
  @SetMetadata('roles', ['supervisor'])
  async startScenario(@Headers('x-role') role?: string) { this.needSimulation(role); this.sim.startScenario(); return { ok: true }; }

  @Post('scenario/fault')
  @SetMetadata('roles', ['supervisor'])
  async fault(@Body() b: FaultDto, @Headers('x-role') role?: string) {
    this.needSimulation(role);
    if (!this.sim.startFault(b.pump_id, b.fault, b.rate, b.severity)) throw bad('pump_id atau fault tidak valid');
    return { ok: true };
  }

  @Post('scenario/dropout')
  @SetMetadata('roles', ['supervisor'])
  async dropout(@Body() b: DropoutDto, @Headers('x-role') role?: string) {
    this.needSimulation(role);
    this.sim.setDropout(b.pump_id, b.sensor ?? null);
    return { ok: true };
  }

  @Post('scenario/reset')
  @SetMetadata('roles', ['supervisor'])
  async reset(@Headers('x-role') role?: string) {
    this.needSimulation(role);
    for (const id of Object.keys(this.sim.state)) this.sim.resetPump(id);
    return { ok: true };
  }

  /** Satu siklus manual (dipakai tes dan demo tanpa timer). */
  @Post('scenario/tick')
  @SetMetadata('roles', ['supervisor'])
  async tick(@Headers('x-role') role?: string) { this.needSimulation(role); await this.monitor.tick(); return { ok: true }; }
}
