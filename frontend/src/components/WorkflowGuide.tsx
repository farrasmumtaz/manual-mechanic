import { useEffect, useState } from 'react';
import type { Tab } from '../navigation';
import type { Overview, Role } from '../types';

const FAQ_ITEMS = [
  {
    q: 'Kenapa tombol "Analisis unit ini" atau "Analisis prioritas" nonaktif di Sesi Demo?',
    a: 'Kedua tombol tersebut menulis kasus baru ke data operasional. Di Sesi Demo Terisolasi, gunakan unit yang sudah memiliki kasus terbuka (seperti Pump-03) atau langsung buka tab Pengadaan untuk mencoba alur verifikasi & PO di sandbox.',
  },
  {
    q: 'Kenapa tombol "Buat Draf PO" di Pengadaan tidak bisa diklik (disabled)?',
    a: 'Sistem mewajibkan teknisi memilih sparepart yang terverifikasi kompatibel lalu menekan "Simpan Verifikasi Teknis" terlebih dahulu agar nomor part tidak salah pesan.',
  },
  {
    q: 'Kenapa tombol "Setujui PO" tidak muncul?',
    a: 'Persetujuan PO hanya boleh dilakukan oleh peran Supervisor atau Owner. Jika Anda sedang di Sesi Demo, ubah pilihan "Peran Sandbox" di banner kuning atas menjadi Supervisor.',
  },
  {
    q: 'Bagaimana jika stok gudang ternyata masih mencukupi?',
    a: 'Tidak perlu membuat PO. Di halaman Pengadaan bagian "2. Ketersediaan Stok Gudang", klik "Reservasi Stok Gudang (Tanpa PO)" untuk langsung mengalokasikan part.',
  },
];

