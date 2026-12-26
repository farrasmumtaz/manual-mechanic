import { Injectable, Logger } from '@nestjs/common';
import { CONFIG } from '../config';
import { DbService } from '../db/db.service';
import { membershipOn } from './membership.policy';
import { PLANS, PRO_EXTRA_MACHINE, PRO_MAX_MACHINES } from './plans';

@Injectable()
export class MembershipService {
  private readonly log = new Logger('Membership');
  constructor(private readonly db: DbService) {}

  async summary() {
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: CONFIG.PLANT_TIMEZONE }).format(new Date());
    const current = membershipOn(CONFIG.MEMBERSHIP, today);
    if (CONFIG.MEMBERSHIP.plan && !current) this.log.warn('Pengaturan MEMBERSHIP_* tidak valid. Membership dianggap mati.');
    // Data sesi demo bukan pemakaian pelanggan.
    const [used] = await this.db.q<{ machines: number; orders: number }>(`SELECT
      (SELECT COUNT(*)::int FROM pumps) AS machines,
      (SELECT COUNT(*)::int FROM work_orders WHERE demo_session_id IS NULL
        AND created_at >= EXTRACT(EPOCH FROM date_trunc('month', now() AT TIME ZONE $1::text) AT TIME ZONE $1::text)) AS orders`, [CONFIG.PLANT_TIMEZONE]);
    return {
      current,
      // aiSessions tetap null sampai penghitung sesi dipasang di jalur chat.
      usage: { machines: used.machines, workOrdersThisMonth: used.orders, aiSessions: null },
      enforced: false,
      plans: Object.values(PLANS),
      proExtraMachine: { ...PRO_EXTRA_MACHINE, maxMachines: PRO_MAX_MACHINES },
    };
  }
}
