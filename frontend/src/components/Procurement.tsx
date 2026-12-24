import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api';
import { queryClient } from '../queryClient';
import type { Overview } from '../types';
import { rupiah } from '../plain';
import { poName, type UiRole } from '../tasks';
import { errorMessage, useAction } from '../useAction';
import { useUnsavedChanges } from '../useUnsavedChanges';
import AssetIdentityForm from './AssetIdentityForm';
import PartApprovalForm from './PartApprovalForm';
import GroupedNumberInput, { groupNumber } from './GroupedNumberInput';
import LoadingSkeleton from './LoadingSkeleton';
import OrderDetail, { poBadge } from './OrderDetail';
import { Route, type Journey } from './Route';
import SupplierOffers from './SupplierOffers';
import { Badge, Empty } from './ui';

/** `caseId` is set when the form was opened from a case; the check result is then saved on that case. */
type Target = { pumpId: string; componentId: string; caseId?: string };
type Props = { ov: Overview | null; role: UiRole; actor: string; orderId?: string | null; onOrder: (id: string | null) => void; onHome: () => void; initialPumpId?: string | null; initialComponentId?: string | null; initialCaseId?: string; flash: (msg: string) => void };
const URGENCY: Record<string, number> = { kritis: 0, waspada: 1 };

export default function Procurement({ ov, role, actor, orderId, onOrder, onHome, initialPumpId, initialComponentId, initialCaseId, flash }: Props) {
  const initial = initialPumpId ? { pumpId: initialPumpId, componentId: initialComponentId ?? '', caseId: initialCaseId } : null;
  const [target, setTarget] = useState<Target | null>(initial);
  useEffect(() => { setTarget(initial); }, [initialPumpId, initialComponentId, initialCaseId]);
  if (orderId) return <OrderDetail key={orderId} id={orderId} role={role} actor={actor} flash={flash} onBack={() => { setTarget(null); onOrder(null); }} onHome={onHome} />;
  if (target && !ov) return <LoadingSkeleton />;
  if (target && ov) return <NewPurchase key={`${target.pumpId}:${target.componentId}:${target.caseId ?? ''}`} ov={ov} role={role} target={target} flash={flash} onBack={() => setTarget(null)} onHome={onHome} onCreated={onOrder} />;
  const worst = [...(ov?.pumps ?? [])].sort((a, b) => (URGENCY[a.status.state] ?? 2) - (URGENCY[b.status.state] ?? 2))[0];
  const canEnterOffers = role !== 'teknisi' && !actor.startsWith('demo:');
  return <Orders canEnterOffers={canEnterOffers} onOpen={onOrder} onNew={role === 'procurement' || !worst ? null : () => setTarget({ pumpId: worst.id, componentId: worst.status.label ? `${worst.id}:${worst.status.label}` : '' })} />;
}

function Orders({ canEnterOffers, onOpen, onNew }: { canEnterOffers: boolean; onOpen: (id: string) => void; onNew: (() => void) | null }) {
  const query = useQuery({ queryKey: ['purchase-orders'], queryFn: ({ signal }) => api.purchaseOrders(signal) }, queryClient);
  const list = query.data ?? [];
  const live = list.filter((po) => !['Selesai', 'Ditolak', 'Dibatalkan'].includes(poBadge(po)[1]));
  const rest = list.filter((po) => !live.includes(po));
  const rows = (items: typeof list) => <ul className="problem-list">{items.map((po) => <li key={po.id} className="card card-b">
    <div><div className="row wrap"><span className="plate">{po.pump_id}</span><span className="plate">{po.po_number}</span><Badge tone={poBadge(po)[0]}>{poBadge(po)[1]}</Badge></div><h2>{poName(po)}</h2><p className="sub">{po.supplier_name}, {rupiah(po.total_idr)}</p></div>
    <button type="button" className="btn" aria-label={`Lihat pembelian ${po.po_number}`} onClick={() => onOpen(po.id)}>Lihat detail</button></li>)}</ul>;
  return <div className="page procurement-page">
    <div className="page-head"><div><h1>Beli suku cadang</h1><p>{live.length ? `${live.length} pembelian sedang berjalan.` : 'Tidak ada pembelian yang sedang berjalan.'}</p></div>{onNew && <button type="button" className="btn primary" onClick={onNew}>Ajukan pembelian baru</button>}</div>
    {query.error ? <p className="notice bad" role="alert">Daftar pembelian tidak dapat dimuat: {errorMessage(query.error)} <button type="button" className="btn sm" onClick={() => void query.refetch()}>Coba lagi</button></p>
      : !query.data ? <LoadingSkeleton /> : !list.length ? <div className="card"><Empty>Belum ada pembelian.</Empty></div>
        : <>{rows(live)}{rest.length > 0 && <details className="older"><summary>Sudah selesai atau ditutup ({rest.length})</summary>{rows(rest)}</details>}</>}
    {canEnterOffers && <SupplierOffers />}
  </div>;
}

