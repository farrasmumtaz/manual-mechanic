import { num } from '../plain';
import { freshnessOf } from './ui';
import { useMemo } from 'react';
import { computeCalloutLayout, type PlacedCallout } from '../scene/calloutLayout';
import type { SelectedSceneItem, ProjectedCalloutResult } from '../scene/DetailedHydraulicUnit';
import { PARTS_3D, SENSORS_3D, type SensorGroup } from '../scene/hydraulicConfig';
import { STATUS_COLORS, type PartTelemetryState, type SensorTelemetryState } from '../scene/useHydraulicMlData';
import { translate } from '../i18n/translate';

export default function ExplodedCalloutOverlay({
  projection,
  partsState,
  sensorsState,
  activeSensorGroup,
  selectedItem,
  onSelectItem,
}: {
  projection: ProjectedCalloutResult | null;
  partsState: Record<string, PartTelemetryState>;
  sensorsState: Record<string, SensorTelemetryState>;
  activeSensorGroup: SensorGroup | 'all';
  selectedItem: SelectedSceneItem;
  onSelectItem: (item: SelectedSceneItem) => void;
}) {
  const isAllMode = activeSensorGroup === 'all';

  const sensorIndexMap = useMemo(() => {
    const map = new Map<string, number>();
    SENSORS_3D.forEach((s, idx) => map.set(s.id, idx + 1));
    return map;
  }, []);

  const placed = useMemo(() => {
    if (!projection || projection.anchors.length === 0) return [];
    const isNarrow = projection.width < 900;
    const sizedAnchors = projection.anchors.map((a) => {
      if (a.kind === 'part') {
        return { ...a, width: isNarrow ? 132 : 164, height: isNarrow ? 26 : 28 };
      }
      if (isAllMode) {
        return { ...a, width: 32, height: 24 };
      }
      return { ...a, width: isNarrow ? 116 : 140, height: isNarrow ? 24 : 26 };
    });
    return computeCalloutLayout(sizedAnchors, projection.width, projection.height, isAllMode);
  }, [projection, isAllMode]);

  if (!projection || placed.length === 0) return null;

  return (
    <div className="exploded-callouts" aria-label="Label komponen dan sensor 3D">
      <svg
        className="exploded-callout-lines"
        viewBox={`0 0 ${projection.width} ${projection.height}`}
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        {placed.map((item) => (
          <g key={`${item.kind}:${item.id}`}>
            <polyline points={item.points.map(([x, y]) => `${x},${y}`).join(' ')} fill="none" stroke="currentColor" strokeWidth={1.15} strokeLinecap="round" strokeLinejoin="round" />
            <circle cx={item.anchorX} cy={item.anchorY} r={2.8} fill="currentColor" />
          </g>
        ))}
      </svg>

      {placed.map((item) => {
        if (item.kind === 'part') {
          const cfg = PARTS_3D.find((p) => p.id === item.id);
          const st = partsState[item.id];
          const status = st?.status ?? 'normal';
          const symbol = status === 'kritis' ? '✖' : status === 'waspada' ? '▲' : status === 'unavailable' ? '◆' : '●';
          const shortName = cfg?.label.split(' (')[0] ?? item.id;
          return (
            <button
              key={`part:${item.id}`}
              type="button"
              className={`callout-item callout-pill ${selectedItem?.kind === 'part' && selectedItem.id === item.id ? 'is-selected' : ''}`}
              data-state={status}
              style={{
                left: `${item.labelX}px`,
                top: `${item.labelY}px`,
                width: `${item.labelWidth}px`,
                height: `${item.labelHeight}px`,
              }}
              aria-pressed={selectedItem?.kind === 'part' && selectedItem.id === item.id}
              onClick={(e) => {
                e.stopPropagation();
                onSelectItem({ kind: 'part', id: item.id });
              }}
            >
              <span className="callout-sym" aria-hidden="true">{symbol}</span>
              <span className="callout-text">{shortName}</span>
            </button>
          );
        }

        const sensor = SENSORS_3D.find((s) => s.id === item.id);
        const st = sensorsState[item.id];
        const status = st?.status ?? 'normal';
        const valText = st?.old ? freshnessOf({ stale: true, stale_reason: st.old }) === 'invalid' ? 'Data tidak valid' : 'Data lama' : st?.mean != null ? `${num(st.mean, 1)} ${sensor?.unit ?? ''}` : '—';
        const order = sensorIndexMap.get(item.id) ?? 0;

        if (isAllMode) {
          return (
            <button
              key={`sensor:${item.id}`}
              type="button"
              className={`callout-item callout-marker ${item.side === 'right' ? 'is-right' : 'is-left'} ${selectedItem?.kind === 'sensor' && selectedItem.id === item.id ? 'is-selected' : ''}`}
              data-state={status}
              style={{
                left: `${item.labelX}px`,
                top: `${item.labelY}px`,
                width: `${item.labelWidth}px`,
                height: `${item.labelHeight}px`,
              }}
              aria-label={`${translate(sensor?.label ?? item.id)} ${translate(valText)}`}
              aria-pressed={selectedItem?.kind === 'sensor' && selectedItem.id === item.id}
              onClick={(e) => {
                e.stopPropagation();
                onSelectItem({ kind: 'sensor', id: item.id });
              }}
            >
              <span className="callout-num">{order}</span>
              <span className="callout-marker-tip">
                <strong>{sensor?.label}</strong> {valText}
              </span>
            </button>
          );
        }

        return (
          <button
            key={`sensor:${item.id}`}
            type="button"
            className={`callout-item callout-sensor ${selectedItem?.kind === 'sensor' && selectedItem.id === item.id ? 'is-selected' : ''}`}
            data-state={status}
            style={{
              left: `${item.labelX}px`,
              top: `${item.labelY}px`,
              width: `${item.labelWidth}px`,
              height: `${item.labelHeight}px`,
            }}
            aria-pressed={selectedItem?.kind === 'sensor' && selectedItem.id === item.id}
            onClick={(e) => {
              e.stopPropagation();
              onSelectItem({ kind: 'sensor', id: item.id });
            }}
          >
            <strong>{sensor?.key}</strong>
            <span className="callout-val">{valText}</span>
          </button>
        );
      })}
    </div>
  );
}
