import { readFileSync } from 'node:fs';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import Chat from '../src/components/Chat';
import { LANGUAGES, setLanguage } from '../src/i18n/language';
import { translate } from '../src/i18n/translate';

const codes = LANGUAGES.map(([code]) => code);
const sent = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>();

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
  sent.mockReset().mockImplementation(async () => new Response(JSON.stringify({ reply: 'OK', case: null }), { status: 200 }));
  vi.stubGlobal('fetch', sent);
});
afterEach(async () => { cleanup(); await act(() => setLanguage('id')); localStorage.clear(); sessionStorage.clear(); vi.unstubAllGlobals(); });

const lastLanguage = () => (JSON.parse(String(sent.mock.lastCall?.[1]?.body)) as { language?: unknown }).language;
async function ask(count: number) {
  fireEvent.change(screen.getByLabelText(translate('Pesan untuk asisten')), { target: { value: 'Pump-03' } });
  fireEvent.click(screen.getByText(translate('Kirim')));
  await waitFor(() => expect(screen.getAllByText('OK')).toHaveLength(count));
  expect(sent.mock.lastCall?.[0]).toMatch(/\/chat$/);
}
const chat = () => <Chat username="language-test" useLlm onOpenCase={vi.fn()} onChanged={vi.fn()} />;

it.each(codes)('sends the chosen language %s with a chat message', async (code) => {
  await act(() => setLanguage(code));
  render(chat());
  await ask(1);
  expect(lastLanguage()).toBe(code);
});

it('follows a language changed in the middle of a conversation', async () => {
  const view = render(chat());
  await ask(1);
  expect(lastLanguage()).toBe('id');
  await act(() => setLanguage('en'));
  view.rerender(chat());
  await ask(2);
  expect(lastLanguage()).toBe('en');
});

it('offers exactly the languages the backend accepts', () => {
  const dto = readFileSync('../backend/src/api/chat.dto.ts', 'utf8');
  const list = /CHAT_LANGUAGES = \[([^\]]+)\]/.exec(dto)?.[1] ?? '';
  expect([...list.matchAll(/'(\w+)'/g)].map((found) => found[1]).sort()).toEqual([...codes].sort());
});