export default function WorkflowGuide({
  open,
  onClose,
  ov,
  role,
  demo,
  onSelectCriticalUnit,
  onOpenCase,
  onNavigate,
}: {
  open: boolean;
  onClose: () => void;
  ov: Overview | null;
  role: Role | 'procurement';
  demo: boolean;
  onSelectCriticalUnit: (pumpId: string) => void;
  onOpenCase: (caseId: string) => void;
  onNavigate: (tab: Tab) => void;
}) {
  const [section, setSection] = useState<'flow' | 'faq'>('flow');

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const criticalPumps = ov?.pumps.filter((p) => p.status.state === 'kritis' || p.status.state === 'waspada') ?? [];
  const firstUrgent = criticalPumps[0] ?? ov?.pumps[0] ?? null;
  const openCasePump = ov?.pumps.find((p) => p.open_case);

  return (
    <div
      className="guide-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section className="guide-dialog card" role="dialog" aria-modal="true" aria-labelledby="guide-title">
        <div className="guide-head">
          <div>
            <h2 id="guide-title">Panduan Penanganan Mesin Bermasalah</h2>
            <p className="sub">
              Peran aktif: <strong>{role}</strong>
              {demo ? ' (Sesi Demo Terisolasi)' : ''}
            </p>
          </div>
          <button type="button" className="btn sm" onClick={onClose}>
            Tutup panduan
          </button>
        </div>

        <div className={`notice ${criticalPumps.length > 0 ? 'warn' : 'ok'} guide-status`}>
          {criticalPumps.length > 0 ? (
            <span>
              Saat ini ada <strong>{criticalPumps.length} unit perlu perhatian</strong>:{' '}
              {criticalPumps.map((p) => p.id).join(', ')}. Ikuti 6 langkah di bawah untuk menanganinya.
            </span>
          ) : (
            <span>Semua unit terpantau normal. Anda tetap bisa mencoba alur inspeksi atau membuka FAQ.</span>
          )}
        </div>

        <div className="guide-tabs" role="tablist" aria-label="Bagian panduan">
          <button
            type="button"
            role="tab"
            aria-selected={section === 'flow'}
            className={`btn sm ${section === 'flow' ? 'primary' : ''}`}
            onClick={() => setSection('flow')}
          >
            Alur Tangani Gangguan (6 Langkah)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={section === 'faq'}
            className={`btn sm ${section === 'faq' ? 'primary' : ''}`}
            onClick={() => setSection('faq')}
          >
            Solusi Jika Mentok (FAQ)
          </button>
        </div>

        {section === 'flow' ? (
          <ol className="guide-steps">
            <li className="guide-step">
              <div className="guide-step-num">1</div>
              <div className="guide-step-body">
                <div className="guide-step-top">
                  <strong>Pilih Unit Bermasalah di Peta 3D</strong>
                  <span className="badge b-info">Semua peran</span>
                </div>
                <p>Klik unit berstatus merah (Kritis) atau kuning (Waspada) pada peta 3D atau Papan Unit untuk membuka tampilan komponen terbelah.</p>
              </div>
              {firstUrgent && (
                <button
                  type="button"
                  className="btn sm primary"
                  onClick={() => {
                    onSelectCriticalUnit(firstUrgent.id);
                    onClose();
                  }}
                >
                  Fokus ke {firstUrgent.id}
                </button>
              )}
            </li>

            <li className="guide-step">
              <div className="guide-step-num">2</div>
              <div className="guide-step-body">
                <div className="guide-step-top">
                  <strong>Inspeksi Komponen &amp; Sensor 3D</strong>
                  <span className="badge b-info">Teknisi</span>
                </div>
                <p>Klik label komponen yang berwarna merah/kuning (mis. Pendingin Oli) untuk melihat bukti sensor terbaru, referensi manual (RAG), dan stok sparepart.</p>
              </div>
            </li>

            <li className="guide-step">
              <div className="guide-step-num">3</div>
              <div className="guide-step-body">
                <div className="guide-step-top">
                  <strong>Analisis &amp; Tangani Kasus</strong>
                  <span className="badge b-warn">Teknisi / Supervisor</span>
                </div>
                <p>Buka kasus aktif untuk melihat dugaan model, menjawab pertanyaan klarifikasi teknisi, atau menyetujui/menolak tindakan.</p>
              </div>
              <button
                type="button"
                className="btn sm"
                onClick={() => {
                  if (openCasePump?.open_case) onOpenCase(openCasePump.open_case);
                  else onNavigate('kasus');
                  onClose();
                }}
              >
                {openCasePump?.open_case ? `Buka Kasus ${openCasePump.open_case}` : 'Buka Halaman Kasus'}
              </button>
            </li>

            <li className="guide-step">
              <div className="guide-step-num">4</div>
              <div className="guide-step-body">
                <div className="guide-step-top">
                  <strong>Verifikasi Teknis &amp; Cek Stok</strong>
                  <span className="badge b-info">Teknisi</span>
                </div>
                <p>Konfirmasi sparepart yang cocok lalu simpan verifikasi teknis. Jika stok gudang cukup, langsung klik Reservasi Stok tanpa membuat PO.</p>
              </div>
              <button
                type="button"
                className="btn sm"
                onClick={() => {
                  onNavigate('pengadaan');
                  onClose();
                }}
              >
                Buka Pengadaan
              </button>
            </li>

            <li className="guide-step">
              <div className="guide-step-num">5</div>
              <div className="guide-step-body">
                <div className="guide-step-top">
                  <strong>Bandingkan Supplier, Draf PO &amp; Approval</strong>
                  <span className="badge b-acc">Procurement / Supervisor</span>
                </div>
                <p>Jika stok kurang, bandingkan opsi supplier, buat Draf PO, ajukan approval, lalu Supervisor menyetujui &amp; mengirim PO beserta PDF.</p>
              </div>
            </li>

            <li className="guide-step">
              <div className="guide-step-num">6</div>
              <div className="guide-step-body">
                <div className="guide-step-top">
                  <strong>Kerjakan &amp; Tutup Work Order</strong>
                  <span className="badge b-ok">Teknisi / Supervisor</span>
                </div>
                <p>Catat penerimaan barang, selesaikan perbaikan di Work Order, dan isi laporan penyelesaian agar kasus dapat ditutup.</p>
              </div>
              <button
                type="button"
                className="btn sm"
                onClick={() => {
                  onNavigate('wo');
                  onClose();
                }}
              >
                Buka Work Order
              </button>
            </li>
          </ol>
        ) : (
          <div className="guide-faq">
            {FAQ_ITEMS.map((item) => (
              <div key={item.q} className="guide-faq-item">
                <h3>{item.q}</h3>
                <p>{item.a}</p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
