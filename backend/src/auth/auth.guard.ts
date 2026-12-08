import { CanActivate, ExecutionContext, ForbiddenException, Injectable, Optional, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { AuthService } from './auth.service';
import { allowedOrigins } from '../security/http-security';
import { DemoSessionService } from '../procurement/demo-session.service';

const DEMO_BLOCKED_PREFIXES = ['/api/profile', '/api/technicians', '/api/auto', '/api/scenario'];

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
      const url = req.originalUrl || req.url || '';
      if (DEMO_BLOCKED_PREFIXES.some((prefix) => url.startsWith(prefix))) {
        throw new ForbiddenException('Endpoint operasional tidak dapat diakses dari sesi demo.');
      }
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
