import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { readingIsFresh } from '../src/agent/assessment';
import { CONFIG } from '../src/config';
import { DbService } from '../src/db/db.service';
import { now, staleReading } from '../src/domain';
import { MonitorService } from '../src/monitor/monitor.service';
import { StatusStore } from '../src/monitor/status.store';
import { ComponentsService } from '../src/procurement/components.service';
import { SimService } from '../src/sim/sim.service';

/**
 * PGlite runs one transaction at a time, which hides races between connections. Point SENSOR_TEST_DATABASE_URL at a throwaway
 * PostgreSQL with the migrations applied to run the same tests on parallel connections. The sensor readings in it are deleted.
 */
const REAL_PG = process.env.SENSOR_TEST_DATABASE_URL;
const onRealPostgres = REAL_PG ? it : it.skip;
const SIX = ['Pump-01', 'Pump-02', 'Pump-03', 'Pump-04', 'Pump-05', 'Pump-06'], REAL = 'Pump-REALFRESH';
const ALL_NORMAL = Object.fromEntries(SIX.map((id) => [id, 'normal'])), ALL_STALE = Object.fromEntries(SIX.map((id) => [id, 'stale']));
const previousConfig = { SIM_ENABLED: CONFIG.SIM_ENABLED, SIM_ON_READ: CONFIG.SIM_ON_READ, DATABASE_URL: CONFIG.DATABASE_URL };
const previousPool = process.env.DB_POOL_MAX;

let a: DbService, b: DbService;
const tools = {
  check_sensor_validity: async () => ({ valid: true, suspect_sensors: [] }),
  analyze: async () => ({ label: 'normal', confidence: 0.99, flags: [], is_anomaly: false, anomaly_score: 0, threshold: -0.5, components: {} }),
};
/** One backend instance: its own simulator, monitor and status memory. */
const instance = (db: DbService) => {
  const sim = new SimService(db), status = new StatusStore();
  const monitor = new MonitorService(db, sim, tools as never, {} as never, {} as never, {} as never, status);
  const view = () => Object.fromEntries(SIX.map((id) => [id, status.map[id]?.stale ? 'stale' : status.map[id]?.state]));
  return { sim, status, monitor, view };
};
const quietFor = async (seconds: number) => {
  await a.x('DELETE FROM sensor_readings');
  await a.x("INSERT INTO sensor_readings (pump_id, ts, features) SELECT id, $1, '{}'::jsonb FROM pumps", [now() - seconds]);
};
/** Other specs leave machines in the shared test database, so only these are counted. */
const rowsPerPump = async () => Object.fromEntries((await a.q<{ pump_id: string; n: number }>('SELECT pump_id, COUNT(*)::int AS n FROM sensor_readings WHERE pump_id = ANY($1) GROUP BY pump_id', [[...SIX, REAL]])).map((r) => [r.pump_id, Number(r.n)]));
const failInsert = (db: DbService) => {
  const real = db.x.bind(db);
  return jest.spyOn(db, 'x').mockImplementation(async (sql, params) => { if (sql.startsWith('INSERT INTO sensor_readings')) throw new Error('disk penuh'); return real(sql, params); });
};

beforeAll(async () => {
  if (REAL_PG) { CONFIG.DATABASE_URL = REAL_PG; process.env.DB_POOL_MAX = process.env.SENSOR_TEST_POOL ?? '5'; }
  a = new DbService(); b = new DbService();
  await a.onModuleInit();
  await b.prisma.$connect();
  await a.x("INSERT INTO pumps (id, name, is_demo) VALUES ($1, 'Mesin nyata', false) ON CONFLICT DO NOTHING", [REAL]);
});
beforeEach(() => { Object.assign(CONFIG, { SIM_ENABLED: false, SIM_ON_READ: true }); });
afterEach(() => jest.restoreAllMocks());
afterAll(async () => {
  Object.assign(CONFIG, previousConfig);
  await a.x('DELETE FROM sensor_readings');
  await a.x('DELETE FROM pumps WHERE id=$1', [REAL]);
  await Promise.all([a.onModuleDestroy(), b.onModuleDestroy()]);
  process.env.DB_POOL_MAX = previousPool;
});

