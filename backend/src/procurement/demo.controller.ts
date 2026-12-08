import { Body, Controller, Get, Post, Req, Res, SetMetadata } from '@nestjs/common';
import type { Request, Response } from 'express';
import { RatePolicy } from '../security/rate-policy';
import { DemoSessionService } from './demo-session.service';
import { StartDemoSessionDto, SwitchDemoRoleDto } from './procurement.dto';

@Controller('demo/sessions')
@SetMetadata('public', true)
export class DemoController {
  constructor(private readonly demo: DemoSessionService) {}

  @Post()
  @RatePolicy('login')
  start(@Body() dto: StartDemoSessionDto, @Res({ passthrough: true }) res: Response) {
    return this.demo.start(dto.scenario, res);
  }

  @Get('current')
  current(@Req() req: Request) {
    return this.demo.current(req);
  }

  @Post('role')
  @RatePolicy('refresh')
  switchRole(@Req() req: Request, @Body() dto: SwitchDemoRoleDto) {
    return this.demo.switchRole(req, dto.role);
  }

  @Post('reset')
  @RatePolicy('sensitive')
  reset(@Req() req: Request, @Body() body?: Partial<StartDemoSessionDto>) {
    return this.demo.reset(req, body?.scenario);
  }

  @Post('exit')
  exit(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    return this.demo.exit(req, res);
  }
}
