import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api, type PerformanceLabPayload } from '../src/api';
import PerformanceLab from '../src/components/PerformanceLab';

function makeMetrics(meanMs: number, peakMb: number, cpuMs: number, buildMs: number, overhead: boolean) {
  return {
    independent_runs: 3,
    total_samples: 900,
    cold_build_ms: buildMs,
    rebuild_mean_ms: buildMs * 0.9,
    latency: { minMs: meanMs * 0.5, maxMs: meanMs * 3, meanMs, medianMs: meanMs * 0.9, p50Ms: meanMs * 0.9, p95Ms: meanMs * 2, p99Ms: meanMs * 2.5, stddevMs: meanMs * 0.4 },
    qps: Math.round(1000 / meanMs),
    cpu_ms_per_query: cpuMs,
    memory: {
      initial_rss_bytes: 60 * 1024 ** 2,
      corpus_delta_rss_bytes: 2 * 1024 ** 2,
      index_delta_rss_bytes: 10 * 1024 ** 2,
      steady_state_rss_bytes: peakMb * 1024 ** 2,
      search_peak_rss_bytes: peakMb * 1024 ** 2,
      rebuild_peak_rss_bytes: (peakMb + 200) * 1024 ** 2,
      os_peak_working_set_bytes: (peakMb + 300) * 1024 ** 2,
    },
    runtime: { event_loop_delay_p95_ms: 15, timer_drift_p95_ms: 8, elu: 0.8 },
    napi_overhead: overhead
      ? {
          samples_per_tier: 90,
          tier_a_full_adapter_mean_ms: 0.0884,
          tier_b_direct_napi_mean_ms: 0.0628,
          tier_c_internal_rust_mean_ms: 0.0295,
          ts_eligibility_and_citation_overhead_ms: 0.0256,
          napi_boundary_marshaling_overhead_ms: 0.0333,
        }
      : null,
    engine_info: {
      requestedEngine: 'rust' as const,
      activeEngine: 'rust' as const,
      nativeInitMs: 15.62,
      nativeBinaryPath: 'rag-engine.win32-x64-msvc.node',
      nativeBinarySizeBytes: 559616,
    },
  };
}

