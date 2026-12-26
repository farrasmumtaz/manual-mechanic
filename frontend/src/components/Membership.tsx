import { api } from '../api';
import { rupiah } from '../plain';
import { canSupervise, type MembershipSummary, type Role } from '../types';
import { RequestState, usePolling } from '../usePolling';
import { locale } from '../i18n/translate';
import { Badge } from './ui';

const PHASE = { trial: 'Fitur penuh 3 bulan', basic: 'Mode dasar', paid: 'Aktif' } as const;
const day = (date: string) => new Date(`${date}T00:00:00`).toLocaleDateString(locale(), { day: 'numeric', month: 'long', year: 'numeric' });
const used = (count: number, limit: number | null) => limit === null ? `${count}, tanpa batas` : `${count} / ${limit}`;

function Current({ data }: { data: MembershipSummary }) {
  const { current, usage, plans } = data;
  if (!current) return <p className="notice" role="status">Paket belum diatur di server ini. Semua fitur terbuka.</p>;
  const { limits } = current;
  return <section className="card card-b">
    <div className="row wrap"><h2>{plans.find((plan) => plan.id === current.plan)?.name}</h2><Badge tone={current.phase === 'basic' ? 'warn' : 'ok'}>{PHASE[current.phase]}</Badge></div>
    {current.phase === 'trial' && current.trialEndsOn && <p className="sub">{`Mulai ${day(current.trialEndsOn)} paket ini turun ke mode dasar.`}</p>}
    <dl className="plain-rows">
      <div><dt>Mesin</dt><dd className="num">{used(usage.machines, limits.machines)}</dd></div>
      <div><dt>Perintah kerja bulan ini</dt><dd className="num">{used(usage.workOrdersThisMonth, limits.workOrdersPerMonth)}</dd></div>
      <div><dt>Sesi AI bulan ini</dt><dd className="num">{usage.aiSessions !== null ? used(usage.aiSessions, limits.aiSessions) : limits.aiSessions === null ? 'Belum dihitung' : `Belum dihitung, jatah ${limits.aiSessions} sesi`}</dd></div>
    </dl>
    {!data.enforced && <p className="sub">Batas paket baru ditampilkan, belum diterapkan.</p>}
  </section>;
}

export default function Membership({ role }: { role: Role }) {
  const enabled = canSupervise(role);
  const result = usePolling(api.membership, 300000, enabled, ['membership']);
  if (!enabled) return <div className="page"><p className="notice warn" role="alert">Halaman ini hanya tersedia untuk owner atau supervisor.</p></div>;
  const data = result.data;
  return <div className="page">
    <div className="page-head"><div><h1>Paket</h1><p>Laporan bahaya, persetujuan, dan pekerjaan yang sudah berjalan tetap terbuka di semua paket.</p></div></div>
    <RequestState {...result} retry={result.refresh} />
    {data && <div className="tasks-main">
      <Current data={data} />
      <section className="card card-b"><h2>Pilihan paket</h2>
        <div style={{ overflowX: 'auto' }}><table>
          <thead><tr><th scope="col">Paket</th><th scope="col" className="num">Per bulan</th><th scope="col" className="num">Per tahun</th><th scope="col" className="num">Mesin</th><th scope="col" className="num">Sesi AI per bulan</th><th scope="col" className="num">Dokumen manual</th></tr></thead>
          <tbody>{data.plans.map((plan) => <tr key={plan.id} aria-current={plan.id === data.current?.plan ? 'true' : undefined}>
            <th scope="row">{plan.name}</th>
            <td className="num">{plan.monthlyIdr === null ? 'Lewat penawaran' : rupiah(plan.monthlyIdr)}</td>
            <td className="num">{plan.yearlyIdr !== null ? rupiah(plan.yearlyIdr) : plan.monthlyIdr === null ? 'Lewat penawaran' : '—'}</td>
            {[plan.limits.machines, plan.limits.aiSessions, plan.limits.manuals].map((limit, i) => <td className="num" key={i}>{limit === null ? 'Sesuai kontrak' : limit.toLocaleString(locale())}</td>)}
          </tr>)}</tbody>
        </table></div>
        <p className="sub">Free: angka di atas untuk 3 bulan pertama. Setelah itu 5 sesi AI, 1 manual, dan 10 perintah kerja per bulan.</p>
        <p className="sub">{`Pro bisa ditambah sampai ${data.proExtraMachine.maxMachines} mesin, ${rupiah(data.proExtraMachine.monthlyIdr)} per mesin per bulan. Jatah sesi AI tidak ikut bertambah.`}</p>
      </section>
    </div>}
  </div>;
}
