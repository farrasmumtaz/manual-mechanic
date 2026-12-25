// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { api } from '../src/api';
import Cases from '../src/components/Cases';
import ComponentDetailPanel from '../src/components/ComponentDetailPanel';
import KnowledgeBase from '../src/components/KnowledgeBase';
import en from '../src/i18n/en.json';
import { setDictionary, translate } from '../src/i18n/translate';
import { queryClient } from '../src/queryClient';
import type { SimulationReference } from '../src/types';

const reference: SimulationReference = {
  provenance: 'SIMULATION_REFERENCE',
  product: { manufacturer: 'Bosch Rexroth', model: 'A10VSO', series: '52' },
  document: { title: 'Manual A10VSO', manufacturer: 'Bosch Rexroth', document_number: 'RE 92703-01-B', revision: '04.2018', url: 'https://example.com/a10.pdf' },
  coverage_source: 'Bagian 1.1, halaman 5/60',
  sections: [{ citation: 'A10VSO, bagian 14.2, referensi simulasi', heading: 'Tekanan kurang', locator: 'bagian 14.2', text: 'Tekanan kurang. Isi contoh.', score: 0.1, location: { section: '14.2', pdf_page: 55, printed_page: '55/60' } }],
};
const detail = {
  id: 'Pump-01:pump', name: 'Pompa', display_state: 'kuning', technician_confirmation: 'unconfirmed', model_confidence: 0.93, compatible_parts: [], maintenance_history: [], simulation_reference: reference,
  manual_references: [
    { citation: 'Panduan pompa, bagian 1', heading: 'Bocor', excerpt: 'Isi umum.', score: 0.2, scope: 'general', provenance: 'GENERAL_KNOWLEDGE' },
    { citation: 'Manual P100, bagian 4', heading: 'Bocor', excerpt: 'Isi pabrikan.', score: 0.1, scope: 'specific', provenance: 'VERIFIED_OEM' },
    { citation: 'Manual lain, bagian 2', heading: 'Bocor', excerpt: 'Isi tanpa asal.', score: 0.1, scope: 'specific' },
  ],
};

beforeEach(() => queryClient.clear());
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const checkReference = async () => {
  const box = within(await screen.findByRole('region', { name: 'Referensi untuk simulasi' }));
  for (const text of ['Belum terverifikasi, hanya untuk simulasi', 'Bosch Rexroth A10VSO', '52', 'RE 92703-01-B', '04.2018', 'Bagian 14.2, halaman 55/60', 'Isi contoh.']) expect(box.getByText(text)).toBeTruthy();
  expect(box.getByText(/bukan bukti bahwa produknya terpasang/)).toBeTruthy();
  expect(box.getByText(/dataset UCI, bukan data operasi produk acuan/)).toBeTruthy();
  expect(box.getByRole('link')).toHaveProperty('href', reference.document.url);
  return box;
};

test('the component panel keeps the reference apart from verified manuals and labels each source', async () => {
  vi.spyOn(api, 'componentDetail').mockResolvedValue(detail as never);
  render(<ComponentDetailPanel componentId="Pump-01:pump" onClose={vi.fn()} onOpenProcurement={vi.fn()} />);
  const box = await checkReference();
  expect(box.queryByText(/kecocokan terverifikasi/)).toBeNull();
  const items = screen.getAllByRole('listitem');
  const row = (text: string) => items.find((li) => li.textContent?.includes(text))?.textContent;
  expect(row('Isi umum.')).toContain('(umum)');
  expect(row('Isi pabrikan.')).toContain('(manual pabrikan, kecocokan terverifikasi)');
  expect(row('Isi tanpa asal.')).not.toContain('terverifikasi');
});

test('a case shows the reference only when the server sends one', async () => {
  const kase = { id: 'C-1', pump_id: 'Pump-01', status: 'menunggu_persetujuan', fault: 'pump', confidence: 0.93, risk: 'sedang', summary: 'Uji', created_at: 1797400000, mode: 'policy', trace: [] };
  vi.spyOn(api, 'casesPage').mockResolvedValue({ items: [kase], total: 1, page: 1, pageSize: 20 } as never);
  vi.spyOn(api, 'getCase').mockResolvedValue(kase as never);
  const context = vi.spyOn(api, 'caseContext').mockResolvedValue({ related: [], orders: [], recent_closed: [], preview: null, simulation_reference: reference } as never);
  const view = () => render(<Cases role="teknisi" labels={{}} flash={vi.fn()} selected="C-1" onSelect={vi.fn()} onClear={vi.fn()} onChanged={vi.fn()} />);
  view();
  await checkReference();
  cleanup(); queryClient.clear();
  context.mockResolvedValue({ related: [], orders: [], recent_closed: [], preview: null, simulation_reference: null } as never);
  view();
  await vi.waitFor(() => expect(context).toHaveBeenCalledTimes(2));
  expect(screen.queryByRole('region', { name: 'Referensi untuk simulasi' })).toBeNull();
});

