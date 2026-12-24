import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import App from '../src/App';
import { queryClient } from '../src/queryClient';

const paged = { items: [], total: 0, page: 1, pageSize: 20, technicians: [], units: [], counts: {} };
const replies: Record<string, unknown> = {
  '/api/auth/session': { enabled: true, user: { username: 'daffa', name: 'Daffa', role: 'supervisor' } },
  '/api/demo/sessions/current': { active: false, session: null },
  '/api/records/cases': paged, '/api/records/work-orders': paged,
  '/api/inventory': [{ part_id: 'SP-1', name: 'Seal kit', stock: 3, min_stock: 1, location: 'A-1' }],
  '/api/procurement/purchase-orders': [], '/api/inbox': { unread: 0, approvalCount: 0, approvals: [], notifications: [] },
};
// The pages load on demand; compiling them here keeps a busy machine from using up the wait below.
beforeAll(() => Promise.all([import('../src/components/Inventory'), import('../src/components/WorkOrders'), import('../src/components/Cases'), import('../src/components/Procurement')]), 30000);
beforeEach(() => {
  localStorage.setItem('mm_welcome:daffa:supervisor', '1');
  // The overview never answers, like a slow server.
  vi.stubGlobal('fetch', vi.fn((input: RequestInfo | URL) => {
    const { pathname } = new URL(String(input), 'http://localhost');
    if (pathname === '/api/overview') return new Promise(() => {});
    return Promise.resolve(new Response(JSON.stringify(replies[pathname] ?? []), { headers: { 'content-type': 'application/json' } }));
  }));
});
afterEach(() => { cleanup(); queryClient.clear(); vi.unstubAllGlobals(); localStorage.clear(); window.history.replaceState(null, '', '/'); });

it.each([
  ['/inventory', 'Seal kit'],
  ['/work-orders', 'Semua pekerjaan perbaikan, siapa yang mengerjakan, dan hasilnya.'],
  ['/cases', 'Cari masalah'],
  ['/procurement', 'Belum ada pembelian.'],
])('shows %s without waiting for the machine overview', async (path, text) => {
  window.history.replaceState(null, '', path);
  render(<App />);
  expect(await screen.findByText(text, {}, { timeout: 3000 })).toBeTruthy();
  expect(document.querySelector('.connection')).toBeNull();
});
