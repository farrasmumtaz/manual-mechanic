import { type ArgumentsHost, Catch, HttpException, Logger } from '@nestjs/common';
import type { Request, Response } from 'express';
import { assessDanger, DANGER, isHazard, POTENTIAL } from '../agent/danger';
import { ESCALATION_FAILED } from '../agent/decision.policy';
import { errorDiagnostic } from '../db/error-diagnostic';
import { SafeExceptionFilter } from '../security/safe-exception.filter';

/**
 * Pembatas permintaan dan pemeriksaan sesi juga memakai database, jadi permintaan bisa gagal sebelum sampai ke AgentService.
 * Status gagalnya tetap; hanya kalimatnya yang membawa peringatan bila isi pesannya bahaya.
 */
@Catch()
export class DangerWarningFilter extends SafeExceptionFilter {
  private readonly danger = new Logger('DangerWarning');
  override catch(error: unknown, host: ArgumentsHost): void {
    const status = error instanceof HttpException ? error.getStatus() : 500;
    const http = host.switchToHttp(), body = (http.getRequest<Request>().body ?? {}) as Record<string, unknown>;
    const text = (value: unknown) => typeof value === 'string' ? value.slice(0, 8000) : '';
    const history = Array.isArray(body.history) ? body.history.slice(-8).filter((item) => item?.from === 'user').map((item) => text(item.text)) : [];
    const declared = body.kind ?? body.danger_now;
    const level = ['tidak_yakin', 'belum_yakin'].includes(declared as string) ? 'potensi' : declared && declared !== 'tidak_ada' ? 'aktif' : assessDanger(text(body.message ?? body.complaint), history).level;
    if ((status < 500 && status !== 429) || !isHazard(level)) return super.catch(error, host);
    // Penyebabnya hanya masuk log, tanpa isi pesan pelapor.
    this.danger.error(`Laporan bahaya tidak sampai diproses (${status}, ${errorDiagnostic(error)})`);
    const response = http.getResponse<Response>();
    response.status(status).json({ statusCode: status, message: `${level === 'potensi' ? POTENTIAL : DANGER} ${ESCALATION_FAILED}`, requestId: response.getHeader('X-Request-Id') });
  }
}