test('the case names evidence states in words instead of stored codes, in both languages', async () => {
  const kase = { id: 'C-1', pump_id: 'Pump-01', status: 'menunggu_persetujuan', fault: 'pump', confidence: 0.93, risk: 'sedang', summary: 'Uji', created_at: 1797400000, mode: 'policy', trace: [], evidence_summary: {
    schema_version: '1.0', assessed_at: 1, diagnosis_status: 'needs_human_review', needs_clarification: false, has_significant_conflict: false, ml_confidence: null, conflicts: [],
    items: [{ id: 'EV-1', kind: 'manual', source: 'Basis Pengetahuan', status: 'missing', summary: 'Kosong' }],
    gaps: ['diagnosis', 'maintenance_review', 'procurement'].map((affected_decision) => ({ code: 'X', severity: 'info', affected_decision, message: 'Celah' })) } };
  vi.spyOn(api, 'casesPage').mockResolvedValue({ items: [kase], total: 1, page: 1, pageSize: 20 } as never);
  vi.spyOn(api, 'getCase').mockResolvedValue(kase as never);
  vi.spyOn(api, 'caseContext').mockResolvedValue({ related: [], orders: [], recent_closed: [], preview: null } as never);
  const text = async (name: string) => {
    render(<Cases role="teknisi" labels={{}} flash={vi.fn()} selected="C-1" onSelect={vi.fn()} onClear={vi.fn()} onChanged={vi.fn()} />);
    return (await screen.findByRole('region', { name })).textContent;
  };
  const id = await text('Penilaian bukti terstruktur');
  for (const words of ['Status: Perlu ditinjau orang', 'Diagnosis', 'Tinjauan perbaikan', 'Pengadaan', '(belum ada)']) expect(id).toContain(words);
  expect(id).not.toMatch(/needs_human_review|maintenance_review|procurement|missing/);
  cleanup();
  setDictionary('en', en);
  try {
    const translated = await text(en['Penilaian bukti terstruktur']);
    for (const words of ['Status: Needs human review', 'Repair review', 'Procurement', '(not available yet)']) expect(translated).toContain(words);
  } finally { setDictionary('id', {}); }
});

test('page numbers written as part of a total are translated, the manual title is not', () => {
  setDictionary('en', en);
  try {
    expect(translate('Manual halaman A, RE 1, rev. 04.2018, bagian 14.2, halaman PDF 55, halaman cetak 55/60')).toBe('Manual halaman A, RE 1, rev. 04.2018, section 14.2, PDF page 55, printed page 55/60');
    for (const [from, to] of [['halaman cetak 6', 'printed page 6'], ['halaman cetak 3-12', 'printed page 3-12'], ['halaman cetak AI-3', 'printed page AI-3']]) expect(translate(`Manual, ${from}`)).toBe(`Manual, ${to}`);
  } finally { setDictionary('id', {}); }
});

test('the library claims a verified match only for verified identities', async () => {
  const doc = { scope: 'specific', manufacturer: 'Fixture', publisher: null, source_host: null, document_number: 'D', revision: '1', url: null, source_sha256: null, rights_status: null, applicability_count: 1, chunk_count: 1, sections: [] };
  vi.spyOn(api, 'knowledgeDocuments').mockResolvedValue([
    { ...doc, file: 'a.md', title: 'Manual A', applicability_status: 'mapping_unverified' },
    { ...doc, file: 'b.md', title: 'Manual B', applicability_status: 'verified_assets_mapped' },
  ] as never);
  render(<KnowledgeBase />);
  expect(await screen.findByText(/tetapi identitas mesinnya belum terverifikasi/)).toBeTruthy();
  expect(screen.getAllByText(/identitasnya sudah terverifikasi/)).toHaveLength(1);
});
