import { Injectable, Logger, OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { AgentService } from '../agent/agent.service';
import { CaseStore } from '../agent/case.store';
import { CONFIG } from '../config';
import { DbService } from '../db/db.service';
import { DEMO_PUMP, demoScope, runOutsideDemo } from '../demo-scope';
import { now, staleReading } from '../domain';
import { RagService } from '../rag/rag.service';
import { SimService } from '../sim/sim.service';
import { ToolsService } from '../tools/tools.service';
import { multipleFaults } from '../agent/decision.policy';
import { classifyStatusState, PumpStatus, StatusStore } from './status.store';

/** Tanpa timer, satu instance memeriksa pemicu agent otomatis paling sering tiap jeda ini. */
const READ_AUTO_EVERY = 30;
/** Jeda sebelum mesin contoh sesi demo dinilai ulang setelah layanan ML gagal, dalam detik. */
const DEMO_RETRY = 10;
/** Pada jalur tanpa timer, unit yang sama tidak didiagnosis ulang otomatis sebelum jeda ini. */
const READ_AUTO_COOLDOWN = 1800;

/** Monitor: tiap siklus bangkitkan data, hitung status tiap unit, picu agent otomatis bila perlu. */
@Injectable()
export class MonitorService implements OnApplicationBootstrap, OnModuleDestroy {
  private log = new Logger('Monitor');
  private timer: NodeJS.Timeout | null = null;
  private busy = false;
  private refreshing: Promise<void> | null = null;
  private lastReadAuto = 0;
  private readonly demoChecks = new Map<string, { at: number; done: Promise<void> }>();

  constructor(private db: DbService, private sim: SimService, private tools: ToolsService, private agent: AgentService,
    private cases: CaseStore, private rag: RagService, private status: StatusStore) {}

  async onApplicationBootstrap() {
    this.status.auto.enabled = CONFIG.AUTO_AGENT;
    const pumps = await this.db.q('SELECT id FROM pumps WHERE is_demo ORDER BY id');
    await this.sim.init(pumps.map((p: any) => p.id));
    if (CONFIG.SIM_ENABLED && CONFIG.DEMO_SCENARIO) {
      this.sim.startScenario();
      this.log.log('Skenario demo aktif: pendingin Pump-02 dan kebocoran Pump-03.');
    }
    await this.rag.build();
    // Serverless auth/startup must not wait for remote ML; overview loads status on demand.
    if (CONFIG.SIM_ENABLED) await this.refreshStatus();
    if (CONFIG.SIM_ENABLED) {
      this.timer = setInterval(() => this.tick().catch((e) => this.log.error(e)), CONFIG.TICK_SECONDS * 1000);
      this.log.log(`Simulator aktif, siklus tiap ${CONFIG.TICK_SECONDS} dtk`);
    }
  }

  onModuleDestroy() { if (this.timer) clearInterval(this.timer); }

  async computeStatus(pumpId: string): Promise<PumpStatus> {
    const rows = await this.sim.recent(pumpId, 1);
    if (!rows.length) return { state: 'tidak ada data' };
    const latest = this.sim.display(rows[0].features);
    const stale = staleReading(rows[0].ts);
    if (stale) return { state: 'tidak ada data', stale: true, stale_reason: stale, latest };
    const valid = await this.tools.check_sensor_validity({ pump_id: pumpId });
    if (!valid.valid) return { state: 'sensor', label: 'sensor', confidence: 0, suspect: valid.suspect_sensors, latest };
    const an: any = await this.tools.analyze(pumpId);
    if (an.error) return { state: 'ml_error', error: an.error, latest };
    const state = classifyStatusState(an);
    return {
      state, label: an.label, confidence: an.confidence, anomaly_score: an.anomaly_score, threshold: an.threshold,
      is_anomaly: an.is_anomaly, probs: an.probs, flags: an.flags, components: an.components, multiple_faults: multipleFaults(an.components), out_of_range: an.out_of_range, latest,
    };
  }

  /** Sensor mesin contoh tetap sama selama sesi, jadi cukup dinilai sekali per skenario. */
  async ensureDemoStatus() {
    const scope = demoScope();
    const current = this.status.map[DEMO_PUMP];
    if (!scope || (current && current.state !== 'ml_error')) return;
    // Permintaan yang datang bersamaan menunggu pemeriksaan yang sama; layanan ML yang gagal dicoba lagi setelah jeda.
    let check = this.demoChecks.get(scope.scenario);
    if (!check || now() - check.at > DEMO_RETRY) {
      check = { at: now(), done: this.computeStatus(DEMO_PUMP).then((status) => { this.status.map[DEMO_PUMP] = status; }) };
      this.demoChecks.set(scope.scenario, check);
    }
    await check.done;
  }

  async refreshStatus() {
    if (this.refreshing) return this.refreshing;
    this.refreshing = runOutsideDemo(() => this.updateStatus());
    try { await this.refreshing; } finally { this.refreshing = null; }
  }

  private async updateStatus() {
    const pumps = await this.db.q('SELECT id FROM pumps ORDER BY id');
    for (let i = 0; i < pumps.length; i += 3) {
      await Promise.all(pumps.slice(i, i + 3).map(async p => { this.status.map[p.id] = await this.computeStatus(p.id); }));
    }
  }

  async hasOpenWork(pumpId: string) {
    return !!(await this.db.one("SELECT id FROM work_orders WHERE pump_id=$1 AND demo_session_id IS NULL AND status NOT IN ('selesai','dibatalkan')", [pumpId]));
  }

  async tick() {
    if (this.busy) return;
    this.busy = true;
    try {
      await this.sim.stepAll();
      await this.refreshStatus();
      if (this.status.auto.enabled) await this.diagnoseFlagged(30);
    } finally {
      this.busy = false;
    }
  }

  /** Host serverless tidak punya timer, jadi pembacaan overview yang memeriksa unit dan memicu agent otomatis. */
  refreshOnRead() { return runOutsideDemo(() => this.refreshAndDiagnose()); }

  private async refreshAndDiagnose() {
    await this.refreshStatus();
    try {
      const saved = await this.db.client.auditEvent.findFirst({ where: { entity_type: 'monitor', entity_id: 'auto' }, orderBy: { id: 'desc' }, select: { changes: true } });
      if (saved) this.status.auto.enabled = (saved.changes as { enabled?: boolean } | null)?.enabled === true;
      if (!this.status.auto.enabled || this.busy || now() - this.lastReadAuto < READ_AUTO_EVERY) return;
      this.lastReadAuto = now();
      this.busy = true;
      try { await this.diagnoseFlagged(READ_AUTO_COOLDOWN, 1); } finally { this.busy = false; }
    } catch (error: unknown) { this.log.error(`Agent otomatis dilewati: ${error instanceof Error ? error.message : String(error)}`); }
  }

  /** Pilihan supervisor disimpan di database karena memori instance serverless tidak dipakai bersama. */
  async setAuto(enabled: boolean, role: string) {
    await this.db.client.auditEvent.create({ data: { actor: role, actor_role: role, action: 'auto_monitoring_changed', entity_type: 'monitor', entity_id: 'auto', changes: { enabled }, outcome: 'success' } });
    this.status.auto.enabled = enabled;
  }

  private async diagnoseFlagged(cooldown: number, limit = Infinity) {
    const t = now();
    let started = 0;
    for (const [pid, st] of Object.entries(this.status.map)) {
      // Agent otomatis hanya dipicu oleh pola gangguan, ambang kritis, atau sensor bermasalah.
      const pattern = st.state === 'waspada' && st.label && st.label !== 'normal';
      if (!(st.state === 'kritis' || st.state === 'sensor' || pattern)) continue;
      if ((await this.hasOpenWork(pid)) || (await this.cases.openFor(pid))) continue;
      const last = await this.db.one('SELECT created_at FROM cases WHERE pump_id=$1 AND demo_session_id IS NULL ORDER BY created_at DESC', [pid]);
      if (last && t - Number(last.created_at) < cooldown) continue;
      if (started++ >= limit) return;
      try { await this.agent.diagnose(pid, '', 'auto'); }
      catch (error: unknown) { this.log.error(`Diagnosis otomatis gagal untuk ${pid}: ${error instanceof Error ? error.message : String(error)}`); }
    }
  }
}
