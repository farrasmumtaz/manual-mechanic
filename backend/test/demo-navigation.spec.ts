import { INestApplication, UnauthorizedException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { AuthService } from '../src/auth/auth.service';
import { DbService } from '../src/db/db.service';
import { CONFIG } from '../src/config';

// Exercise the production guard with no account login and a real demo cookie.
describe('Demo navigation with account authentication enabled', () => {
  let app: INestApplication;
  let db: DbService;
  const auth = {
    enabled: true,
    current: jest.fn().mockResolvedValue(null),
    accountId: jest.fn().mockRejectedValue(new UnauthorizedException('Account session required')),
  };
  beforeAll(async () => {
    CONFIG.SIM_ENABLED = false; CONFIG.AUTO_AGENT = false;
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(AuthService).useValue(auth).compile();
    app = module.createNestApplication(); app.setGlobalPrefix('api');
    await app.init(); db = app.get(DbService);
  });
  afterAll(async () => { await app?.close(); });

  it('keeps demo navigation authenticated and isolates records between sessions', async () => {
    const a = request.agent(app.getHttpServer()), b = request.agent(app.getHttpServer());
    const first = (await a.post('/api/demo/sessions').set('x-mm-client', 'web').send({ scenario: 'normal_procurement' }).expect(201)).body;
    const second = (await b.post('/api/demo/sessions').set('x-mm-client', 'web').send({ scenario: 'stock_sufficient' }).expect(201)).body;
    const own = await db.client.workOrder.create({ data: { id: 'WO-NAV-A', pump_id: 'Pump-03', title: 'Own demo order', status: 'terbuka', technician_id: 'T-01', demo_session_id: first.id } });
    await db.client.workOrder.create({ data: { id: 'WO-NAV-B', pump_id: 'Pump-03', title: 'Other demo order', status: 'terbuka', demo_session_id: second.id } });
    for (const url of ['/api/records/work-orders?mine=true', '/api/records/work-orders?status=group:active']) {
      const result = await a.get(url).expect(200);
      expect(result.body.items.map((item: { id: string }) => item.id)).toEqual([own.id]);
      expect(result.body.items[0].can_complete).toBe(true);
    }
    const cases = await a.get('/api/records/cases').expect(200);
    expect(cases.body.items.map((item: { id: string }) => item.id)).toEqual([first.seeded.case_id]);
    await a.post('/api/demo/sessions/role').set('x-mm-client', 'web').send({ role: 'supervisor' }).expect(201);
    await a.get('/api/records/work-orders?technician=unassigned').expect(200);
    expect((await a.get('/api/demo/sessions/current').expect(200)).body.active).toBe(true);
    expect(auth.accountId).not.toHaveBeenCalled();
  });

  it('still rejects missing and expired demo sessions', async () => {
    await request(app.getHttpServer()).get('/api/records/work-orders').expect(401);
    const client = request.agent(app.getHttpServer());
    const started = (await client.post('/api/demo/sessions').set('x-mm-client', 'web').send({ scenario: 'normal_procurement' }).expect(201)).body;
    await db.client.demoSession.update({ where: { id: started.id }, data: { expires_at: new Date(0) } });
    await client.get('/api/records/work-orders').expect(401);
  });
});