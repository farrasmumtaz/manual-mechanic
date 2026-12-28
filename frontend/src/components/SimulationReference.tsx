import type { SimulationReference as Reference } from '../types';

/** Manual acuan mesin simulasi. Sengaja terpisah dari bukti diagnosis dan manual yang sudah diverifikasi. */
export default function SimulationReference({ reference }: { reference: Reference }) {
  const { product, document: doc } = reference;
  return (
    <section className="callout simulation-reference" aria-label="Referensi untuk simulasi">
      <b>Referensi untuk simulasi</b>
      <p>Mesin ini simulasi. Manual ini hanya contoh acuan, bukan bukti bahwa produknya terpasang. Isinya tidak memengaruhi diagnosis, persetujuan, atau pembelian.</p>
      <dl className="facility-facts">
        <div><dt>Status verifikasi</dt><dd>Belum terverifikasi, hanya untuk simulasi</dd></div>
        <div><dt>Produk acuan</dt><dd translate="no">{product.manufacturer} {product.model}</dd></div>
        <div><dt>Seri acuan</dt><dd translate="no">{product.series}</dd></div>
        <div><dt>Nomor dokumen</dt><dd translate="no">{doc.document_number}</dd></div>
        <div><dt>Revisi</dt><dd translate="no">{doc.revision}</dd></div>
        <div><dt>Cakupan tertulis di</dt><dd>{reference.coverage_source}</dd></div>
      </dl>
      {reference.sections.length > 0
        ? <ul className="compact-list">{reference.sections.map((s) => (
          <li key={s.citation}>
            <strong>{s.heading}</strong> <span className="sub">{`Bagian ${s.location?.section ?? s.locator}, halaman ${s.location?.printed_page ?? s.location?.pdf_page ?? '-'}`}</span>
            {s.text && <div className="simulation-quote">{s.text.startsWith(`${s.heading}.`) ? s.text.slice(s.heading.length + 1).trim() : s.text}</div>}
          </li>))}</ul>
        : <p>Tidak ada bagian manual yang cukup cocok dengan gangguan ini.</p>}
      <p className="sub simulation-note">Angka sensor berasal dari simulasi berbasis dataset UCI, bukan data operasi produk acuan ini.</p>
      <a href={doc.url} target="_blank" rel="noreferrer">Buka sumbernya (tab baru)</a>
    </section>
  );
}