const STEPS = ['Periksa kebutuhan', 'Cek stok', 'Pilih supplier', 'Persetujuan', 'Terima barang'];
type Verdict = 'confirmed_part' | 'needs_investigation' | 'rejected_false_alarm';
const LAST_CHECK: Record<string, string> = { confirmed_part: 'suku cadang perlu diganti', needs_investigation: 'masih perlu diperiksa', rejected_false_alarm: 'tidak rusak', pending: 'belum selesai' };

function NewPurchase({ ov, role, target, flash, onBack, onHome, onCreated }: { ov: Overview; role: UiRole; target: Target; flash: (m: string) => void; onBack: () => void; onHome: () => void; onCreated: (id: string) => void }) {
  const boss = role === 'supervisor' || role === 'owner';
  const { busy, saving, error, run } = useAction();
  const [pumpId, setPumpId] = useState(target.pumpId);
  const [wanted, setWanted] = useState(target.componentId);
  const [verdict, setVerdict] = useState<Verdict | ''>('');
  const [severity, setSeverity] = useState<'' | 'waspada' | 'kritis'>('');
  const [findings, setFindings] = useState('');
  const [doubt, setDoubt] = useState('');
  const [partChoice, setPartChoice] = useState('');
  const [qtyChoice, setQtyChoice] = useState<number | null>(null);
  const [recheck, setRecheck] = useState(false);
  const [buyAnyway, setBuyAnyway] = useState(false);
  const [workOrder, setWorkOrder] = useState('');
  const [reserved, setReserved] = useState(false);
  const [offerChoice, setOfferChoice] = useState('');
  const [expired, setExpired] = useState(false);
  const [cost, setCost] = useState({ rate: '', hours: '8', wait: '0', install: '2' });
  const [applied, setApplied] = useState(cost);
  const heading = useRef<HTMLHeadingElement>(null);
  useUnsavedChanges(saving || !!findings);
  const [createdId, setCreatedId] = useState('');
  // Opens the new order only after the busy guard above has been released.
  useEffect(() => { if (createdId && !busy) onCreated(createdId); }, [createdId, busy]);

  const comps = useQuery({ queryKey: ['components', pumpId], queryFn: ({ signal }) => api.components(pumpId, signal) }, queryClient);
  const componentId = comps.data?.some((c) => c.id === wanted) ? wanted : comps.data?.[0]?.id ?? '';
  const detail = useQuery({ queryKey: ['component-detail', componentId], queryFn: ({ signal }) => api.componentDetail(componentId, signal), enabled: !!componentId }, queryClient);
  const checks = useQuery({ queryKey: ['verifications', componentId], queryFn: ({ signal }) => api.verifications({ component_id: componentId }, signal), enabled: !!componentId }, queryClient);
  const orders = useQuery({ queryKey: ['work-orders', 'reservation'], queryFn: ({ signal }) => api.workOrders(signal) }, queryClient);

  // The case is about one part of one machine; a check of anything else is not its check.
  const caseId = pumpId === target.pumpId && componentId === target.componentId ? target.caseId : undefined;
  // Newest first: a later check that contradicts an older confirmation cancels it.
  const latest = checks.data?.[0];
  const parts = detail.data?.compatible_parts ?? [];
  const usable = parts.filter((p) => p.eligible);
  const part = usable.find((p) => p.spare_part_id === (partChoice || latest?.confirmed_spare_part_id)) ?? usable[0];
  const partId = part?.spare_part_id ?? '';
  const confirmed = !recheck && !!partId && latest?.status === 'confirmed_part' && latest.confirmed_spare_part_id === partId && (!caseId || latest.case_id === caseId) ? latest : null;
  const qty = qtyChoice ?? (confirmed?.required_qty || 1);
  const stock = useQuery({ queryKey: ['inventory-check', partId, qty], queryFn: ({ signal }) => api.inventoryCheck(partId, qty, signal), enabled: !!partId }, queryClient);
  const choosing = !!confirmed && !!stock.data && (buyAnyway || !stock.data.sufficient);
  const offers = useQuery({
    queryKey: ['offers', partId, componentId, qty, applied, expired], enabled: choosing, retry: false,
    queryFn: () => api.compareProcurement({
      spare_part_id: partId, component_id: componentId, required_qty: qty, downtime_cost_per_hour_idr: Number(applied.rate) > 0 ? Number(applied.rate) : undefined,
      operating_hours_per_day: Number(applied.hours) || 8, technician_wait_hours: Number(applied.wait) || 0, installation_hours: Number(applied.install) || 0, include_expired: expired,
    }),
  }, queryClient);
  const step = !confirmed ? 0 : !choosing ? 1 : 2;
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, [step]);

  const options = offers.data?.options ?? [];
  const open = options.filter((o) => !o.expired && o.sufficient_qty);
  const offer = open.find((o) => o.offer_id === (offerChoice || offers.data?.recommended_offer_id)) ?? open[0];
  const fastest = Math.min(...open.map((o) => o.lead_time_days)), cheapest = Math.min(...open.map((o) => o.direct_total_idr));
  const jobs = (orders.data ?? []).filter((w) => w.pump_id === pumpId && !['selesai', 'dibatalkan'].includes(w.status));
  const partName = part?.part_name ?? part?.part_number ?? 'suku cadang';
  const component = comps.data?.find((c) => c.id === componentId);
  const reset = () => { setVerdict(''); setPartChoice(''); setQtyChoice(null); setRecheck(false); setBuyAnyway(false); setOfferChoice(''); setReserved(false); };
  const journey: Journey = { stations: STEPS, index: step, state: 'now', note: `langkah ${step + 1} dari 5`, complete: false };

  const saveCheck = () => run(async (saved) => {
    if (!verdict) return;
    await api.createVerification({
      ...(caseId ? { case_id: caseId } : {}), pump_id: pumpId, component_id: componentId, status: verdict, severity_override: severity || undefined, findings: findings.trim(),
      confirmed_spare_part_id: verdict === 'confirmed_part' ? partId : undefined, required_qty: qty, uncertainty_reason: verdict !== 'confirmed_part' ? doubt.trim() || undefined : undefined,
    });
    setFindings(''); setRecheck(false); saved(); await checks.refetch(); flash('Hasil pemeriksaan tersimpan.');
  });
  const reserve = () => run(async () => {
    const job = jobs.some((w) => w.id === workOrder) ? workOrder : '';
    await api.reserveStock({ part_id: partId, component_id: componentId, qty, ...(job ? { work_order_id: job } : {}) });
    setReserved(true);
  });
  const submit = () => run(async () => {
    if (!confirmed || !offer || !offers.data) return;
    // One key per click: a fixed key would make the backend return an earlier rejected or cancelled order.
    const created = await api.draftPurchaseOrder({ pump_id: pumpId, component_id: componentId, verification_id: confirmed.id, offer_id: offer.offer_id, qty, recommendation_reason: offers.data.recommendation_basis, idempotency_key: `draft:${confirmed.id}:${crypto.randomUUID()}` });
    try { await api.submitPurchaseOrder(created.id); flash('Pengajuan terkirim.'); }
    catch (e: unknown) { flash(`Tersimpan, tetapi belum terkirim: ${errorMessage(e)}`); }
    setCreatedId(created.id);
  });
  const quantity = <label className="field">Jumlah yang dibutuhkan<GroupedNumberInput className="input" min={1} max={50} value={qty} disabled={busy} onValueChange={(raw) => setQtyChoice(Math.max(1, Number(raw) || 1))} /></label>;
  const verdictCard = (value: Verdict, title: string, text: string) => <label className={`choice${verdict === value ? ' is-on' : ''}`}><input type="radio" name="verdict" checked={verdict === value} disabled={busy} onChange={() => setVerdict(value)} /><span><b>{title}</b><small>{text}</small></span></label>;
  const failed = (text: string, err: unknown, retry: () => void) => <p className="notice bad" role="alert">{text}: {errorMessage(err)} <button type="button" className="btn sm" onClick={retry}>Coba lagi</button></p>;

  let main;
  if (comps.error || detail.error || checks.error) main = failed('Data mesin tidak dapat dimuat', comps.error ?? detail.error ?? checks.error, () => { void comps.refetch(); if (componentId) { void detail.refetch(); void checks.refetch(); } });
  else if (!detail.data || !checks.data) main = <LoadingSkeleton />;
  else if (step === 0 && role === 'procurement') main = <section className="card card-b"><h2 ref={heading} tabIndex={-1}>Menunggu pemeriksaan teknisi</h2><p>Teknisi harus memastikan dulu suku cadang apa yang perlu diganti. Anda tidak perlu melakukan apa pun sekarang.</p></section>;
  else if (step === 0) main = <form className="card card-b form-stack" aria-busy={busy} onSubmit={(e) => { e.preventDefault(); void saveCheck(); }}>
    <h2 ref={heading} tabIndex={-1}>Apa hasil pemeriksaan di mesin?</h2>
    {latest && <p className="sub">Pemeriksaan terakhir ({latest.id}): {LAST_CHECK[latest.status] ?? latest.status}.</p>}
    <fieldset className="choices" aria-label="Hasil pemeriksaan">{verdictCard('confirmed_part', 'Perlu ganti suku cadang', 'Lanjut ke cek stok gudang.')}{verdictCard('needs_investigation', 'Belum yakin', 'Pembelian ditahan sampai diperiksa lagi.')}{verdictCard('rejected_false_alarm', 'Ternyata tidak rusak', 'Tidak perlu membeli apa pun.')}</fieldset>
    {!verdict ? null : verdict !== 'confirmed_part' ? <label className="field">Apa yang membuat Anda ragu? (boleh dikosongkan)<input className="input" value={doubt} disabled={busy} onChange={(e) => setDoubt(e.target.value)} /></label>
      : !usable.length ? <p className="notice warn">Belum ada suku cadang yang disetujui untuk {component?.name ?? 'bagian ini'}. {boss ? 'Setujui dulu di bagian Suku cadang yang boleh dipakai di bawah.' : 'Minta supervisor menyetujuinya dulu.'}</p>
        : <><label className="field">Suku cadang yang cocok<select className="sel" value={partId} disabled={busy} onChange={(e) => setPartChoice(e.target.value)}>{parts.map((p) => <option key={p.id} value={p.spare_part_id} disabled={!p.eligible}>{p.part_name} ({p.part_number}){p.eligible ? '' : ', belum disetujui'}</option>)}</select></label>{quantity}</>}
    <label className="field">Apa yang Anda temukan?<textarea className="textarea" rows={3} value={findings} disabled={busy} placeholder="Contoh: seal aus dan oli merembes" onChange={(e) => setFindings(e.target.value)} /></label>
    <details><summary>Ubah tingkat bahaya (boleh dilewati)</summary><label className="field">Tingkat bahaya menurut Anda<select className="sel" value={severity} onChange={(e) => setSeverity(e.target.value as typeof severity)}><option value="">Ikuti penilaian sistem</option><option value="waspada">Waspada</option><option value="kritis">Kritis</option></select></label></details>
    <button className="btn primary big" disabled={busy || !verdict || findings.trim().length < 3 || (verdict === 'confirmed_part' && !partId)}>{busy ? 'Menyimpan…' : verdict === 'confirmed_part' ? 'Simpan dan cek stok' : 'Simpan hasil pemeriksaan'}</button>
    {(!verdict || findings.trim().length < 3) && <p className="sub">{!verdict ? 'Pilih dulu hasil pemeriksaannya.' : 'Isi dulu apa yang Anda temukan.'}</p>}</form>;
  else if (step === 1) main = <section className="card card-b form-stack"><h2 ref={heading} tabIndex={-1}>{!stock.data ? 'Mengecek stok gudang' : reserved ? 'Barang sudah disisihkan' : 'Barangnya ada di gudang'}</h2>
    {stock.error ? failed('Stok tidak dapat dicek', stock.error, () => void stock.refetch()) : !stock.data ? <LoadingSkeleton />
      : reserved ? <><p>{qty} {partName.toLowerCase()} disisihkan untuk pekerjaan ini. Ambil di {stock.data.location}.</p><button type="button" className="btn primary big" onClick={onHome}>Kembali ke Tugas saya</button></>
        : <><p>Tersedia {groupNumber(stock.data.available_stock)} di {stock.data.location}. Anda butuh {qty}, jadi tidak perlu membeli.</p>
          {jobs.length > 0 && <label className="field">Untuk perintah kerja (boleh dikosongkan)<select className="sel" value={workOrder} onChange={(e) => setWorkOrder(e.target.value)}><option value="">Tanpa perintah kerja</option>{jobs.map((w) => <option key={w.id} value={w.id}>{w.id}: {w.title}</option>)}</select></label>}
          <button type="button" className="btn primary big" disabled={busy} onClick={reserve}>Pakai stok gudang</button><button type="button" className="link-button" onClick={() => setBuyAnyway(true)}>Tetap ajukan pembelian</button></>}</section>;
  else main = <section className="card card-b form-stack"><h2 ref={heading} tabIndex={-1}>Mau beli dari mana?</h2>
    <p className="sub">{stock.data?.sufficient ? '' : `Stok gudang ${groupNumber(stock.data?.available_stock ?? 0)}, kurang dari ${qty} yang dibutuhkan. `}Harga sudah termasuk ongkos kirim.</p>
    {offers.error ? failed('Penawaran tidak dapat dimuat', offers.error, () => void offers.refetch()) : !offers.data ? <LoadingSkeleton /> : <>
      {!open.length && <p className="notice warn">Belum ada supplier yang bisa memenuhi jumlah ini sekarang.</p>}
      <fieldset className="choices supplier-compare" aria-label="Pilih supplier">{options.map((o) => {
        const off = o.expired || !o.sufficient_qty;
        return <label key={o.offer_id} className={`choice${offer?.offer_id === o.offer_id ? ' is-on' : ''}${off ? ' is-off' : ''}`}><input type="radio" name="offer" checked={offer?.offer_id === o.offer_id} disabled={busy || off} onChange={() => setOfferChoice(o.offer_id)} />
          <span><b>{o.supplier_name}{o.is_demo && <span className="demo-tag">DEMO</span>}</b><small>{o.expired ? 'Penawaran sudah kedaluwarsa.' : !o.sufficient_qty ? `Stok supplier hanya ${o.available_qty}.` : `Sampai dalam ${o.lead_time_days} hari.${o.warranty_months ? ` Garansi ${o.warranty_months} bulan.` : ''}`}</small>{o.estimated_downtime_loss_idr != null && <small>Perkiraan rugi mesin berhenti {rupiah(o.estimated_downtime_loss_idr)}</small>}</span>
          <span className="offer-cols" aria-hidden="true"><span><small>Barang</small><span className="num">{rupiah(o.purchase_cost_idr)}</span></span><span><small>Kirim</small><span className="num">{rupiah(o.shipping_cost_idr)}</span></span><span><small>Tiba</small><span className="num">{o.lead_time_days} hr</span></span></span>
          <span className="choice-end"><b className="num">{rupiah(o.direct_total_idr)}</b>{!off && open.length > 1 && o.lead_time_days === fastest && <Badge tone="info">Paling cepat</Badge>}{!off && open.length > 1 && o.direct_total_idr === cheapest && <Badge tone="ok">Paling murah</Badge>}</span></label>;
      })}</fieldset></>}
    <details><summary>Opsi lanjutan: jumlah barang dan biaya mesin berhenti</summary><div className="form-stack">{quantity}
      <label className="field">Kerugian per jam saat mesin berhenti (rupiah)<GroupedNumberInput className="input" min={0} value={cost.rate} placeholder="Kosongkan bila tidak dihitung" onValueChange={(rate) => setCost({ ...cost, rate })} /></label>
      <div className="row wrap"><label className="field">Jam kerja mesin per hari<GroupedNumberInput className="input" min={1} max={24} value={cost.hours} onValueChange={(hours) => setCost({ ...cost, hours })} /></label>
        <label className="field">Menunggu teknisi (jam)<GroupedNumberInput className="input" min={0} value={cost.wait} onValueChange={(wait) => setCost({ ...cost, wait })} /></label>
        <label className="field">Lama pemasangan (jam)<GroupedNumberInput className="input" min={0} value={cost.install} onValueChange={(install) => setCost({ ...cost, install })} /></label></div>
      <button type="button" className="btn" disabled={offers.isFetching} onClick={() => setApplied(cost)}>Hitung ulang</button>
      <label className="check"><input type="checkbox" checked={expired} onChange={(e) => setExpired(e.target.checked)} /><span>Tampilkan penawaran yang sudah kedaluwarsa</span></label>
      {offers.data && <div className="sub">{offers.data.recommendation_basis}<ul>{[...offers.data.assumptions, ...offers.data.limitations].map((t) => <li key={t}>{t}</li>)}</ul></div>}</div></details></section>;

  return <div className="page procurement-page">
    <button type="button" className="btn crumb" onClick={onBack}>← Semua pembelian</button>
    <header className="detail-head"><h1>{confirmed ? `Beli ${partName.toLowerCase()}` : 'Beli suku cadang'}</h1><p className="row wrap">Untuk <span className="plate">{pumpId}</span>{component?.name}</p></header>
    <div className="card card-b"><Route journey={journey} label="Langkah pembelian" /></div>
    {error && <div className="notice bad" role="alert">{error}</div>}
    <div className="detail-grid">
      <div className="detail-main">{main}
        {step > 0 && role !== 'procurement' && !reserved && <p><button type="button" className="link-button" onClick={() => { setRecheck(true); setBuyAnyway(false); }}>Ubah hasil pemeriksaan</button></p>}
        {!!detail.data?.manual_references?.length && <details className="card card-b"><summary>Sumber di buku manual</summary><ul>{detail.data.manual_references.map((r) => <li key={r.citation}>{r.citation}{r.scope === 'general' ? ' (umum)' : ''}</li>)}</ul></details>}
        {boss && detail.data && <PartApprovalForm key={componentId} component={detail.data} onSaved={() => detail.refetch()} />}
        {boss && <AssetIdentityForm key={pumpId} pumpId={pumpId} simulator={detail.data?.is_demo ?? ov.pumps.find((p) => p.id === pumpId)?.is_demo ?? true} component={detail.data} onSaved={async (id) => { reset(); await comps.refetch(); if (id && id !== componentId) setWanted(id); else if (componentId) await detail.refetch(); }} />}
      </div>
      <aside className={`card card-b detail-action form-stack${step === 2 ? '' : ' is-plain'}`} aria-label={step === 2 ? 'Ringkasan pembelian' : 'Mesin yang dipilih'}>
        {step === 2 ? <><h2>Ringkasan pembelian</h2>
          <dl className="plain-rows"><div><dt>Barang</dt><dd>{partName}</dd></div><div><dt>Jumlah</dt><dd>{qty}</dd></div><div><dt>Supplier</dt><dd>{offer?.supplier_name ?? 'Belum dipilih'}</dd></div><div><dt>Harga barang</dt><dd className="num">{rupiah(offer?.purchase_cost_idr)}</dd></div><div><dt>Ongkos kirim</dt><dd className="num">{rupiah(offer?.shipping_cost_idr)}</dd></div>{!!offer?.tax_idr && <div><dt>Pajak</dt><dd className="num">{rupiah(offer.tax_idr)}</dd></div>}<div className="is-total"><dt>Total</dt><dd className="num">{rupiah(offer?.direct_total_idr)}</dd></div></dl>
          <button type="button" className="btn primary big" disabled={busy || !offer || offers.isFetching} onClick={submit}>{busy ? 'Mengirim…' : 'Ajukan pembelian'}</button>
          <p className="sub">Belum ada yang dibayar. Orang lain harus menyetujui dulu.{options.some((o) => o.is_demo) ? ' Daftar supplier ini data latihan.' : ''}</p></>
        : <><h2>Mesin yang dipilih</h2>
          <label className="field">Mesin<select className="sel" value={pumpId} disabled={busy} onChange={(e) => { setPumpId(e.target.value); setWanted(''); reset(); }}>{ov.pumps.map((p) => <option key={p.id} value={p.id}>{p.id}: {p.name}</option>)}</select></label>
          <label className="field">Bagian mesin<select className="sel" value={componentId} disabled={busy} onChange={(e) => { setWanted(e.target.value); reset(); }}>{(comps.data ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label></>}
      </aside>
    </div>
  </div>;
}
