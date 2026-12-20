import { num } from '../plain';
import { useMemo } from 'react';
import { computeCalloutLayout, type PlacedCallout } from '../scene/calloutLayout';
import type { SelectedSceneItem, ProjectedCalloutResult } from '../scene/DetailedHydraulicUnit';
import { PARTS_3D, SENSORS_3D, type SensorGroup } from '../scene/hydraulicConfig';
import { STATUS_COLORS, type PartTelemetryState, type SensorTelemetryState } from '../scene/useHydraulicMlData';

export default function ExplodedCalloutOverlay({
  projection,
  partsState,
  sensorsState,
  activeSensorGroup,
  selectedItem,
  hoveredItem,
  onSelectItem,
  onHoverItem,
}: {
  projection: ProjectedCalloutResult | null;
  partsState: Record<string, PartTelemetryState>;
  sensorsState: Record<string, SensorTelemetryState>;
  activeSensorGroup: SensorGroup | 'all';
  selectedItem: SelectedSceneItem;
  hoveredItem: SelectedSceneItem;
  onSelectItem: (item: SelectedSceneItem) => void;
  onHoverItem: (item: SelectedSceneItem) => void;
}) {
  const isAllMode = activeSensorGroup === 'all';
  const activeFocus = hoveredItem ?? selectedItem;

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

  const isFocused = (item: PlacedCallout) =>
    (hoveredItem?.id === item.id && hoveredItem.kind === item.kind) ||
    (selectedItem?.id === item.id && selectedItem.kind === item.kind);

  // Draw inactive lines first, active line last so it sits on top
  const sortedForSvg = [...placed].sort((a, b) => Number(isFocused(a)) - Number(isFocused(b)));

  return (
    <div className="exploded-callouts" aria-label="Label komponen dan sensor 3D">
      <svg
        className="exploded-callout-lines"
        viewBox={`0 0 ${projection.width} ${projection.height}`}
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        {sortedForSvg.map((item) => {
          const focused = isFocused(item);
          const dimmed = activeFocus != null && !focused;
          const status =
            item.kind === 'part'
              ? partsState[item.id]?.status ?? 'normal'
              : sensorsState[item.id]?.status ?? 'normal';
          const activeColor = STATUS_COLORS[status] ?? '#2563eb';
          const pts = item.points.map(([x, y]) => `${x},${y}`).join(' ');
          return (
            <g key={`${item.kind}:${item.id}`} className={focused ? 'is-focused' : dimmed ? 'is-dimmed' : ''}>
              <polyline
                points={pts}
                fill="none"
                stroke={focused ? activeColor : 'currentColor'}
                strokeWidth={focused ? 2 : 1.15}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle
                cx={item.anchorX}
                cy={item.anchorY}
                r={focused ? 4 : 2.8}
                fill={focused ? activeColor : 'currentColor'}
              />
            </g>
          );
        })}
      </svg>

      {placed.map((item) => {
        const focused = isFocused(item);
        const dimmed = activeFocus != null && !focused;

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
              className={`callout-item callout-pill ${focused ? 'is-focused' : ''} ${dimmed ? 'is-dimmed' : ''} ${selectedItem?.kind === 'part' && selectedItem.id === item.id ? 'is-selected' : ''}`}
              data-state={status}
              style={{
                left: `${item.labelX}px`,
                top: `${item.labelY}px`,
                width: `${item.labelWidth}px`,
                height: `${item.labelHeight}px`,
              }}
              aria-pressed={selectedItem?.kind === 'part' && selectedItem.id === item.id}
              onMouseEnter={() => onHoverItem({ kind: 'part', id: item.id })}
              onMouseLeave={() => onHoverItem(null)}
              onFocus={() => onHoverItem({ kind: 'part', id: item.id })}
              onBlur={() => onHoverItem(null)}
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
        const valText = st?.mean != null ? `${num(st.mean, 1)} ${sensor?.unit ?? ''}` : '—';
        const order = sensorIndexMap.get(item.id) ?? 0;

        if (isAllMode) {
          return (
            <button
              key={`sensor:${item.id}`}
              type="button"
              className={`callout-item callout-marker ${item.side === 'right' ? 'is-right' : 'is-left'} ${focused ? 'is-focused' : ''} ${dimmed ? 'is-dimmed' : ''} ${selectedItem?.kind === 'sensor' && selectedItem.id === item.id ? 'is-selected' : ''}`}
              data-state={status}
              style={{
                left: `${item.labelX}px`,
                top: `${item.labelY}px`,
                width: `${item.labelWidth}px`,
                height: `${item.labelHeight}px`,
              }}
              aria-label={`${sensor?.label ?? item.id} ${valText}`}
              aria-pressed={selectedItem?.kind === 'sensor' && selectedItem.id === item.id}
              onMouseEnter={() => onHoverItem({ kind: 'sensor', id: item.id })}
              onMouseLeave={() => onHoverItem(null)}
              onFocus={() => onHoverItem({ kind: 'sensor', id: item.id })}
              onBlur={() => onHoverItem(null)}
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
            className={`callout-item callout-sensor ${focused ? 'is-focused' : ''} ${dimmed ? 'is-dimmed' : ''} ${selectedItem?.kind === 'sensor' && selectedItem.id === item.id ? 'is-selected' : ''}`}
            data-state={status}
            style={{
              left: `${item.labelX}px`,
              top: `${item.labelY}px`,
              width: `${item.labelWidth}px`,
              height: `${item.labelHeight}px`,
            }}
            aria-pressed={selectedItem?.kind === 'sensor' && selectedItem.id === item.id}
            onMouseEnter={() => onHoverItem({ kind: 'sensor', id: item.id })}
            onMouseLeave={() => onHoverItem(null)}
            onFocus={() => onHoverItem({ kind: 'sensor', id: item.id })}
            onBlur={() => onHoverItem(null)}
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
