import { createHash, randomBytes, randomUUID } from 'crypto';
import { BadRequestException, ForbiddenException, Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import type { Request, Response } from 'express';
import { AgentService } from '../agent/agent.service';
import { DbService } from '../db/db.service';
import { runInDemo } from '../demo-scope';
import { now } from '../domain';
import { AuditService } from './audit.service';

export const DEMO_COOKIE_NAME = 'mm_demo_session';
const DEMO_TTL_MS = 4 * 60 * 60 * 1000; // 4 hours
const MAX_RESETS = 10;
const MAX_CALLS = 400;
const PURGE_BATCH = 5;

export type DemoScenario =
  | 'normal_procurement'
  | 'stock_sufficient'
  | 'burst_hose'
  | 'invalid_sensor'
  | 'ambiguous_part'
  | 'offer_expired'
  | 'telegram_failure';

export interface ActiveDemoSession {
  id: string;
  scenario: string;
  active_role: 'teknisi' | 'supervisor' | 'procurement';
  reset_count: number;
  call_count: number;
  expires_at: Date;
}

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function parseCookie(req: Request, name: string): string | null {
  const header = req.headers.cookie;
  if (!header) return null;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx < 0) continue;
    const k = part.slice(0, idx).trim();
    if (k === name) return decodeURIComponent(part.slice(idx + 1).trim());
  }
  return null;
}

/** Dua keadaan ini menunggu keputusan supervisor dulu; sebagai teknisi, demonya akan terbuka tanpa tugas. */
const firstRole = (scenario: DemoScenario) => scenario === 'burst_hose' || scenario === 'stock_sufficient' ? 'supervisor' as const : 'teknisi' as const;

@Injectable()
export class DemoSessionService {
  private readonly log = new Logger('DemoSession');
  constructor(
    private readonly db: DbService,
    private readonly audit: AuditService,
    private readonly modules: ModuleRef,
  ) {}

  private cookieOpts() {
    const secure = process.env.SESSION_COOKIE_SECURE === 'true' || process.env.NODE_ENV === 'production';
    return {
      httpOnly: true,
      sameSite: 'lax' as const,
      secure,
      path: '/api',
      maxAge: DEMO_TTL_MS,
    };
  }

  async start(scenario: DemoScenario, res: Response) {
    await this.purgeExpired();
    const id = `DEMO-${randomUUID().slice(0, 8).toUpperCase()}`;
    const rawToken = `${id}.${randomBytes(32).toString('hex')}`;
    const tokenHash = hashToken(rawToken);
    const expiresAt = new Date(Date.now() + DEMO_TTL_MS);

    await this.db.client.demoSession.create({
      data: {
        id,
        token_hash: tokenHash,
        scenario,
        active_role: firstRole(scenario),
        reset_count: 0,
        call_count: 0,
        expires_at: expiresAt,
      },
    });

    const seeded = await this.seedScenario(id, scenario);
    res.cookie(DEMO_COOKIE_NAME, rawToken, this.cookieOpts());

    await this.audit.record({
      actor: `demo:${id}`,
      actorRole: firstRole(scenario),
      action: 'demo_session_started',
      entityType: 'demo_session',
      entityId: id,
      demoSessionId: id,
      changes: { scenario, seeded },
      outcome: 'success',
    });

    return {
      ...this.formatSession({
        id,
        scenario,
        active_role: firstRole(scenario),
        reset_count: 0,
        call_count: 0,
        expires_at: expiresAt,
      }),
      seeded,
    };
  }

  /** Sesi yang masih berlaku, tanpa menghitung panggilan: reset dan keluar harus tetap bisa setelah batas tercapai. */
  private async lookup(req: Request) {
    const rawToken = parseCookie(req, DEMO_COOKIE_NAME);
    if (!rawToken) return null;
    const session = await this.db.client.demoSession.findUnique({
      where: { token_hash: hashToken(rawToken) },
    });
    return session && session.expires_at.getTime() > Date.now() ? session : null;
  }

  async resolve(req: Request): Promise<ActiveDemoSession | null> {
    const session = await this.lookup(req);
    if (!session) return null;
    if (session.call_count >= MAX_CALLS) {
      throw new ForbiddenException('Batas pemanggilan sesi demo tercapai. Silakan reset atau mulai sesi demo baru.');
    }
    await this.db.client.demoSession.update({
      where: { id: session.id },
      data: { call_count: { increment: 1 }, last_active_at: new Date() },
    });
    return {
      id: session.id,
      scenario: session.scenario,
      active_role: session.active_role as ActiveDemoSession['active_role'],
      reset_count: session.reset_count,
      call_count: session.call_count + 1,
      expires_at: session.expires_at,
    };
  }

  async current(req: Request) {
    const session = await this.resolve(req);
    if (!session) return { active: false, session: null };
    return { active: true, session: this.formatSession(session) };
  }

