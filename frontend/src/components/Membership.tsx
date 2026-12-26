import { useState } from 'react';
import { api } from '../api';
import { rupiah } from '../plain';
import { canSupervise, type MembershipPlan, type MembershipSummary, type Role } from '../types';
import { RequestState, usePolling } from '../usePolling';
import { locale } from '../i18n/translate';
import MembershipCheckout, { PeriodTabs } from './MembershipCheckout';
import { Badge } from './ui';

/** Where Enterprise requests go. */
export const SALES_EMAIL = 'manualmechanic10@gmail.com';

const PHASE = { trial: 'Fitur penuh 3 bulan', basic: 'Mode dasar', paid: 'Aktif' } as const;
const day = (date: string) => new Date(`${date}T00:00:00`).toLocaleDateString(locale(), { day: 'numeric', month: 'long', year: 'numeric' });
const used = (count: number, limit: number | null) => limit === null ? `${count}, tanpa batas` : `${count} / ${limit}`;

function Usage({ label, count, limit }: { label: string; count: number; limit: number | null }) {
  const share = limit ? count / limit : 0;
  return <div>
    <dt>{label}</dt><dd className="num">{used(count, limit)}</dd>
    {limit !== null && <div className="bar" aria-hidden="true"><i className="acc" style={{ transform: `scaleX(${Math.min(1, share)})` }} /></div>}
  </div>;
}

function Current({ data }: { data: MembershipSummary }) {
  const { current, usage, plans } = data;
  if (!current) return <p className="notice" role="status">Paket belum diatur di server ini. Semua fitur terbuka.</p>;
  const { limits } = current;
  return <section className="card card-b plan-now">
    <div className="row wrap"><h2>{plans.find((plan) => plan.id === current.plan)?.name}</h2><Badge tone={current.phase === 'basic' ? 'warn' : 'ok'}>{PHASE[current.phase]}</Badge></div>
    {current.phase === 'trial' && current.trialEndsOn && <p className="sub">{`Mulai ${day(current.trialEndsOn)} paket ini turun ke mode dasar: 5 sesi AI, 1 manual, dan 10 perintah kerja per bulan.`}</p>}
    <dl className="plan-usage">
      <Usage label="Mesin" count={usage.machines} limit={limits.machines} />
      <Usage label="Perintah kerja bulan ini" count={usage.workOrdersThisMonth} limit={limits.workOrdersPerMonth} />
      {usage.aiSessions !== null ? <Usage label="Sesi AI bulan ini" count={usage.aiSessions} limit={limits.aiSessions} />
        : <div><dt>Sesi AI bulan ini</dt><dd>{limits.aiSessions === null ? 'Belum dihitung' : `Belum dihitung, jatah ${limits.aiSessions} sesi`}</dd></div>}
    </dl>
    {!data.enforced && <p className="sub">Batas paket baru ditampilkan, belum diterapkan.</p>}
  </section>;
}

function PlanCard({ plan, yearly, active, extra, onChoose }: { plan: MembershipPlan; yearly: boolean; active: boolean; extra: MembershipSummary['proExtraMachine']; onChoose: () => void }) {
  const { monthlyIdr, yearlyIdr, limits } = plan;
  const price = yearly ? yearlyIdr ?? monthlyIdr : monthlyIdr;
  const limit = (value: number | null) => value === null ? 'Sesuai kontrak' : value.toLocaleString(locale());
  return <li className={`card card-b plan-card${active ? ' is-current' : ''}`} aria-current={active ? 'true' : undefined}>
    <div className="row wrap"><h3>{plan.name}</h3>{active && <Badge tone="acc">Paket Anda</Badge>}</div>
    <div className={`plan-price${yearly ? ' is-yearly' : ''}`}>{price === null ? <strong>Lewat penawaran</strong> : <><strong className="num">{rupiah(price)}</strong> <span>{yearly ? 'per tahun' : 'per bulan'}</span></>}
      {yearly && monthlyIdr !== null && yearlyIdr !== null && <p className="sub">{`Hemat ${rupiah(monthlyIdr * 12 - yearlyIdr)} dibanding bayar bulanan.`}</p>}
    </div>
    <dl className="plain-rows">
      <div><dt>Mesin</dt><dd className="num">{limit(limits.machines)}</dd></div>
      <div><dt>Sesi AI per bulan</dt><dd className="num">{limit(limits.aiSessions)}</dd></div>
      <div><dt>Dokumen manual</dt><dd className="num">{limit(limits.manuals)}</dd></div>
    </dl>
    {plan.id === 'pro' && <p className="sub">{yearly ? `Bisa ditambah sampai ${extra.maxMachines} mesin, ${rupiah(extra.yearlyIdr)} per mesin per tahun. Jatah sesi AI tetap.` : `Bisa ditambah sampai ${extra.maxMachines} mesin, ${rupiah(extra.monthlyIdr)} per mesin per bulan. Jatah sesi AI tetap.`}</p>}
    {!active && (price === null ? <a className="btn big" href={`mailto:${SALES_EMAIL}?subject=Subscription%20${plan.name}`}>Minta penawaran</a>
      : <button type="button" className="btn big primary" onClick={onChoose}>{`Langganan ${plan.name}`}</button>)}
  </li>;
}

export default function Membership({ role, planId, onPlan }: { role: Role; planId: string | null; onPlan: (id: string | null) => void }) {
  const enabled = canSupervise(role);
  const [yearly, setYearly] = useState(false);
  const result = usePolling(api.membership, 300000, enabled, ['membership']);
  if (!enabled) return <div className="page"><p className="notice warn" role="alert">Halaman ini hanya tersedia untuk owner atau supervisor.</p></div>;
  const data = result.data;
  // Every new account starts on Free, so it is not something to buy.
  const forSale = data?.plans.filter((plan) => plan.id !== 'free') ?? [];
  const chosen = forSale.find((plan) => plan.id === planId && plan.monthlyIdr !== null);
  if (data && chosen) return <MembershipCheckout key={chosen.id} plan={chosen} extra={data.proExtraMachine} machinesInUse={data.usage.machines} yearly={yearly} onYearly={setYearly} onBack={() => onPlan(null)} />;
  return <div className="page">
    <div className="page-head"><div><h1>Paket</h1><p>Laporan bahaya, persetujuan, dan pekerjaan yang sudah berjalan tetap terbuka di semua paket.</p></div></div>
    <RequestState {...result} retry={result.refresh} />
    {data && <div className="tasks-main">
      <Current data={data} />
      <section>
        <div className="plan-head"><h2>Pilihan paket</h2>
          <PeriodTabs yearly={yearly} onYearly={setYearly} />
        </div>
        <ul className="plan-grid">{forSale.map((plan) => <PlanCard key={plan.id} plan={plan} yearly={yearly} active={plan.id === data.current?.plan} extra={data.proExtraMachine} onChoose={() => onPlan(plan.id)} />)}</ul>
      </section>
    </div>}
  </div>;
}
