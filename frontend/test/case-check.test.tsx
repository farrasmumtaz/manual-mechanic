import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { api } from '../src/api';
import App from '../src/App';
import { CaseDetail } from '../src/components/Cases';
import Procurement from '../src/components/Procurement';
import { setLanguage } from '../src/i18n/language';
import { queryClient } from '../src/queryClient';
import type { Case, Overview } from '../src/types';

const ov = { pumps: [{ id: 'Pump-03', name: 'HPU', status: { state: 'waspada', label: 'pump' } }], auto: false, fault_labels: {} } as unknown as Overview;
const kase = { id: 'C-1', pump_id: 'Pump-03', status: 'dieskalasi', fault: 'pump', confidence: 0.4, risk: 'sedang', summary: '', created_at: 1, mode: 'policy', plan: null, probs: {}, trace: [] } as unknown as Case;
const check = (id: string, case_id: string | null) => ({ id, case_id, pump_id: 'Pump-03', component_id: 'Pump-03:pump', status: 'confirmed_part', confirmed_spare_part_id: 'SP-1', required_qty: 1 });
const component = (id: string, name: string) => ({ id, pump_id: 'Pump-03', name });
const context = { related: [], orders: [], recent_closed: [], preview: null };

// The pages load on demand; compiling them here keeps a busy machine from using up the waits below.
beforeAll(() => Promise.all([import('../src/components/Cases'), import('../src/components/Procurement')]), 30000);
beforeEach(() => {
  vi.spyOn(api, 'components').mockResolvedValue([component('Pump-03:pump', 'Pompa'), component('Pump-03:valve', 'Katup')] as never);
  vi.spyOn(api, 'componentDetail').mockImplementation(async (id) => ({ id, name: id, compatible_parts: [{ id: 'C1', spare_part_id: 'SP-1', part_number: 'SK-1', part_name: 'Seal kit', eligible: true }], manual_references: [], maintenance_history: [] }) as never);
  vi.spyOn(api, 'inventoryCheck').mockResolvedValue({ found: true, available_stock: 2, sufficient: true, location: 'A' } as never);
  vi.spyOn(api, 'workOrders').mockResolvedValue([]);
  vi.spyOn(api, 'verifications').mockResolvedValue([]);
  vi.spyOn(api, 'createVerification').mockResolvedValue({} as never);
  vi.spyOn(api, 'getCase').mockResolvedValue(kase);
  vi.spyOn(api, 'caseContext').mockResolvedValue(context as never);
});
afterEach(async () => { cleanup(); await act(() => setLanguage('id')); queryClient.clear(); vi.restoreAllMocks(); vi.unstubAllGlobals(); localStorage.clear(); window.history.replaceState(null, '', '/'); });

const form = (caseId?: string) => render(<Procurement ov={ov} role="teknisi" actor="farras" onOrder={() => {}} onHome={() => {}} initialPumpId="Pump-03" initialComponentId="Pump-03:pump" initialCaseId={caseId} flash={() => {}} />);
const save = async () => {
  fireEvent.click(await screen.findByRole('radio', { name: /Perlu ganti suku cadang/ }));
  fireEvent.change(screen.getByLabelText('Apa yang Anda temukan?'), { target: { value: 'Seal aus' } });
  fireEvent.click(await screen.findByRole('button', { name: 'Simpan dan cek stok' }));
  await waitFor(() => expect(api.createVerification).toHaveBeenCalledTimes(1));
  return vi.mocked(api.createVerification).mock.calls[0][0];
};

it('opens the purchase form from a case together with the case number', async () => {
  const open = vi.fn();
  render(<CaseDetail id="C-1" role="teknisi" labels={{}} flash={() => {}} onChanged={() => {}} onOpenProcurement={open} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Siapkan suku cadang' }));
  expect(open).toHaveBeenCalledWith('Pump-03', 'Pump-03:pump', 'C-1');
});

it('keeps the case number on the way from the case page to the saved check', async () => {
  localStorage.setItem('mm_welcome:farras:teknisi', '1');
  const paged = { items: [], total: 0, page: 1, pageSize: 20, technicians: [], units: [], counts: {} };
  const replies: Record<string, unknown> = {
    '/api/auth/session': { enabled: true, user: { username: 'farras', name: 'Farras', role: 'teknisi' } },
    '/api/demo/sessions/current': { active: false, session: null }, '/api/overview': ov,
    '/api/records/cases': paged, '/api/records/work-orders': paged, '/api/inbox': { unread: 0, approvalCount: 0, approvals: [], notifications: [] },
  };
  vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => new Response(JSON.stringify(replies[new URL(String(input), 'http://localhost').pathname] ?? []), { headers: { 'content-type': 'application/json' } })));
  window.history.replaceState(null, '', '/cases/C-1');
  render(<App />);
  fireEvent.click(await screen.findByRole('button', { name: 'Siapkan suku cadang' }, { timeout: 3000 }));
  expect((await save()).case_id).toBe('C-1');
});

it('saves the check on the case it was opened from', async () => {
  form('C-1');
  expect((await save()).case_id).toBe('C-1');
});

it('saves no case when the form was not opened from one', async () => {
  form();
  expect((await save()).case_id).toBeUndefined();
});

it('does not put the check of another part on the case', async () => {
  form('C-1');
  await screen.findByRole('radio', { name: /Perlu ganti suku cadang/ });
  fireEvent.change(screen.getByLabelText('Bagian mesin'), { target: { value: 'Pump-03:valve' } });
  const sent = await save();
  expect(sent.component_id).toBe('Pump-03:valve');
  expect(sent.case_id).toBeUndefined();
});