  async switchRole(req: Request, role: 'teknisi' | 'supervisor' | 'procurement') {
    const session = await this.resolve(req);
    if (!session) throw new UnauthorizedException('Tidak ada sesi demo aktif.');
    const updated = await this.db.client.demoSession.update({
      where: { id: session.id },
      data: { active_role: role, last_active_at: new Date() },
    });
    await this.audit.record({
      actor: `demo:${session.id}`,
      actorRole: role,
      action: 'demo_role_switched',
      entityType: 'demo_session',
      entityId: session.id,
      demoSessionId: session.id,
      changes: { from: session.active_role, to: role },
      outcome: 'success',
    });
    return this.formatSession({
      id: updated.id,
      scenario: updated.scenario,
      active_role: updated.active_role as ActiveDemoSession['active_role'],
      reset_count: updated.reset_count,
      call_count: updated.call_count,
      expires_at: updated.expires_at,
    });
  }

  async reset(req: Request, nextScenario?: DemoScenario) {
    const session = await this.lookup(req);
    if (!session) throw new UnauthorizedException('Tidak ada sesi demo aktif.');
    if (session.reset_count >= MAX_RESETS) {
      throw new ForbiddenException(`Batas reset sesi demo (${MAX_RESETS}x) tercapai.`);
    }
    const scenario = (nextScenario ?? session.scenario) as DemoScenario;
    await this.purgeSessionData(session.id);
    const updated = await this.db.client.demoSession.update({
      where: { id: session.id },
      data: {
        scenario,
        active_role: firstRole(scenario),
        reset_count: { increment: 1 },
        call_count: 0,
        last_active_at: new Date(),
      },
    });
    const seeded = await this.seedScenario(session.id, scenario);
    await this.audit.record({
      actor: `demo:${session.id}`,
      actorRole: firstRole(scenario),
      action: 'demo_session_reset',
      entityType: 'demo_session',
      entityId: session.id,
      demoSessionId: session.id,
      changes: { scenario, reset_count: updated.reset_count },
      outcome: 'success',
    });
    return {
      ...this.formatSession({
        id: updated.id,
        scenario: updated.scenario,
        active_role: updated.active_role as ActiveDemoSession['active_role'],
        reset_count: updated.reset_count,
        call_count: updated.call_count,
        expires_at: updated.expires_at,
      }),
      seeded,
    };
  }

  async exit(req: Request, res: Response) {
    const session = await this.lookup(req);
    if (session) {
      await this.purgeSessionData(session.id);
      await this.db.client.demoSession.delete({ where: { id: session.id } }).catch(() => undefined);
    }
    res.clearCookie(DEMO_COOKIE_NAME, { path: '/api' });
    return { ok: true };
  }

  /** Sesi kedaluwarsa tidak bisa dibuka lagi; bersihkan sedikit demi sedikit saat sesi baru dimulai. */
  private async purgeExpired() {
    const expired = await this.db.client.demoSession.findMany({ where: { expires_at: { lte: new Date() } }, orderBy: { expires_at: 'asc' }, take: PURGE_BATCH, select: { id: true } });
    for (const { id } of expired) {
      try {
        await this.purgeSessionData(id);
        await this.db.client.demoSession.deleteMany({ where: { id } });
      } catch (error: unknown) { this.log.warn(`Sesi demo ${id} belum terhapus: ${error instanceof Error ? error.message : String(error)}`); }
    }
  }

  private async purgeSessionData(demoSessionId: string) {
    await this.db.transaction(async () => {
      await this.db.client.goodsReceipt.deleteMany({ where: { demo_session_id: demoSessionId } });
      await this.db.client.notificationDelivery.deleteMany({ where: { demo_session_id: demoSessionId } });
      await this.db.client.purchaseOrder.deleteMany({ where: { demo_session_id: demoSessionId } });
      await this.db.client.inventoryReservation.deleteMany({ where: { demo_session_id: demoSessionId } });
      await this.db.client.technicalVerification.deleteMany({ where: { demo_session_id: demoSessionId } });
      await this.db.client.caseHistory.deleteMany({ where: { demo_session_id: demoSessionId } });
      await this.db.client.purchaseRequest.deleteMany({ where: { workOrder: { demo_session_id: demoSessionId } } });
      await this.db.client.workOrder.deleteMany({ where: { demo_session_id: demoSessionId } });
      await this.db.client.agentLog.deleteMany({ where: { case: { demo_session_id: demoSessionId } } });
      await this.db.client.maintenanceCase.deleteMany({ where: { demo_session_id: demoSessionId } });
      await this.db.client.auditEvent.deleteMany({ where: { demo_session_id: demoSessionId } });
    });
  }