describe('readers during a top-up', () => {
  it('makes every concurrent reader wait until the top-up is committed', async () => {
    let commit!: () => void;
    const gate = new Promise<void>((resolve) => { commit = resolve; });
    let committed = false, transactions = 0;
    const db = {
      inTransaction: false,
      transaction: async (work: () => Promise<number>) => { transactions++; const n = await work(); await gate; committed = true; return n; },
      one: async () => ({ ok: true }), x: async () => {},
      q: async (sql: string) => sql.includes('FROM pumps') ? [{ id: 'Pump-01', last: now() - 3600 }]
        : sql.includes('LIMIT') ? [{ id: 1n, ts: committed ? now() : now() - 3600, features: {} }] : [],
    };
    const sim = new SimService(db as never);
    const reads = Promise.all(SIX.map((id) => sim.recent(id, 1)));
    await new Promise((resolve) => setTimeout(resolve, 20));
    commit();
    expect((await reads).map(([row]) => staleReading(row.ts))).toEqual(SIX.map(() => null));
    expect(transactions).toBe(1);
  });

  it.each([20, 599, 610, 3600, 86400])('shows all six machines the same way on the first load after %i quiet seconds', async (seconds) => {
    await quietFor(seconds);
    const one = instance(a);
    await one.monitor.refreshStatus();
    expect(one.view()).toEqual(ALL_NORMAL);
  });

  it('agrees across two instances and other endpoints, without writing the same span twice', async () => {
    for (let round = 0; round < 5; round++) {
      await quietFor(3600);
      const one = instance(a), two = instance(b);
      const [, , ...reads] = await Promise.all([one.monitor.refreshStatus(), two.monitor.refreshStatus(), ...SIX.flatMap((id) => [one.sim.recent(id, 1), two.sim.recent(id, 1)])]);
      expect(one.view()).toEqual(ALL_NORMAL);
      expect(two.view()).toEqual(ALL_NORMAL);
      expect((reads as { ts: number }[][]).map(([row]) => staleReading(row.ts))).toEqual(Array(12).fill(null));
      expect(await rowsPerPump()).toEqual({ ...Object.fromEntries(SIX.map((id) => [id, 41])), [REAL]: 1 });
    }
  });

  it('never fills a real machine: its old reading keeps its own time and stays old', async () => {
    await quietFor(3600);
    const before = await a.q('SELECT id, ts FROM sensor_readings WHERE pump_id=$1', [REAL]);
    const one = instance(a);
    await one.monitor.refreshStatus();
    expect(one.status.map[REAL]).toMatchObject({ state: 'tidak ada data', stale: true });
    expect(await a.q('SELECT id, ts FROM sensor_readings WHERE pump_id=$1', [REAL])).toEqual(before);
  });

  it('does not deadlock inside a transaction, and a rolled back top-up is done again by the next reader', async () => {
    await quietFor(3600);
    const one = instance(a);
    await expect(a.transaction(async () => {
      expect(staleReading((await one.sim.recent('Pump-01', 1))[0].ts)).toBeNull();
      throw new Error('batal');
    })).rejects.toThrow('batal');
    await one.monitor.refreshStatus();
    expect(one.view()).toEqual(ALL_NORMAL);
  });
});

describe('when the top-up fails', () => {
  it('keeps the page working, shows all six machines as old, does not retry in a storm, then recovers', async () => {
    await quietFor(3600);
    const error = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const broken = failInsert(a), one = instance(a);
    await Promise.all([one.monitor.refreshStatus(), ...SIX.map((id) => one.sim.recent(id, 1))]);
    expect(one.view()).toEqual(ALL_STALE);
    expect(broken.mock.calls.filter(([sql]) => sql.startsWith('INSERT'))).toHaveLength(1);
    expect(error).toHaveBeenCalledWith(expect.stringContaining('disk penuh'));
    expect((await rowsPerPump())['Pump-01']).toBe(1);

    broken.mockRestore();
    const later = Date.now() + 6000;
    jest.spyOn(Date, 'now').mockImplementation(() => later);
    await one.monitor.refreshStatus();
    expect(one.view()).toEqual(ALL_NORMAL);
  });

  onRealPostgres('stops waiting for a stuck instance and shows the old data as old', async () => {
    await quietFor(3600);
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    let release!: () => void;
    const held = new Promise<void>((resolve) => { release = resolve; });
    let locked!: () => void;
    const ready = new Promise<void>((resolve) => { locked = resolve; });
    const stuck = b.transaction(async () => { await b.q('SELECT pg_advisory_xact_lock(157002)::text'); locked(); await held; });
    await ready;
    const one = instance(a), started = Date.now();
    try { await one.monitor.refreshStatus(); } finally { release(); await stuck; }
    expect(one.view()).toEqual(ALL_STALE);
    expect(Date.now() - started).toBeLessThan(9000);
  });
});

describe('sensor time', () => {
  it.each([
    ['now', 0, null], ['a clock 30 s ahead', 30, null], ['599 s old', -599, null],
    ['601 s old', -601, /kedaluwarsa \(terakhir 10 menit lalu\)/], ['2 minutes ahead', 120, /tidak valid/], ['1 day ahead', 86400, /tidak valid/],
  ])('%s', (_, offset, expected) => {
    const message = staleReading(now() + offset);
    if (expected) expect(message).toMatch(expected); else expect(message).toBeNull();
    expect(readingIsFresh({ reading_ts: now() + offset })).toBe(!expected);
  });

  it.each([NaN, Infinity, -Infinity, Date.now()])('%s is never fresh', (ts) => {
    expect(staleReading(ts)).toBe('waktu pencatatan sensor tidak valid');
    expect(readingIsFresh({ reading_ts: ts })).toBe(false);
  });

  it('does not show a real machine with a future reading as healthy, on the map or per part', async () => {
    await quietFor(20);
    await a.x("INSERT INTO sensor_readings (pump_id, ts, features) VALUES ($1, $2, '{}'::jsonb)", [REAL, now() + 86400]);
    const one = instance(a);
    await one.monitor.refreshStatus();
    expect(one.status.map[REAL]).toMatchObject({ state: 'tidak ada data', stale: true, stale_reason: 'waktu pencatatan sensor tidak valid' });

    const part = { id: 'CMP-X', component_key: 'pump', ml_target: 'pump', pump_id: REAL };
    const db = { client: { technicalVerification: { findFirst: async () => null } } };
    const components = Object.assign(Object.create(ComponentsService.prototype), { db, sim: one.sim, status: one.status });
    const summary = await components.buildSummary({ id: REAL }, part, null);
    expect(summary).toMatchObject({ data_quality: 'invalid', data_age_sec: null, last_checked_at: null });
    expect(summary.display_state).not.toBe('hijau');
  });

  it('is not blocked by a simulated reading dated in the future', async () => {
    await quietFor(3600);
    await a.x("INSERT INTO sensor_readings (pump_id, ts, features) VALUES ('Pump-04', $1, '{}'::jsonb)", [now() + 86400]);
    const one = instance(a);
    await one.monitor.refreshStatus();
    expect(one.view()).toEqual(ALL_NORMAL);
  });
});
