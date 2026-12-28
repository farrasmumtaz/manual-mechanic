import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../src/api';
import CaseExplanation from '../src/components/CaseExplanation';
import Cases from '../src/components/Cases';
import { setLanguage } from '../src/i18n/language';
import type { Language } from '../src/i18n/translate';
import { clearPrivateCache, queryClient } from '../src/queryClient';
import { SENSORS_3D } from '../src/scene/hydraulicConfig';
import type { Case, CaseAssessment, CaseExplanationResult, ExplanationReason } from '../src/types';

const AT = 1_700_000_000;
const provenance = { model_fingerprint: 'm', background_fingerprint: 'b', explainer_version: 'e', snapshot_hash: 's1' };
const first: CaseAssessment = { id: 'a1', version: 1, status: 'complete', fault: 'pump', reading_ts: AT, inferred_at: AT, assessed_at: AT, provenance };
const second: CaseAssessment = { ...first, id: 'a2', version: 2, provenance: { ...provenance, snapshot_hash: 's2' } };
/** [mean, std] contributions; every sensor not named adds nothing. */
const sensors = (parts: Record<string, [number, number]>) => SENSORS_3D.map(({ key }) => {
  const [mean, std] = parts[key] ?? [0, 0];
  return { sensor_id: key, mean: { observed: 57, reference: 59.2, contribution: mean }, std: { observed: 22.7, reference: 23.6, contribution: std }, contribution: mean + std };
}).sort((a, b) => Math.abs(b.contribution) - Math.abs(a.contribution));
const pump = { component: 'pump', base_value: 0.009, p_degraded: 0.916, sensors: sensors({ SE: [0.281, 0.105], FS1: [0.19, 0.112], PS3: [0.113, 0.006], PS1: [0.1, 0], TS1: [0.03, -0.03] }), evaluation: { random_split_accuracy: 0.9982, chronological_accuracy: 0.7301, baseline_sensitivity: { same_top3: 1 } } };
const result = (more: Partial<CaseExplanationResult> = {}): CaseExplanationResult => ({
  case_id: 'C-001', version: 1, availability: 'available', reason: null, confidence: 0.861, shifted_by_complaint: false, components: [pump], background: { cycles: 21, unstable_cycles: 11, cycles_used_in_training: 15 }, ...more,
});
const show = async (answer: CaseExplanationResult, assessments = [first]) => {
  const load = vi.spyOn(api, 'caseExplanation').mockResolvedValue(answer);
  const view = render(<CaseExplanation caseId="C-001" assessments={assessments} />);
  fireEvent.click(view.container.querySelector('button')!);
  await waitFor(() => expect(load).toHaveBeenCalled());
  return { load, ...view };
};
const table = () => [...document.querySelectorAll('.why-table tr')].map((row) => [...row.children].map((cell) => cell.textContent));

beforeEach(() => queryClient.clear());
afterEach(async () => { cleanup(); vi.restoreAllMocks(); await act(() => setLanguage('id')); });

it('asks for nothing until the reader wants the reasons', async () => {
  const load = vi.spyOn(api, 'caseExplanation').mockResolvedValue(result());
  render(<CaseExplanation caseId="C-001" assessments={[first]} />);
  const button = screen.getByRole('button', { name: 'Lihat alasan model' });
  expect(button.getAttribute('aria-expanded')).toBe('false');
  expect(load).not.toHaveBeenCalled();
  fireEvent.click(button);
  await screen.findByText('Pompa hidrolik: 3 sensor yang paling memengaruhi model');
  expect(load).toHaveBeenCalledWith('C-001', 1, expect.anything());
  expect(screen.getByRole('button', { name: 'Tutup alasan model' }).getAttribute('aria-expanded')).toBe('true');
});

it('shows three sensors with value, unit, healthy example and direction in words', async () => {
  await show(result());
  const items = within(await screen.findByRole('list')).getAllByRole('listitem');
  expect(items).toHaveLength(3);
  expect(items[0].textContent).toContain('Efisiensi mesin (SE)');
  expect(items[0].textContent).toContain('Mendukung dugaan model');
  expect(items[0].textContent).toContain('Rata-rata 57,0 %, contoh sehat 59,2 %');
  expect(items[0].textContent).toContain('Dihitung dari sensor lain');
  expect(items[1].textContent).not.toContain('Dihitung dari sensor lain');
  expect(screen.getByText('Dibandingkan dengan contoh kondisi sehat dari dataset laboratorium UCI.')).toBeTruthy();
  expect(screen.getByText('Ini alasan model, bukan bukti penyebab kerusakan. Tetap periksa mesinnya.')).toBeTruthy();
  expect(screen.getByText(/21 siklus: 11 belum stabil dan 15 pernah dipakai melatih model/)).toBeTruthy();
});

