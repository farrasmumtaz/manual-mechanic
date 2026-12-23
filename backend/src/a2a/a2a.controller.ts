import { Body, Controller, Get, Headers, NotFoundException, Post, Req } from '@nestjs/common';
import { A2aAdapterService } from './a2a.adapter';

/**
 * Minimal A2A v1.0 discovery and JSON-RPC endpoints.
 * Disabled by default (returns 404 unless A2A_ENABLED=true).
 */
@Controller('a2a')
export class A2aController {
  constructor(private readonly adapter: A2aAdapterService) {}

  @Get('.well-known/agent-card.json')
  agentCard(@Req() req: any) {
    if (!this.adapter.isEnabled()) {
      throw new NotFoundException('A2A endpoint disabled');
    }
    const proto = req?.headers?.['x-forwarded-proto'] ?? req?.protocol ?? 'http';
    const host = req?.headers?.host ?? 'localhost:8000';
    return this.adapter.getAgentCard(`${proto}://${host}`);
  }

  @Post('v1')
  async jsonRpc(
    @Body() body: any,
    @Headers('authorization') authorization?: string,
    @Headers('x-a2a-caller-id') callerId?: string,
  ) {
    if (!this.adapter.isEnabled()) {
      throw new NotFoundException('A2A endpoint disabled');
    }
    return this.adapter.handleJsonRpc(body, authorization, callerId);
  }
}
