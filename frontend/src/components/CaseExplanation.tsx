import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api';
import { locale } from '../i18n/translate';
import { queryClient } from '../queryClient';
import { PARTS_3D, SENSORS_3D } from '../scene/hydraulicConfig';
import type { CaseAssessment, ComponentExplanation, ExplanationReason, SensorContribution, SessionInfo } from '../types';
import { fmtTime, NotCurrent } from './ui';

const REASON: Record<ExplanationReason, string> = {
  observation_only: 'Kasus ini berasal dari pengamatan tanpa data sensor, jadi tidak ada hasil model untuk dijelaskan.',
  no_assessment: 'Kasus ini belum punya penilaian yang bisa dijelaskan.',
  sensor_invalid: 'Sensor pada penilaian ini tidak valid, jadi tidak ada hasil model untuk dijelaskan.',
  stale: 'Data sensor pada penilaian ini terlalu lama, jadi tidak ada hasil model untuk dijelaskan.',
  not_assessed: 'Penilaian ini tidak selesai, jadi tidak ada hasil model untuk dijelaskan.',
  unverifiable: 'Penilaian ini tidak menyimpan data untuk mencocokkan modelnya, jadi alasannya tidak bisa dipastikan.',
  snapshot_changed: 'Data sensor yang tersimpan tidak sama dengan yang dinilai, jadi alasannya tidak ditampilkan.',
  model_changed: 'Model yang dipakai sekarang berbeda dari model saat penilaian ini dibuat.',
  reference_changed: 'Contoh kondisi sehat yang dipakai sekarang berbeda dari saat penilaian ini dibuat.',
  explainer_changed: 'Cara menghitung alasan sekarang berbeda dari saat penilaian ini dibuat.',
  service_unavailable: 'Layanan yang menghitung alasan model sedang tidak tersedia. Coba lagi nanti.',
  check_failed: 'Hasil hitungnya tidak cocok dengan skor yang tersimpan, jadi tidak ditampilkan.',
};
const TOP = 3;
/** Parts that pull against each other by at least one point stay visible, also outside the top sensors. */
const OPPOSED = 0.01;
/** Below this share of the same top three with another healthy reference, the order is called sensitive. */
const STEADY = 0.9;

const number = (value: number, digits = 1) => value.toLocaleString(locale(), { minimumFractionDigits: digits, maximumFractionDigits: digits });
const share = (value: number) => `${number(value * 100)}%`;
const points = (value: number) => (Math.abs(value) < 0.0005 ? number(0) : `${value < 0 ? '−' : '+'}${number(Math.abs(value) * 100)}`);
const measured = (value: number, unit: string) => `${number(value, Math.abs(value) >= 100 ? 0 : Math.abs(value) >= 10 ? 1 : 2)} ${unit}`;
const sensorOf = (id: string) => SENSORS_3D.find((sensor) => sensor.key === id);
/** Where the value stands, apart from the way it moved the score: flow that dropped can raise a leak score. */
const side = ({ observed, reference }: { observed: number; reference: number }, swing: boolean) => observed === reference
  ? swing ? 'Naik-turunnya sama dengan contoh sehat' : 'Nilainya sama dengan contoh sehat'
  : swing ? observed > reference ? 'Naik-turunnya lebih besar dari contoh sehat' : 'Naik-turunnya lebih kecil dari contoh sehat'
    : observed > reference ? 'Nilainya lebih tinggi dari contoh sehat' : 'Nilainya lebih rendah dari contoh sehat';
const opposed = ({ mean, std }: SensorContribution) => mean.contribution * std.contribution < 0 && Math.min(Math.abs(mean.contribution), Math.abs(std.contribution)) >= OPPOSED;

