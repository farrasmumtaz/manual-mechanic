/** Paket dari proposal Rafi (BUS-04, 26 Desember 2026). null = tanpa batas dari paket, atau diatur di kontrak. */
export type PlanId = 'free' | 'pro' | 'max' | 'enterprise';

export interface PlanLimits {
  machines: number | null;
  aiSessions: number | null;
  manuals: number | null;
  workOrdersPerMonth: number | null;
  historyDays: number | null;
  exploded3d: boolean;
  procurement: boolean;
}

export interface Plan {
  id: PlanId;
  name: string;
  /** null = lewat penawaran. */
  monthlyIdr: number | null;
  yearlyIdr: number | null;
  limits: PlanLimits;
}

const open = { workOrdersPerMonth: null, historyDays: null, exploded3d: true, procurement: true };

export const PLANS: Record<PlanId, Plan> = {
  free: { id: 'free', name: 'Free', monthlyIdr: 0, yearlyIdr: null, limits: { machines: 1, aiSessions: 50, manuals: 5, ...open, historyDays: 90 } },
  pro: { id: 'pro', name: 'Pro', monthlyIdr: 3_000_000, yearlyIdr: 30_000_000, limits: { machines: 6, aiSessions: 200, manuals: 25, ...open } },
  max: { id: 'max', name: 'Max', monthlyIdr: 7_500_000, yearlyIdr: 75_000_000, limits: { machines: 20, aiSessions: 1000, manuals: 150, ...open } },
  enterprise: { id: 'enterprise', name: 'Enterprise', monthlyIdr: null, yearlyIdr: null, limits: { machines: null, aiSessions: null, manuals: null, ...open } },
};

/** Free sejak bulan ke-4. */
export const FREE_BASIC: PlanLimits = { machines: 1, aiSessions: 5, manuals: 1, workOrdersPerMonth: 10, historyDays: 30, exploded3d: false, procurement: false };
export const FREE_TRIAL_MONTHS = 3;
/** Pro dapat ditambah mesin satu per satu sampai jumlah ini; kuota AI tetap dibagi bersama. */
export const PRO_MAX_MACHINES = 15;
export const PRO_EXTRA_MACHINE = { monthlyIdr: 350_000, yearlyIdr: 3_500_000 };
