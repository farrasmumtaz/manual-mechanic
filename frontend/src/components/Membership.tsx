import { useState } from 'react';
import { api } from '../api';
import { rupiah } from '../plain';
import { canSupervise, type MembershipPlan, type MembershipSummary, type Role } from '../types';
import { RequestState, usePolling } from '../usePolling';
import { locale } from '../i18n/translate';
import { Badge } from './ui';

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
    {current.phase === 'trial' && current.trialEndsOn && <p className="sub">{`Mulai ${day(current.trialEndsOn)} paket ini turun ke mode dasar.`}</p>}
    <dl className="plan-usage">
      <Usage label="Mesin" count={usage.machines} limit={limits.machines} />
      <Usage label="Perintah kerja bulan ini" count={usage.workOrdersThisMonth} limit={limits.workOrdersPerMonth} />
      {usage.aiSessions !== null ? <Usage label="Sesi AI bulan ini" count={usage.aiSessions} limit={limits.aiSessions} />
        : <div><dt>Sesi AI bulan ini</dt><dd>{limits.aiSessions === null ? 'Belum dihitung' : `Belum dihitung, jatah ${limits.aiSessions} sesi`}</dd></div>}
    </dl>
    {!data.enforced && <p className="sub">Batas paket baru ditampilkan, belum diterapkan.</p>}
  </section>;
}

function PlanCard({ plan, yearly, active, extra }: { plan: MembershipPlan; yearly: boolean; active: boolean; extra: MembershipSummary['proExtraMachine'] }) {
  const { monthlyIdr, yearlyIdr, limits } = plan;
  const price = yearly ? yearlyIdr ?? monthlyIdr : monthlyIdr;
  const limit = (value: number | null) => value === null ? 'Sesuai kontrak' : value.toLocaleString(locale());
  return <li className={`card card-b plan-card${active ? ' is-current' : ''}`} aria-current={active ? 'true' : undefined}>
    <div className="row wrap"><h3>{plan.name}</h3>{active && <Badge tone="acc">Paket Anda</Badge>}</div>
    <div className={`plan-price${yearly ? ' is-yearly' : ''}`}>{price === null ? <strong>Lewat penawaran</strong> : price === 0 ? <strong>Gratis</strong> : <><strong className="num">{rupiah(price)}</strong> <span>{yearly ? 'per tahun' : 'per bulan'}</span></>}
      {yearly && monthlyIdr !== null && yearlyIdr !== null && <p className="sub">{`Hemat ${rupiah(monthlyIdr * 12 - yearlyIdr)} dibanding bayar bulanan.`}</p>}
    </div>
    <dl className="plain-rows">
      <div><dt>Mesin</dt><dd className="num">{limit(limits.machines)}</dd></div>
      <div><dt>Sesi AI per bulan</dt><dd className="num">{limit(limits.aiSessions)}</dd></div>
      <div><dt>Dokumen manual</dt><dd className="num">{limit(limits.manuals)}</dd></div>
    </dl>
    {plan.id === 'free' && <p className="sub">Jatah ini untuk 3 bulan pertama. Setelah itu 5 sesi AI, 1 manual, dan 10 perintah kerja per bulan.</p>}
    {plan.id === 'pro' && <p className="sub">{yearly ? `Bisa ditambah sampai ${extra.maxMachines} mesin, ${rupiah(extra.yearlyIdr)} per mesin per tahun. Jatah sesi AI tetap.` : `Bisa ditambah sampai ${extra.maxMachines} mesin, ${rupiah(extra.monthlyIdr)} per mesin per bulan. Jatah sesi AI tetap.`}</p>}
  </li>;
}

export default function Membership({ role }: { role: Role }) {
  const enabled = canSupervise(role);
  const [yearly, setYearly] = useState(false);
  const result = usePolling(api.membership, 300000, enabled, ['membership']);
  if (!enabled) return <div className="page"><p className="notice warn" role="alert">Halaman ini hanya tersedia untuk owner atau supervisor.</p></div>;
  const data = result.data;
  return <div className="page">
    <div className="page-head"><div><h1>Paket</h1><p>Laporan bahaya, persetujuan, dan pekerjaan yang sudah berjalan tetap terbuka di semua paket.</p></div></div>
    <RequestState {...result} retry={result.refresh} />
    {data && <div className="tasks-main">
      <Current data={data} />
      <section>
        <div className="plan-head"><h2>Pilihan paket</h2>
          <div className="tabs" role="group" aria-label="Periode pembayaran">
            <button type="button" aria-pressed={!yearly} onClick={() => setYearly(false)}>Per bulan</button>
            <button type="button" aria-pressed={yearly} onClick={() => setYearly(true)}>Per tahun</button>
          </div>
        </div>
        <ul className="plan-grid">{data.plans.map((plan) => <PlanCard key={plan.id} plan={plan} yearly={yearly} active={plan.id === data.current?.plan} extra={data.proExtraMachine} />)}</ul>
      </section>
    </div>}
  </div>;
}
