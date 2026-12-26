import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import Profile from '../src/components/Profile';
import { api } from '../src/api';
import AccountMenu from '../src/components/AccountMenu';
import { loadPhoto, placePhoto, readAvatar, saveAvatar } from '../src/avatar';

afterEach(() => { cleanup(); vi.restoreAllMocks(); localStorage.clear(); });
const user = { name: 'Farras', email: 'farras@example.test', username: 'farras', role: 'teknisi' as const };
const setup = async (section?: string) => {
  vi.spyOn(api, 'profile').mockResolvedValue(user);
  const logout = vi.fn().mockResolvedValue(undefined);
  render(<Profile section={section} onSection={vi.fn()} logout={logout} loggingOut={false} />);
  await screen.findByRole('heading', { name: 'Farras' });
  return logout;
};

it('saves profile fields and shows logout in the profile', async () => {
  const save = vi.spyOn(api, 'updateProfile').mockResolvedValue(user);
  const logout = await setup();
  fireEvent.change(screen.getByLabelText('Nama'), { target: { value: 'Farras Mumtaz' } });
  fireEvent.click(screen.getByText('Simpan profil'));
  await waitFor(() => expect(save).toHaveBeenCalledWith({ name: 'Farras Mumtaz', email: user.email, username: user.username }));
  await screen.findByText('Profil berhasil disimpan.');
  fireEvent.click(screen.getByRole('button', { name: 'Keluar' }));
  expect(logout).toHaveBeenCalledTimes(1);
  expect(screen.getByLabelText('Peran').getAttribute('readonly')).not.toBeNull();
});

it('requires matching passwords and supports visibility toggles', async () => {
  const change = vi.spyOn(api, 'changePassword').mockResolvedValue({ ok: true });
  const logout = await setup('security');
  fireEvent.change(screen.getByLabelText('Kata sandi saat ini'), { target: { value: 'old-password-123' } });
  fireEvent.change(screen.getByLabelText('Kata sandi baru'), { target: { value: 'new-password-123' } });
  fireEvent.change(screen.getByLabelText('Ulangi kata sandi baru'), { target: { value: 'other-password-123' } });
  fireEvent.click(screen.getAllByLabelText('Tampilkan kata sandi')[0]);
  expect(screen.getByLabelText('Kata sandi saat ini').getAttribute('type')).toBe('text');
  fireEvent.click(screen.getByRole('button', { name: 'Ubah kata sandi' }));
  expect((await screen.findByRole('alert')).textContent).toContain('tidak cocok');
  expect(change).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText('Ulangi kata sandi baru'), { target: { value: 'new-password-123' } });
  fireEvent.click(screen.getByRole('button', { name: 'Ubah kata sandi' }));
  await waitFor(() => expect(logout).toHaveBeenCalledWith(true));
});

it('requires explicit username and password confirmation before deleting', async () => {
  const remove = vi.spyOn(api, 'deleteAccount').mockResolvedValue({ ok: true });
  const logout = await setup('security');
  fireEvent.click(screen.getByRole('button', { name: 'Hapus akun' }));
  expect((screen.getByText('Hapus akun permanen') as HTMLButtonElement).disabled).toBe(true);
  fireEvent.change(screen.getByLabelText('Kata sandi untuk hapus akun'), { target: { value: 'old-password-123' } });
  fireEvent.change(screen.getByLabelText('Ketik farras untuk konfirmasi'), { target: { value: 'farras' } });
  fireEvent.click(screen.getByText('Hapus akun permanen'));
  await waitFor(() => expect(remove).toHaveBeenCalledWith('old-password-123'));
  await waitFor(() => expect(logout).toHaveBeenCalledWith(true));
});

const photo = 'data:image/jpeg;base64,AAAA';

it('keeps the photo when the username changes, and removes it on request', async () => {
  saveAvatar('farras', photo);
  vi.spyOn(api, 'updateProfile').mockResolvedValue({ ...user, username: 'farras2' });
  await setup();
  fireEvent.change(screen.getByLabelText('Nama pengguna'), { target: { value: 'farras2' } });
  fireEvent.click(screen.getByText('Simpan profil'));
  await waitFor(() => expect(readAvatar('farras2')).toBe(photo));
  expect(readAvatar('farras')).toBeNull();
  cleanup(); saveAvatar('farras', photo);
  await setup();
  expect(screen.queryByRole('button', { name: 'Hapus foto' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Ganti foto profil' }));
  expect(screen.getByRole('dialog', { name: 'Foto profil' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Hapus foto' }));
  expect(readAvatar('farras')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Batal' }));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(screen.getByRole('button', { name: 'Tambah foto profil' })).toBeTruthy();
});

it('refuses files that are not a supported photo or are too large', async () => {
  await setup();
  fireEvent.click(screen.getByRole('button', { name: 'Tambah foto profil' }));
  fireEvent.change(screen.getByLabelText('Pilih foto profil'), { target: { files: [new File(['x'], 'a.pdf', { type: 'application/pdf' })] } });
  expect((await screen.findByRole('alert')).textContent).toContain('JPG, PNG, atau WebP');
  const big = new File(['x'], 'a.png', { type: 'image/png' });
  Object.defineProperty(big, 'size', { value: 11 * 1024 * 1024 });
  await expect(loadPhoto(big)).rejects.toThrow('10 MB');
});

it('never lets the photo leave an empty edge in the frame', () => {
  expect(placePhoto(400, 200, 100, { zoom: 1, x: 999, y: 999 })).toEqual({ w: 200, h: 100, x: 50, y: 0 });
  expect(placePhoto(200, 400, 100, { zoom: 2, x: -999, y: -10 })).toEqual({ w: 200, h: 400, x: -50, y: -10 });
});

it('says so when the browser cannot store the photo', () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('quota'); });
  expect(saveAvatar('farras', photo)).toBe(false);
});

it('opens account pages and signs out from the top bar menu', () => {
  const open = vi.fn(), logout = vi.fn().mockResolvedValue(undefined);
  const { container } = render(<AccountMenu user={user} active={false} loggingOut={false} onOpen={open} onGuide={vi.fn()} logout={logout} />);
  const menu = container.querySelector('details')!;
  menu.open = true;
  fireEvent.click(screen.getByRole('button', { name: 'Keamanan' }));
  expect(open).toHaveBeenCalledWith('security');
  expect(menu.open).toBe(false);
  menu.open = true;
  fireEvent.click(screen.getByRole('button', { name: 'Keluar' }));
  expect(logout).toHaveBeenCalledTimes(1);
});

it('keeps the photo popup open when it is opened from the top bar menu', () => {
  const { container } = render(<AccountMenu user={user} active={false} loggingOut={false} onOpen={vi.fn()} onGuide={vi.fn()} logout={vi.fn()} />);
  const menu = container.querySelector('details')!;
  menu.open = true;
  fireEvent.click(screen.getByRole('button', { name: 'Tambah foto profil' }));
  const pick = screen.getByRole('button', { name: 'Pilih dari file' });
  fireEvent.pointerDown(pick);
  expect(menu.open).toBe(false);
  expect(screen.getByRole('dialog', { name: 'Foto profil' })).toBeTruthy();
});
