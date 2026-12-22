import { QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { api } from '../src/api';
import SessionGate from '../src/SessionGate';
import { queryClient } from '../src/queryClient';

describe('v2 Isolated Demo Mode Entry (AC-15)', () => {
  it('allows starting an isolated demo session directly from login via "Coba Demo"', async () => {
    vi.spyOn(api, 'session').mockResolvedValue({ enabled: true, user: null });
    vi.spyOn(api, 'demoCurrent').mockResolvedValue({ active: false, session: null });
    const startSpy = vi.spyOn(api, 'demoStart').mockResolvedValue({
      id: 'DEMO-TEST01',
      scenario: 'normal_procurement',
      active_role: 'teknisi',
      reset_count: 0,
      remaining_resets: 10,
      expires_at: new Date(Date.now() + 3600_000).toISOString(),
      labels: {
        sensor_data: 'Data sensor simulasi',
        supplier_catalog: 'Katalog supplier demo',
        transactions: 'Transaksi nonkomersial',
        telegram: 'Telegram dalam mode simulasi',
      },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <SessionGate>
          {(user, _logout, _loggingOut, demoSession) => (
            <div data-testid="workspace">
              {user?.username}|{demoSession?.id}|{demoSession?.scenario}
            </div>
          )}
        </SessionGate>
      </QueryClientProvider>,
    );

    const demoBtn = await screen.findByRole('button', { name: /^Coba Demo$/i });
    fireEvent.click(demoBtn);
    fireEvent.click(await screen.findByRole('button', { name: 'Mulai demo' }));

    await waitFor(() => expect(startSpy).toHaveBeenCalledWith('normal_procurement'));
    expect((await screen.findByTestId('workspace')).textContent).toBe('demo-teknisi|DEMO-TEST01|normal_procurement');
  });
});
