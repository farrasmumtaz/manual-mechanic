import { useState } from 'react';

// Neutral, distinct palette for TypeScript vs Rust (never implies Rust is inherently better)
export const TS_COLOR = '#2563eb';
export const RUST_COLOR = '#c2410c';
export const REV1_COLOR = '#64748b';
export const REV2_COLOR = '#94a3b8';

export interface LineSeries {
  id: string;
  label: string;
  color: string;
  dashed?: boolean;
  values: (number | null)[];
}

export function ScalabilityLineChart({
  title,
  xLabels,
  series,
  unit,
  logScale,
}: {
  title: string;
  xLabels: string[];
  series: LineSeries[];
  unit: string;
  logScale: boolean;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const w = 680;
  const h = 250;
  const pad = { top: 20, right: 20, bottom: 38, left: 58 };
  const plotW = w - pad.left - pad.right;
  const plotH = h - pad.top - pad.bottom;

  const allVals = series.flatMap((s) => s.values).filter((v): v is number => v !== null && Number.isFinite(v) && v > 0);
  const minPos = allVals.length ? Math.min(...allVals) : 0.01;
  const maxVal = allVals.length ? Math.max(...allVals) * 1.12 : 1;

  const mapY = (v: number) => {
    if (logScale) {
      const lo = Math.log10(Math.max(minPos * 0.8, 0.01));
      const hi = Math.log10(Math.max(maxVal, 0.02));
      const norm = hi === lo ? 0.5 : (Math.log10(Math.max(v, 0.01)) - lo) / (hi - lo);
      return pad.top + plotH * (1 - norm);
    }
    const norm = maxVal === 0 ? 0 : v / maxVal;
    return pad.top + plotH * (1 - norm);
  };

  const mapX = (i: number) =>
    xLabels.length <= 1 ? pad.left + plotW / 2 : pad.left + (i / (xLabels.length - 1)) * plotW;

  const ticks = logScale
    ? [0.05, 0.2, 1, 5, 20, 100].filter((t) => t >= minPos * 0.5 && t <= maxVal * 1.5)
    : [0, 0.25, 0.5, 0.75, 1].map((f) => f * maxVal);

  return (
    <div className="perf-chart-wrap">
      <div className="perf-chart-head">
        <strong>{title}</strong>
        <div className="perf-legend">
          {series.map((s) => (
            <span key={s.id} className="perf-legend-item">
              <span
                className="perf-swatch"
                style={{ background: s.dashed ? 'transparent' : s.color, borderTop: s.dashed ? `2px dashed ${s.color}` : undefined }}
              />
              {s.label}
            </span>
          ))}
        </div>
      </div>
      <svg viewBox={`0 0 ${w} ${h}`} className="perf-svg" role="img" aria-label={title}>
        {ticks.map((t, idx) => {
          const y = mapY(Math.max(t, 0.001));
          return (
            <g key={idx}>
              <line x1={pad.left} y1={y} x2={w - pad.right} y2={y} className="perf-grid-line" />
              <text x={pad.left - 8} y={y + 4} textAnchor="end" className="perf-axis-text">
                {t >= 10 ? t.toFixed(0) : t.toFixed(2)}
              </text>
            </g>
          );
        })}
        {xLabels.map((lbl, i) => (
          <text key={lbl} x={mapX(i)} y={h - 12} textAnchor="middle" className="perf-axis-text">
            {lbl}
          </text>
        ))}
        {series.map((s) => {
          const pts = s.values
            .map((v, i) => (v !== null && v > 0 ? `${mapX(i).toFixed(1)},${mapY(v).toFixed(1)}` : null))
            .filter(Boolean)
            .join(' ');
          return (
            <g key={s.id}>
              {pts && (
                <polyline
                  fill="none"
                  stroke={s.color}
                  strokeWidth={s.dashed ? 1.6 : 2.4}
                  strokeDasharray={s.dashed ? '5 4' : undefined}
                  points={pts}
                />
              )}
              {s.values.map((v, i) =>
                v !== null && v > 0 ? (
                  <circle
                    key={i}
                    cx={mapX(i)}
                    cy={mapY(v)}
                    r={hoverIdx === i ? 5 : 3.5}
                    fill={s.color}
                    tabIndex={0}
                    onMouseEnter={() => setHoverIdx(i)}
                    onMouseLeave={() => setHoverIdx(null)}
                    onFocus={() => setHoverIdx(i)}
                    onBlur={() => setHoverIdx(null)}
                  >
                    <title>{`${s.label} (${xLabels[i]}): ${v.toFixed(3)} ${unit}`}</title>
                  </circle>
                ) : null,
              )}
            </g>
          );
        })}
      </svg>
      {hoverIdx !== null && (
        <div className="perf-tooltip" role="status">
          <strong>{xLabels[hoverIdx]} chunks:</strong>{' '}
          {series
            .map((s) => (s.values[hoverIdx] !== null ? `${s.label} ${s.values[hoverIdx]!.toFixed(3)} ${unit}` : null))
            .filter(Boolean)
            .join(' · ')}
        </div>
      )}
    </div>
  );
}

export function SpeedupBarChart({
  items,
}: {
  items: Array<{ label: string; speedup: number; deltaPct: number }>;
}) {
  const w = 680;
  const h = 220;
  const pad = { top: 20, right: 20, bottom: 36, left: 48 };
  const plotW = w - pad.left - pad.right;
  const plotH = h - pad.top - pad.bottom;
  const maxVal = Math.max(1.6, ...items.map((i) => i.speedup));
  const yRef = pad.top + plotH * (1 - 1.0 / maxVal);
  const slotW = plotW / Math.max(1, items.length);

  return (
    <div className="perf-chart-wrap">
      <div className="perf-chart-head">
        <strong>Speedup Rust Group B vs TypeScript Retest (Garis Referensi 1.0x)</strong>
        <span className="sub">Nilai &lt; 1.0x berarti Rust lebih lambat daripada TypeScript</span>
      </div>
      <svg viewBox={`0 0 ${w} ${h}`} className="perf-svg" role="img" aria-label="Grafik speedup Rust vs TypeScript">
        {[0, 0.5, 1.0, 1.5].map((t) => {
          const y = pad.top + plotH * (1 - t / maxVal);
          return (
            <g key={t}>
              <line
                x1={pad.left}
                y1={y}
                x2={w - pad.right}
                y2={y}
                className={t === 1.0 ? 'perf-ref-line' : 'perf-grid-line'}
              />
              <text x={pad.left - 6} y={y + 4} textAnchor="end" className="perf-axis-text">
                {t.toFixed(1)}x
              </text>
            </g>
          );
        })}
        {items.map((item, idx) => {
          const barW = Math.min(44, slotW * 0.55);
          const x = pad.left + idx * slotW + (slotW - barW) / 2;
          const yVal = pad.top + plotH * (1 - item.speedup / maxVal);
          const isSlower = item.speedup < 1.0;
          const barY = Math.min(yVal, yRef);
          const barH = Math.max(3, Math.abs(yVal - yRef));
          return (
            <g key={item.label}>
              <rect
                x={x}
                y={barY}
                width={barW}
                height={barH}
                rx={3}
                fill={isSlower ? 'var(--bad-line)' : RUST_COLOR}
              >
                <title>{`${item.label}: ${item.speedup}x (${item.deltaPct >= 0 ? '+' : ''}${item.deltaPct}%)`}</title>
              </rect>
              <text x={x + barW / 2} y={Math.max(13, barY - 5)} textAnchor="middle" className="perf-bar-val">
                {item.speedup.toFixed(2)}x
              </text>
              <text x={x + barW / 2} y={h - 12} textAnchor="middle" className="perf-axis-text">
                {item.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function GroupedBarChart({
  title,
  unit,
  groups,
}: {
  title: string;
  unit: string;
  groups: Array<{ label: string; ts: number; rust: number }>;
}) {
  const w = 680;
  const h = 220;
  const pad = { top: 20, right: 20, bottom: 36, left: 56 };
  const plotW = w - pad.left - pad.right;
  const plotH = h - pad.top - pad.bottom;
  const maxVal = Math.max(0.01, ...groups.flatMap((g) => [g.ts, g.rust])) * 1.15;
  const slotW = plotW / Math.max(1, groups.length);

  return (
    <div className="perf-chart-wrap">
      <div className="perf-chart-head">
        <strong>{title}</strong>
        <div className="perf-legend">
          <span className="perf-legend-item"><span className="perf-swatch" style={{ background: TS_COLOR }} /> TypeScript (Group A)</span>
          <span className="perf-legend-item"><span className="perf-swatch" style={{ background: RUST_COLOR }} /> Rust (Group B)</span>
        </div>
      </div>
      <svg viewBox={`0 0 ${w} ${h}`} className="perf-svg" role="img" aria-label={title}>
        {[0, 0.25, 0.5, 0.75, 1].map((f) => {
          const val = f * maxVal;
          const y = pad.top + plotH * (1 - f);
          return (
            <g key={f}>
              <line x1={pad.left} y1={y} x2={w - pad.right} y2={y} className="perf-grid-line" />
              <text x={pad.left - 8} y={y + 4} textAnchor="end" className="perf-axis-text">
                {val >= 100 ? val.toFixed(0) : val >= 10 ? val.toFixed(1) : val.toFixed(2)}
              </text>
            </g>
          );
        })}
        {groups.map((g, idx) => {
          const barW = Math.min(24, slotW * 0.32);
          const cx = pad.left + idx * slotW + slotW / 2;
          const tsH = Math.max(1, (g.ts / maxVal) * plotH);
          const ruH = Math.max(1, (g.rust / maxVal) * plotH);
          return (
            <g key={g.label}>
              <rect x={cx - barW - 2} y={pad.top + plotH - tsH} width={barW} height={tsH} rx={2} fill={TS_COLOR}>
                <title>{`${g.label} TS: ${g.ts.toFixed(3)} ${unit}`}</title>
              </rect>
              <rect x={cx + 2} y={pad.top + plotH - ruH} width={barW} height={ruH} rx={2} fill={RUST_COLOR}>
                <title>{`${g.label} Rust: ${g.rust.toFixed(3)} ${unit}`}</title>
              </rect>
              <text x={cx} y={h - 12} textAnchor="middle" className="perf-axis-text">
                {g.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function NapiOverheadChart({
  rows,
  formatTime,
}: {
  rows: Array<{
    label: string;
    internalRustMs: number;
    napiBoundaryMs: number;
    tsWrapperMs: number;
    totalAdapterMs: number;
  }>;
  formatTime: (ms: number) => string;
}) {
  return (
    <div className="perf-overhead-list">
      {rows.map((r) => {
        const total = Math.max(r.totalAdapterMs, 0.0001);
        const pRust = (r.internalRustMs / total) * 100;
        const pNapi = (r.napiBoundaryMs / total) * 100;
        const pTs = Math.max(0, 100 - pRust - pNapi);
        return (
          <div key={r.label} className="perf-overhead-row">
            <div className="perf-overhead-meta">
              <strong>{r.label}</strong>
              <span className="mono">{formatTime(r.totalAdapterMs)}</span>
            </div>
            <div className="perf-stacked-bar" aria-label={`Breakdown ${r.label}`}>
              <span style={{ width: `${pRust}%`, background: RUST_COLOR }} title={`Internal Rust: ${formatTime(r.internalRustMs)}`} />
              <span style={{ width: `${pNapi}%`, background: '#d97706' }} title={`NAPI Boundary: ${formatTime(r.napiBoundaryMs)}`} />
              <span style={{ width: `${pTs}%`, background: TS_COLOR }} title={`TS Eligibility + Citation: ${formatTime(r.tsWrapperMs)}`} />
            </div>
            <div className="perf-overhead-parts sub">
              <span>Rust Internal: {formatTime(r.internalRustMs)} ({pRust.toFixed(1)}%)</span>
              <span>NAPI Boundary: {formatTime(r.napiBoundaryMs)} ({pNapi.toFixed(1)}%)</span>
              <span>TS Eligibility+Citation: {formatTime(r.tsWrapperMs)} ({pTs.toFixed(1)}%)</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
