import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { rupiah } from '../plain';
import type { MembershipPlan, MembershipSummary } from '../types';
import { translate } from '../i18n/translate';

export function PeriodTabs({ yearly, onYearly }: { yearly: boolean; onYearly: (yearly: boolean) => void }) {
  return <div className="tabs" role="group" aria-label="Periode pembayaran">
    <button type="button" aria-pressed={!yearly} onClick={() => onYearly(false)}>Per bulan</button>
    <button type="button" aria-pressed={yearly} onClick={() => onYearly(true)}>Per tahun</button>
  </div>;
}

const digits = (text: string, max: number) => text.replace(/\D/g, '').slice(0, max);

/** Luhn check: catches a mistyped digit, says nothing about whether the card exists. */
function cardOk(number: string) {
  const sum = [...number].reverse().reduce((total, digit, i) => { const n = Number(digit) * (i % 2 ? 2 : 1); return total + (n > 9 ? n - 9 : n); }, 0);
  return number.length >= 13 && Number(number) > 0 && sum % 10 === 0;
}

/** A card is valid until the end of the month printed on it. */
function expiryOk(value: string) {
  const month = Number(value.slice(0, 2)), year = 2000 + Number(value.slice(2));
  return value.length === 4 && month >= 1 && month <= 12 && new Date(year, month, 1) > new Date();
}

/** Holds digits only and shows them grouped. */
function DigitField({ label, value, max, show = (text) => text, error, onValue, placeholder }: {
  label: string; value: string; max: number; show?: (digits: string) => string; error: string; onValue: (digits: string) => void; placeholder?: string;
}) {
  const input = useRef<HTMLInputElement>(null), caret = useRef<number | null>(null);
  const shown = show(value);
  useLayoutEffect(() => {
    input.current!.setCustomValidity(value ? translate(error) : '');
    if (caret.current !== null && document.activeElement === input.current) {
      let position = 0;
      for (let seen = 0; position < shown.length && seen < caret.current; position++) if (/\d/.test(shown[position])) seen++;
      input.current!.setSelectionRange(position, position);
    }
    caret.current = null;
  });
  return <label className="field">{label}<input ref={input} className="input num" inputMode="numeric" autoComplete="off" required placeholder={placeholder} value={shown} onChange={({ currentTarget: element }) => {
    caret.current = digits(element.value.slice(0, element.selectionStart ?? element.value.length), max).length;
    onValue(digits(element.value, max));
  }} /></label>;
}

/**
 * The order form for one plan. There is no payment gateway yet, so nothing typed here is sent or stored.
 * Once there is one, the card fields must become the gateway's own: a card number must never reach our server.
 */
