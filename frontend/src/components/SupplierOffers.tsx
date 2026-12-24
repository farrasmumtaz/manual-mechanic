import { useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api';
import { locale } from '../i18n/translate';
import { rupiah } from '../plain';
import { queryClient } from '../queryClient';
import type { SupplierOfferEntry } from '../types';
import { errorMessage, useAction } from '../useAction';
import { useUnsavedChanges } from '../useUnsavedChanges';
import ConfirmDialog from './ConfirmDialog';
import GroupedNumberInput, { groupNumber } from './GroupedNumberInput';
import LoadingSkeleton from './LoadingSkeleton';
import { Badge } from './ui';

const EMPTY = { part: '', supplier: '', city: '', contact: '', source: '', price: '', shipping: '0', tax: '0', qty: '', days: '', warranty: '', until: '' };
/** Today in Jakarta, the time zone in which the server ends an offer. */
const today = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);

/** Lets the team type in offers it received from real suppliers. The practice catalogue is separate. */
export default function SupplierOffers() {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [message, setMessage] = useState('');
  const [removing, setRemoving] = useState<SupplierOfferEntry | null>(null);
  const { busy, saving, error, run } = useAction();
  const offers = useQuery({ queryKey: ['supplier-offers'], queryFn: ({ signal }) => api.supplierOffers(signal), enabled: open }, queryClient);
  const stock = useQuery({ queryKey: ['inventory'], queryFn: ({ signal }) => api.inventory(signal), enabled: open }, queryClient);
  useUnsavedChanges(saving || JSON.stringify(form) !== JSON.stringify(EMPTY));
  const set = (key: keyof typeof EMPTY) => (value: string) => { setMessage(''); setForm((now) => ({ ...now, [key]: value })); };

  const save = (event: FormEvent) => {
    event.preventDefault();
    setMessage('');
    void run(async (saved) => {
      await api.createSupplierOffer({
        spare_part_id: form.part, supplier_name: form.supplier.trim(), supplier_city: form.city.trim(), supplier_contact: form.contact.trim() || undefined, source: form.source.trim(),
        unit_price_idr: Number(form.price), shipping_cost_idr: Number(form.shipping), tax_rate_bps: Math.round(Number(form.tax) * 100),
        available_qty: Number(form.qty), lead_time_days: Number(form.days), warranty_months: form.warranty ? Number(form.warranty) : undefined, valid_until: form.until,
      });
      setForm(EMPTY); saved(); setMessage('Penawaran tersimpan.');
      await offers.refetch();
    });
  };
  const withdraw = (offer: SupplierOfferEntry) => {
    setRemoving(null); setMessage('');
    void run(async (saved) => { await api.withdrawSupplierOffer(offer.id); saved(); setMessage('Penawaran ditarik.'); await offers.refetch(); });
  };
  const failure = offers.error ?? stock.error;

  return <details className="card card-b" onToggle={(event) => { if (event.target === event.currentTarget) setOpen(event.currentTarget.open); }}>
    <summary>Penawaran supplier asli</summary>
    <div className="form-stack">
      <p className="sub">Catat penawaran yang Anda terima dari supplier. Penawaran ini hanya muncul saat membeli untuk mesin asli yang suku cadangnya sudah disetujui. Mesin simulasi tetap memakai supplier contoh.</p>
      {failure ? <p className="notice bad" role="alert">Data penawaran tidak dapat dimuat: {errorMessage(failure)} <button type="button" className="btn sm" onClick={() => { void offers.refetch(); void stock.refetch(); }}>Coba lagi</button></p>
        : !offers.data || !stock.data ? <LoadingSkeleton /> : <>
          {!offers.data.length ? <p className="sub">Belum ada penawaran yang dicatat.</p> : <ul className="plain-list" aria-label="Daftar penawaran supplier">{offers.data.map((o) => <li key={o.id}>
            <div className="row wrap"><b>{o.supplier_name}</b> <span className="sub">({o.supplier_city})</span> <Badge tone={o.expired ? 'warn' : 'ok'}>{o.expired ? 'Tidak berlaku' : 'Berlaku'}</Badge></div>
            <div>{o.part_name} <span className="sub">({o.part_number})</span>: <span className="num">{rupiah(o.unit_price_idr)}</span></div>
            <div className="sub">{`Stok ${groupNumber(o.available_qty)}, sampai dalam ${o.lead_time_days} hari, berlaku sampai ${new Date(o.valid_until).toLocaleDateString(locale(), { timeZone: 'Asia/Jakarta' })}.`}</div>
            <div className="sub">{o.source}</div>
            {!o.expired && <div><button type="button" className="btn sm" disabled={busy} aria-label={`Tarik penawaran ${o.supplier_name}`} onClick={() => setRemoving(o)}>Tarik penawaran</button></div>}
          </li>)}</ul>}
          <form aria-busy={busy} onSubmit={save}><fieldset className="form-stack" disabled={busy}>
            <h3>Catat penawaran baru</h3>
            <div className="offer-fields">
            <label className="field">Suku cadang<select className="sel" required value={form.part} onChange={(e) => set('part')(e.target.value)}><option value="">Pilih suku cadang</option>
              {stock.data.map((p) => <option key={p.part_id} value={p.part_id} disabled={!p.part_number?.trim()}>{p.name}{p.part_number ? ` (${p.part_number})` : ', belum punya nomor barang'}</option>)}</select></label>
            <label className="field">Nama supplier<input className="input" required minLength={2} maxLength={120} value={form.supplier} onChange={(e) => set('supplier')(e.target.value)} /></label>
            <label className="field">Kota supplier<input className="input" required minLength={2} maxLength={80} value={form.city} onChange={(e) => set('city')(e.target.value)} /></label>
            <label className="field">Kontak supplier (boleh dikosongkan)<input className="input" maxLength={160} value={form.contact} onChange={(e) => set('contact')(e.target.value)} /></label>
            <label className="field">Nomor atau asal penawaran<input className="input" required minLength={3} maxLength={300} value={form.source} placeholder="Contoh: surat penawaran 014/2026" onChange={(e) => set('source')(e.target.value)} /></label>
            <label className="field">Harga per barang (rupiah)<GroupedNumberInput className="input" required min={1} max={100000000000} value={form.price} onValueChange={set('price')} /></label>
            <label className="field">Ongkos kirim (rupiah)<GroupedNumberInput className="input" required min={0} max={100000000000} value={form.shipping} onValueChange={set('shipping')} /></label>
            <label className="field">Pajak (%)<GroupedNumberInput className="input" required min={0} max={100} step={0.01} value={form.tax} onValueChange={set('tax')} /></label>
            <label className="field">Jumlah yang tersedia<GroupedNumberInput className="input" required min={1} max={1000000} value={form.qty} onValueChange={set('qty')} /></label>
            <label className="field">Lama pengiriman (hari)<GroupedNumberInput className="input" required min={0} max={365} value={form.days} onValueChange={set('days')} /></label>
            <label className="field">Garansi dalam bulan (boleh dikosongkan)<GroupedNumberInput className="input" min={0} max={240} value={form.warranty} onValueChange={set('warranty')} /></label>
            <label className="field">Berlaku sampai tanggal<input className="input" type="date" required min={today()} value={form.until} onChange={(e) => set('until')(e.target.value)} /></label>
            </div>
            <button className="btn primary">{busy ? 'Menyimpan…' : 'Simpan penawaran'}</button>
          </fieldset></form></>}
      {error && <p className="notice bad" role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}
    </div>
    {removing && <ConfirmDialog title="Tarik penawaran ini?" description="Penawaran tidak bisa dipilih lagi. Pembelian yang belum dikirim ke supplier harus memakai penawaran lain." confirmLabel="Tarik penawaran" onCancel={() => setRemoving(null)} onConfirm={() => withdraw(removing)} />}
  </details>;
}
