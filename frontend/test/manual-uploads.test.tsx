// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { api, type UploadedManual } from '../src/api';
import KnowledgeBase from '../src/components/KnowledgeBase';
import { readPdf } from '../src/pdfText';
import { queryClient } from '../src/queryClient';

vi.mock('../src/pdfText', () => ({ MAX_FILE_MB: 60, readPdf: vi.fn() }));

const manual: UploadedManual = { id: 'UM-1', title: 'Manual Zentra', manufacturer: 'Zentra', model: 'ZX-900', pump_id: 'Pump-02', activated_at: null, text_pages: 2, shown_pages: 0 };
const pdf = { page_count: 3, source_sha256: 'a'.repeat(64), pages: [{ page: 1, text: 'Data umum' }, { page: 2, text: 'Tangki 90 liter' }] };
const page = (role: 'owner' | 'supervisor' | 'teknisi', demo = false) => render(<KnowledgeBase role={role} demo={demo} pumps={[{ id: 'Pump-02', name: 'Pompa dua' }]} />);

beforeEach(() => {
  queryClient.clear();
  vi.spyOn(api, 'knowledgeDocuments').mockResolvedValue([]);
  vi.spyOn(api, 'uploadedManuals').mockResolvedValue({ ready: true, limit: 5, manuals: [manual] });
  vi.spyOn(api, 'manualPages').mockResolvedValue({ pages: pdf.pages.map((item) => ({ ...item, shown: false })), more: false });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

test('only an owner or supervisor outside the demo sees the uploads', async () => {
  page('teknisi');
  await screen.findByText('Belum ada dokumen.');
  expect(screen.queryByText('Manual milik Anda')).toBeNull();
  cleanup();
  page('owner', true);
  await screen.findByText('Belum ada dokumen.');
  expect(screen.queryByText('Manual milik Anda')).toBeNull();
  expect(api.uploadedManuals).not.toHaveBeenCalled();
});

test('uploads the text of a PDF, then opens its pages for review', async () => {
  vi.mocked(readPdf).mockResolvedValue(pdf);
  const upload = vi.spyOn(api, 'uploadManual').mockResolvedValue({ id: 'UM-1' });
  page('supervisor');
  await screen.findByText('Manual Zentra');
  fireEvent.click(screen.getByRole('button', { name: 'Unggah manual' }));
  fireEvent.change(screen.getByLabelText('File PDF'), { target: { files: [new File(['x'], 'zentra_zx.pdf', { type: 'application/pdf' })] } });
  expect(await screen.findByText('2 halaman terbaca. 1 halaman tidak punya teks, jadi dilewati.')).toBeTruthy();
  expect(screen.getByLabelText('Judul manual')).toHaveProperty('value', 'zentra zx');
  fireEvent.change(within(screen.getByRole('dialog')).getByLabelText('Merek'), { target: { value: ' Zentra ' } });
  fireEvent.change(within(screen.getByRole('dialog')).getByLabelText('Model'), { target: { value: 'ZX-900' } });
  fireEvent.change(screen.getByLabelText('Untuk mesin'), { target: { value: 'Pump-02' } });
  // jsdom does not count a file set by a test as filled in, so the form is sent directly.
  fireEvent.submit(screen.getByRole('button', { name: 'Simpan dan periksa isinya' }).closest('form')!);
  expect(await screen.findByRole('dialog', { name: 'Periksa isi manual' })).toBeTruthy();
  expect(upload).toHaveBeenCalledWith(expect.objectContaining({ title: 'zentra zx', manufacturer: 'Zentra', model: 'ZX-900', pump_id: 'Pump-02', file_name: 'zentra_zx.pdf', pages: pdf.pages }));
});

test('a PDF that cannot be read keeps the save button off and says why', async () => {
  vi.mocked(readPdf).mockRejectedValue(new Error('Teks di PDF ini tidak terbaca. PDF hasil scan belum didukung.'));
  page('owner');
  await screen.findByText('Manual Zentra');
  fireEvent.click(screen.getByRole('button', { name: 'Unggah manual' }));
  fireEvent.change(screen.getByLabelText('File PDF'), { target: { files: [new File(['x'], 'scan.pdf')] } });
  expect((await screen.findByRole('alert')).textContent).toMatch(/hasil scan belum didukung/);
  expect(screen.getByRole('button', { name: 'Simpan dan periksa isinya' })).toHaveProperty('disabled', true);
});

test('no page is shown until it is ticked, and activating closes the review', async () => {
  const review = vi.spyOn(api, 'reviewManualPage').mockResolvedValue({}), activate = vi.spyOn(api, 'activateManual').mockResolvedValue({});
  page('owner');
  fireEvent.click(await screen.findByRole('button', { name: 'Periksa isi Manual Zentra' }));
  const tick = await screen.findByRole('checkbox', { name: 'Boleh ditampilkan, halaman 2' });
  expect(screen.getAllByRole('checkbox').every((box) => !(box as HTMLInputElement).checked)).toBe(true);
  fireEvent.click(tick);
  await waitFor(() => expect((tick as HTMLInputElement).checked).toBe(true));
  expect(review).toHaveBeenCalledWith('UM-1', 2, true);
  fireEvent.click(screen.getByRole('button', { name: 'Aktifkan manual' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(activate).toHaveBeenCalledWith('UM-1');
});

test('deleting asks first', async () => {
  const remove = vi.spyOn(api, 'deleteManual').mockResolvedValue({});
  page('owner');
  fireEvent.click(await screen.findByRole('button', { name: 'Hapus manual Manual Zentra' }));
  expect(remove).not.toHaveBeenCalled();
  fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Hapus manual' }));
  await waitFor(() => expect(remove).toHaveBeenCalledWith('UM-1'));
});

test('says when the server or the plan does not allow an upload', async () => {
  vi.mocked(api.uploadedManuals).mockResolvedValue({ ready: false, limit: 5, manuals: [] });
  page('owner');
  expect(await screen.findByText(/belum siap di server ini/)).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Unggah manual' })).toHaveProperty('disabled', true);
  cleanup(); queryClient.clear();
  vi.mocked(api.uploadedManuals).mockResolvedValue({ ready: true, limit: 1, manuals: [manual] });
  page('owner');
  expect(await screen.findByText(/Jatah 1 manual sudah penuh/)).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Unggah manual' })).toHaveProperty('disabled', true);
});