function Component({ item, several, confidence, shifted }: { item: ComponentExplanation; several: boolean; confidence: number | null; shifted: boolean }) {
  const name = PARTS_3D.find((part) => part.mlTarget === item.component)?.label ?? item.component;
  const top = item.sensors.slice(0, TOP).filter((sensor) => Math.abs(sensor.contribution) >= 0.0005);
  const rows = [...top, ...item.sensors.slice(TOP).filter(opposed)], rest = item.sensors.filter((sensor) => !rows.includes(sensor));
  const sum = (part: (sensor: SensorContribution) => number) => rest.reduce((total, sensor) => total + part(sensor), 0);
  const widest = Math.max(...top.map((sensor) => Math.abs(sensor.contribution))), both = top.some((sensor) => sensor.contribution < 0);
  const mixed = rows.filter(opposed), { evaluation } = item;
  const row = (id: string, mean: number, std: number) => <tr key={id}><th scope="row">{id}</th><td>{points(mean)}</td><td>{points(std)}</td><td>{points(mean + std)}</td></tr>;
  return <section className="why-part">
    <h4>{`${name}: ${top.length} sensor yang paling memengaruhi model`}</h4>
    <ul className="why-sensors">{top.map((sensor) => {
      const info = sensorOf(sensor.sensor_id), down = sensor.contribution < 0, swing = Math.abs(sensor.std.contribution) > Math.abs(sensor.mean.contribution);
      const shown = swing ? sensor.std : sensor.mean, now = measured(shown.observed, info?.unit ?? ''), healthy = measured(shown.reference, info?.unit ?? '');
      return <li key={sensor.sensor_id}>
        <div className="why-top"><b>{info?.label ?? sensor.sensor_id}</b><span className={down ? 'is-down' : 'is-up'}>{down ? 'Mengurangi dugaan model' : 'Mendukung dugaan model'}</span></div>
        <div className={`why-bar ${both ? 'is-both' : ''} ${down ? 'is-down' : 'is-up'}`} aria-hidden="true"><i style={{ width: `${Math.abs(sensor.contribution) / widest * (both ? 50 : 100)}%` }} /></div>
        <div className="sub">{swing ? `Naik-turun ${now}, contoh sehat ${healthy}` : `Rata-rata ${now}, contoh sehat ${healthy}`}</div>
        <div className="sub">{side(shown, swing)}</div>
        {info?.virtual && <div className="sub">Dihitung dari sensor lain</div>}
      </li>;
    })}</ul>
    <p className="sub">Dibandingkan dengan contoh kondisi sehat dari dataset laboratorium UCI.</p>
    {evaluation && evaluation.baseline_sensitivity.same_top3 < STEADY && <p className="notice">{`Urutan sensor ini peka terhadap contoh sehatnya: pada ${share(1 - evaluation.baseline_sensitivity.same_top3)} siklus uji, tiga sensor teratasnya berganti saat hanya siklus stabil yang dipakai.`}</p>}
    <details><summary>{`Lihat rincian ${name}`}</summary>
      <table className="why-table"><thead><tr><th scope="col">Poin skor</th><th scope="col">Rata-rata</th><th scope="col">Naik-turun</th><th scope="col">Gabungan</th></tr></thead><tbody>
        <tr><th scope="row">Skor awal contoh sehat</th><td /><td /><td>{number(item.base_value * 100)}</td></tr>
        {rows.map((sensor) => row(sensor.sensor_id, sensor.mean.contribution, sensor.std.contribution))}
        {row('Sensor lainnya', sum((sensor) => sensor.mean.contribution), sum((sensor) => sensor.std.contribution))}
        <tr className="is-total"><th scope="row">Skor komponen</th><td /><td /><td>{number(item.p_degraded * 100)}</td></tr>
      </tbody></table>
      <p className="sub">Angka dibulatkan, jadi jumlahnya bisa sedikit berbeda.</p>
      {mixed.length > 0 && <p className="sub">{`Pada ${mixed.map((sensor) => sensor.sensor_id).join(', ')}, rata-rata dan naik-turunnya menggeser skor ke arah berlawanan. Batang memakai nilai gabungan.`}</p>}
      {confidence != null && <p className="sub">{`Skor diagnosis ${share(confidence)} dihitung berbeda: semua kemungkinan dibandingkan sekaligus.`}</p>}
      {several && <p className="sub">Skor komponen dihitung terpisah dan tidak dijumlahkan antar komponen.</p>}
      {shifted && <p className="sub">Keluhan teknisi ikut mengubah dugaan. Bagian itu tidak dijelaskan di sini.</p>}
      {evaluation && <>
        <p className="sub">{evaluation.chronological_accuracy == null ? `Hasil uji model: ${share(evaluation.random_split_accuracy)} pada pembagian acak. Pada data berurutan belum bisa dinilai, karena data ujinya hanya punya satu kelas.`
          : `Hasil uji model: ${share(evaluation.random_split_accuracy)} pada pembagian acak, ${share(evaluation.chronological_accuracy)} pada data berurutan dengan model terpisah yang dilatih dari rekaman awal.`}</p>
        <p className="sub">Pembagian acak cenderung terlalu bagus karena siklus yang berdekatan mirip.</p>
      </>}
    </details>
  </section>;
}

