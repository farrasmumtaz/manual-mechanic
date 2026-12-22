import { useEffect, useMemo, useState } from 'react';
import { api, type PerformanceComparisonRow, type PerformanceLabPayload } from '../api';
import {
  GroupedBarChart,
  NapiOverheadChart,
  REV1_COLOR,
  REV2_COLOR,
  RUST_COLOR,
  ScalabilityLineChart,
  SpeedupBarChart,
  TS_COLOR,
} from './PerformanceCharts';
import { locale } from '../i18n/translate';

type TimeUnit = 'ms' | 'us';
type MemUnit = 'MB' | 'GB';
type CorpusFilter = 'all' | 'actual' | 'synthetic';

function shortScenarioLabel(scenario: string, chunks: number): string {
  if (scenario === 'actual') return `Actual (${chunks})`;
  if (chunks >= 1000) return `${chunks / 1000}k`;
  return String(chunks);
}

export default function PerformanceLab() {
  const [data, setData] = useState<PerformanceLabPayload | null>(null);
  const [selectedRun, setSelectedRun] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);

  const [timeUnit, setTimeUnit] = useState<TimeUnit>('ms');
  const [memUnit, setMemUnit] = useState<MemUnit>('MB');
  const [logScale, setLogScale] = useState<boolean>(true);
  const [showHistorical, setShowHistorical] = useState<boolean>(true);
  const [corpusFilter, setCorpusFilter] = useState<CorpusFilter>('all');
  const [selectedScenario, setSelectedScenario] = useState<string>('synthetic_5000');

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    api
      .performanceLab(selectedRun || undefined, controller.signal)
      .then((res) => {
        setData(res);
        if (!selectedRun && res.selected_run_id) setSelectedRun(res.selected_run_id);
      })
      .catch((err: any) => {
        if (err?.name !== 'AbortError') setError(String(err?.message || 'Gagal memuat data Performance Lab'));
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [selectedRun]);

  const active = data?.active_comparison ?? null;
  const allRows = useMemo(
    () => (active?.comparisons ?? []).filter((r) => !r.skipped),
    [active],
  );
  const filteredRows = useMemo(() => {
    if (corpusFilter === 'actual') return allRows.filter((r) => r.scenario === 'actual');
    if (corpusFilter === 'synthetic') return allRows.filter((r) => r.scenario !== 'actual');
    return allRows;
  }, [allRows, corpusFilter]);

  const latencyRow: PerformanceComparisonRow | undefined =
    allRows.find((r) => r.scenario === selectedScenario) ?? allRows[0];

  const convertTime = (ms: number) => (timeUnit === 'us' ? ms * 1000 : ms);
  const fmtTime = (ms: number) =>
    timeUnit === 'us'
      ? `${(ms * 1000).toFixed(1)} µs`
      : `${ms.toFixed(ms < 1 ? 4 : ms < 10 ? 3 : 2)} ms`;
  const memChangePct = (r: PerformanceComparisonRow) => {
    if (typeof r.delta.memory_usage_change_pct === 'number') return r.delta.memory_usage_change_pct;
    const ts = r.typescript_retest.memory.search_peak_rss_bytes;
    const ru = r.rust_group_b.memory.search_peak_rss_bytes;
    return ts > 0 ? Math.round(((ru - ts) / ts) * 10000) / 100 : 0;
  };
  const memReductionPct = (r: PerformanceComparisonRow) =>
    r.delta.memory_reduction_pct ?? r.delta.search_peak_rss_reduction_pct;
  const fmtSignedPct = (v: number) => `${v > 0 ? '+' : ''}${v.toFixed(2)}%`;
  const convertMem = (bytes: number) =>
    memUnit === 'GB' ? bytes / (1024 ** 3) : bytes / (1024 ** 2);
  const fmtMem = (bytes: number) =>
    memUnit === 'GB' ? `${(bytes / (1024 ** 3)).toFixed(3)} GB` : `${(bytes / (1024 ** 2)).toFixed(2)} MB`;

  if (loading && !data) {
    return (
      <div className="page perf-lab">
        <div className="card perf-card"><p className="sub">Memuat artefak benchmark Performance Lab...</p></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="page perf-lab">
        <div className="card perf-card"><p className="notice bad">{error}</p></div>
      </div>
    );
  }

  if (!data || !active) {
    return (
      <div className="page perf-lab">
        <div className="card perf-card"><p className="notice warn">Belum ada artefak benchmark comparative yang tersedia.</p></div>
      </div>
    );
  }

  const actualRow = allRows.find((r) => r.scenario === 'actual');
  const bestSpeedupRow = allRows.reduce<PerformanceComparisonRow | null>(
    (best, r) => (!best || r.delta.latency_speedup_x > best.delta.latency_speedup_x ? r : best),
    null,
  );
  const row100k = allRows.find((r) => r.scenario === 'synthetic_100000');
  const row50k = allRows.find((r) => r.scenario === 'synthetic_50000');

  const xLabels = filteredRows.map((r) => shortScenarioLabel(r.scenario, r.chunks));
  const scalabilitySeries = [
    {
      id: 'ts',
      label: 'TypeScript Retest (Group A)',
      color: TS_COLOR,
      values: filteredRows.map((r) => convertTime(r.typescript_retest.latency.meanMs)),
    },
    {
      id: 'rust',
      label: 'Rust + NAPI-RS (Group B)',
      color: RUST_COLOR,
      values: filteredRows.map((r) => convertTime(r.rust_group_b.latency.meanMs)),
    },
    ...(showHistorical
      ? [
          {
            id: 'rev1',
            label: 'TS Historical Rev1',
            color: REV1_COLOR,
            dashed: true,
            values: filteredRows.map((r) =>
              r.historical_reference.rev1_mean_ms !== null
                ? convertTime(r.historical_reference.rev1_mean_ms)
                : null,
            ),
          },
          {
            id: 'rev2',
            label: 'TS Historical Rev2',
            color: REV2_COLOR,
            dashed: true,
            values: filteredRows.map((r) =>
              r.historical_reference.rev2_mean_ms !== null
                ? convertTime(r.historical_reference.rev2_mean_ms)
                : null,
            ),
          },
        ]
      : []),
  ];

  const overheadRows = allRows
    .filter((r) => r.rust_group_b.napi_overhead)
    .map((r) => {
      const o = r.rust_group_b.napi_overhead!;
      return {
        label: shortScenarioLabel(r.scenario, r.chunks),
        internalRustMs: o.tier_c_internal_rust_mean_ms,
        napiBoundaryMs: o.napi_boundary_marshaling_overhead_ms,
        tsWrapperMs: o.ts_eligibility_and_citation_overhead_ms,
        totalAdapterMs: o.tier_a_full_adapter_mean_ms,
      };
    });

  return (
    <div className="page perf-lab">
      {/* Header & Controls */}
      <section className="card perf-header">
        <div className="perf-header-top">
          <div>
            <div className="row wrap" style={{ gap: 8, alignItems: 'center' }}>
              <h1 className="perf-title">Performance Lab</h1>
              <span className="pill">Internal Developer Telemetry · Read-Only</span>
              <span className="pill ok">Production Default: TypeScript</span>
            </div>
            <p className="sub">
              Perbandingan objektif subsistem RAG: <strong>Group A (TypeScript Retest)</strong> vs{' '}
              <strong>Group B (Rust + NAPI-RS Algoritma Setara)</strong> dari artefak benchmark aktual.
            </p>
          </div>
          <div className="perf-controls">
            <label className="ctl">
              <span>Benchmark Run</span>
              <select
                className="sel"
                aria-label="Benchmark Run"
                value={selectedRun}
                onChange={(e) => setSelectedRun(e.target.value)}
              >
                {data.available_runs.map((r) => (
                  <option key={r.run_id} value={r.run_id}>
                    {r.run_id}
                  </option>
                ))}
              </select>
            </label>
            <label className="ctl">
              <span>Corpus</span>
              <select
                className="sel"
                aria-label="Filter Corpus"
                value={corpusFilter}
                onChange={(e) => setCorpusFilter(e.target.value as CorpusFilter)}
              >
                <option value="all">Semua (Actual + Synthetic)</option>
                <option value="actual">Actual Manuals Only (33)</option>
                <option value="synthetic">Synthetic Corpus Only (100–100k)</option>
              </select>
            </label>
            <div className="perf-toggle-group" role="group" aria-label="Satuan waktu dan memori">
              <button
                type="button"
                className={`btn sm ${timeUnit === 'ms' ? 'primary' : ''}`}
                onClick={() => setTimeUnit('ms')}
              >
                ms
              </button>
              <button
                type="button"
                className={`btn sm ${timeUnit === 'us' ? 'primary' : ''}`}
                onClick={() => setTimeUnit('us')}
              >
                µs
              </button>
              <button
                type="button"
                className={`btn sm ${memUnit === 'MB' ? 'primary' : ''}`}
                onClick={() => setMemUnit('MB')}
              >
                MB
              </button>
              <button
                type="button"
                className={`btn sm ${memUnit === 'GB' ? 'primary' : ''}`}
                onClick={() => setMemUnit('GB')}
              >
                GB
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 1. Benchmark Overview */}
      <section aria-labelledby="sec-overview" className="perf-section">
        <h2 id="sec-overview" className="perf-sec-title">1. Benchmark Overview</h2>
        <div className="perf-kpi-grid">
          <div className="card perf-kpi">
            <div className="perf-kpi-head">
              <span className="sub">Actual Corpus (33 chunks)</span>
              <span className="pill">Actual + Fixture</span>
            </div>
            <div className="perf-kpi-val mono">
              {actualRow ? `${actualRow.delta.latency_speedup_x.toFixed(2)}x` : '-'}
            </div>
            <p className="sub">
              TS {actualRow ? fmtTime(actualRow.typescript_retest.latency.meanMs) : '-'} vs Rust{' '}
              {actualRow ? fmtTime(actualRow.rust_group_b.latency.meanMs) : '-'} (
              {actualRow ? `${actualRow.delta.latency_reduction_pct}%` : '-'}) — imbang karena NAPI boundary.
            </p>
          </div>
          <div className="card perf-kpi">
            <div className="perf-kpi-head">
              <span className="sub">Puncak Keunggulan Rust Group B</span>
              <span className="pill">Synthetic</span>
            </div>
            <div className="perf-kpi-val mono">
              {bestSpeedupRow ? `${bestSpeedupRow.delta.latency_speedup_x.toFixed(2)}x` : '-'}
            </div>
            <p className="sub">
              Pada {bestSpeedupRow?.scenario ?? '-'}: reduksi latency{' '}
              {bestSpeedupRow?.delta.latency_reduction_pct ?? 0}% &amp; QPS +
              {bestSpeedupRow?.delta.throughput_improvement_pct ?? 0}%.
            </p>
          </div>
          <div className="card perf-kpi perf-kpi-warn">
            <div className="perf-kpi-head">
              <span className="sub">Hasil Negatif Skala Besar (100k)</span>
              <span className="pill bad">Regresi Group B</span>
            </div>
            <div className="perf-kpi-val mono">
              {row100k ? `${row100k.delta.latency_speedup_x.toFixed(2)}x` : '-'}
            </div>
            <p className="sub">
              Rust lebih lambat {row100k ? `${row100k.delta.latency_reduction_pct}%` : '-'} · Memory usage change{' '}
              <strong>{row100k ? fmtSignedPct(memChangePct(row100k)) : '-'}</strong> (reduction{' '}
              {row100k ? `${memReductionPct(row100k).toFixed(2)}%` : '-'}):{' '}
              {row100k ? fmtMem(row100k.rust_group_b.memory.search_peak_rss_bytes) : '-'} vs TS{' '}
              {row100k ? fmtMem(row100k.typescript_retest.memory.search_peak_rss_bytes) : '-'}.
            </p>
          </div>
          <div className="card perf-kpi">
            <div className="perf-kpi-head">
              <span className="sub">Correctness Parity</span>
              <span className="pill ok">7/7 Skenario PASS</span>
            </div>
            <div className="perf-kpi-val mono">0 mismatch</div>
            <p className="sub">
              30 golden queries (67 hits), 0 ranking/threshold/eligibility mismatch, max diff 5.55e-17.
            </p>
          </div>
        </div>
      </section>

      {/* 2. Engine Comparison */}
      <section aria-labelledby="sec-engine" className="card perf-section">
        <h2 id="sec-engine" className="perf-sec-title">2. Engine Comparison (Speedup vs 1.0x Baseline)</h2>
        <SpeedupBarChart
          items={filteredRows.map((r) => ({
            label: shortScenarioLabel(r.scenario, r.chunks),
            speedup: r.delta.latency_speedup_x,
            deltaPct: r.delta.latency_reduction_pct,
          }))}
        />
        <p className="sub" style={{ marginTop: 8 }}>
          <strong>Penjelasan:</strong> Speedup &gt; 1.0x berarti Rust Group B lebih cepat. Pada 50.000 chunks (
          {row50k ? `${row50k.delta.latency_speedup_x}x / ${row50k.delta.latency_reduction_pct}%` : '-'}) dan
          100.000 chunks (
          {row100k ? `${row100k.delta.latency_speedup_x}x / ${row100k.delta.latency_reduction_pct}%` : '-'}), Rust
          Group B lebih lambat dari TypeScript V8 karena linear scan + SipHash `HashMap&lt;String&gt;` + overhead
          marshaling ID string melintasi NAPI.
        </p>
      </section>

      {/* 3. Search Latency Analysis */}
      <section aria-labelledby="sec-latency" className="card perf-section">
        <div className="perf-sec-head">
          <h2 id="sec-latency" className="perf-sec-title">3. Search Latency Analysis</h2>
          <label className="ctl">
            <span>Skenario</span>
            <select
              className="sel"
              aria-label="Pilih skenario latency"
              value={latencyRow?.scenario ?? ''}
              onChange={(e) => setSelectedScenario(e.target.value)}
            >
              {allRows.map((r) => (
                <option key={r.scenario} value={r.scenario}>
                  {r.scenario} ({r.chunks} chunks · {r.samples_per_engine} samples)
                </option>
              ))}
            </select>
          </label>
        </div>
        {latencyRow && (
          <GroupedBarChart
            title={`Distribusi Latency ${latencyRow.scenario} (${timeUnit})`}
            unit={timeUnit}
            groups={[
              {
                label: 'Mean',
                ts: convertTime(latencyRow.typescript_retest.latency.meanMs),
                rust: convertTime(latencyRow.rust_group_b.latency.meanMs),
              },
              {
                label: 'p50',
                ts: convertTime(latencyRow.typescript_retest.latency.p50Ms),
                rust: convertTime(latencyRow.rust_group_b.latency.p50Ms),
              },
              {
                label: 'p95',
                ts: convertTime(latencyRow.typescript_retest.latency.p95Ms),
                rust: convertTime(latencyRow.rust_group_b.latency.p95Ms),
              },
              {
                label: 'p99',
                ts: convertTime(latencyRow.typescript_retest.latency.p99Ms),
                rust: convertTime(latencyRow.rust_group_b.latency.p99Ms),
              },
            ]}
          />
        )}
        <p className="sub">
          <strong>Definisi metrik:</strong> <code>p50</code> (median), <code>p95</code> (95% query lebih cepat dari nilai
          ini), <code>p99</code> (tail latency; pada 50k/100k sampel hanya 180/120 sehingga sensitif terhadap variasi
          OS).
        </p>
      </section>

      {/* 4. Corpus Scalability */}
      <section aria-labelledby="sec-scale" className="card perf-section">
        <div className="perf-sec-head">
          <h2 id="sec-scale" className="perf-sec-title">4. Corpus Scalability</h2>
          <div className="row wrap" style={{ gap: 8 }}>
            <button
              type="button"
              className={`btn sm ${logScale ? 'primary' : ''}`}
              onClick={() => setLogScale((v) => !v)}
            >
              Skala: {logScale ? 'Logaritmik' : 'Linear'}
            </button>
            <button
              type="button"
              className={`btn sm ${showHistorical ? 'primary' : ''}`}
              onClick={() => setShowHistorical((v) => !v)}
            >
              {showHistorical ? 'Sembunyikan Rev1/Rev2' : 'Tampilkan Rev1/Rev2'}
            </button>
          </div>
        </div>
        <ScalabilityLineChart
          title={`Mean Search Latency vs Ukuran Corpus (${timeUnit})`}
          xLabels={xLabels}
          series={scalabilitySeries}
          unit={timeUnit}
          logScale={logScale}
        />
      </section>

      {/* 5. CPU Utilization & 6. Memory Analysis */}
      <div className="perf-two-col">
        <section aria-labelledby="sec-cpu" className="card perf-section">
          <h2 id="sec-cpu" className="perf-sec-title">5. CPU Utilization (CPU ms/query)</h2>
          <GroupedBarChart
            title="Rata-rata CPU Time per Query (ms)"
            unit="ms"
            groups={filteredRows.map((r) => ({
              label: shortScenarioLabel(r.scenario, r.chunks),
              ts: r.typescript_retest.cpu_ms_per_query,
              rust: r.rust_group_b.cpu_ms_per_query,
            }))}
          />
          <p className="sub">
            Pada skala kecil–menengah (100–5k), Rust memangkas CPU time 25%–52%. Pada 100k chunks, CPU/query nyaris
            identik ({row100k ? `${row100k.delta.cpu_reduction_pct}%` : '-'}).
          </p>
        </section>

        <section aria-labelledby="sec-memory" className="card perf-section">
          <h2 id="sec-memory" className="perf-sec-title">6. Memory Analysis (Process RSS)</h2>
          <GroupedBarChart
            title={`Search Peak RSS per Skenario (${memUnit})`}
            unit={memUnit}
            groups={filteredRows.map((r) => ({
              label: shortScenarioLabel(r.scenario, r.chunks),
              ts: convertMem(r.typescript_retest.memory.search_peak_rss_bytes),
              rust: convertMem(r.rust_group_b.memory.search_peak_rss_bytes),
            }))}
          />
          <p className="sub">
            Di 50k &amp; 100k, Rust Group B memakai RSS lebih tinggi (usage change{' '}
            <code>{row50k ? fmtSignedPct(memChangePct(row50k)) : '-'}</code> &amp;{' '}
            <code>{row100k ? fmtSignedPct(memChangePct(row100k)) : '-'}</code>; memory reduction{' '}
            <code>{row50k ? `${memReductionPct(row50k).toFixed(2)}%` : '-'}</code> &amp;{' '}
            <code>{row100k ? `${memReductionPct(row100k).toFixed(2)}%` : '-'}</code>) karena duplikasi string di{' '}
            <code>IndexedChunk</code> (<code>tf</code> + <code>term_order</code>) sementara TS masih memegang{' '}
            <code>CorpusSnapshot</code>.
          </p>
        </section>
      </div>

      {/* 7. Index Build and Rebuild & 8. NAPI Overhead Analysis */}
      <div className="perf-two-col">
        <section aria-labelledby="sec-build" className="card perf-section">
          <h2 id="sec-build" className="perf-sec-title">7. Index Build and Rebuild</h2>
          <GroupedBarChart
            title={`Cold Index Build Time (${timeUnit})`}
            unit={timeUnit}
            groups={filteredRows.map((r) => ({
              label: shortScenarioLabel(r.scenario, r.chunks),
              ts: convertTime(r.typescript_retest.cold_build_ms),
              rust: convertTime(r.rust_group_b.cold_build_ms),
            }))}
          />
          <p className="sub">
            Rebuild Peak RSS 100k: Rust{' '}
            {row100k ? fmtMem(row100k.rust_group_b.memory.rebuild_peak_rss_bytes) : '-'} vs TS{' '}
            {row100k ? fmtMem(row100k.typescript_retest.memory.rebuild_peak_rss_bytes) : '-'} (Rust melepaskan
            snapshot lama secara deterministik tanpa menunggu GC V8).
          </p>
        </section>

        <section aria-labelledby="sec-napi" className="card perf-section">
          <h2 id="sec-napi" className="perf-sec-title">8. NAPI Overhead Analysis (Tier A / B / C)</h2>
          <NapiOverheadChart rows={overheadRows} formatTime={fmtTime} />
          <p className="sub" style={{ marginTop: 8 }}>
            Pada corpus aktual (33 chunks), komputasi internal Rust (Tier C) hanya <code>0.030 ms</code>, sedangkan
            NAPI boundary marshaling + TS eligibility/citation menyumbang ~66% total latency adapter (Tier A).
          </p>
        </section>
      </div>

      {/* 9. Event Loop Performance & 10. Correctness Parity */}
      <div className="perf-two-col">
        <section aria-labelledby="sec-el" className="card perf-section">
          <h2 id="sec-el" className="perf-sec-title">9. Event Loop Performance</h2>
          <div className="perf-table-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Skenario</th>
                  <th>TS EL Delay p95</th>
                  <th>Rust EL Delay p95</th>
                  <th>TS Timer Drift p95</th>
                  <th>Rust Timer Drift p95</th>
                </tr>
              </thead>
              <tbody>
                {filteredRows.map((r) => (
                  <tr key={r.scenario}>
                    <td className="mono">{r.scenario}</td>
                    <td className="mono">{fmtTime(r.typescript_retest.runtime.event_loop_delay_p95_ms)}</td>
                    <td className="mono">{fmtTime(r.rust_group_b.runtime.event_loop_delay_p95_ms)}</td>
                    <td className="mono">{fmtTime(r.typescript_retest.runtime.timer_drift_p95_ms)}</td>
                    <td className="mono">{fmtTime(r.rust_group_b.runtime.timer_drift_p95_ms)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section aria-labelledby="sec-parity" className="card perf-section">
          <h2 id="sec-parity" className="perf-sec-title">10. Correctness Parity</h2>
          <div className="perf-table-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Skenario</th>
                  <th>Queries</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {(active.correctness?.scenarios ?? []).map((c) => (
                  <tr key={c.scenario}>
                    <td className="mono">{c.scenario}</td>
                    <td className="mono">{c.queries_compared}</td>
                    <td>
                      <span className={`pill ${c.parity_ok ? 'ok' : 'bad'}`}>
                        {c.parity_ok ? 'PASS' : 'FAIL'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="sub" style={{ marginTop: 8 }}>
            Seluruh pengujian paritas (tokenizer 79/79, TF-IDF 1.562 vocab, retrieval 67 hits, dual-engine `RagService`)
            menunjukkan 0 perbedaan ranking, threshold, maupun eligibility.
          </p>
        </section>
      </div>

      {/* Detailed Comparison Table */}
      <section aria-labelledby="sec-table" className="card perf-section">
        <h2 id="sec-table" className="perf-sec-title">Tabel Perbandingan Lengkap (Group A vs Group B)</h2>
        <div className="perf-table-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>Skenario</th>
                <th>Tipe</th>
                <th>Chunks</th>
                <th>TS Mean</th>
                <th>Rust Mean</th>
                <th>Speedup</th>
                <th>TS QPS</th>
                <th>Rust QPS</th>
                <th>TS Peak RSS</th>
                <th>Rust Peak RSS</th>
                <th>RSS Usage Δ%</th>
                <th>RSS Reduction%</th>
              </tr>
            </thead>
            <tbody>
              {filteredRows.map((r) => (
                <tr key={r.scenario}>
                  <td className="mono">{r.scenario}</td>
                  <td>
                    <span className="pill">{r.scenario === 'actual' ? 'Actual' : 'Synthetic'}</span>
                  </td>
                  <td className="mono">{r.chunks.toLocaleString(locale())}</td>
                  <td className="mono">{fmtTime(r.typescript_retest.latency.meanMs)}</td>
                  <td className="mono">{fmtTime(r.rust_group_b.latency.meanMs)}</td>
                  <td className={`mono ${r.delta.latency_speedup_x < 1 ? 'perf-neg' : ''}`}>
                    {r.delta.latency_speedup_x.toFixed(2)}x ({r.delta.latency_reduction_pct}%)
                  </td>
                  <td className="mono">{r.typescript_retest.qps.toLocaleString(locale())}</td>
                  <td className="mono">{r.rust_group_b.qps.toLocaleString(locale())}</td>
                  <td className="mono">{fmtMem(r.typescript_retest.memory.search_peak_rss_bytes)}</td>
                  <td className="mono">{fmtMem(r.rust_group_b.memory.search_peak_rss_bytes)}</td>
                  <td className={`mono ${memChangePct(r) > 0 ? 'perf-neg' : ''}`}>
                    {fmtSignedPct(memChangePct(r))}
                  </td>
                  <td className={`mono ${memReductionPct(r) < 0 ? 'perf-neg' : ''}`}>
                    {memReductionPct(r).toFixed(2)}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 11. Benchmark History */}
      <section aria-labelledby="sec-history" className="card perf-section">
        <h2 id="sec-history" className="perf-sec-title">11. Benchmark History &amp; Investigasi</h2>
        <div className="perf-history-grid">
          <div className="perf-history-item">
            <strong>Group A Baseline Rev1</strong>
            <div className="mono sub">{data.historical_baselines.rev1?.run_id ?? '-'}</div>
            <p className="sub">Referensi awal TypeScript original sebelum revisi metodologi.</p>
          </div>
          <div className="perf-history-item">
            <strong>Group A Baseline Rev2</strong>
            <div className="mono sub">{data.historical_baselines.rev2?.run_id ?? '-'}</div>
            <p className="sub">
              Penambahan sampel, async EL probe, pemisahan fase memori, &amp; overhead A/B ({' '}
              {data.historical_baselines.rev2?.instrumentation_overhead?.overhead_pct ?? '-'}%).
            </p>
          </div>
          <div className="perf-history-item">
            <strong>Group A vs B Comparative</strong>
            <div className="mono sub">{active.run_id}</div>
            <p className="sub">Proses independen bergantian (`TS ↔ Rust`) dengan `--expose-gc`.</p>
          </div>
          <div className="perf-history-item">
            <strong>Group C &amp; D (Schema Ready)</strong>
            <div className="mono sub">Belum dijalankan</div>
            <p className="sub">
              Schema mendukung <code>{data.supported_groups.join(', ')}</code> untuk optimasi inverted index / compact
              vectors di tahap berikutnya.
            </p>
          </div>
        </div>
        {data.investigation && (
          <div className="callout" style={{ marginTop: 12 }}>
            <strong>Kesimpulan Investigasi Rev1 vs Rev2:</strong>
            <ul>
              {data.investigation.conclusion.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* 12. Environment & Reproducibility + 13. Limitations */}
      <div className="perf-two-col">
        <section aria-labelledby="sec-env" className="card perf-section">
          <h2 id="sec-env" className="perf-sec-title">12. Environment and Reproducibility</h2>
          <dl className="perf-dl">
            <dt>Commit SHA</dt>
            <dd className="mono">{active.environment?.git.sha ?? '-'}</dd>
            <dt>Hardware</dt>
            <dd>
              {active.environment?.hardware.cpu_model ?? '-'} ({active.environment?.hardware.logical_cpus ?? '-'} vCPU)
            </dd>
            <dt>Runtime &amp; OS</dt>
            <dd className="mono">
              Node {active.environment?.node_version ?? '-'} · {active.environment?.os.platform ?? '-'}{' '}
              {active.environment?.os.arch ?? '-'}
            </dd>
            <dt>Build Mode</dt>
            <dd className="mono">{active.environment?.build_mode ?? '-'}</dd>
            <dt>Native Binary Size</dt>
            <dd className="mono">
              {active.environment?.native_binary_size_bytes
                ? `${(active.environment.native_binary_size_bytes / 1024).toFixed(1)} KB`
                : '-'}
            </dd>
            <dt>Native Init Time</dt>
            <dd className="mono">{active.environment?.native_init_ms ?? '-'} ms</dd>
            <dt>Query Fixture Hash</dt>
            <dd className="mono">{active.environment?.query_fixture_hash_sha256.slice(0, 16) ?? '-'}…</dd>
            <dt>Actual Corpus Hash</dt>
            <dd className="mono">{active.corpus?.actual?.corpus_sha256.slice(0, 16) ?? '-'}…</dd>
          </dl>
        </section>

        <section aria-labelledby="sec-limits" className="card perf-section">
          <h2 id="sec-limits" className="perf-sec-title">13. Benchmark Limitations</h2>
          <ul className="perf-limits">
            <li>Pengujian hanya mengukur subsistem RAG terisolasi, bukan total latency HTTP, PostgreSQL, ML, atau LLM.</li>
            <li>Seluruh angka comparative dijalankan pada satu mesin Windows x64 (`i7-13650HX`); performa Linux/serverless dapat berbeda.</li>
            <li>Pada 50.000 &amp; 100.000 chunks, jumlah sampel per engine adalah 180 &amp; 120 sehingga `p99` sensitif terhadap variasi penjadwalan OS.</li>
            <li>Corpus aktual (33 chunks) memakai manual lokal + controlled history fixture, bukan data database production.</li>
            <li>Binary Vercel Preview belum diuji live; Rust tidak diaktifkan di production (`RAG_ENGINE=typescript`).</li>
          </ul>
        </section>
      </div>
    </div>
  );
}
