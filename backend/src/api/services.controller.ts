import { Controller, Get, Header, Post, SetMetadata } from '@nestjs/common';
import { CONFIG } from '../config';
import { DbService } from '../db/db.service';
import { MlService } from '../ml/ml.service';
import { LlmService } from '../agent/llm.service';
import { RatePolicy } from '../security/rate-policy';
@Controller('services')
export class ServicesController {
  constructor(private readonly db: DbService, private readonly ml: MlService, private readonly llm: LlmService) {}
  @Get() @Header('Cache-Control', 'no-store')
  async services() {
    const [database, ml] = await Promise.allSettled([this.db.q('SELECT 1 AS ready'), this.ml.meta() as Promise<unknown>]);
    const mlValue = ml.status === 'fulfilled' ? ml.value : null;
    return { checkedAt: Date.now(), database: { ok: database.status === 'fulfilled' }, ml: { ok: !!mlValue && typeof mlValue === 'object' && !('error' in mlValue) }, llm: this.llm.status() };
  }
  @Post('llm/check')
  @RatePolicy('probe')
  checkLlm() { return this.llm.probe(); }
  /** Hanya kode hasil yang dikembalikan: alamat permintaan memuat token. */
  @Post('telegram/check')
  @RatePolicy('probe')
  @SetMetadata('roles', ['supervisor'])
  async checkTelegram(): Promise<{ result: 'sent' | 'unconfigured' | 'token' | 'chat' | 'blocked' | 'network' }> {
    if (!CONFIG.TELEGRAM_BOT_TOKEN || !CONFIG.TELEGRAM_CHAT_ID) return { result: 'unconfigured' };
    try {
      const { ok, status } = await fetch(`https://api.telegram.org/bot${CONFIG.TELEGRAM_BOT_TOKEN}/sendMessage`, {
        method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(8000),
        body: JSON.stringify({ chat_id: CONFIG.TELEGRAM_CHAT_ID, text: 'Tes dari ManualMechanic. Notifikasi Telegram sudah aktif.' }),
      });
      if (ok) return { result: 'sent' };
      return { result: status === 401 || status === 404 ? 'token' : status === 400 ? 'chat' : status === 403 ? 'blocked' : 'network' };
    } catch { return { result: 'network' }; }
  }
}
