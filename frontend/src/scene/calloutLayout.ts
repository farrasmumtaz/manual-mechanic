export interface CalloutAnchor {
  id: string;
  kind: 'part' | 'sensor';
  anchorX: number;
  anchorY: number;
  width?: number;
  height?: number;
}

export interface PlacedCallout {
  id: string;
  kind: 'part' | 'sensor';
  side: 'left' | 'right';
  anchorX: number;
  anchorY: number;
  labelX: number;
  labelY: number;
  labelWidth: number;
  labelHeight: number;
  /** Elbow polyline points: [anchor, knee, labelInnerEdge] */
  points: readonly [readonly [number, number], readonly [number, number], readonly [number, number]];
}

function packColumn(
  items: CalloutAnchor[],
  side: 'left' | 'right',
  canvasWidth: number,
  canvasHeight: number,
  compact: boolean,
): PlacedCallout[] {
  if (items.length === 0) return [];

  const isNarrow = canvasWidth < 900;
  const edgePad = isNarrow ? 10 : 18;
  const topPad = isNarrow ? 12 : 16;
  const bottomPad = side === 'left' ? 58 : 20; // leave room for bottom-left controls
  const minGap = compact ? 4 : 6;
  const defaultH = compact ? 24 : 28;
  const defaultW = compact ? 38 : isNarrow ? 128 : 156;

  // Sort strictly by anchorY ascending to prevent leader line crossings
  const sorted = [...items].sort((a, b) => a.anchorY - b.anchorY || a.anchorX - b.anchorX);

  const heights = sorted.map((item) => item.height ?? (item.kind === 'part' ? (isNarrow ? 26 : 30) : defaultH));
  const widths = sorted.map((item) => item.width ?? (item.kind === 'part' ? (isNarrow ? 132 : 162) : defaultW));

  const availH = Math.max(80, canvasHeight - topPad - bottomPad);
  const totalNeeded = heights.reduce((acc, h) => acc + h, 0) + minGap * Math.max(0, sorted.length - 1);
  const gap = totalNeeded > availH && sorted.length > 1
    ? Math.max(2, Math.floor((availH - heights.reduce((a, h) => a + h, 0)) / (sorted.length - 1)))
    : minGap;

  // Forward pass: place near anchorY, pushing down on collision
  const yCenters: number[] = [];
  let cursorTop = topPad;
  for (let i = 0; i < sorted.length; i++) {
    const h = heights[i];
    const desiredTop = sorted[i].anchorY - h / 2;
    const top = Math.max(cursorTop, desiredTop);
    yCenters.push(top + h / 2);
    cursorTop = top + h + gap;
  }

  // Backward pass: clamp bottom and push up if needed so nothing overflows bottomPad
  const maxBottom = canvasHeight - bottomPad;
  if (yCenters.length > 0) {
    const lastIdx = yCenters.length - 1;
    const lastBottom = yCenters[lastIdx] + heights[lastIdx] / 2;
    if (lastBottom > maxBottom) {
      yCenters[lastIdx] = maxBottom - heights[lastIdx] / 2;
      for (let i = lastIdx - 1; i >= 0; i--) {
        const maxCenter = yCenters[i + 1] - heights[i + 1] / 2 - gap - heights[i] / 2;
        if (yCenters[i] > maxCenter) {
          yCenters[i] = maxCenter;
        }
      }
      // Final top clamp if still overflowing
      if (yCenters[0] - heights[0] / 2 < topPad) {
        let topCursor = topPad;
        for (let i = 0; i < yCenters.length; i++) {
          yCenters[i] = topCursor + heights[i] / 2;
          topCursor += heights[i] + gap;
        }
      }
    }
  }

  return sorted.map((item, i) => {
    const h = heights[i];
    const w = widths[i];
    const centerY = Math.round(yCenters[i]);
    const labelTop = Math.round(centerY - h / 2);
    const labelX = side === 'left' ? edgePad : Math.round(canvasWidth - edgePad - w);
    const labelEdgeX = side === 'left' ? labelX + w : labelX;
    const kneeOffset = isNarrow ? 12 : 18;
    const kneeX = side === 'left'
      ? Math.min(Math.max(labelEdgeX + kneeOffset, Math.round((labelEdgeX + item.anchorX) * 0.45)), Math.round(item.anchorX))
      : Math.max(Math.min(labelEdgeX - kneeOffset, Math.round((labelEdgeX + item.anchorX) * 0.55)), Math.round(item.anchorX));

    return {
      id: item.id,
      kind: item.kind,
      side,
      anchorX: item.anchorX,
      anchorY: item.anchorY,
      labelX,
      labelY: labelTop,
      labelWidth: w,
      labelHeight: h,
      points: [
        [Math.round(item.anchorX), Math.round(item.anchorY)],
        [Math.round(kneeX), centerY],
        [Math.round(labelEdgeX), centerY],
      ],
    };
  });
}

/**
 * Computes non-overlapping 2-column (left & right) callout positions sorted by Y
 * with elbow leader lines that never cross within each column.
 */
export function computeCalloutLayout(
  anchors: readonly CalloutAnchor[],
  canvasWidth: number,
  canvasHeight: number,
  compactMode = false,
): PlacedCallout[] {
  if (anchors.length === 0 || canvasWidth <= 0 || canvasHeight <= 0) return [];

  const midX = canvasWidth / 2;
  const left: CalloutAnchor[] = [];
  const right: CalloutAnchor[] = [];

  for (const a of anchors) {
    if (a.anchorX < midX) left.push(a);
    else right.push(a);
  }

  // Gentle rebalance if one side has many more items than the other
  while (left.length - right.length > 2) {
    left.sort((a, b) => b.anchorX - a.anchorX);
    const moved = left.shift();
    if (moved) right.push(moved);
  }
  while (right.length - left.length > 2) {
    right.sort((a, b) => a.anchorX - b.anchorX);
    const moved = right.shift();
    if (moved) left.push(moved);
  }

  return [
    ...packColumn(left, 'left', canvasWidth, canvasHeight, compactMode),
    ...packColumn(right, 'right', canvasWidth, canvasHeight, compactMode),
  ];
}
