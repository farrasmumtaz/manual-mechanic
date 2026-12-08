import { describe, expect, it } from 'vitest';
import { computeCalloutLayout, type CalloutAnchor, type PlacedCallout } from '../src/scene/calloutLayout';
import { PARTS_3D, SENSORS_3D } from '../src/scene/hydraulicConfig';

function assertNoColumnOverlap(placed: PlacedCallout[]) {
  for (const side of ['left', 'right'] as const) {
    const col = placed.filter((p) => p.side === side).sort((a, b) => a.labelY - b.labelY);
    for (let i = 1; i < col.length; i++) {
      const prevBottom = col[i - 1].labelY + col[i - 1].labelHeight;
      expect(col[i].labelY).toBeGreaterThanOrEqual(prevBottom);
    }
    // Also verify Y ordering matches anchorY ordering (no crossings)
    for (let i = 1; i < col.length; i++) {
      expect(col[i].anchorY).toBeGreaterThanOrEqual(col[i - 1].anchorY);
    }
  }
}

function buildAllAnchors(width: number, height: number): CalloutAnchor[] {
  const parts: CalloutAnchor[] = PARTS_3D.filter((p) => p.role === 'component').map((p, idx) => ({
    id: p.id,
    kind: 'part',
    anchorX: width * (0.36 + (idx % 3) * 0.14),
    anchorY: height * (0.28 + idx * 0.12),
  }));
  const sensors: CalloutAnchor[] = SENSORS_3D.map((s, idx) => ({
    id: s.id,
    kind: 'sensor',
    anchorX: width * (0.32 + ((idx * 7) % 10) * 0.04),
    anchorY: height * (0.22 + ((idx * 5) % 12) * 0.045),
  }));
  return [...parts, ...sensors];
}

describe('computeCalloutLayout', () => {
  it('places all 17 sensors + 4 components without overlap at 1920px', () => {
    const anchors = buildAllAnchors(1560, 920);
    const placed = computeCalloutLayout(anchors, 1560, 920, true);
    expect(placed).toHaveLength(21);
    assertNoColumnOverlap(placed);
    for (const p of placed) {
      expect(p.labelY).toBeGreaterThanOrEqual(0);
      expect(p.labelY + p.labelHeight).toBeLessThanOrEqual(920);
    }
  });

  it('places all 17 sensors + 4 components without overlap at 768px', () => {
    const anchors = buildAllAnchors(736, 620);
    const placed = computeCalloutLayout(anchors, 736, 620, true);
    expect(placed).toHaveLength(21);
    assertNoColumnOverlap(placed);
    for (const p of placed) {
      expect(p.labelY).toBeGreaterThanOrEqual(0);
      expect(p.labelY + p.labelHeight).toBeLessThanOrEqual(620);
    }
  });
});
