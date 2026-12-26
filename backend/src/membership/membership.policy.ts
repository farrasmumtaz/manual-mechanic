import { FREE_BASIC, FREE_TRIAL_MONTHS, PLANS, PRO_MAX_MACHINES, type PlanId, type PlanLimits } from './plans';

/** Isi env MEMBERSHIP_*. Kosong berarti membership mati dan tidak ada batas apa pun. */
export interface MembershipSettings { plan: string; startedOn: string; machines: string }

export interface Membership {
  plan: PlanId;
  phase: 'trial' | 'basic' | 'paid';
  /** Hari pertama mode dasar Free (YYYY-MM-DD); null untuk paket berbayar. */
  trialEndsOn: string | null;
  limits: PlanLimits;
}

export interface MembershipUsage { machines: number; aiSessions: number; workOrdersThisMonth: number }

/** Tanggal YYYY-MM-DD ditambah bulan; 30 November + 3 bulan menjadi 28 Februari. null bila tanggalnya tidak ada. */
function addMonths(date: string, months: number): string | null {
  const [year, month, day] = (/^(\d{4})-(\d{2})-(\d{2})$/.exec(date) ?? []).slice(1).map(Number);
  if (!year || new Date(Date.UTC(year, month - 1, day)).toISOString().slice(0, 10) !== date) return null;
  const lastDay = new Date(Date.UTC(year, month - 1 + months + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month - 1 + months, Math.min(day, lastDay))).toISOString().slice(0, 10);
}

/** Paket yang berlaku pada tanggal itu, atau null bila membership mati atau pengaturannya tidak terbaca. */
export function membershipOn(settings: MembershipSettings, today: string): Membership | null {
  if (!Object.keys(PLANS).includes(settings.plan)) return null;
  const plan = PLANS[settings.plan as PlanId];
  if (plan.id === 'free') {
    const trialEndsOn = addMonths(settings.startedOn, FREE_TRIAL_MONTHS);
    if (!trialEndsOn) return null;
    return today < trialEndsOn ? { plan: 'free', phase: 'trial', trialEndsOn, limits: plan.limits } : { plan: 'free', phase: 'basic', trialEndsOn, limits: FREE_BASIC };
  }
  if (plan.id !== 'pro' || !settings.machines) return { plan: plan.id, phase: 'paid', trialEndsOn: null, limits: plan.limits };
  const machines = Number(settings.machines);
  if (!Number.isInteger(machines) || machines < plan.limits.machines! || machines > PRO_MAX_MACHINES) return null;
  return { plan: 'pro', phase: 'paid', trialEndsOn: null, limits: { ...plan.limits, machines } };
}

/** Keselamatan dan pekerjaan yang sudah berjalan. Paket atau kuota tidak pernah menahan tindakan ini. */
const ALWAYS_ALLOWED = ['danger_report', 'danger_inspection', 'approval', 'finish_work_order', 'finish_purchase_order', 'sensor_monitoring'] as const;
export type MembershipAction = (typeof ALWAYS_ALLOWED)[number] | 'ai_session' | 'new_work_order' | 'new_purchase_order' | 'new_machine';

const below = (used: number, limit: number | null): boolean => limit === null || used < limit;

/** Apakah satu tindakan baru masih muat di paket. Belum dipanggil oleh alur mana pun. */
export function allows(membership: Membership | null, usage: MembershipUsage, action: MembershipAction): boolean {
  if (!membership || (ALWAYS_ALLOWED as readonly string[]).includes(action)) return true;
  const { limits } = membership;
  if (action === 'ai_session') return below(usage.aiSessions, limits.aiSessions);
  if (action === 'new_work_order') return below(usage.workOrdersThisMonth, limits.workOrdersPerMonth);
  if (action === 'new_machine') return below(usage.machines, limits.machines);
  return limits.procurement;
}
