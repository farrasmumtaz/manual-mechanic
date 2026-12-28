import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { api } from '../src/api';
import Cases from '../src/components/Cases';
import { queryClient } from '../src/queryClient';
import type { Case, CaseContext } from '../src/types';

const obsCase: Case = {
  id: 'C-OBS-1',
  pump_id: 'Pump-02',
  status: 'menunggu_klarifikasi',
  fault: null,
  confidence: null,
  risk: 'sedang',
  summary: 'Investigasi berbasis observasi (1 hipotesis awal kualitatif).',
  created_at: 1797400000,
  mode: 'policy',
  investigation_mode: 'observation_based',
  sensor_availability: 'unknown',
  ml_execution_status: 'skipped_observation_mode',
  question: 'Mohon konfirmasi gejala pompa di lapangan.',
  preliminary_hypotheses: [
    {
      fault: 'pump',
      label: 'Kebocoran internal pompa',
      status: 'unconfirmed',
      heuristic: true,
      evidence_ids: ['EV-TECH'],
      rationale: 'Laporan observasi menyebut gejala "pompa berisik".',
      limitation: 'Hipotesis awal kualitatif tanpa data ML/sensor.',
    },
  ],
  evidence_summary: {
    schema_version: '1.0',
    assessed_at: 1797400000,
    diagnosis_status: 'needs_clarification',
    needs_clarification: true,
    has_significant_conflict: true,
    ml_confidence: null,
    items: [
      { id: 'EV-SENSOR', kind: 'sensor', source: 'Sensor Pump-02', status: 'missing', summary: 'Belum diketahui' },
      { id: 'EV-TECH', kind: 'technician_observation', source: 'Observasi', status: 'available', summary: 'pompa berisik', heuristic: true },
    ],
    gaps: [
      { code: 'COMPONENT_IDENTITY_UNVERIFIED', severity: 'warning', affected_decision: 'procurement', message: 'Identitas komponen belum terverifikasi.' },
    ],
    conflicts: [
      { code: 'ML_VS_TECHNICIAN_OBSERVATION', severity: 'significant', heuristic: true, evidence_ids: ['EV-ML', 'EV-TECH'], message: 'Terdapat konflik bukti signifikan.' },
    ],
  },
  trace: [{ n: 1, kind: 'reasoning', title: 'Mode berbasis observasi', detail: 'ML tidak dijalankan.', tool: null, ts: 1797400000 }],
};

const obsContext: CaseContext = {
  related: [],
  orders: [],
  recent_closed: [],
  preview: null,
  procurement_readiness: {
    status: 'blocked',
    pump_id: 'Pump-02',
    component_id: null,
    part_id: null,
    required_qty: 1,
    checks: [
      { key: 'component_identity', label: 'Identitas komponen terverifikasi', ok: false, detail: 'Belum terverifikasi.' },
    ],
    blockers: ['Identitas komponen belum terverifikasi.'],
  },
  next_action: {
    code: 'PROVIDE_CLARIFICATION',
    label: 'Berikan klarifikasi pengamatan lapangan',
    actor_role: 'teknisi',
    reason: 'Terdapat konflik bukti signifikan.',
    target_route: '/cases/C-OBS-1',
    advisory_only: true,
  },
  outcomes: [
    {
      id: 'H-99',
      work_order_id: 'WO-99',
      ts: 1797400500,
      root_cause: 'Seal poros aus',
      action: 'Ganti seal poros',
      part_used: 'SP-PGH-SEAL',
      post_check_result: 'Tekanan stabil',
      verified: true,
      verified_by: 'tech-1',
      verified_at: 1797400510,
      rag_eligible: true,
      rag_eligibility_note: 'Terverifikasi dan memenuhi kebijakan RAG (non-demo).',
    },
  ],
  lifecycle_timeline: [
    { id: 'case_created:C-OBS-1', ts: 1797400000, type: 'case_created', label: 'Kasus C-OBS-1 dibuat', source: 'cases', reference: 'C-OBS-1', detail: 'menunggu_klarifikasi' },
  ],
};

beforeEach(() => {
  queryClient.clear();
  vi.spyOn(api, 'casesPage').mockResolvedValue({ items: [obsCase], total: 1, page: 1, pageSize: 20 });
  vi.spyOn(api, 'getCase').mockResolvedValue(obsCase);
  vi.spyOn(api, 'caseContext').mockResolvedValue(obsContext);
  vi.spyOn(api, 'caseReport').mockResolvedValue({
    schema_version: '1.0',
    generated_at: 1797400600,
    environment: 'simulation',
    case_id: 'C-OBS-1',
    status: 'menunggu_klarifikasi',
    status_label: 'Menunggu klarifikasi',
    markdown: '# MANUALMECHANIC\n## Maintenance Investigation Report\n\n**Case ID:** C-OBS-1',
  });
});

