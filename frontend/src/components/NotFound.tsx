export default function NotFound({ onHome }: { onHome: () => void }) {
  return <div className="page"><section className="card empty-state">
    <h1>Halaman tidak ditemukan</h1>
    <p>Alamat ini tidak ada di ManualMechanic. Mungkin salah ketik atau tautannya sudah lama.</p>
    <button type="button" className="btn primary" onClick={onHome}>Kembali ke Tugas saya</button>
  </section></div>;
}
