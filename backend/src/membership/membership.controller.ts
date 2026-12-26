import { Controller, ForbiddenException, Get, Header, Headers, Req, SetMetadata } from '@nestjs/common';
import type { Request } from 'express';
import { canSupervise } from '../auth/auth.service';
import { MembershipService } from './membership.service';

@Controller('membership')
@SetMetadata('roles', ['supervisor'])
export class MembershipController {
  constructor(private readonly membership: MembershipService) {}
  @Get() @Header('Cache-Control', 'no-store')
  summary(@Headers('x-role') role?: string, @Req() req?: Request & { demoSession?: unknown }) {
    if (req?.demoSession || !canSupervise(role)) throw new ForbiddenException('Paket hanya dapat dilihat owner atau supervisor.');
    return this.membership.summary();
  }
}
