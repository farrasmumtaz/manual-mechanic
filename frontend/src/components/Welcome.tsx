import { useState } from 'react';
import type { UiRole } from '../tasks';
import { roleName } from '../plain';
import Sheet from './Sheet';

export const WELCOME_STEPS: Record<UiRole, [string, string][]> = {
  teknisi: [
    ['Buka Tugas saya', 'Pekerjaan yang paling mendesak selalu ada di atas.'],
    ['Ikuti langkah kerjanya', 'Tekan tombol di bawah setiap selesai satu langkah. Istilah yang asing bisa ditekan untuk melihat artinya.'],
    ['Kirim laporan', 'Ceritakan apa yang Anda temukan. Pekerjaan selesai setelah laporan terkirim.'],
  ],
  supervisor: [
    ['Buka Tugas saya', 'Masalah paling mendesak selalu ada di atas.'],
    ['Baca masalahnya, lalu putuskan', 'Sistem memberi dugaan dan alasannya. Keputusan tetap di tangan Anda.'],
    ['Pantau sampai selesai', 'Garis langkah menunjukkan pekerjaan sudah sampai mana.'],
  ],
  owner: [
    ['Buka Tugas saya', 'Yang menunggu keputusan Anda selalu ada di atas.'],
    ['Periksa, lalu setujui', 'Pembelian baru dikirim setelah disetujui orang selain yang mengajukan.'],
    ['Atur orangnya di Kelola tim', 'Buat akun teknisi dan supervisor dari satu halaman.'],
  ],
  procurement: [
    ['Buka Tugas saya', 'Pesanan yang siap dikirim selalu ada di atas.'],
    ['Kirim pesanan ke supplier', 'Hanya pembelian yang sudah disetujui yang bisa dikirim.'],
    ['Catat saat barang tiba', 'Stok gudang bertambah setelah Anda mencatatnya.'],
  ],
};
const key = (who: string, role: UiRole) => `mm_welcome:${who}:${role}`;

/** Shown once per person and role; it can be read again from Panduan. */
export default function Welcome({ who, name, role }: { who: string; name: string; role: UiRole }) {
  const [open, setOpen] = useState(() => { try { return !localStorage.getItem(key(who, role)); } catch { return false; } });
  if (!open) return null;
  const close = () => { try { localStorage.setItem(key(who, role), '1'); } catch { /* shown again next visit */ } setOpen(false); };
  return <Sheet title={`Selamat datang${name ? `, ${name}` : ''}`} closeLabel="Mulai bekerja" onClose={close}>
    <p>Sebagai {roleName[role].toLowerCase()}, pekerjaan Anda di sini hanya tiga langkah.</p>
    <ol className="welcome-steps">{WELCOME_STEPS[role].map(([title, text], i) => <li key={title}><span className="job-num" aria-hidden="true">{i + 1}</span><div><b>{title}</b><p>{text}</p></div></li>)}</ol>
  </Sheet>;
}
