import { useId, useMemo, useState } from 'react';
import type { ReadingsResp } from '../types';

const W = 300;

function colorFor(delta: number) {
  const a = Math.abs(delta);
  if (a >= 20) return { tone: 'bad' as const, line: 'var(--bad-line)', bg: 'var(--bad-bg)', fg: 'var(--bad)' };
  if (a >= 8) return { tone: 'warn' as const, line: 'var(--warn-line)', bg: 'var(--warn-bg)', fg: 'var(--warn)' };
  return { tone: 'ok' as const, line: 'var(--accent-ink)', bg: 'var(--accent-soft)', fg: 'var(--accent-ink)' };
}

function formatNumber(value: number) {
  const digits = Math.abs(value) >= 100 ? 0 : Math.abs(value) >= 10 ? 1 : 2;
  return value.toFixed(digits);
}

function SensorCard({
  meta,
  values,
  nominal,
  featured = false,
}: {
  meta: { key: string; name: string; unit: string };
  values: number[];
  nominal: number;
  featured?: boolean;
}) {
  const uid = useId().replace(/:/g, '');
  const [hover, setHover] = useState<number | null>(null);
  const height = featured ? 104 : 64;
  const safeNominal = typeof nominal === 'number' && Number.isFinite(nominal) ? nominal : 0;
  const clean = useMemo(() => values.filter((v): v is number => typeof v === 'number' && Number.isFinite(v)), [values]);
  const n = clean.length;
  const m = useMemo(() => {
    if (n < 2) return null;
    let lo = Math.min(...clean, safeNominal), hi = Math.max(...clean, safeNominal);
    const pad = (hi - lo || Math.abs(hi) * 0.02 || 1) * 0.2;
    lo -= pad; hi += pad;
    const x = (i: number) => (i / (n - 1)) * W;
    const y = (v: number) => height - 4 - ((v - lo) / (hi - lo)) * (height - 8);
    const line = clean.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
    return { x, y, line, area: `${line} L${W},${height} L0,${height} Z`, min: Math.min(...clean), max: Math.max(...clean) };
  }, [clean, safeNominal, n, height]);
  if (!m) return <div className={`chart${featured ? ' chart-featured' : ''}`} />;
  const last = clean[n - 1];
  const safeHover = hover != null && Number.isInteger(hover) && hover >= 0 && hover < n ? hover : null;
  const shown = safeHover != null ? clean[safeHover] : last;
  const delta = safeNominal ? ((last - safeNominal) / Math.abs(safeNominal)) * 100 : 0;
  const c = colorFor(delta);
  return (
    <div className={`chart${featured ? ' chart-featured' : ''}`} data-tone={c.tone}>
      <div className="t">
        <span>{meta.name}</span>
        <span className="delta num" style={{ background: c.bg, color: c.fg }}>
          {delta >= 0 ? '+' : ''}{delta.toFixed(0)}%{featured ? ' vs nominal' : ''}
        </span>
      </div>
      <div className="val num">{formatNumber(shown)}<small>{meta.unit}</small></div>
      <svg
        viewBox={`0 0 ${W} ${height}`} preserveAspectRatio="none" role="img" aria-label={`Grafik ${meta.name}`}
        onMouseMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          if (!r.width || n < 2) return;
          setHover(Math.max(0, Math.min(n - 1, Math.round(((e.clientX - r.left) / r.width) * (n - 1)))));
        }}
        onMouseLeave={() => setHover(null)}
      >
        <defs>
          <linearGradient id={`g${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={c.line} stopOpacity=".16" /><stop offset="100%" stopColor={c.line} stopOpacity="0" />
          </linearGradient>
        </defs>
        <line x1="0" x2={W} y1={m.y(safeNominal)} y2={m.y(safeNominal)} stroke="var(--faint)" strokeOpacity="0.65" strokeWidth="1" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
        <path d={m.area} fill={`url(#g${uid})`} />
        <path d={m.line} fill="none" stroke={c.line} strokeWidth="1.75" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        {safeHover != null && <line x1={m.x(safeHover)} x2={m.x(safeHover)} y1="0" y2={height} stroke="var(--faint)" strokeWidth="1" vectorEffect="non-scaling-stroke" />}
      </svg>
      {featured && (
        <div className="chart-meta">
          <span>Nominal {formatNumber(safeNominal)} {meta.unit}</span>
          <span>Rentang {formatNumber(m.min)}–{formatNumber(m.max)} {meta.unit}</span>
        </div>
      )}
    </div>
  );
}

export default function SensorChart({ data }: { data: ReadingsResp }) {
  const items = useMemo(() => data.sensors.map((s) => {
    const values = data.readings.map((r) => r[s.key] as number);
    const clean = values.filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
    const nominal = typeof data.nominal[s.key] === 'number' && Number.isFinite(data.nominal[s.key]) ? data.nominal[s.key] : 0;
    const last = clean.length ? clean[clean.length - 1] : 0;
    const absDelta = nominal && clean.length ? Math.abs(((last - nominal) / Math.abs(nominal)) * 100) : 0;
    return { meta: s, values, nominal, absDelta };
  }), [data.sensors, data.readings, data.nominal]);

  if (items.length <= 1) {
    return (
      <div className="charts">
        {items.map((item) => (
          <SensorCard key={item.meta.key} meta={item.meta} values={item.values} nominal={item.nominal} />
        ))}
      </div>
    );
  }

  let primaryIndex = 0;
  let highest = -1;
  items.forEach((item, index) => {
    if (item.absDelta >= 8 && item.absDelta > highest) {
      highest = item.absDelta;
      primaryIndex = index;
    }
  });
  const primary = items[primaryIndex];
  const rest = items.filter((_, index) => index !== primaryIndex);

  return (
    <div className="sensor-layout">
      <SensorCard key={primary.meta.key} meta={primary.meta} values={primary.values} nominal={primary.nominal} featured />
      <div className="charts charts-secondary">
        {rest.map((item) => (
          <SensorCard key={item.meta.key} meta={item.meta} values={item.values} nominal={item.nominal} />
        ))}
      </div>
    </div>
  );
}