const mockPayload: PerformanceLabPayload = {
  schema_version: '3.0.0',
  supported_groups: ['A', 'B', 'C', 'D'],
  selected_run_id: 'group-a-vs-b-2026-12-15T18-31-18-541Z-11b62c4',
  available_runs: [
    {
      run_id: 'group-a-vs-b-2026-12-15T18-31-18-541Z-11b62c4',
      timestamp: '2026-12-15T18:31:18.541Z',
      experiment: 'Group A vs Group B',
      commit_sha: '11b62c4',
    },
  ],
  active_comparison: {
    run_id: 'group-a-vs-b-2026-12-15T18-31-18-541Z-11b62c4',
    environment: {
      run_id: 'group-a-vs-b-2026-12-15T18-31-18-541Z-11b62c4',
      timestamp: '2026-12-15T18:31:18.541Z',
      git: { sha: '11b62c4', fullSha: '11b62c4677', branch: 'farras', dirty: false },
      hardware: { cpu_model: '13th Gen Intel Core i7-13650HX', logical_cpus: 20, total_ram_bytes: 25 * 1024 ** 3 },
      os: { platform: 'win32', release: '10.0', arch: 'x64' },
      node_version: 'v24.12.0',
      build_mode: 'release (backend/dist + release .node)',
      native_binary_size_bytes: 559616,
      native_init_ms: 15.6213,
      query_fixture_hash_sha256: 'abc1234567890def',
      historical_references: { rev1: 'rev1-run', rev2: 'rev2-run' },
    },
    corpus: {
      actual: { searchable_chunks: 33, total_tokens: 1000, unique_vocabulary: 500, corpus_sha256: 'def9876543210abc' },
      synthetic: [],
    },
    correctness: {
      scenarios: [
        { scenario: 'actual', parity_ok: true, queries_compared: 30 },
        { scenario: 'synthetic_100000', parity_ok: true, queries_compared: 30 },
      ],
    },
    comparisons: [
      {
        scenario: 'actual',
        chunks: 33,
        samples_per_engine: 1800,
        parity_ok: true,
        historical_reference: { rev1_mean_ms: 0.06, rev2_mean_ms: 0.061 },
        typescript_retest: makeMetrics(0.0829, 68.97, 0.1822, 21.64, false),
        rust_group_b: makeMetrics(0.0833, 68.2, 0.0861, 22.52, true),
        delta: {
          latency_speedup_x: 1.0,
          latency_reduction_pct: -0.48,
          throughput_improvement_pct: -0.01,
          index_build_improvement_pct: -4.09,
          search_peak_rss_reduction_pct: 1.12,
          cpu_reduction_pct: 52.74,
        },
      },
      {
        scenario: 'synthetic_5000',
        chunks: 5000,
        samples_per_engine: 540,
        parity_ok: true,
        historical_reference: { rev1_mean_ms: 2.5634, rev2_mean_ms: 12.7835 },
        typescript_retest: makeMetrics(5.5868, 269.03, 5.2963, 728.15, false),
        rust_group_b: makeMetrics(3.7582, 189.55, 3.587, 724.36, false),
        delta: {
          latency_speedup_x: 1.49,
          latency_reduction_pct: 32.73,
          throughput_improvement_pct: 48.63,
          index_build_improvement_pct: 0.52,
          search_peak_rss_reduction_pct: 29.54,
          cpu_reduction_pct: 32.27,
        },
      },
      {
        scenario: 'synthetic_100000',
        chunks: 100000,
        samples_per_engine: 120,
        parity_ok: true,
        historical_reference: { rev1_mean_ms: 48.0, rev2_mean_ms: 206.04 },
        typescript_retest: makeMetrics(54.6006, 1465.0, 55.475, 7636.16, false),
        rust_group_b: makeMetrics(56.3096, 2120.71, 56.1167, 7579.88, false),
        delta: {
          latency_speedup_x: 0.97,
          latency_reduction_pct: -3.13,
          throughput_improvement_pct: -3.06,
          index_build_improvement_pct: 0.74,
          search_peak_rss_reduction_pct: -44.76,
          cpu_reduction_pct: -1.16,
        },
      },
    ],
  },
  historical_baselines: {
    rev1: { run_id: '2026-12-15T15-10-20-733Z-7fba5f5', scenarios: [] },
    rev2: { run_id: 'rev2-2026-12-15T15-29-03-920Z-c79aad5', scenarios: [], instrumentation_overhead: { overhead_pct: -6.55 }, known_limitations: [] },
  },
  investigation: {
    generated_at: '2026-12-15T15:46:54.611Z',
    historical_raw_csv_comparison: {},
    controlled_experiments: [],
    conclusion: ['Perlambatan Rev2 tidak berhasil direproduksi pada pengujian terkontrol.'],
  },
};

describe('PerformanceLab', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(api, 'performanceLab').mockResolvedValue(mockPayload);
  });

  it('renders all 13 sections, displays negative 100k Rust metrics honestly, and supports unit/scale toggles', async () => {
    render(<PerformanceLab />);

    await waitFor(() => {
      expect(screen.getByText('1. Benchmark Overview')).toBeTruthy();
    });

    expect(screen.getByText('2. Engine Comparison (Speedup vs 1.0x Baseline)')).toBeTruthy();
    expect(screen.getByText('8. NAPI Overhead Analysis (Tier A / B / C)')).toBeTruthy();
    expect(screen.getByText('13. Benchmark Limitations')).toBeTruthy();

    // Negative 100k Rust values must remain visible (+44.76% usage change & -44.76% reduction)
    expect(screen.getAllByText(/0\.97x \(-3\.13%\)/).length).toBeGreaterThan(0);
    expect(screen.getAllByText('+44.76%').length).toBeGreaterThan(0);
    expect(screen.getAllByText('-44.76%').length).toBeGreaterThan(0);
    expect(screen.getAllByText('0.0829 ms').length).toBeGreaterThan(0);
    expect(screen.getAllByText('0.0833 ms').length).toBeGreaterThan(0);

    // Switch time unit to microseconds and verify conversion
    fireEvent.click(screen.getByRole('button', { name: 'µs' }));
    expect(screen.getAllByText(/83\.3 µs/).length).toBeGreaterThan(0);

    // Switch scale from Logarithmic to Linear
    fireEvent.click(screen.getByRole('button', { name: /Skala: Logaritmik/i }));
    expect(screen.getByRole('button', { name: /Skala: Linear/i })).toBeTruthy();
  });
});