  private async seedScenario(demoSessionId: string, scenario: DemoScenario) {
    const pumpId = 'Pump-03';
    if (scenario === 'burst_hose') return this.seedDanger(demoSessionId, pumpId);
    const pump = await this.db.client.pump.findUnique({ where: { id: pumpId } });
    if (!pump) throw new BadRequestException('Data unit demo (Pump-03) belum tersedia.');
    if (scenario === 'stock_sufficient') {
      const pending = await this.seedApproval(demoSessionId, pumpId);
      if (pending) return pending;
    }

    const caseId = await this.db.nextId('C', 'cases');
    const componentKey = scenario === 'stock_sufficient' ? 'pump' : 'valve';
    const componentId = `${pumpId}:${componentKey}`;
    const ts = now();

    const scenarioMeta: Record<Exclude<DemoScenario, 'burst_hose'>, { summary: string; fault: string; risk: string; status: string }> = {
      normal_procurement: {
        summary: '[DEMO] Indikasi gangguan katup proporsional pada Pump-03. Stok SP-002 (COIL-PR24-55) = 0; lanjutkan verifikasi teknis dan perbandingan supplier.',
        fault: 'valve',
        risk: 'tinggi',
        status: 'dipantau',
      },
      stock_sufficient: {
        summary: '[DEMO] Indikasi kebocoran internal pompa pada Pump-03. Stok gudang SP-001 (SK-AX55-VTON) tersedia; dapat diselesaikan tanpa pembelian PO.',
        fault: 'pump',
        risk: 'sedang',
        status: 'dipantau',
      },
      invalid_sensor: {
        summary: '[DEMO] Sensor VS1 mengirim nilai nol/tidak valid pada Pump-03. Diagnosis dan pengadaan ditunda sampai sensor diperiksa.',
        fault: 'normal',
        risk: 'rendah',
        status: 'sensor_bermasalah',
      },
      ambiguous_part: {
        summary: '[DEMO] Indikasi awal gangguan pada Pump-03 tetapi sparepart belum teridentifikasi pasti. Penerbitan PO diblokir sampai teknisi mengonfirmasi.',
        fault: 'valve',
        risk: 'sedang',
        status: 'dipantau',
      },
      offer_expired: {
        summary: '[DEMO] Pengujian cabang penawaran supplier kedaluwarsa (OFF-SP002-EXP) pada Pump-03.',
        fault: 'valve',
        risk: 'tinggi',
        status: 'dipantau',
      },
      telegram_failure: {
        summary: '[DEMO] Simulasi kegagalan pengiriman Telegram saat dispatch PO — status transaksi tetap aman dan dapat dicoba ulang.',
        fault: 'valve',
        risk: 'tinggi',
        status: 'dipantau',
      },
    };

    const meta = scenarioMeta[scenario];
    await this.db.client.maintenanceCase.create({
      data: {
        id: caseId,
        pump_id: pumpId,
        component_id: componentId,
        demo_session_id: demoSessionId,
        status: meta.status,
        fault: meta.fault,
        confidence: scenario === 'invalid_sensor' ? 0 : 0.84,
        risk: meta.risk,
        summary: meta.summary,
        trace: [],
        state: { pump_id: pumpId, component_id: componentId, scenario, demo_session_id: demoSessionId },
        created_at: ts,
        updated_at: ts,
        mode: 'demo_sandbox',
      },
    });

    return {
      case_id: caseId,
      pump_id: pumpId,
      component_id: componentId,
      scenario,
    };
  }

  private get agent() { return this.modules.get(AgentService, { strict: false }); }

  /** Pemeriksaan sungguhan, supaya supervisor punya rencana untuk disetujui. Bila layanan ML mati, demo tetap dimulai dengan kasus contoh. */
  private async seedApproval(id: string, pumpId: string) {
    const scenario = 'stock_sufficient' as const;
    try {
      const found = await runInDemo({ id, scenario }, () => this.agent.diagnose(pumpId, '', 'manual', false));
      if (found?.status === 'menunggu_persetujuan') return { case_id: found.id as string, pump_id: pumpId, component_id: found.component_id as string | null, scenario };
    } catch (error: unknown) {
      this.log.warn(`Pemeriksaan awal demo gagal: ${error instanceof Error ? error.message : 'tidak diketahui'}`);
    }
    await this.purgeSessionData(id);
    return null;
  }

  /** Lewat jalur laporan bahaya yang sama dengan tombolnya, jadi peringatan, penahanan, dan tiket inspeksinya bukan tiruan. */
  private async seedDanger(id: string, pumpId: string) {
    const scenario = 'burst_hose' as const;
    const report = await runInDemo({ id, scenario }, () => this.agent.reportHazard({ kind: 'semburan', pump_id: pumpId, location: 'Selang tekanan', note: 'Selang bocor dan oli menyembur' }));
    if (!report.case?.id) throw new BadRequestException('Laporan bahaya contoh belum bisa dibuat. Coba mulai demo lagi.');
    return { case_id: report.case.id as string, pump_id: pumpId, component_id: null, scenario };
  }

  private formatSession(s: ActiveDemoSession) {
    return {
      id: s.id,
      scenario: s.scenario,
      active_role: s.active_role,
      reset_count: s.reset_count,
      remaining_resets: Math.max(0, MAX_RESETS - s.reset_count),
      expires_at: s.expires_at.toISOString(),
      labels: {
        sensor_data: 'Data sensor simulasi',
        supplier_catalog: 'Katalog supplier demo',
        transactions: 'Transaksi nonkomersial',
        telegram: 'Telegram dalam mode simulasi',
      },
    };
  }
}
