import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { CONFIG } from '../src/config';
import { DbModule } from '../src/db/db.module';
import { DbService } from '../src/db/db.service';
import { MembershipModule } from '../src/membership/membership.module';
import { allows, membershipOn, type MembershipSettings } from '../src/membership/membership.policy';

const free: MembershipSettings = { plan: 'free', startedOn: '2026-11-30', machines: '' };
const settings = { ...CONFIG.MEMBERSHIP };
afterEach(() => { Object.assign(CONFIG.MEMBERSHIP, settings); });

describe('membership rules', () => {
  it('is off when no plan is set, or when the setting cannot be read', () => {
    expect(membershipOn({ plan: '', startedOn: '', machines: '' }, '2026-12-26')).toBeNull();
    expect(membershipOn({ ...free, plan: 'gold' }, '2026-12-26')).toBeNull();
    expect(membershipOn({ ...free, startedOn: '' }, '2026-12-26')).toBeNull();
    expect(membershipOn({ ...free, startedOn: '2026-02-31' }, '2026-12-26')).toBeNull();
  });

  it('gives Free three full months, then the basic mode', () => {
    const trial = membershipOn(free, '2027-02-27');
    expect(trial).toMatchObject({ plan: 'free', phase: 'trial', trialEndsOn: '2027-02-28' });
    expect(trial?.limits).toMatchObject({ machines: 1, aiSessions: 50, manuals: 5, workOrdersPerMonth: null, historyDays: 90, exploded3d: true, procurement: true });
    const basic = membershipOn(free, '2027-02-28');
    expect(basic?.phase).toBe('basic');
    expect(basic?.limits).toMatchObject({ machines: 1, aiSessions: 5, manuals: 1, workOrdersPerMonth: 10, historyDays: 30, exploded3d: false, procurement: false });
  });

  it('shares the Pro quota across extra machines and stops at 15', () => {
    const pro = (machines: string) => membershipOn({ plan: 'pro', startedOn: '', machines }, '2026-12-26');
    expect(pro('')?.limits).toMatchObject({ machines: 6, aiSessions: 200, manuals: 25 });
    expect(pro('15')?.limits).toMatchObject({ machines: 15, aiSessions: 200 });
    expect(pro('16')).toBeNull();
    expect(membershipOn({ plan: 'max', startedOn: '', machines: '' }, '2026-12-26')?.limits).toMatchObject({ machines: 20, aiSessions: 1000, manuals: 150 });
  });

  it('never blocks safety work, whatever has run out', () => {
    const basic = membershipOn(free, '2027-06-01');
    const used = { machines: 9, aiSessions: 999, workOrdersThisMonth: 999 };
    for (const action of ['danger_report', 'danger_inspection', 'approval', 'finish_work_order', 'finish_purchase_order', 'sensor_monitoring'] as const) expect(allows(basic, used, action)).toBe(true);
    for (const action of ['ai_session', 'new_work_order', 'new_purchase_order', 'new_machine'] as const) expect(allows(basic, used, action)).toBe(false);
  });

  it('allows commercial actions below the limit and when membership is off', () => {
    const basic = membershipOn(free, '2027-06-01');
    const used = { machines: 0, aiSessions: 4, workOrdersThisMonth: 9 };
    for (const action of ['ai_session', 'new_work_order', 'new_machine'] as const) expect(allows(basic, used, action)).toBe(true);
    expect(allows(null, { machines: 99, aiSessions: 9999, workOrdersThisMonth: 999 }, 'ai_session')).toBe(true);
  });
});

describe('GET /api/membership', () => {
  let app: INestApplication; let db: DbService;
  const ids = ['WO-MEMBER-1', 'WO-MEMBER-2', 'WO-MEMBER-3'];
  const get = (role = 'supervisor') => request(app.getHttpServer()).get('/api/membership').set('x-role', role);
  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [DbModule, MembershipModule] }).compile();
    app = module.createNestApplication(); app.setGlobalPrefix('api');
    app.use((req: { headers: Record<string, string>; demoSession?: unknown }, _res: unknown, next: () => void) => { if (req.headers['x-test-demo']) req.demoSession = { id: 'demo' }; next(); });
    await app.init();
    db = app.get(DbService);
  });
  afterAll(async () => { await db.client.workOrder.deleteMany({ where: { id: { in: ids } } }); await app.close(); });

  it('says membership is off and still lists the plans', async () => {
    CONFIG.MEMBERSHIP.plan = '';
    const { body } = await get().expect(200);
    expect(body.current).toBeNull();
    expect(body.enforced).toBe(false);
    expect(body.plans.map((plan: { id: string }) => plan.id)).toEqual(['free', 'pro', 'max', 'enterprise']);
    expect(body.plans[1]).toMatchObject({ monthlyIdr: 3_000_000, yearlyIdr: 30_000_000 });
  });

  it('counts this month\'s own work orders and leaves AI use empty until it is measured', async () => {
    Object.assign(CONFIG.MEMBERSHIP, { plan: 'pro', startedOn: '', machines: '' });
    const before = (await get().expect(200)).body.usage;
    const now = Date.now() / 1000;
    await db.client.workOrder.createMany({ data: [
      { id: ids[0], status: 'selesai', created_at: now },
      { id: ids[1], status: 'selesai', created_at: now - 40 * 86400 },
      { id: ids[2], status: 'selesai', created_at: now, demo_session_id: 'demo-member' },
    ] });
    const { body } = await get().expect(200);
    expect(body.current).toMatchObject({ plan: 'pro', phase: 'paid' });
    expect(body.usage.workOrdersThisMonth).toBe(before.workOrdersThisMonth + 1);
    expect(body.usage.machines).toBe(await db.client.pump.count());
    expect(body.usage.aiSessions).toBeNull();
  });

  it('is closed to technicians and to demo sessions', async () => {
    await get('teknisi').expect(403);
    await get().set('x-test-demo', '1').expect(403);
  });
});
