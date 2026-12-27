import { Injectable, Logger } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import { CONFIG } from '../config';
import { DEMO_FAULTS, DEMO_PUMP, demoScope } from '../demo-scope';
import { CLOCK_SKEW_SECONDS, COMP_KEYS, DISPLAY_SENSORS, asObj, now } from '../domain';
import { DbService } from '../db/db.service';

type Vec = number[];
interface Profiles {
  source: string; features: string[]; healthy: Vec[]; banks: Record<string, Record<string, Vec[]>>;
  sensors: Record<string, { name: string; unit: string; min?: number; max?: number }>;
  components: Record<string, { name: string; levels: number[]; meaning: Record<string, string> }>;
}
export interface Reading { id?: string; ts: number; features: Record<string, number> }
interface PumpSim { fault: string | null; severity: number; rate: number; dropout: string | null }

const KEEP = 240;
/** Seconds between top-ups, and the quiet gap that triggers one. */
const TOP_UP_EVERY = 30;
/** Readings written per pump in one top-up: enough for the model window (CONFIG.WINDOW). */
const TOP_UP_MAX = 40;
const TOP_UP_LOCK = 157002;
/** Longest wait for another instance's top-up. After that the reader gets the old data, which is labelled as old. */
const TOP_UP_WAIT = '5s';
/** Seconds before a failed top-up is tried again, so one page load does not mix failed and retried machines. */
const TOP_UP_RETRY = 5;
/** Jumlah siklus terakhir yang rusak pada mesin contoh sesi demo. */
const DEMO_FAULT_CYCLES = 12;

/**
 * Simulator sensor: memutar ulang siklus NYATA dari bank profiles.json (diekspor oleh ml/train.py; untuk putar ulang demo, bukan evaluasi).
 * Gangguan berkembang bertahap: severity naik, bank tingkat kerusakan yang dipakai ikut naik.
 */
@Injectable()
export class SimService {
  private log = new Logger('Sim');
  profiles!: Profiles;
  nominalMap: Record<string, number> = {};
  state: Record<string, PumpSim> = {};
  private ring: Record<string, Reading[]> = {};
  private tickN = 0;
  private lastTopUp = 0;
  private filling: Promise<number> | null = null;

  constructor(private db: DbService) {
    const p = path.join(CONFIG.ASSETS_DIR, 'profiles.json');
    if (!fs.existsSync(p)) throw new Error(`profiles.json tidak ada di ${p}. Jalankan: cd ml && python train.py --demo`);
    this.profiles = JSON.parse(fs.readFileSync(p, 'utf8'));
    const f = this.profiles.features;
    f.forEach((name, j) => {
      const col = this.profiles.healthy.map((r) => r[j]);
      this.nominalMap[name] = col.reduce((a, b) => a + b, 0) / (col.length || 1);
    });
  }

  vec2obj(v: Vec): Record<string, number> {
    const o: Record<string, number> = {};
    this.profiles.features.forEach((n, i) => (o[n] = v[i]));
    return o;
  }

  async init(pumpIds: string[]) {
    for (const id of pumpIds) {
      this.state[id] = { fault: null, severity: 0, rate: 0, dropout: null };
      if (!CONFIG.SIM_ENABLED) continue;
      const rows = await this.db.q('SELECT ts, features FROM sensor_readings WHERE pump_id=$1 ORDER BY id DESC LIMIT $2', [id, KEEP]);
      this.ring[id] = rows.reverse().map((r: any) => ({ ts: Number(r.ts), features: asObj(r.features) }));
    }
    if (!CONFIG.SIM_ENABLED) return;
    for (const id of pumpIds) {
      if (this.ring[id].length < 40) {
        const t0 = now() - 40 * CONFIG.TICK_SECONDS;
        for (let i = 0; i < 40; i++) await this.push(id, this.sample(id, true), t0 + i * CONFIG.TICK_SECONDS);
      }
    }
  }

  private pick(a: Vec[]): Vec { return a[Math.floor(Math.random() * a.length)]; }

  private sample(id: string, forceHealthy = false): Record<string, number> {
    const s = this.state[id];
    let v: Vec;
    if (!forceHealthy && s?.fault && s.severity > 0) {
      const lv = Object.keys(this.profiles.banks[s.fault] || {}).sort((a, b) => this.sevOf(s.fault!, a) - this.sevOf(s.fault!, b));
      if (lv.length) {
        const idx = Math.min(lv.length - 1, Math.max(0, Math.ceil(s.severity * lv.length) - 1));
        v = this.pick(this.profiles.banks[s.fault][lv[idx]]);
      } else v = this.pick(this.profiles.healthy);
    } else v = this.pick(this.profiles.healthy);
    const o = this.vec2obj(v);
    if (!forceHealthy && s?.dropout) { o[`${s.dropout}_mean`] = 0; o[`${s.dropout}_std`] = 0; }
    return o;
  }