it('asks for a check when the last one belongs to another case', async () => {
  vi.mocked(api.verifications).mockResolvedValue([check('TV-1', 'C-0')] as never);
  form('C-1');
  expect(await screen.findByRole('radio', { name: /Perlu ganti suku cadang/ })).toBeTruthy();
});

it('goes on to the stock when the case already has its check', async () => {
  vi.mocked(api.verifications).mockResolvedValue([check('TV-1', 'C-1')] as never);
  form('C-1');
  expect(await screen.findByRole('button', { name: 'Pakai stok gudang' })).toBeTruthy();
});

it('reloads the case after a check was saved', async () => {
  vi.mocked(api.createVerification).mockRestore();
  for (const key of [['case', 'C-1'], ['case-context', 'C-1']]) queryClient.setQueryData(key, {});
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { status: 201 })));
  await api.createVerification({ case_id: 'C-1', pump_id: 'Pump-03', component_id: 'Pump-03:pump', status: 'confirmed_part', findings: 'Seal aus' });
  expect(queryClient.getQueryState(['case-context', 'C-1'])?.isInvalidated).toBe(true);
  expect(queryClient.getQueryState(['case', 'C-1'])?.isInvalidated).toBe(true);
});

it.each([
  [{ status: 'dieskalasi' }, 'Pemeriksaan oleh teknisi senior.'],
  [{ status: 'disetujui_dijalankan' }, 'Teknisi memeriksa mesin.'],
  [{ status: 'sensor_bermasalah' }, 'Periksa kabel dan sensor, oleh teknisi.'],
])('names who acts only once (%o)', async (over, text) => {
  vi.mocked(api.getCase).mockResolvedValue({ ...kase, ...over } as Case);
  render(<CaseDetail id="C-1" role="teknisi" labels={{}} flash={() => {}} onChanged={() => {}} />);
  const heading = await screen.findByRole('heading', { name: 'Langkah berikutnya' });
  expect(heading.nextElementSibling?.textContent).toBe(text);
});

it('shows the sensor sentence of a case in one language', async () => {
  await setLanguage('en');
  vi.mocked(api.getCase).mockResolvedValue({ ...kase, trace: [{ n: 1, kind: 'tool', title: 'Memanggil get_sensor_data', detail: 'tekanan 161.13 bar, daya motor 2551.24 W, debit 6.7 L/mnt, suhu 35.52 C, getaran 0.55 mm/s, efisiensi pendingin 47.2%', tool: 'get_sensor_data', ts: 1 }] } as unknown as Case);
  render(<CaseDetail id="C-1" role="teknisi" labels={{}} flash={() => {}} onChanged={() => {}} />);
  const line = await screen.findByText(/Sensor data differs/);
  expect(line.textContent).toBe('Sensor data differs from the healthy condition: pressure 161.1 bar, motor power 2551.2 W, flow 6.7 L/min, temperature 35.5 °C, vibration 0.5 mm/s, cooling efficiency 47.2%');
});

const closed = {
  next_action: { code: 'CASE_CLOSED', label: 'Kasus telah ditutup', actor_role: 'none', reason: 'Status kasus saat ini tidak_ada_gangguan. Tidak ada tindakan lanjutan yang tertunda.', target_route: null, advisory_only: true },
  lifecycle_timeline: [{ id: 'case_created:C-1', ts: 1, type: 'case_created', label: 'Kasus C-1 dibuat', source: 'cases', reference: 'C-1', detail: 'tidak_ada_gangguan' }],
};

it.each([
  ['id', 'Status kasus saat ini tidak ada gangguan. Tidak ada tindakan lanjutan yang tertunda.', 'Kasus C-1 dibuat — Tidak ada gangguan'],
  ['en', 'No fault was found, so this case is closed. Nothing else is pending.', 'Problem C-1 created — No fault'],
] as const)('words the case status instead of showing its code (%s)', async (lang, reason, event) => {
  await setLanguage(lang);
  vi.mocked(api.getCase).mockResolvedValue({ ...kase, status: 'tidak_ada_gangguan' } as Case);
  vi.mocked(api.caseContext).mockResolvedValue({ ...context, ...closed } as never);
  const { container } = render(<CaseDetail id="C-1" role="teknisi" labels={{}} flash={() => {}} onChanged={() => {}} />);
  expect(await screen.findByText(reason)).toBeTruthy();
  expect(container.textContent).toContain(event);
  expect(container.textContent).not.toContain('tidak_ada_gangguan');
});

it('words the schedule of a job in one language', async () => {
  await setLanguage('en');
  const now = new Date();
  const day = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  vi.mocked(api.getCase).mockResolvedValue({ ...kase, status: 'disetujui_dijalankan' } as Case);
  vi.mocked(api.caseContext).mockResolvedValue({ ...context, orders: [{ id: 'WO-1', pump_id: 'Pump-03', case_id: 'C-1', title: 'Periksa katup', status: 'terjadwal', technician: 'Fajar', scheduled_at: `${day} 23:24` }] } as never);
  const { container } = render(<CaseDetail id="C-1" role="teknisi" labels={{}} flash={() => {}} onChanged={() => {}} />);
  await screen.findAllByText('Fajar');
  expect(container.textContent).toContain('Today, 23:24');
});
