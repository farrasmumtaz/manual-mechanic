import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import NotFound from '../src/components/NotFound';
import { useNavigation } from '../src/navigation';

afterEach(() => { cleanup(); window.history.replaceState(null, '', '/'); });
function Route() { return <span>{useNavigation().tab}</span>; }

describe('Wrong address', () => {
  it.each([['/', 'tugas'], ['/tasks/WO-1', 'tugas'], ['/units/Pump-03', 'ringkasan'], ['/developer/performance', 'performance'], ['/halaman-salah', 'hilang'], ['/cases/C-1/lagi', 'hilang'], ['/developer', 'hilang']])('%s opens %s', (path, tab) => {
    window.history.replaceState(null, '', path);
    render(<Route />);
    expect(screen.getByText(tab)).toBeTruthy();
  });

  it('says what happened and offers a way back', () => {
    const home = vi.fn();
    render(<NotFound onHome={home} />);
    expect(screen.getByRole('heading', { name: 'Halaman tidak ditemukan' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Kembali ke Tugas saya' }));
    expect(home).toHaveBeenCalledOnce();
  });

  it('is served by the app on Vercel, but never replaces the API or a missing file', () => {
    const { rewrites } = JSON.parse(readFileSync(resolve(import.meta.dirname, '..', 'vercel.json'), 'utf8')) as { rewrites: { source: string; destination: string }[] };
    const last = rewrites[rewrites.length - 1];
    expect(last.destination).toBe('/index.html');
    const served = (path: string) => new RegExp(`^${last.source}$`).test(path);
    for (const path of ['/halaman-salah', '/cases/C-1/lagi', '/developer', '/apis']) expect(served(path), path).toBe(true);
    for (const path of ['/api', '/api/cases', '/assets/index-old.js', '/models/hpu.glb', '/favicon.ico']) expect(served(path), path).toBe(false);
  });
});
