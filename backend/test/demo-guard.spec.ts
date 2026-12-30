import { ForbiddenException } from '@nestjs/common';
import 'reflect-metadata';
import { AuthGuard } from '../src/auth/auth.guard';
import { ProcurementController } from '../src/procurement/procurement.controller';

type Session = { id: string; active_role: 'teknisi' | 'supervisor' | 'procurement' };

function makeGuard(session: Session, roles?: string[], authEnabled = true) {
  const auth = { enabled: authEnabled, current: async () => null } as any;
  const reflector = {
    getAllAndOverride: (key: string) => (key === 'roles' ? roles : undefined),
  } as any;
  const demo = { resolve: async () => session } as any;
  return new AuthGuard(auth, reflector, demo);
}

function ctx(method: string, url: string) {
  const req: any = { method, originalUrl: url, url, headers: { 'x-mm-client': 'web' } };
  return { req, context: { switchToHttp: () => ({ getRequest: () => req }), getHandler: () => null, getClass: () => null } as any };
}

const supervisorDemo: Session = { id: 'DEMO-1', active_role: 'supervisor' };

describe('AuthGuard demo isolation', () => {
  it.each([
    ['POST', '/api/inventory/SP-001/stock'],
    ['POST', '/api/work-orders/WO-0001/lain'],
    ['GET', '/api/technicians/manage'],
    ['POST', '/api/technicians'],
    ['POST', '/api/chat/lain'],
    ['POST', '/api/cases/C-0001/close'],
    ['POST', '/api/auto'],
    ['GET', '/api/profile'],
  ])('refuses %s %s from a demo session (auth on and off)', async (method, url) => {
    for (const authEnabled of [true, false]) {
      const { context } = ctx(method, url);
      await expect(makeGuard(supervisorDemo, ['supervisor'], authEnabled).canActivate(context)).rejects.toBeInstanceOf(ForbiddenException);
    }
  });

  it.each([
    ['GET', '/api/overview'],
    ['GET', '/api/cases'],
    ['POST', '/api/chat'],
    ['POST', '/api/diagnose'],
    ['POST', '/api/triage'],
    ['POST', '/api/cases/C-0001/approve'],
    ['POST', '/api/cases/C-0001/reject'],
    ['POST', '/api/work-orders/WO-0001/complete'],
    ['POST', '/api/work-orders/WO-0001/assign'],
    ['GET', '/api/technicians'],
    ['POST', '/api/verifications'],
    ['POST', '/api/procurement/purchase-orders'],
    ['POST', '/api/procurement/purchase-orders/PO-0001/approve?x=1'],
    ['POST', '/api/case-history/H-0001/verify'],
  ])('allows %s %s from a demo session', async (method, url) => {
    const { context } = ctx(method, url);
    await expect(makeGuard(supervisorDemo).canActivate(context)).resolves.toBe(true);
  });

  it('lets the demo procurement role through the dispatch route but not supervisor-only routes', async () => {
    const procurement: Session = { id: 'DEMO-2', active_role: 'procurement' };
    const dispatch = ctx('POST', '/api/procurement/purchase-orders/PO-0001/dispatch');
    await expect(makeGuard(procurement, ['supervisor', 'procurement']).canActivate(dispatch.context)).resolves.toBe(true);
    const approve = ctx('POST', '/api/procurement/purchase-orders/PO-0001/approve');
    await expect(makeGuard(procurement, ['supervisor']).canActivate(approve.context)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('declares the procurement role on the dispatch and retry-notification routes', () => {
    const proto = ProcurementController.prototype as any;
    expect(Reflect.getMetadata('roles', proto.dispatchPo)).toEqual(['supervisor', 'procurement']);
    expect(Reflect.getMetadata('roles', proto.retryNotification)).toEqual(['supervisor', 'procurement']);
    expect(Reflect.getMetadata('roles', proto.approvePo)).toEqual(['supervisor']);
  });
});