it('adds the rows of the details up to the component score, and keeps opposing parts visible', async () => {
  await show(result());
  await screen.findByText(/Skor diagnosis 86,1%/);
  const rows = table(), value = (text: string | null) => Number(text!.replace('−', '-').replace('+', '').replace(',', '.'));
  // TS1 nets to zero, so only its two parts show what happened.
  expect(rows.find(([name]) => name === 'TS1')).toEqual(['TS1', '+3,0', '−3,0', '0,0']);
  expect(rows.find(([name]) => name === 'Sensor lainnya')).toEqual(['Sensor lainnya', '+10,0', '0,0', '+10,0']);
  expect(screen.getByText(/Pada TS1, rata-rata dan naik-turunnya menggeser skor ke arah berlawanan/)).toBeTruthy();
  const total = rows[rows.length - 1], parts = rows.slice(1, -1);
  expect(total).toEqual(['Skor komponen', '', '', '91,6']);
  expect(Math.abs(parts.reduce((sum, row) => sum + value(row[3]), 0) - value(total[3]))).toBeLessThan(0.3);
  for (const [, mean, std, both] of parts.slice(1)) expect(Math.abs(value(mean) + value(std) - value(both))).toBeLessThan(0.11);
});

it('uses the combined value for the direction, also when the parts oppose', async () => {
  await show(result({ components: [{ ...pump, sensors: sensors({ PS2: [0.5, -0.1], FS1: [0.05, -0.3], SE: [0.1, 0] }) }] }));
  const items = within(await screen.findByRole('list')).getAllByRole('listitem');
  expect(items.map((item) => item.querySelector('.why-top span')!.textContent)).toEqual(['Mendukung dugaan model', 'Mengurangi dugaan model', 'Mendukung dugaan model']);
  expect(table().find(([name]) => name === 'FS1')).toEqual(['FS1', '+5,0', '−30,0', '−25,0']);
});

it('keeps the direction of the score apart from the direction of the value', async () => {
  const one = (sensor_id: string, mean: [number, number, number], std: [number, number, number] = [1, 1, 0]) => { const part = ([observed, reference, contribution]: [number, number, number]) => ({ observed, reference, contribution }); return { sensor_id, mean: part(mean), std: part(std), contribution: mean[2] + std[2] }; };
  // Flow that dropped raises the leak score; pressure that rose lowers it; vibration counts by its swing.
  await show(result({ components: [{ ...pump, sensors: [one('FS1', [3, 6.5, 0.4]), one('VS1', [9, 1, 0.01], [0.2, 0.9, 0.3]), one('PS1', [170, 160, -0.2])] }] }));
  const [flow, vibration, pressure] = within(await screen.findByRole('list')).getAllByRole('listitem').map((item) => item.textContent);
  expect(flow).toContain('Mendukung dugaan model'); expect(flow).toContain('Nilainya lebih rendah dari contoh sehat');
  expect(vibration).toContain('Naik-turunnya lebih kecil dari contoh sehat');
  expect(pressure).toContain('Mengurangi dugaan model'); expect(pressure).toContain('Nilainya lebih tinggi dari contoh sehat');
});

it('says when the explained reading is no longer the condition now', async () => {
  const reason = 'data sensor kedaluwarsa (terakhir 3 hari lalu)';
  await show(result(), [{ ...first, stale_reason: reason }]);
  expect(await screen.findByText(`Bukan kondisi sekarang: ${reason}.`)).toBeTruthy();
  expect(screen.getByText(/^Sensor dibaca /)).toBeTruthy();
});

it('shows the accumulator sensitivity without opening the details', async () => {
  const accumulator = { ...pump, component: 'accumulator', evaluation: { random_split_accuracy: 0.989, chronological_accuracy: 0.277, baseline_sensitivity: { same_top3: 0.425 } } };
  await show(result({ components: [accumulator] }));
  expect((await screen.findByText(/pada 57,5% siklus uji, tiga sensor teratasnya berganti/)).closest('details')).toBeNull();
});

