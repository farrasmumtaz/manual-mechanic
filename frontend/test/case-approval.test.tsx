import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../src/api';
import Cases from '../src/components/Cases';
import WorkOrders from '../src/components/WorkOrders';
import { setLanguage } from '../src/i18n/language';
import type { Language } from '../src/i18n/translate';
import { queryClient } from '../src/queryClient';
import type { Case, CaseApproval, CaseAssessment, Role, WorkOrder } from '../src/types';

const DAY = 1_700_000_000;
const first: CaseAssessment = { id: 'a1', version: 1, status: 'complete', fault: 'pump', reading_ts: DAY, inferred_at: DAY + 5, assessed_at: DAY + 6 };
const later: CaseAssessment = { ...first, id: 'a2', version: 2, fault: 'valve', reading_ts: DAY + 7200, inferred_at: DAY + 7205, assessed_at: DAY + 7206 };
const ready: CaseApproval = { version: 1, ready: true, hold: null, changes: [] };
const base: Case = {
  id: 'C-001', pump_id: 'Pump-01', status: 'menunggu_persetujuan', fault: 'pump', confidence: 0.9, risk: 'sedang', summary: 'Perlu persetujuan', created_at: DAY, mode: 'policy',
  plan: { fault: 'pump', confidence: 0.9, risk: 'sedang', citation: 'Manual 1.1' }, probs: { pump: 0.9 }, trace: [], approval: ready, assessments: [first], state: { highest_observed_risk: 'sedang' },
};
const flash = vi.fn();
const open = (item: Case, role: Role = 'supervisor') => {
  vi.spyOn(api, 'getCase').mockResolvedValue(item);
  return render(<Cases role={role} labels={{}} flash={flash} selected="C-001" onSelect={vi.fn()} onClear={vi.fn()} onChanged={vi.fn()} />);
};

beforeEach(() => {
  queryClient.clear(); flash.mockReset();
  vi.stubGlobal('scrollTo', vi.fn());
  vi.spyOn(api, 'casesPage').mockResolvedValue({ items: [base], total: 1, page: 1, pageSize: 20 });
  vi.spyOn(api, 'caseContext').mockResolvedValue({ related: [], orders: [], recent_closed: [], preview: { title: 'Kebocoran internal pompa pada Pump-01', priority: 'sedang', part: 'Seal kit', stock: 1, inventory_found: true, skill: 'mekanik', senior: true, existing_order: null } });
});
afterEach(async () => { cleanup(); queryClient.clear(); vi.restoreAllMocks(); vi.unstubAllGlobals(); await act(() => setLanguage('id')); });

const approveButton = async () => {
  const button = await screen.findByRole('button', { name: 'Tugaskan teknisi' });
  fireEvent.click(screen.getByLabelText('Tidak ada bahaya'));
  await waitFor(() => expect(button.hasAttribute('disabled')).toBe(false));
  return button;
};

it('approves exactly the plan version on screen', async () => {
  const approve = vi.spyOn(api, 'approve').mockResolvedValue({ ...base, status: 'gagal', summary: 'x' });
  open({ ...base, approval: { ...ready, version: 7 } });
  fireEvent.click(await approveButton());
  await waitFor(() => expect(approve).toHaveBeenCalledWith('C-001', { version: 7, danger_now: 'tidak_ada' }));
});

it.each([['id', 'Katup lambat bereaksi', 'bermasalah bersamaan'], ['en', 'valve', 'Several parts show problems']] as const)('shows every degraded part of a multiple-fault case (%s)', async (language, part, notice) => {
  await act(() => setLanguage(language as Language));
  open({ ...base, status: 'dieskalasi', plan: null, approval: null, assessments: [{ ...first, multiple_faults: ['pump', 'valve'] }] });
  const text = (await screen.findByText(new RegExp(notice))).parentElement!.textContent!;
  expect(text.toLowerCase()).toContain(part.toLowerCase());
  if (language !== 'id') expect(text).not.toContain('Katup');
});

