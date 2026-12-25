import type { Tab } from '../navigation';
import { alertState, roleName } from '../plain';
import type { UiRole } from '../tasks';
import type { Overview } from '../types';
import Sheet from './Sheet';
import { WELCOME_STEPS } from './Welcome';

const QUESTIONS: { q: string; a: string; roles?: UiRole[] }[] = [
  { q: 'Saya tidak tahu harus mulai dari mana.', a: 'Buka Tugas saya. Yang paling atas adalah yang paling mendesak, dan tombolnya membawa Anda ke langkah berikutnya.' },
  { q: 'Seberapa yakin dugaan sistem?', a: 'Sistem membandingkan data sensor dengan pola gangguan yang pernah dipelajari. Hasilnya dugaan, jadi selalu periksa langsung di mesin sebelum mengganti apa pun.', roles: ['teknisi', 'supervisor', 'owner'] },
  { q: 'Mengapa saya tidak bisa menyetujui pembelian?', a: 'Pembelian harus disetujui supervisor atau owner, dan orangnya tidak boleh sama dengan yang mengajukan.' },
  { q: 'Stok gudang masih ada. Tetap harus membeli?', a: 'Tidak. Di Beli suku cadang, langkah Cek stok, pilih Pakai stok gudang supaya barangnya disisihkan untuk pekerjaan itu.', roles: ['teknisi', 'supervisor', 'owner'] },
  { q: 'Mengapa pesanan belum bisa dikirim?', a: 'Pesanan baru bisa dikirim setelah disetujui. Selama belum disetujui, pembelian itu ada di bagian Menunggu orang lain.', roles: ['procurement', 'supervisor', 'owner'] },
  { q: 'Saya menemukan masalah yang tidak ada di daftar.', a: 'Buka Tanya asisten, lalu ceritakan gejalanya. Laporan Anda tercatat di masalah yang sama dengan data sensor.', roles: ['teknisi', 'supervisor', 'owner'] },
];

export default function WorkflowGuide({ open, onClose, ov, role, demo, onSelectCriticalUnit, onOpenCase, onNavigate }: {
  open: boolean; onClose: () => void; ov: Overview | null; role: UiRole; demo: boolean;
  onSelectCriticalUnit: (pumpId: string) => void; onOpenCase: (caseId: string) => void; onNavigate: (tab: Tab) => void;
}) {
  if (!open) return null;
  const urgent = role === 'procurement' ? [] : ov?.pumps.filter((p) => ['kritis', 'waspada'].includes(alertState(p))) ?? [];
  const worst = urgent.find((p) => p.danger_case) ?? urgent.find((p) => p.status.state === 'kritis') ?? urgent[0];
  const leave = (run: () => void) => { run(); onClose(); };
  return <Sheet title="Panduan singkat" closeLabel="Tutup panduan" onClose={onClose} wide>
    <p>Langkah kerja untuk {roleName[role].toLowerCase()}{demo ? ' (mode demo)' : ''}.</p>
    <ol className="welcome-steps">{WELCOME_STEPS[role].map(([title, text], i) => <li key={title}><span className="job-num" aria-hidden="true">{i + 1}</span><div><b>{title}</b><p>{text}</p></div></li>)}</ol>
    <p className="row wrap"><button type="button" className="btn" onClick={() => leave(() => onNavigate('tugas'))}>Buka Tugas saya</button>
      {worst && ((worst.danger_case ?? worst.open_case) ? <button type="button" className="btn" onClick={() => leave(() => onOpenCase((worst.danger_case ?? worst.open_case)!))}>Lihat masalah {worst.id}</button> : <button type="button" className="btn" onClick={() => leave(() => onSelectCriticalUnit(worst.id))}>Lihat {worst.id} di peta</button>)}</p>
    <h3>Pertanyaan yang sering muncul</h3>
    <div className="guide-questions">{QUESTIONS.filter((x) => !x.roles || x.roles.includes(role)).map((x) => <details key={x.q}><summary>{x.q}</summary><p>{x.a}</p></details>)}</div>
  </Sheet>;
}