it('explains each component of a multiple fault, with its own limits', async () => {
  const valve = { ...pump, component: 'valve', evaluation: { random_split_accuracy: 0.98, chronological_accuracy: 0.3478, baseline_sensitivity: { same_top3: 0.845 } } };
  const cooler = { ...pump, component: 'cooler', evaluation: { random_split_accuracy: 0.9982, chronological_accuracy: null, baseline_sensitivity: { same_top3: 1 } } };
  const accumulator = { ...pump, component: 'accumulator', evaluation: null };
  await show(result({ components: [valve, cooler, accumulator], shifted_by_complaint: true }));
  const part = async (name: string) => (await screen.findByText(new RegExp(`^${name}: 3 sensor`))).closest('section')!.textContent!;
  expect(await part('Katup proporsional')).toContain('34,8% pada data berurutan');
  expect(await part('Katup proporsional')).toContain('pada 15,5% siklus uji, tiga sensor teratasnya berganti');
  expect(await part('Pendingin oli')).toContain('belum bisa dinilai');
  expect(await part('Pendingin oli')).not.toContain('100');
  // No figures for this model: none are made up.
  expect(await part('Akumulator')).not.toContain('Hasil uji model');
  expect(screen.getAllByText('Keluhan teknisi ikut mengubah dugaan. Bagian itu tidak dijelaskan di sini.')).toHaveLength(3);
});

it('says one sentence for a normal result and does not call the machine safe', async () => {
  await show(result({ availability: 'normal', components: [], background: null }));
  await screen.findByText('Model komponen tidak menemukan pola gangguan pada pembacaan ini. Ini bukan jaminan bahwa mesin aman.');
  expect(document.querySelector('.why-sensors')).toBeNull();
});

