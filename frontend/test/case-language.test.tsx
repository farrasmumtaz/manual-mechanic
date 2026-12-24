import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { api } from '../src/api';
import { CaseDetail } from '../src/components/Cases';
import { setLanguage } from '../src/i18n/language';
import { queryClient } from '../src/queryClient';
import type { Case } from '../src/types';

const MANUAL = 'Panduan Troubleshooting Unit Tenaga Hidrolik (Pompa Hidrolik)', SOURCE = `${MANUAL}, bagian 1.2, referensi umum`;
/** A case as the live server wrote it in a demo session on 24 December 2026. */
const steps: [string, string, string, Record<string, unknown>?][] = [
  ['reasoning', 'Pemicu analisis', 'Diminta pengguna untuk Pump-03 (mode diminta: auto).'],
  ['tool', 'Memanggil get_sensor_data', 'tekanan 161.271 bar, daya motor 2541.645 W, debit 6.667 L/mnt, suhu 36.034 C, getaran 0.545 mm/s, efisiensi pendingin 47.703%'],
  ['reasoning', 'Perbandingan dengan kondisi sehat', 'Deviasi pembacaan terbaru terhadap rata-rata kondisi sehat: tekanan 0%, daya motor -0%, debit -1%, suhu 0%, getaran -1%, efisiensi pendingin 0%.'],
  ['tool', 'Memanggil check_sensor_validity', 'semua sensor valid'],
  ['tool', 'Memanggil detect_anomaly', 'ANOMALI (skor -0.5201, ambang -0.5135)'],
  ['tool', 'Memanggil classify_fault', 'Katup proporsional lambat/aus 100%, Kebocoran internal pompa 0%, Pendingin oli tidak efisien 0%'],
  ['reasoning', 'Komponen mendekati gagal total', 'Katup proporsional: mendekati gagal total'],
  ['tool', 'Memanggil search_history', '0 kasus serupa'],
  ['tool', 'Memanggil search_manual', `${SOURCE} (skor 0.331); ${SOURCE} (skor 0.194)`],
  ['reasoning', 'Penilaian bukti terstruktur', 'Celah: COMPONENT_IDENTITY_UNVERIFIED, NO_SPECIFIC_MANUAL_APPLICABLE; Konflik: tidak ada.'],
  ['reasoning', 'Penalaran gabungan', 'Hipotesis teratas: Katup proporsional lambat/aus (100%), berikutnya Kebocoran internal pompa (0%). Risiko dinilai tinggi. Ambang eksekusi otomatis 80%, ambang eskalasi 50%.'],
  ['decision', 'Butuh persetujuan manusia', 'Risiko tinggi: agent hanya merekomendasikan dan tidak menjalankan tindakan sebelum supervisor menyetujui.'],
  ['tool', 'Memanggil send_notification', 'supervisor: disimulasikan', { recipient: 'supervisor', message: 'PERSETUJUAN DIPERLUKAN Pump-03: Katup proporsional lambat/aus (100%), risiko tinggi. Buka dashboard untuk menyetujui atau menolak.' }],
  ['decision', 'Disetujui supervisor', 'Tindakan dijalankan setelah persetujuan manusia (supervisor).'],
  ['tool', 'Memanggil check_inventory', 'Kumparan katup proporsional: stok 0'],
  ['tool', 'Memanggil create_work_order', 'WO-0061 prioritas tinggi'],
  ['tool', 'Memanggil create_purchase_request', 'PR-0005 SP-002 x1'],
  ['tool', 'Memanggil schedule_technician', 'Fajar Nugroho pada 2026-12-25 01:09'],
  ['tool', 'Memanggil send_notification', 'Fajar Nugroho: disimulasikan', { recipient: 'Fajar Nugroho', message: `WO-0061 Pump-03: Katup proporsional lambat/aus (risiko tinggi). Jadwal 2026-12-25 01:09. Part: SP-002 kosong; permintaan pembelian tercatat. Dasar: ${SOURCE}.` }],
];
const kase = {
  id: 'C-0176', pump_id: 'Pump-03', status: 'disetujui_dijalankan', fault: 'valve', confidence: 1, risk: 'tinggi', created_at: 1, mode: 'policy',
  summary: `Diagnosis: Katup proporsional lambat/aus (keyakinan 100%), risiko tinggi. Tindakan: WO-0061 dibuat, teknisi Fajar Nugroho dijadwalkan, PR-0005 diajukan karena stok kosong, notifikasi disimulasikan. Dasar: ${SOURCE}.`,
  plan: { fault: 'valve', confidence: 1, risk: 'tinggi', citation: SOURCE, advice: 'Referensi umum tersedia. Periksa identitas komponen dan manual yang berlaku bersama teknisi.' }, probs: { valve: 1 }, trace: steps.map(([kind, title, detail, args], i) => ({ n: i + 1, kind, title, detail, tool: kind === 'tool' ? title.slice(10) : null, args: args ?? null })),
} as unknown as Case;

/** The timeline of a case from its first check to a verified repair. */
const timeline = [
  ['case_created', 'Kasus C-0176 dibuat', 'disetujui_dijalankan'], ['work_order', 'Work order WO-0061 dibuat', 'Katup proporsional lambat/aus pada Pump-03'],
  ['verification', 'Verifikasi teknis (confirmed_part)', 'Part: COIL-PR24-55'], ['purchase_order', 'Purchase order PO-0003 (approved)', null],
  ['approval', 'Keputusan PO PO-0003: approved', 'Oleh supervisor'], ['goods_receipt', 'Penerimaan barang GR-0001', null],
  ['work_order', 'Work order WO-0061 ditutup (selesai)', 'Katup proporsional lambat/aus pada Pump-03'], ['history', 'Hasil perbaikan H-0009 (terverifikasi)', 'Tidak tercatat'],
].map(([type, label, detail], i) => ({ id: `${type}:${i}`, ts: 1, type, label, detail }));

const INDONESIAN = /\b(?:yang|dan|untuk|dengan|tidak|belum|sebelum|karena|dari|pada|dibuat|kasus|teknisi|tindakan|risiko|keyakinan|persetujuan|memanggil|katup|pompa|stok|skor|bagian|jadwal|dasar|mesin|masalah|suku cadang|tersedia|terverifikasi|tercatat|ditutup|selesai|keputusan|oleh|hasil|penerimaan)\b/gi;
/** Words that are also right in that language. */
const SHARED: Record<string, string[]> = { de: ['risiko'], it: ['pompa'] };

beforeEach(() => {
  vi.spyOn(api, 'getCase').mockResolvedValue(kase);
  vi.spyOn(api, 'caseContext').mockResolvedValue({ related: [], orders: [], recent_closed: [], preview: null, lifecycle_timeline: timeline } as never);
});
afterEach(async () => { cleanup(); await act(() => setLanguage('id')); queryClient.clear(); vi.restoreAllMocks(); });

it.each(['en', 'zh', 'ja', 'es', 'fr', 'de', 'it'] as const)('shows a real case without Indonesian text in %s', async (code) => {
  await act(() => setLanguage(code));
  const { container } = render(<CaseDetail id="C-0176" role="supervisor" demo labels={{}} flash={() => {}} onChanged={() => {}} />);
  await screen.findAllByText(/WO-0061/);
  // The title of a manual stays as it is printed on the manual.
  const page = container.textContent!.split(MANUAL).join('');
  expect(page).toContain('get_sensor_data');
  const found = (page.match(INDONESIAN) ?? []).filter((word) => !SHARED[code]?.includes(word.toLowerCase()));
  expect(found).toEqual([]);
});