  private sevOf(comp: string, level: string) {
    const lv = this.profiles.components[comp].levels;
    return lv.indexOf(Number(level)) / (lv.length - 1);
  }

  private async push(id: string, features: Record<string, number>, ts = now()) {
    const arr = (this.ring[id] ||= []);
    arr.push({ ts, features });
    if (arr.length > KEEP) arr.shift();
    await this.db.x('INSERT INTO sensor_readings (pump_id, ts, features) VALUES ($1,$2,$3::jsonb)', [id, ts, JSON.stringify(features)]);
  }

  /** Satu siklus baru untuk semua pompa. */
  async stepAll() {
    this.tickN++;
    for (const id of Object.keys(this.state)) {
      const s = this.state[id];
      if (s.fault) s.severity = Math.min(1, s.severity + s.rate);
      await this.push(id, this.sample(id));
    }
    if (this.tickN % 50 === 0) await this.prune();
  }

  private async prune() {
    await this.db.x('DELETE FROM sensor_readings WHERE id IN (SELECT id FROM (SELECT s.id, ROW_NUMBER() OVER (PARTITION BY s.pump_id ORDER BY s.id DESC) rn FROM sensor_readings s JOIN pumps p ON p.id = s.pump_id WHERE p.is_demo) t WHERE rn > $1)', [KEEP]);
  }

  /**
   * SIM_ON_READ: no process ticks on a serverless host, so demo pumps whose data went quiet get healthy readings up to now.
   * Runs at most every TOP_UP_EVERY seconds per instance; an advisory lock keeps two instances from writing the same span.
   * Every reader waits for a running top-up. Only a reader inside a transaction does not: it may hold the connection the top-up needs.
   */
  async topUp(): Promise<number> {
    if (CONFIG.SIM_ENABLED || !CONFIG.SIM_ON_READ) return 0;
    if (this.db.inTransaction) return this.fill(true);
    this.filling ??= this.fill(false).finally(() => { this.filling = null; });
    return this.filling;
  }

  private async fill(nested: boolean): Promise<number> {
    if (now() - this.lastTopUp < TOP_UP_EVERY) return 0;
    try {
      const written = await this.db.transaction(async () => {
        if (nested) {
          const lock = await this.db.one<{ ok: boolean }>(`SELECT pg_try_advisory_xact_lock(${TOP_UP_LOCK}) AS ok`);
          if (!lock?.ok) return 0;
        } else {
          await this.db.x(`SET LOCAL lock_timeout = '${TOP_UP_WAIT}'`);
          await this.db.q(`SELECT pg_advisory_xact_lock(${TOP_UP_LOCK})::text`);
        }
        // Read the clock and the gaps after the lock: another instance may have filled them meanwhile.
        const t = now();
        // A row dated in the future must not count as recent data, or it would block every later top-up.
        const pumps = await this.db.q<{ id: string; last: number | null }>('SELECT p.id, (SELECT MAX(s.ts) FROM sensor_readings s WHERE s.pump_id = p.id AND s.ts <= $1) AS last FROM pumps p WHERE p.is_demo ORDER BY p.id', [t + CLOCK_SKEW_SECONDS]);
        const rows: [string, number, string][] = [];
        for (const pump of pumps) {
          const gap = t - (pump.last == null ? 0 : Number(pump.last));
          if (gap < TOP_UP_EVERY) continue;
          const n = Math.min(TOP_UP_MAX, Math.floor(gap / CONFIG.TICK_SECONDS));
          for (let i = 0; i < n; i++) rows.push([pump.id, t - (n - 1 - i) * CONFIG.TICK_SECONDS, JSON.stringify(this.sample(pump.id, true))]);
        }
        if (!rows.length) return 0;
        const values = rows.map((_, i) => `($${i * 3 + 1},$${i * 3 + 2},$${i * 3 + 3}::jsonb)`).join(',');
        await this.db.x(`INSERT INTO sensor_readings (pump_id, ts, features) VALUES ${values}`, rows.flat());
        await this.prune();
        return rows.length;
      });
      // A nested top-up is not committed yet and can still roll back, so it must not make other readers skip theirs.
      if (!nested) this.lastTopUp = now();
      return written;
    } catch (error) {
      // A failed top-up must never break the read that triggered it: the old data stays, labelled as old.
      if (!nested) this.lastTopUp = now() - TOP_UP_EVERY + TOP_UP_RETRY;
      this.log.error(`Top-up data simulasi gagal: ${error instanceof Error ? error.message : String(error)}`);
      return 0;
    }
  }