export default function MembershipCheckout({ plan, extra, machinesInUse, yearly, onYearly, onBack }: {
  plan: MembershipPlan; extra: MembershipSummary['proExtraMachine']; machinesInUse: number; yearly: boolean; onYearly: (yearly: boolean) => void; onBack: () => void;
}) {
  const title = useRef<HTMLHeadingElement>(null);
  const included = plan.limits.machines ?? 0, most = plan.id === 'pro' ? extra.maxMachines : included;
  const [machines, setMachines] = useState(Math.min(most, Math.max(included, machinesInUse)));
  const [card, setCard] = useState(''), [expiry, setExpiry] = useState(''), [cvv, setCvv] = useState(''), [postcode, setPostcode] = useState('');
  const [done, setDone] = useState(false);
  useEffect(() => title.current?.focus(), []);

  const quote = plan.monthlyIdr === null;
  const price = (yearly ? plan.yearlyIdr ?? plan.monthlyIdr : plan.monthlyIdr) ?? 0;
  const added = machines - included, addedPrice = added * (yearly ? extra.yearlyIdr : extra.monthlyIdr);
  const submit = (event: FormEvent) => { event.preventDefault(); setCard(''); setExpiry(''); setCvv(''); setDone(true); };

  return <div className="page">
    <button type="button" className="btn crumb" onClick={onBack}>← Semua paket</button>
    <div className="page-head"><h1 ref={title} tabIndex={-1}>{quote ? `Minta penawaran ${plan.name}` : `Langganan ${plan.name}`}</h1></div>
    <form className="checkout" onSubmit={submit} onChange={() => setDone(false)}>
      <div className="tasks-main">
        <p className="notice warn">{quote ? 'Pengiriman permintaan belum aktif. Form ini masih contoh.' : 'Pembayaran belum aktif. Form ini masih contoh, jadi jangan isi nomor kartu asli.'}</p>
        <fieldset className="card card-b checkout-fields"><legend>Data perusahaan</legend>
          <label className="field is-wide">Nama perusahaan<input className="input" autoComplete="organization" maxLength={160} required /></label>
          <label className="field is-wide">{quote ? 'Email' : 'Email tagihan'}<input className="input" type="email" autoComplete="email" maxLength={200} required /></label>
          <label className="field is-wide">Alamat<input className="input" autoComplete="street-address" maxLength={300} required /></label>
          <label className="field">Kota<input className="input" autoComplete="address-level2" maxLength={100} required /></label>
          <label className="field">Provinsi<input className="input" autoComplete="address-level1" maxLength={100} required /></label>
          <DigitField label="Kode pos" value={postcode} max={5} error={postcode.length === 5 ? '' : 'Kode pos berisi 5 angka.'} onValue={setPostcode} />
        </fieldset>
        {!quote && <fieldset className="card card-b checkout-fields"><legend>Kartu</legend>
          <label className="field is-wide">Nama di kartu<input className="input" autoComplete="off" maxLength={100} required /></label>
          <div className="is-wide"><DigitField label="Nomor kartu" value={card} max={19} show={(text) => text.replace(/(\d{4})(?=\d)/g, '$1 ')} error={cardOk(card) ? '' : 'Nomor kartu tidak valid.'} onValue={setCard} /></div>
          <DigitField label="Berlaku sampai" value={expiry} max={4} show={(text) => text.length > 2 ? `${text.slice(0, 2)}/${text.slice(2)}` : text} placeholder="BB/TT" error={expiryOk(expiry) ? '' : 'Isi bulan dan tahun yang belum lewat.'} onValue={setExpiry} />
          <DigitField label="CVV" value={cvv} max={4} error={cvv.length >= 3 ? '' : 'CVV berisi 3 atau 4 angka.'} onValue={setCvv} />
        </fieldset>}
      </div>
      <section className="card card-b checkout-sum">
        <h2>Ringkasan</h2>
        {!quote && <PeriodTabs yearly={yearly} onYearly={onYearly} />}
        {plan.id === 'pro' && <label className="field">Jumlah mesin<select className="sel" value={machines} onChange={(event) => setMachines(Number(event.target.value))}>
          {Array.from({ length: most - included + 1 }, (_, i) => <option key={i}>{included + i}</option>)}
        </select></label>}
        {!quote && machinesInUse > most && <p className="notice warn">{`Mesin Anda ada ${machinesInUse}, sedangkan paket ini sampai ${most} mesin.`}</p>}
        <dl className="plain-rows">
          <div><dt>{`Paket ${plan.name}`}</dt><dd className="num">{quote ? 'Lewat penawaran' : rupiah(price)}</dd></div>
          {added > 0 && <div><dt>{`Tambahan ${added} mesin`}</dt><dd className="num">{rupiah(addedPrice)}</dd></div>}
          {!quote && <div className="is-total"><dt>{yearly ? 'Total per tahun' : 'Total per bulan'}</dt><dd>{rupiah(price + addedPrice)}</dd></div>}
        </dl>
        <button className="btn primary big">{quote ? 'Minta penawaran' : 'Bayar'}</button>
        {done && <p className="notice" role="status">{quote ? 'Permintaan belum terkirim karena fitur ini belum aktif. Data di form ini tidak disimpan.' : 'Pembayaran belum aktif, jadi Anda tidak ditagih. Data di form ini tidak dikirim atau disimpan.'}</p>}
      </section>
    </form>
  </div>;
}