describe('when the latest check cannot be explained', () => {
  const reasons: ExplanationReason[] = ['observation_only', 'no_assessment', 'sensor_invalid', 'stale', 'not_assessed', 'unverifiable', 'snapshot_changed', 'model_changed', 'reference_changed', 'explainer_changed', 'service_unavailable', 'check_failed'];
  it('has a sentence of its own for every reason, without any sensor', async () => {
    const seen = new Set<string>();
    for (const reason of reasons) {
      const { unmount } = await show(result({ availability: 'unavailable', reason, components: [] }));
      await screen.findByText('Tanpa alasan ini pun, dugaan, risiko, dan syarat persetujuan tetap sama.');
      seen.add(document.querySelector('.why .notice b')!.textContent!);
      expect(document.querySelector('.why-sensors')).toBeNull();
      unmount(); queryClient.clear();
    }
    expect(seen.size).toBe(reasons.length);
  });

  it('opens the first check only when asked, and labels it', async () => {
    const load = vi.spyOn(api, 'caseExplanation').mockImplementation(async (_, version) => (version === 1 ? result() : result({ version: 2, availability: 'unavailable', reason: 'model_changed', components: [] })));
    render(<CaseExplanation caseId="C-001" assessments={[first, second]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Lihat alasan model' }));
    await screen.findByText('Model yang dipakai sekarang berbeda dari model saat penilaian ini dibuat.');
    expect(load.mock.calls.map(([, version]) => version)).toEqual([2]);
    expect(document.querySelector('.why-sensors')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Buka penilaian awal' }));
    await screen.findByText('Pompa hidrolik: 3 sensor yang paling memengaruhi model');
    expect(screen.getByText('Ini penilaian awal, bukan yang terakhir.')).toBeTruthy();
    expect(screen.getByText(/^Penilaian versi 1/)).toBeTruthy();
  });

  it('refuses an answer about another check, and can try again after a failure', async () => {
    const { load } = await show(result({ version: 9 }));
    await screen.findByText(/Alasan model tidak bisa dimuat/);
    load.mockResolvedValue(result());
    fireEvent.click(screen.getByRole('button', { name: 'Coba lagi' }));
    await screen.findByText('Pompa hidrolik: 3 sensor yang paling memengaruhi model');
  });
});

it('keeps answers in memory for one account and one exact check, and drops them when the session ends', async () => {
  const key = () => queryClient.getQueryCache().getAll().filter((query) => query.queryKey[0] === 'case-explanation');
  queryClient.setQueryData(['session'], { enabled: true, user: { username: 'ana', role: 'supervisor' } });
  const { load, unmount } = await show(result());
  await screen.findByText(/^Pompa hidrolik/);
  unmount();
  const again = render(<CaseExplanation caseId="C-001" assessments={[first]} />);
  fireEvent.click(again.container.querySelector('button')!);
  await screen.findByText(/^Pompa hidrolik/);
  expect(load).toHaveBeenCalledTimes(1);
  expect(key()[0].queryKey).toEqual(['case-explanation', 'ana:supervisor', 'C-001', 'a1', 1, 's1', 'm', 'b', 'e', 'pump']);
  again.unmount();

  queryClient.setQueryData(['session'], { enabled: true, user: { username: 'budi', role: 'supervisor' } });
  const other = render(<CaseExplanation caseId="C-001" assessments={[first]} />);
  fireEvent.click(other.container.querySelector('button')!);
  await waitFor(() => expect(load).toHaveBeenCalledTimes(2));
  other.unmount();

  clearPrivateCache();
  expect(key()).toEqual([]);
  expect(JSON.stringify({ ...localStorage, ...sessionStorage })).not.toContain('case-explanation');
});

it.each<[Language, RegExp, RegExp]>([
  ['en', /See the model's reasons/, /not proof of what caused/], ['de', /Gründe des Modells ansehen/, /kein Beweis/], ['es', /Ver los motivos del modelo/, /no una prueba/], ['fr', /Voir les raisons du modèle/, /pas une preuve/],
  ['it', /Vedi i motivi del modello/, /non una prova/], ['ja', /モデルの根拠を見る/, /証明ではありません/], ['zh', /查看模型的依据/, /不是损坏原因的证明/],
])('is complete in %s', async (code, button, warning) => {
  await act(() => setLanguage(code));
  const valve = { ...pump, component: 'valve', evaluation: { random_split_accuracy: 0.98, chronological_accuracy: null, baseline_sensitivity: { same_top3: 0.4 } } };
  const load = vi.spyOn(api, 'caseExplanation').mockResolvedValue(result({ components: [pump, valve], shifted_by_complaint: true }));
  render(<CaseExplanation caseId="C-001" assessments={[first, second].slice(0, 1)} />);
  fireEvent.click(screen.getByRole('button', { name: button }));
  await waitFor(() => expect(load).toHaveBeenCalled());
  await screen.findByText(warning);
  expect(document.body.textContent).not.toMatch(/\b(yang|dugaan|siklus|dengan|sehat|Sensor lainnya|Naik-turun|Rata-rata|tidak|bukan)\b/);
});

it('leaves the case page itself untouched when the explanation fails', async () => {
  const item: Case = {
    id: 'C-001', pump_id: 'Pump-01', status: 'menunggu_persetujuan', fault: 'pump', confidence: 0.9, risk: 'sedang', summary: 'x', created_at: AT, mode: 'policy', trace: [], probs: { pump: 0.9 },
    plan: { fault: 'pump', confidence: 0.9, risk: 'sedang', citation: 'Manual 1.1' }, approval: { version: 1, ready: true, hold: null, changes: [] }, assessments: [first], state: { highest_observed_risk: 'sedang' },
  };
  vi.stubGlobal('scrollTo', vi.fn());
  vi.spyOn(api, 'getCase').mockResolvedValue(item);
  vi.spyOn(api, 'caseContext').mockResolvedValue({ related: [], orders: [], recent_closed: [], preview: { title: 't', priority: 'sedang', part: 'Seal kit', stock: 1, inventory_found: true, skill: 'mekanik', senior: true, existing_order: null } });
  const load = vi.spyOn(api, 'caseExplanation').mockRejectedValue(new Error('mati'));
  render(<Cases role="supervisor" labels={{}} flash={vi.fn()} selected="C-001" onSelect={vi.fn()} onClear={vi.fn()} onChanged={vi.fn()} />);
  const approve = await screen.findByRole('button', { name: 'Tugaskan teknisi' });
  fireEvent.click(screen.getByLabelText('Tidak ada bahaya'));
  await waitFor(() => expect(approve.hasAttribute('disabled')).toBe(false));
  expect(load).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Lihat alasan model' }));
  await screen.findByText(/Alasan model tidak bisa dimuat/);
  expect(approve.hasAttribute('disabled')).toBe(false);
  vi.unstubAllGlobals();
});