it.each([
  ['stale', 'Data sensor terlalu lama'], ['danger', 'laporan bahaya'], ['sensor_invalid', 'Sensor mesin ini perlu diperiksa'], ['recovered', 'bukan bukti mesin sudah diperbaiki'],
  ['unavailable', 'belum bisa dipastikan'], ['unversioned', 'perlu diperiksa dulu'], ['no_plan', 'Belum ada rencana'],
] as const)('offers only a new check while the plan is held (%s)', async (hold, text) => {
  const approve = vi.spyOn(api, 'approve'), recheck = vi.spyOn(api, 'recheck').mockResolvedValue({ ...base, approval: { version: null, ready: false, hold, changes: [] }, hold, message: 'x' });
  open({ ...base, approval: { version: null, ready: false, hold, changes: [] } });
  const check = await screen.findByRole('button', { name: 'Periksa kondisi terbaru' });
  expect(screen.queryByRole('button', { name: /Tugaskan/ })).toBeNull();
  expect(screen.getByText(new RegExp(text))).toBeTruthy();
  fireEvent.click(check);
  await waitFor(() => expect(flash).toHaveBeenCalledWith('Kondisi terbaru sudah diperiksa. Rencana belum bisa disetujui.'));
  // No version is sent, so the server can only check and never carry anything out.
  expect(recheck).toHaveBeenCalledWith('C-001');
  expect(approve).not.toHaveBeenCalled();
  expect(screen.queryByText('Perintah kerja dibuat')).toBeNull();
});

it('gives a technician the reason but no button', async () => {
  open({ ...base, approval: { version: null, ready: false, hold: 'stale', changes: [] } }, 'teknisi');
  expect(await screen.findByText(/Data sensor terlalu lama/)).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Periksa kondisi terbaru' })).toBeNull();
});

it('shows once what changed when an approval is held, then approves the new version', async () => {
  const changed: Case = { ...base, fault: 'valve', plan: { ...base.plan!, fault: 'valve' }, assessments: [first, later], state: { highest_observed_risk: 'tinggi' },
    approval: { version: 2, ready: true, hold: null, changes: [{ code: 'fault', from: 'pump', to: 'valve' }, { code: 'risk', from: 'sedang', to: 'tinggi' }] } };
  const approve = vi.spyOn(api, 'approve').mockResolvedValue({ ...changed, hold: 'changed', message: 'Kondisi mesin berubah sejak rencana dibuat. Tinjau rencana terbaru sebelum menyetujui.' });
  open(base);
  const button = await approveButton();
  vi.mocked(api.getCase).mockResolvedValue(changed);
  fireEvent.click(button);
  expect(await screen.findByText(/Dugaan berganti dari/)).toBeTruthy();
  expect(screen.getByText('Risiko naik dari sedang menjadi tinggi.')).toBeTruthy();
  expect(screen.getAllByText(/Kondisi mesin berubah sejak rencana dibuat/)).toHaveLength(1);
  expect(screen.queryByRole('alert')).toBeNull();
  expect(flash).not.toHaveBeenCalled();
  fireEvent.click(await approveButton());
  await waitFor(() => expect(approve).toHaveBeenLastCalledWith('C-001', { version: 2, danger_now: 'tidak_ada' }));
});

it('still says why when a held approval has nothing else to show', async () => {
  vi.spyOn(api, 'approve').mockResolvedValue({ ...base, approval: { ...ready, version: 2 }, hold: 'unversioned', message: 'Kondisi terbaru sudah diperiksa. Tinjau rencananya, lalu setujui.' });
  open(base);
  fireEvent.click(await approveButton());
  expect((await screen.findByRole('alert')).textContent).toBe('Kondisi terbaru sudah diperiksa. Tinjau rencananya, lalu setujui.');
});

it('needs a reason to reject a case that was ever high risk', async () => {
  open({ ...base, state: { highest_observed_risk: 'tinggi' } });
  fireEvent.click(await screen.findByRole('button', { name: 'Saya rasa bukan ini masalahnya' }));
  expect(screen.getByRole('button', { name: 'Tolak dugaan ini' }).hasAttribute('disabled')).toBe(true);
});

it('shows a recorded danger inspection to the person who must review it', async () => {
  open({ ...base, approval: { version: null, ready: false, hold: 'danger', changes: [] }, state: { danger_active: true, danger_inspection: { work_order: 'WO-0009', root_cause: 'Selang retak', action: 'Mesin dikunci', post_check_result: 'Tidak ada tetesan' } } });
  expect(await screen.findByText(/Hasil inspeksi WO-0009 sudah dicatat/)).toBeTruthy();
  expect(screen.getByText(/Selang retak/)).toBeTruthy();
});

