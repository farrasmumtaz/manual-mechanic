import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { api } from '../src/api';
import { CaseDetail } from '../src/components/Cases';
import { queryClient } from '../src/queryClient';
import type { Case } from '../src/types';

const question = 'Apakah ada kebocoran oli di Pump-02?';
const waiting: Case = {
  id: 'C-312', pump_id: 'Pump-02', status: 'menunggu_klarifikasi', fault: null, confidence: null, risk: 'rendah',
  summary: `Sensor normal.\n\n${question}\n\nCatatan sistem: belum ada tindakan.`, question, created_at: 1700000000, mode: 'llm', plan: null, probs: null, trace: [],
} as unknown as Case;
const flash = vi.fn();
const open = (c: Case) => {
  vi.spyOn(api, 'getCase').mockResolvedValue(c);
  render(<CaseDetail id={c.id} role="supervisor" labels={{}} flash={flash} onChanged={vi.fn()} />);
};
const send = async (text: string) => {
  fireEvent.change(await screen.findByLabelText('Jawaban dari pengamatan di mesin'), { target: { value: text } });
  fireEvent.click(screen.getByRole('button', { name: 'Kirim jawaban' }));
};

beforeEach(() => {
  queryClient.clear(); flash.mockClear();
  vi.spyOn(api, 'caseContext').mockResolvedValue({ related: [], orders: [], recent_closed: [], preview: null } as never);
  vi.spyOn(api, 'answer').mockResolvedValue({ ...waiting, status: 'dieskalasi', question: null });
});
afterEach(() => { cleanup(); queryClient.clear(); vi.restoreAllMocks(); });

it('asks once, inside "Apa yang terjadi?", with no side panel', async () => {
  open(waiting);
  const card = (await screen.findByRole('heading', { name: 'Apa yang terjadi?' })).closest('section')!;
  expect(within(card).getByLabelText('Jawaban dari pengamatan di mesin')).toBeTruthy();
  expect(screen.getAllByText(question)).toHaveLength(1);
  expect(screen.queryByText('Sistem perlu bantuan Anda')).toBeNull();
  expect(screen.queryByRole('complementary', { name: 'Yang perlu dilakukan' })).toBeNull();
});

it('shows the question when the card describes the problem in other words', async () => {
  open({ ...waiting, fault: 'pump', mode: 'policy', summary: 'Dugaan pompa.' });
  expect(await screen.findByText(question)).toBeTruthy();
});

it('answers a case the AI opened through chat, with its number', async () => {
  const chat = vi.spyOn(api, 'chat').mockResolvedValue({ reply: 'Diteruskan.', case: { ...waiting, status: 'dieskalasi', question: null } });
  open(waiting);
  await send('Tidak ada kebocoran di pompa 2');
  await waitFor(() => expect(flash).toHaveBeenCalledOnce());
  expect(chat).toHaveBeenCalledWith('Tidak ada kebocoran di pompa 2', 'C-312', true, [{ from: 'agent', text: question }]);
  expect(api.answer).not.toHaveBeenCalled();
});

it('still answers other cases directly', async () => {
  const chat = vi.spyOn(api, 'chat');
  open({ ...waiting, mode: 'policy' });
  await send('Tidak ada kebocoran');
  await waitFor(() => expect(api.answer).toHaveBeenCalledWith('C-312', 'Tidak ada kebocoran'));
  expect(chat).not.toHaveBeenCalled();
});

it('shows the reply and keeps the draft when the case still waits', async () => {
  vi.spyOn(api, 'chat').mockResolvedValue({ reply: 'Cooler ada di sisi kiri.', case: waiting });
  open(waiting);
  await send('Di mana cooler?');
  expect(await screen.findByText('Cooler ada di sisi kiri.')).toBeTruthy();
  expect((screen.getByLabelText('Jawaban dari pengamatan di mesin') as HTMLTextAreaElement).value).toBe('Di mana cooler?');
  expect(flash).not.toHaveBeenCalled();
});

it('does not send an answer about another machine', async () => {
  const chat = vi.spyOn(api, 'chat');
  open(waiting);
  await send('Pump-03 yang bocor');
  expect((await screen.findByRole('alert')).textContent).toContain('menyebut mesin lain');
  expect(chat).not.toHaveBeenCalled();
});
