import { CanActivate, ExecutionContext, ForbiddenException, Injectable, Optional, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { AuthService } from './auth.service';
import { allowedOrigins } from '../security/http-security';
import { DemoSessionService } from '../procurement/demo-session.service';

const DEMO_BLOCKED_PREFIXES = ['/api/profile', '/api/technicians', '/api/auto', '/api/scenario', '/api/developer/performance'];
/**
 * Mutations a demo session may perform. Every service behind these prefixes scopes its writes
 * by demo_session_id. Any other write (stock adjustment, team management) would touch operational data and is refused.
 * The agent paths are allowed because DemoScopeInterceptor keeps everything they save inside the session.
 */
const DEMO_WRITE_PREFIXES = ['/api/demo/', '/api/verifications', '/api/procurement/', '/api/case-history/'];
const DEMO_AGENT_PATHS = /^\/api\/(?:chat|danger-reports|diagnose|review-requests|triage|cases\/[^/]+\/(?:answer|approve|reject)|work-orders\/[^/]+\/(?:assign|complete))$/;
const READ_METHODS = ['GET', 'HEAD', 'OPTIONS'];

/** Throws when a request made with a demo session would reach operational endpoints. */
export function assertDemoRequestAllowed(req: Request): void {
  const path = (req.originalUrl || req.url || '').split('?')[0];
  // Daftar teknisi contoh untuk dipilih supervisor; pengelolaan tim tetap tertutup.
  if (req.method === 'GET' && path === '/api/technicians') return;
  if (DEMO_BLOCKED_PREFIXES.some((prefix) => path.startsWith(prefix))) {
    throw new ForbiddenException('Endpoint operasional tidak dapat diakses dari sesi demo.');
  }
  if (!READ_METHODS.includes(req.method) && !DEMO_AGENT_PATHS.test(path) && !DEMO_WRITE_PREFIXES.some((prefix) => path === prefix.replace(/\/$/, '') || path.startsWith(prefix))) {
    throw new ForbiddenException('Sesi demo hanya dapat mengubah data sandbox demo, bukan data operasional.');
  }
}

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly auth: AuthService,
    private readonly reflector: Reflector,
    @Optional() private readonly demo?: DemoSessionService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<Request>();
    if (!this.auth.enabled) {
      if (this.demo) {
        const session = await this.demo.resolve(req).catch(() => null);
        if (session) {
          if (!this.reflector.getAllAndOverride<boolean>('public', [context.getHandler(), context.getClass()])) assertDemoRequestAllowed(req);
          (req as any).demoSession = session;
          req.headers['x-role'] = session.active_role;
        }
      }
      return true;
    }
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && req.headers['x-mm-client'] !== 'web') throw new ForbiddenException('Header permintaan tidak valid.');
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && req.headers.origin && !allowedOrigins().has(req.headers.origin)) throw new ForbiddenException('Origin tidak diizinkan.');
    if (this.reflector.getAllAndOverride<boolean>('public', [context.getHandler(), context.getClass()])) return true;

    const user = await this.auth.current(req);
    const roles = this.reflector.getAllAndOverride<readonly string[]>('roles', [context.getHandler(), context.getClass()]);
    if (user) {
      if (roles && !roles.includes(user.role) && !(user.role === 'owner' && roles.includes('supervisor'))) throw new ForbiddenException('Peran akun tidak memiliki izin.');
      // The role is derived from the authenticated session, never from client input.
      req.headers['x-role'] = user.role;
      return true;
    }

    // Isolated Demo Mode fallback: only when a valid backend-issued DemoSession cookie exists
    const demoSession = this.demo ? await this.demo.resolve(req) : null;
    if (demoSession) {
      assertDemoRequestAllowed(req);
      if (roles && !roles.includes(demoSession.active_role)) {
        throw new ForbiddenException('Peran sesi demo tidak memiliki izin untuk tindakan ini.');
      }
      (req as any).demoSession = demoSession;
      req.headers['x-role'] = demoSession.active_role;
      return true;
    }

    throw new UnauthorizedException('Sesi berakhir. Silakan masuk kembali.');
  }
}
