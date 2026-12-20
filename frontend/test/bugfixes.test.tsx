import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { api } from '../src/api';
import NotificationBell from '../src/components/NotificationBell';
import SensorChart from '../src/components/SensorChart';
import InventoryEditor from '../src/components/InventoryEditor';
import { useSessionActivity } from '../src/useSessionActivity';
import { invalidateAfterMutation } from '../src/mutationCache';
import { queryClient } from '../src/queryClient';
import type { ReadingsResp, SessionInfo } from '../src/types';

afterEach(() => {
  cleanup();
  queryClient.clear();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('Regression tests for audited frontend & deploy bugs', () => {
  it('does not retry or expire session on INVALID_PASSWORD 401 from profile password change', async () => {
    const expired = vi.fn();
    window.addEventListener('session-expired', expired);
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ code: 'INVALID_PASSWORD', message: 'Kata sandi saat ini salah.' }), { status: 401 }));
    vi.stubGlobal('fetch', fetchMock);
    try {
      await expect(api.changePassword({ currentPassword: 'wrong', newPassword: 'new-password-123' })).rejects.toThrow('Kata sandi saat ini salah.');
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(expired).not.toHaveBeenCalled();
    } finally {
      window.removeEventListener('session-expired', expired);
    }
  });

  it('does not steal focus on Escape when NotificationBell is closed', async () => {
    vi.spyOn(api, 'notifications').mockResolvedValue([]);
    render(<div><button type="button">Other control</button><NotificationBell demo onOpenCase={() => {}} /></div>);
    const other = screen.getByRole('button', { name: 'Other control' });
    other.focus();
    expect(document.activeElement).toBe(other);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(document.activeElement).toBe(other);
  });

  it('renders SensorChart safely with null values, zero-width SVG, and shrinking data after hover', () => {
    const makeData = (vals: number[]): ReadingsResp => ({
      pump: { id: 'Pump-01', name: 'HPU', location: 'Line 1', model: 'HPU-75', criticality: 'tinggi', status: { state: 'normal' }, open_work_orders: 0, open_case: null },
      sensors: [{ key: 'PS1', name: 'Tekanan', unit: 'bar' }],
      nominal: { PS1: 160 },
      readings: vals.map((v, i) => ({ ts: i, PS1: v })),
      status: null,
      components: {},
    });
    const view = render(<SensorChart data={makeData([150, Number.NaN, 160, 165, 170])} />);
    const svg = screen.getByRole('img', { name: 'Grafik Tekanan' });
    vi.spyOn(svg, 'getBoundingClientRect').mockReturnValue({ left: 0, width: 0, top: 0, height: 64, right: 0, bottom: 64, x: 0, y: 0, toJSON: () => ({}) });
    fireEvent.mouseMove(svg, { clientX: 50 });
    vi.spyOn(svg, 'getBoundingClientRect').mockReturnValue({ left: 0, width: 100, top: 0, height: 64, right: 100, bottom: 64, x: 0, y: 0, toJSON: () => ({}) });
    fireEvent.mouseMove(svg, { clientX: 100 });
    view.rerender(<SensorChart data={makeData([150, 155])} />);
    expect(screen.getByText(/155/)).toBeTruthy();
  });

  it('allows typing negative stock adjustment in InventoryEditor without resetting to 0', async () => {
    vi.spyOn(api, 'stockMovements').mockResolvedValue([]);
    const adjust = vi.spyOn(api, 'adjustStock').mockResolvedValue({ ok: true });
    const part = { part_id: 'SP-1', name: 'Seal kit', location: 'A-1', stock: 5, min_stock: 1 };
    render(<InventoryEditor parts={[part]} refresh={vi.fn().mockResolvedValue(undefined)} />);
    fireEvent.click(screen.getByText('Ubah stok dan daftar barang'));
    fireEvent.change(screen.getByLabelText('Suku cadang'), { target: { value: 'SP-1' } });
    const input = screen.getByLabelText('Perubahan jumlah (+ masuk, − keluar)') as HTMLInputElement;
    fireEvent.change(input, { target: { value: '' } });
    expect(input.value).toBe('');
    fireEvent.change(input, { target: { value: '-2' } });
    expect(input.value).toBe('-2');
    expect(screen.getByText(/Stok setelah perubahan: 3/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Alasan perubahan'), { target: { value: 'Koreksi stok rusak' } });
    fireEvent.click(screen.getByText('Simpan perubahan stok'));
    await vi.waitFor(() => expect(adjust).toHaveBeenCalledWith('SP-1', expect.objectContaining({ delta: -2, expectedStock: 5 })));
  });

  it('does not immediately log out when client clock is ahead of serverTime', async () => {
    vi.useFakeTimers();
    const serverNow = new Date('2026-11-08T10:00:00Z').getTime();
    // Client clock is 2 hours ahead of server clock.
    vi.setSystemTime(serverNow + 2 * 3600000);
    const session: SessionInfo = {
      enabled: true,
      user: { username: 'skew-user', role: 'supervisor' },
      serverTime: serverNow,
      expiresAt: serverNow + 30 * 60000,
      absoluteExpiresAt: serverNow + 8 * 3600000,
    };
    const expired = vi.fn();
    window.addEventListener('session-expired', expired);
    try {
      renderHook(() => useSessionActivity(session, true));
      await act(async () => { await vi.advanceTimersByTimeAsync(10 * 60000); });
      expect(expired).not.toHaveBeenCalled();
    } finally {
      window.removeEventListener('session-expired', expired);
    }
  });

  it('invalidates team query after work order mutations', () => {
    const spy = vi.spyOn(queryClient, 'invalidateQueries');
    invalidateAfterMutation('/work-orders/WO-1/complete');
    expect(spy).toHaveBeenCalledTimes(1);
    const predicate = spy.mock.calls[0][0]?.predicate;
    expect(predicate?.({ queryKey: ['team'] } as never)).toBe(true);
  });

  it('includes /team rewrite in vercel.json and 3m body limit for /api/chat in nginx.conf', () => {
    const vercel = JSON.parse(readFileSync(resolve(process.cwd(), 'vercel.json'), 'utf8')) as { rewrites: { source: string; destination: string }[] };
    expect(vercel.rewrites).toContainEqual({ source: '/team', destination: '/index.html' });
    const nginx = readFileSync(resolve(process.cwd(), 'nginx.conf'), 'utf8');
    expect(nginx).toMatch(/location\s*=\s*\/api\/chat[\s\S]*client_max_body_size\s+3m;/);
  });
});