/** Why the model gave its score, on request only. Reading it changes nothing about the case. */
export default function CaseExplanation({ caseId, assessments }: { caseId: string; assessments: CaseAssessment[] }) {
  const [open, setOpen] = useState(false);
  const [initial, setInitial] = useState(false);
  const first = assessments[0], last = assessments[assessments.length - 1], entry = initial ? first : last, identity = entry?.provenance;
  const user = queryClient.getQueryData<SessionInfo>(['session'])?.user;
  // In memory only; clearPrivateCache() empties it when the session ends or the account changes.
  const query = useQuery({
    queryKey: ['case-explanation', user ? `${user.username}:${user.role}` : null, caseId, entry?.id, entry?.version, identity?.snapshot_hash, identity?.model_fingerprint, identity?.background_fingerprint, identity?.explainer_version, entry?.fault],
    queryFn: ({ signal }) => api.caseExplanation(caseId, entry.version, signal), enabled: open && !!entry, refetchOnWindowFocus: false,
    staleTime: ({ state }) => (state.data && state.data.availability !== 'unavailable' ? Infinity : 0),
  }, queryClient);
  if (!entry) return null;
  // An answer about another assessment is never shown under this one.
  const data = query.data?.version === entry.version ? query.data : undefined, failed = query.isError || (!!query.data && !data);
  const retry = <button type="button" className="btn sm" disabled={query.isFetching} onClick={() => void query.refetch()}>Coba lagi</button>;
  return <div className="why">
    <button type="button" className="btn" aria-expanded={open} onClick={() => { setOpen(!open); setInitial(false); }}>{open ? 'Tutup alasan model' : 'Lihat alasan model'}</button>
    {open && <section aria-label="Alasan model">
      <p className="sub">{`Penilaian versi ${entry.version}, dinilai ${fmtTime(entry.assessed_at)}`}</p>
      {entry.reading_ts != null && <p className="sub">{`Sensor dibaca ${fmtTime(entry.reading_ts)}`}</p>}
      <NotCurrent reason={entry.stale_reason} />
      {initial && <p className="notice">Ini penilaian awal, bukan yang terakhir.</p>}
      <div aria-live="polite">
        {failed ? <p className="notice warn">Alasan model tidak bisa dimuat. {retry}</p>
          : !data ? <p>Memuat alasan model…</p>
          : data.availability === 'unavailable' ? <div className="notice"><p><b>{REASON[data.reason ?? 'check_failed']}</b></p><p>Tanpa alasan ini pun, dugaan, risiko, dan syarat persetujuan tetap sama.</p>{data.reason === 'service_unavailable' && retry}</div>
          : data.availability === 'normal' ? <p>Model komponen tidak menemukan pola gangguan pada pembacaan ini. Ini bukan jaminan bahwa mesin aman.</p>
          : <>{data.components.map((item) => <Component key={item.component} item={item} several={data.components.length > 1} confidence={item === data.components[0] ? data.confidence : null} shifted={data.shifted_by_complaint} />)}
            {data.background && <p className="sub">{`Contoh sehatnya ${data.background.cycles} siklus: ${data.background.unstable_cycles} belum stabil dan ${data.background.cycles_used_in_training} pernah dipakai melatih model. Ini bukan batas normal mesin Anda.`}</p>}
            <p className="notice warn">Ini alasan model, bukan bukti penyebab kerusakan. Tetap periksa mesinnya.</p></>}
      </div>
      {assessments.length > 1 && <button type="button" className="link-button" onClick={() => setInitial(!initial)}>{initial ? 'Kembali ke penilaian terakhir' : 'Buka penilaian awal'}</button>}
    </section>}
  </div>;
}
