import { Body, Controller, ForbiddenException, Get, Headers, Param, ParseIntPipe, Post, Query, Req, SetMetadata } from '@nestjs/common';
import type { Request } from 'express';
import { AuthService, canSupervise } from '../auth/auth.service';
import { ReviewPageDto, UploadManualDto } from './manuals.dto';
import { type ManualActor, ManualsService } from './manuals.service';

@Controller('manuals')
@SetMetadata('roles', ['supervisor'])
export class ManualsController {
  constructor(private readonly manuals: ManualsService, private readonly auth: AuthService) {}

  private async actor(req: Request & { demoSession?: unknown }, role?: string): Promise<ManualActor> {
    if (req.demoSession || !canSupervise(role)) throw new ForbiddenException('Manual hanya dapat dikelola owner atau supervisor.');
    const user = this.auth.enabled ? await this.auth.current(req) : null;
    return { username: user?.username ?? `local-${role}`, role: role! };
  }

  @Get()
  async list(@Req() req: Request, @Headers('x-role') role?: string) {
    await this.actor(req, role);
    return this.manuals.list();
  }

  @Post()
  async upload(@Req() req: Request, @Body() dto: UploadManualDto, @Headers('x-role') role?: string) {
    return this.manuals.upload(dto, await this.actor(req, role));
  }

  @Get(':id/pages')
  async pages(@Req() req: Request, @Param('id') id: string, @Query('after') after?: string, @Headers('x-role') role?: string) {
    await this.actor(req, role);
    return this.manuals.pages(id, Number(after) || 0);
  }

  @Post(':id/pages/:page/review')
  async review(@Req() req: Request, @Param('id') id: string, @Param('page', ParseIntPipe) page: number, @Body() dto: ReviewPageDto, @Headers('x-role') role?: string) {
    return this.manuals.review(id, page, dto.show, await this.actor(req, role));
  }

  @Post(':id/activate')
  async activate(@Req() req: Request, @Param('id') id: string, @Headers('x-role') role?: string) {
    return this.manuals.activate(id, await this.actor(req, role));
  }

  @Post(':id/delete')
  async remove(@Req() req: Request, @Param('id') id: string, @Headers('x-role') role?: string) {
    return this.manuals.remove(id, await this.actor(req, role));
  }
}