  /** Pembacaan mesin contoh pada sesi demo: sehat, lalu rusak pada siklus terakhir. Tidak ditulis ke database. */
  private demoReadings(limit: number): Reading[] | null {
    const scope = demoScope();
    const fault = scope && DEMO_FAULTS[scope.scenario];
    if (!fault) return null;
    const t = now(), { healthy, banks } = this.profiles;
    return Array.from({ length: limit }, (_, i) => {
      const age = limit - 1 - i, broken = age < DEMO_FAULT_CYCLES;
      const bank = broken && 'bank' in fault ? banks[fault.bank][fault.level] : healthy;
      const features = this.vec2obj(bank[age % bank.length]);
      if (broken && 'dropout' in fault) { features[`${fault.dropout}_mean`] = 0; features[`${fault.dropout}_std`] = 0; }
      return { id: `demo:${scope.scenario}:${age}`, ts: t - age * CONFIG.TICK_SECONDS, features };
    });
  }

  async recent(id: string, n: number): Promise<Reading[]> {
    const limit = Math.max(1, Math.min(Number.isFinite(n) ? Math.trunc(n) : 1, 300));
    const demo = id === DEMO_PUMP ? this.demoReadings(limit) : null;
    if (demo) return demo;
    if (CONFIG.SIM_ENABLED && this.state[id]) {
      if (!this.ring[id]) {
        const rows = await this.db.q('SELECT ts, features FROM sensor_readings WHERE pump_id=$1 ORDER BY id DESC LIMIT $2', [id, KEEP]);
        this.ring[id] = rows.reverse().map((r: any) => ({ ts: Number(r.ts), features: asObj(r.features) }));
      }
      return this.ring[id].slice(-limit);
    }
    await this.topUp();
    // Serverless instances must read committed data rather than another instance's old snapshot.
    const rows = await this.db.q<{ id: bigint; ts: number; features: unknown }>('SELECT id, ts, features FROM sensor_readings WHERE pump_id=$1 ORDER BY id DESC LIMIT $2', [id, limit]);
    return rows.reverse().map(row => ({
      id: String(row.id), ts: Number(row.ts), features: asObj(row.features, {}) as Record<string, number>,
    }));
  }

  display(features: Record<string, number>): Record<string, number> {
    const o: Record<string, number> = {};
    for (const s of DISPLAY_SENSORS) o[s] = Math.round(features[`${s}_mean`] * 1000) / 1000;
    return o;
  }

  nominalDisplay(): Record<string, number> {
    const o: Record<string, number> = {};
    for (const s of DISPLAY_SENSORS) o[s] = Math.round(this.nominalMap[`${s}_mean`] * 1000) / 1000;
    return o;
  }

  startFault(id: string, comp: string, rate = 0.07, severity = 0) {
    if (!this.state[id] || !COMP_KEYS.includes(comp as any)) return false;
    this.state[id] = { fault: comp, severity: Math.max(0, Math.min(1, severity)), rate, dropout: this.state[id].dropout };
    return true;
  }
  setDropout(id: string, sensor: string | null) { if (this.state[id]) this.state[id].dropout = sensor; }
  resetPump(id: string) { if (this.state[id]) this.state[id] = { fault: null, severity: 0, rate: 0, dropout: null }; }

  /** Persist demo recovery inside the work-order transaction; publish memory only after commit. */
  async recover(id: string, n = 5): Promise<Reading[]> {
    if (!this.state[id]) return [];
    const readings: Reading[] = [];
    const t = now();
    for (let i = 0; i < n; i++) {
      const reading = { ts: t - (n - 1 - i) * CONFIG.TICK_SECONDS, features: this.sample(id, true) };
      await this.db.x('INSERT INTO sensor_readings (pump_id, ts, features) VALUES ($1,$2,$3::jsonb)', [id, reading.ts, JSON.stringify(reading.features)]);
      readings.push(reading);
    }
    return readings;
  }

  applyRecovery(id: string, readings: Reading[]): void {
    this.resetPump(id);
    this.ring[id] = [...(this.ring[id] || []), ...readings].slice(-KEEP);
  }

  /** Skenario demo: Pump-02 pendingin menurun bertahap (jalur otomatis), Pump-03 kebocoran pompa berat mendadak (jalur persetujuan). */
  startScenario() {
    this.startFault('Pump-02', 'cooler', 0.06);
    this.startFault('Pump-03', 'pump', 0, 1);
  }
}