describe('then and now', () => {
  const words: Record<Language, [string, string, string]> = {
    id: ['Saat didiagnosis', 'Pemeriksaan terakhir', 'Normal, dari data simulasi'],
    en: ['At diagnosis', 'Last check', 'Normal, from simulated data'],
    de: ['Bei der Diagnose', 'Letzte Prüfung', 'Normal, aus Simulationsdaten'],
    es: ['En el diagnóstico', 'Última comprobación', 'Normal, según datos simulados'],
    fr: ['Au moment du diagnostic', 'Dernier contrôle', "Normal, d'après des données simulées"],
    it: ['Al momento della diagnosi', 'Ultimo controllo', 'Normale, da dati simulati'],
    ja: ['診断時', '最後の確認', '正常（シミュレーションデータ）'],
    zh: ['诊断时', '最近一次检查', '正常，来自模拟数据'],
  };
  it.each(Object.entries(words))('keeps both apart, each with its own sensor time, in %s', async (code, [then, now, simulated]) => {
    await act(() => setLanguage(code as Language));
    const { container } = open({ ...base, approval: { version: null, ready: false, hold: 'recovered', changes: [{ code: 'recovered', from: 'pump', to: 'normal' }] }, assessments: [first, { ...later, fault: 'normal', normal_basis: 'simulation' }] });
    const before = (await screen.findByText(then)).parentElement!, after = screen.getByText(now).parentElement!;
    expect(within(after).getByText(simulated)).toBeTruthy();
    expect(within(before).queryByText(simulated)).toBeNull();
    expect(before.querySelectorAll('.sub')[0].textContent).not.toBe(after.querySelectorAll('.sub')[0].textContent);
    // Reading time and assessment time are separate facts.
    expect(after.querySelectorAll('.sub')).toHaveLength(2);
    if (code !== 'id') expect(container.textContent).not.toMatch(/Sensor dibaca|Dinilai|Pembacaan terbaru|bukan bukti|Periksa kondisi|Rencana belum|Risiko tertinggi/);
  });

  it.each([['data sensor kedaluwarsa (terakhir 3 hari lalu)'], ['waktu pencatatan sensor tidak valid']])('says that the last check is not the condition now, with the reason of the server (%s)', async (stale_reason) => {
    open({ ...base, assessments: [first, { ...later, stale_reason }] });
    const last = (await screen.findByText('Pemeriksaan terakhir')).parentElement!, before = screen.getByText('Saat didiagnosis').parentElement!;
    expect(last.textContent).toContain(`Bukan kondisi sekarang: ${stale_reason}.`);
    expect(before.textContent).not.toContain('Bukan kondisi sekarang');
    cleanup(); queryClient.clear();
    open({ ...base, assessments: [{ ...first, stale_reason }] });
    expect((await screen.findByText('Saat didiagnosis')).parentElement!.textContent).toContain(`Bukan kondisi sekarang: ${stale_reason}.`);
  });

  it('shows one row when the case was assessed once, and says when the time is unknown', async () => {
    open({ ...base, assessments: [{ ...first, reading_ts: null }] });
    expect(await screen.findByText('Saat didiagnosis')).toBeTruthy();
    expect(screen.getByText('Waktu baca sensor tidak tersimpan')).toBeTruthy();
    expect(screen.queryByText('Pemeriksaan terakhir')).toBeNull();
  });
});

it('does not call a danger inspection finished before someone else reviews it', async () => {
  const message = 'Hasil inspeksi tercatat. Bahaya tetap aktif sampai supervisor atau owner lain meninjau dan menutup tiket ini.';
  const order: WorkOrder = { id: 'WO-9', pump_id: 'Pump-01', case_id: 'C-1', title: 'Inspeksi visual Pump-01', description: '', priority: 'tinggi', status: 'terbuka', technician: null, scheduled_at: null, part: '', created_at: 1 };
  vi.spyOn(api, 'workOrdersPage').mockResolvedValue({ items: [order], total: 1, page: 1, pageSize: 20, technicians: [], units: ['Pump-01'] });
  const complete = vi.spyOn(api, 'complete').mockResolvedValue({ ok: true, pending_review: true, message });
  render(<WorkOrders flash={flash} onChanged={() => {}} onOpenCase={() => {}} />);
  fireEvent.click(await screen.findByText('Selesaikan'));
  fireEvent.change(screen.getByLabelText('Apa penyebabnya?'), { target: { value: 'Selang retak' } });
  fireEvent.change(screen.getByLabelText('Apa yang dilakukan?'), { target: { value: 'Mesin dikunci' } });
  fireEvent.change(screen.getByLabelText('Hasil pemeriksaan akhir (wajib untuk laporan bahaya)'), { target: { value: 'Tidak menetes' } });
  fireEvent.submit(screen.getByLabelText('Apa penyebabnya?').closest('form')!);
  await waitFor(() => expect(flash).toHaveBeenCalledWith(message));
  expect(complete).toHaveBeenCalledWith('WO-9', 'Selang retak', 'Mesin dikunci', expect.objectContaining({ post_check_result: 'Tidak menetes' }));
});
