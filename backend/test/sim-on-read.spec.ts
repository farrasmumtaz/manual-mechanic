import 'reflect-metadata';
import { DbService } from '../src/db/db.service';
import { SimService } from '../src/sim/sim.service';
import { CONFIG } from '../src/config';
import { now, staleReading } from '../src/domain';

const DEMO = 'Pump-TOPUP', REAL = 'Pump-REALTOP';
const previous = { SIM_ENABLED: CONFIG.SIM_ENABLED, SIM_ON_READ: CONFIG.SIM_ON_READ };
const db = new DbService();

const latest = async (id: string) => Number((await db.one<{ ts: number }>('SELECT MAX(ts) AS ts FROM sensor_readings WHERE pump_id=$1', [id]))?.ts ?? 0);
const count = async (id: string) => Number((await db.one<{ n: number }>('SELECT COUNT(*)::int AS n FROM sensor_readings WHERE pump_id=$1', [id]))?.n ?? 0);
const cleanup = async () => {
  await db.prisma.sensorReading.deleteMany({ where: { pump_id: { in: [DEMO, REAL] } } });
  await db.prisma.pump.deleteMany({ where: { id: { in: [DEMO, REAL] } } });
};

beforeAll(async () => { await db.prisma.$connect(); await cleanup(); });
beforeEach(async () => {
  Object.assign(CONFIG, { SIM_ENABLED: false, SIM_ON_READ: true });
  await cleanup();
  await db.prisma.pump.createMany({ data: [{ id: DEMO, name: 'Uji top-up', is_demo: true }, { id: REAL, name: 'Mesin nyata', is_demo: false }] });
  const old = now() - 3600;
  await db.x('INSERT INTO sensor_readings (pump_id, ts, features) VALUES ($1,$3,$4::jsonb), ($2,$3,$4::jsonb)', [DEMO, REAL, old, '{}']);
});
afterAll(async () => { Object.assign(CONFIG, previous); await cleanup(); await db.onModuleDestroy(); });

it('tops up a quiet demo pump to now on read, and leaves real machines alone', async () => {
  const sim = new SimService(db);
  expect(staleReading(await latest(DEMO))).toBeTruthy();
  const rows = await sim.recent(DEMO, 1);
  expect(staleReading(rows[0].ts)).toBeNull();
  expect(now() - rows[0].ts).toBeLessThan(5);
  expect(await count(DEMO)).toBe(41);
  expect(Object.keys(rows[0].features).length).toBeGreaterThan(0);
  expect(await count(REAL)).toBe(1);
  expect(staleReading(await latest(REAL))).toBeTruthy();
});

it('writes nothing again within the throttle window or while data is fresh', async () => {
  const sim = new SimService(db);
  expect(await sim.topUp()).toBeGreaterThanOrEqual(40);
  expect(await sim.topUp()).toBe(0);
  expect(await new SimService(db).topUp()).toBe(0);
  expect(await count(DEMO)).toBe(41);
});

it('stays off unless SIM_ON_READ is set, and never runs beside the ticking simulator', async () => {
  CONFIG.SIM_ON_READ = false;
  expect(await new SimService(db).topUp()).toBe(0);
  Object.assign(CONFIG, { SIM_ENABLED: true, SIM_ON_READ: true });
  expect(await new SimService(db).topUp()).toBe(0);
  expect(await count(DEMO)).toBe(1);
});
