import { CallHandler, ExecutionContext, Injectable, Logger, NestInterceptor, OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { mergeMap } from 'rxjs';
import { DbService } from '../db/db.service';
import { CONFIG } from '../config';

/** Durable outbox: only committed notifications are delivered outside database transactions. */
@Injectable()
export class NotificationDispatcher implements OnApplicationBootstrap, OnModuleDestroy {
  private timer?: NodeJS.Timeout;
  private busy = false;
  private readonly log = new Logger('NotificationOutbox');
  constructor(private readonly db: DbService) {}
  onApplicationBootstrap() {
    if (CONFIG.TELEGRAM_BOT_TOKEN && CONFIG.TELEGRAM_CHAT_ID && process.env.VERCEL !== '1') {
      this.timer = setInterval(() => { void this.deliver().catch((error: unknown) => this.log.error(error instanceof Error ? error.message : 'Pengiriman gagal')); }, 5000);
    }
  }
  onModuleDestroy() { if (this.timer) clearInterval(this.timer); }
  async deliver(maxBatch = 5) {
    if (this.busy || !CONFIG.TELEGRAM_BOT_TOKEN || !CONFIG.TELEGRAM_CHAT_ID) return;
    this.busy = true;
    try {
      // Finalize rows stranded in 'mengirim' on their last attempt after a crash or serverless freeze.
      await this.db.x(`UPDATE notifications SET status='gagal', detail='Pengiriman terhenti sebelum selesai.' WHERE channel='telegram' AND status='mengirim' AND attempts>=3 AND "claimedAt" < NOW()-INTERVAL '1 minute'`);
      for (let i = 0; i < maxBatch; i++) {
        const message = await this.db.transaction(async () => {
          const rows = await this.db.q<{ id: bigint }>(`SELECT id FROM notifications WHERE channel='telegram' AND attempts<3 AND (status='diantrekan' OR (status='mengirim' AND "claimedAt" < NOW()-INTERVAL '1 minute')) ORDER BY id LIMIT 1 FOR UPDATE SKIP LOCKED`);
          if (!rows[0]) return null;
          return this.db.client.notification.update({ where: { id: rows[0].id }, data: { status: 'mengirim', claimedAt: new Date(), attempts: { increment: 1 } } });
        });
        if (!message) break;
        try {
          const response = await fetch(`https://api.telegram.org/bot${CONFIG.TELEGRAM_BOT_TOKEN}/sendMessage`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ chat_id: CONFIG.TELEGRAM_CHAT_ID, text: `[${message.recipient}] ${message.message}` }), signal: AbortSignal.timeout(8000) });
          if (!response.ok) throw new Error(`Telegram HTTP ${response.status}`);
          await this.db.client.notification.update({ where: { id: message.id }, data: { status: 'terkirim', detail: 'Terkirim melalui Telegram Bot API.' } });
        } catch (error: unknown) {
          await this.db.client.notification.update({ where: { id: message.id }, data: { status: message.attempts >= 3 ? 'gagal' : 'diantrekan', detail: error instanceof Error ? error.message : 'Koneksi gagal' } });
        }
      }
    } finally { this.busy = false; }
  }
}

const READ_FLUSH_EVERY_MS = 15000; // overview dibaca terus-menerus oleh setiap layar yang terbuka
const FLUSH_BEFORE_MS = 40000; // sisakan waktu untuk dua pengiriman 8 detik sebelum batas fungsi 60 detik

/**
 * Pada serverless tidak ada timer yang hidup di antara permintaan, jadi antrean dikirim di akhir permintaan yang mengubah data
 * dan di akhir pembacaan overview, karena pembacaan itulah yang memicu agent otomatis.
 * Pesan yang belum terkirim (gagal atau melewati batas waktu) dicoba lagi pada permintaan berikutnya.
 */
@Injectable()
export class OutboxFlushInterceptor implements NestInterceptor {
  private readonly log = new Logger('NotificationOutbox');
  private lastReadFlush = 0;
  constructor(private readonly outbox: NotificationDispatcher) {}
  intercept(context: ExecutionContext, next: CallHandler) {
    if (process.env.VERCEL !== '1' || context.getType() !== 'http') return next.handle();
    const { method, originalUrl = '' } = context.switchToHttp().getRequest<{ method: string; originalUrl?: string }>();
    const overview = method === 'GET' && originalUrl.split('?')[0].endsWith('/overview');
    if (method !== 'POST' && !overview) return next.handle();
    const started = Date.now();
    return next.handle().pipe(mergeMap(async (value: unknown) => {
      if (Date.now() - started < FLUSH_BEFORE_MS && (!overview || Date.now() - this.lastReadFlush >= READ_FLUSH_EVERY_MS)) {
        if (overview) this.lastReadFlush = Date.now();
        try { await this.outbox.deliver(2); }
        catch (error: unknown) { this.log.error(error instanceof Error ? error.message : 'Pengiriman gagal'); }
      }
      return value;
    }));
  }
}