afterEach(() => {
  cleanup();
  queryClient.clear();
  vi.restoreAllMocks();
});

it('renders H1-H3 panels (Mode Observasi, Evidence, Readiness, Next Action, Outcomes, Timeline) and Report preview', async () => {
  render(<Cases role="teknisi" labels={{}} flash={vi.fn()} selected="C-OBS-1" onSelect={vi.fn()} onClear={vi.fn()} onChanged={vi.fn()} />);

  expect(await screen.findByText('Mode Observasi')).toBeTruthy();
  expect(screen.getByText(/Hipotesis awal kualitatif/)).toBeTruthy();
  expect(screen.getByText('Penilaian bukti')).toBeTruthy();
  expect(screen.getByText('Kesiapan pengadaan')).toBeTruthy();
  expect(screen.getByText(/Langkah berikutnya: Berikan klarifikasi pengamatan lapangan/)).toBeTruthy();
  expect(screen.getByText(/Hasil perbaikan & riwayat/)).toBeTruthy();
  expect(screen.getByText(/Timeline siklus kasus/)).toBeTruthy();

  fireEvent.click(screen.getByRole('button', { name: 'Lihat Laporan' }));
  expect(await screen.findByText('Maintenance Investigation Report')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Cetak A4' })).toBeTruthy();
});

it('separates model confidence, evidence, training range, and approval in plain words', async () => {
  const sensorCase = { ...obsCase, evidence_summary: { ...obsCase.evidence_summary!, ml_confidence: 0.97, model_reliability: 'out_of_training_range' as const, evidence_sufficiency: 'conflicting' as const, action_authorization: 'approval_required' as const, out_of_range: ['PS1_mean'] } };
  vi.spyOn(api, 'getCase').mockResolvedValue(sensorCase);
  render(<Cases role="teknisi" labels={{}} flash={vi.fn()} selected="C-OBS-1" onSelect={vi.fn()} onClear={vi.fn()} onChanged={vi.fn()} />);

  expect(await screen.findByText(/Skor model bukan ukuran ketepatan/)).toBeTruthy();
  expect(screen.getByText('Bukti saling bertentangan dan perlu dipastikan di mesin.')).toBeTruthy();
  expect(screen.getByText(/di luar rentang data latih/)).toBeTruthy();
  expect(screen.getByText('Perbaikan, jadwal, dan pembelian butuh persetujuan supervisor.')).toBeTruthy();
});

it('submits observation-based intake form without sensor data', async () => {
  const diagnoseSpy = vi.spyOn(api, 'diagnose').mockResolvedValue(obsCase);
  const onSelect = vi.fn();
  render(<Cases role="teknisi" labels={{}} flash={vi.fn()} selected={null} onSelect={onSelect} onClear={vi.fn()} onChanged={vi.fn()} />);

  fireEvent.click(screen.getByRole('button', { name: 'Lapor Gangguan (Tanpa Sensor)' }));
  const textarea = screen.getByPlaceholderText(/suara kavitasi/);
  fireEvent.change(textarea, { target: { value: 'pompa berisik dan oli berbusa' } });
  // Without an answer the form cannot be sent.
  expect(screen.getByRole('button', { name: 'Buat Investigasi Observasi' }).hasAttribute('disabled')).toBe(true);
  fireEvent.click(screen.getByLabelText('Belum yakin'));
  fireEvent.click(screen.getByRole('button', { name: 'Buat Investigasi Observasi' }));

  await waitFor(() => expect(diagnoseSpy).toHaveBeenCalledWith(
    'Pump-01',
    'pompa berisik dan oli berbusa',
    false,
    'belum_yakin',
    expect.objectContaining({ investigation_mode: 'observation_based' }),
  ));
});

it('renders legacy case without evidence_summary gracefully', async () => {
  vi.mocked(api.getCase).mockResolvedValue({
    id: 'C-LEGACY',
    pump_id: 'Pump-01',
    status: 'selesai',
    fault: 'valve',
    confidence: 0.88,
    risk: 'sedang',
    summary: 'Kasus lama selesai.',
    created_at: 1700000000,
    mode: 'policy',
    trace: [],
  });
  vi.mocked(api.caseContext).mockResolvedValue({ related: [], orders: [], recent_closed: [], preview: null });

  render(<Cases role="teknisi" labels={{}} flash={vi.fn()} selected="C-LEGACY" onSelect={vi.fn()} onClear={vi.fn()} onChanged={vi.fn()} />);
  expect(await screen.findByText('Kasus lama selesai.')).toBeTruthy();
  expect(screen.queryByText('Penilaian bukti')).toBeNull();
});
