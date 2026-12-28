// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { api } from '../src/api';
import KnowledgeBase from '../src/components/KnowledgeBase';
import { queryClient } from '../src/queryClient';

const doc = { file: 'hab.md', title: 'Manual akumulator HAB', scope: 'specific', manufacturer: 'Bosch Rexroth', publisher: null, source_host: null, document_number: 'RE 50170-B', revision: '10.08', url: null, source_sha256: null, rights_status: null, applicability_count: 0, applicability_status: 'unverified_runtime_empty', chunk_count: 1, sections: [{ section: '2.2', heading: 'Gas pengisian' }] } as const;
const hit = { source: 'HAB', locator: '2.2', heading: 'Gas pengisian', score: 0.4, kind: 'manual', citation: 'HAB, bagian 2.2', text: 'Gas pengisian. Hanya nitrogen.\r\nRisiko: tinggi' };
const base = { context: 'knowledge_exploration', read_only: true, applicability_disclaimer: 'Belum tentu cocok.' } as const;

beforeEach(() => { queryClient.clear(); vi.spyOn(api, 'knowledgeDocuments').mockResolvedValue([{ ...doc, sections: [...doc.sections] }]); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

test('searches inside one manual and shows the passage with its source', async () => {
  const search = vi.spyOn(api, 'knowledgeSearch').mockResolvedValue({ ...base, hits: [hit] });
  render(<KnowledgeBase />);
  fireEvent.click(await screen.findByRole('button', { name: 'Cari di manual ini', hidden: true }));
  fireEvent.change(screen.getByLabelText('Apa yang ingin Anda cari?'), { target: { value: 'nitrogen' } });
  fireEvent.click(screen.getByRole('button', { name: 'Cari' }));
  expect(await screen.findByText('Hanya nitrogen.')).toBeTruthy();
  expect(search).toHaveBeenCalledWith(expect.objectContaining({ query: 'nitrogen', document_number: 'RE 50170-B' }));
  expect(screen.getByText('HAB, bagian 2.2')).toBeTruthy();
  expect(screen.getByText(/belum tentu cocok dengan mesin Anda/)).toBeTruthy();
});

test('says so when the manual cannot answer', async () => {
  vi.spyOn(api, 'knowledgeAsk').mockResolvedValue({ ...base, abstained: true, mode: 'abstention', answer: 'Bukti tidak cukup.', safety_notice: 'Hati-hati.', citations: [], hits: [] });
  render(<KnowledgeBase />);
  fireEvent.change(screen.getByLabelText('Apa yang ingin Anda cari?'), { target: { value: 'harga kopi' } });
  fireEvent.click(screen.getByRole('button', { name: 'Pilihkan bagian' }));
  expect(await screen.findByText('Manual belum cukup untuk menjawab')).toBeTruthy();
  expect(screen.getByText('Bukti tidak cukup.')).toBeTruthy();
});

test('shows only the title and page of a passage nobody has reviewed', async () => {
  vi.spyOn(api, 'knowledgeAsk').mockResolvedValue({ ...base, abstained: false, mode: 'llm_grounded', answer: 'Bagian manual terkait (isinya belum ditinjau, jadi hanya sumbernya yang ditampilkan):\n- Gas pengisian (HAB, bagian 2.2)', safety_notice: 'Hati-hati.', citations: [], hits: [{ ...hit, text: '' }] });
  render(<KnowledgeBase />);
  fireEvent.change(screen.getByLabelText('Apa yang ingin Anda cari?'), { target: { value: 'nitrogen' } });
  fireEvent.click(screen.getByRole('button', { name: 'Pilihkan bagian' }));
  expect(await screen.findByRole('heading', { name: 'Gas pengisian' })).toBeTruthy();
  expect(screen.getByText(/Isinya belum ditinjau orang yang berwenang/)).toBeTruthy();
  expect(screen.queryByText(/Jawaban AI/)).toBeNull();
});

test('a failed library load offers a retry instead of an empty list', async () => {
  vi.mocked(api.knowledgeDocuments).mockRejectedValue(new Error('Server mati'));
  render(<KnowledgeBase />);
  await waitFor(() => expect(screen.getByText(/Server mati/)).toBeTruthy(), { timeout: 5000 });
  expect(screen.getByRole('button', { name: 'Coba lagi' })).toBeTruthy();
  expect(screen.queryByText('Belum ada dokumen.')).toBeNull();
});

test('search is off in demo mode, the documents stay readable', async () => {
  render(<KnowledgeBase demo />);
  expect(await screen.findByText('Manual akumulator HAB')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Cari' })).toHaveProperty('disabled', true);
  expect(screen.getByText(/belum tersedia di mode demo/)).toBeTruthy();
});
