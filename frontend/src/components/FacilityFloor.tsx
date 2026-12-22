import { useEffect, useMemo } from 'react';
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';
import { translate } from '../i18n/translate';

export type Zone = 'produksi' | 'fabrikasi' | 'gudang';

export const ZONE_LABEL: Record<Zone, string> = { produksi: 'Produksi', fabrikasi: 'Fabrikasi', gudang: 'Gudang' };

/** The zone named in a free-text location, or null when it names none. */
export function zoneOf(location?: string | null): Zone | null {
  const text = (location ?? '').toLowerCase();
  if (text.includes('produksi')) return 'produksi';
  if (text.includes('fabrikasi')) return 'fabrikasi';
  if (text.includes('gudang')) return 'gudang';
  return null;
}

const ZONE_PAINT: Record<Zone, { light: string; dark: string }> = {
  produksi: { light: '#3f7fa6', dark: '#5b9cc4' },
  fabrikasi: { light: '#a2733f', dark: '#c48f56' },
  gudang: { light: '#4f8a64', dark: '#6fae84' },
};

export function zonePaint(zone: Zone | null, dark: boolean): string {
  if (!zone) return dark ? '#6b7780' : '#8a969b';
  return dark ? ZONE_PAINT[zone].dark : ZONE_PAINT[zone].light;
}

function useCanvasTexture(size: number, draw: (ctx: CanvasRenderingContext2D, size: number) => void, deps: unknown[]) {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) draw(ctx, size);
    const tex = new CanvasTexture(canvas);
    tex.colorSpace = SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => () => texture.dispose(), [texture]);
  return texture;
}

/** Seeded so the concrete looks the same on every render and poll. */
function seeded(seed: number) {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}

const JOINT_M = 2;

/** Polished concrete slab: mottled grey with saw-cut joints every 2 m. */
export function ConcreteFloor({ width, depth, dark }: { width: number; depth: number; dark: boolean }) {
  const map = useCanvasTexture(512, (ctx, n) => {
    const rand = seeded(7);
    ctx.fillStyle = dark ? '#2c3237' : '#c9ccc7';
    ctx.fillRect(0, 0, n, n);
    for (let i = 0; i < 900; i += 1) {
      const r = 6 + rand() * 46;
      const x = rand() * n;
      const y = rand() * n;
      const light = rand() > 0.5;
      ctx.fillStyle = dark
        ? (light ? 'rgba(90,100,108,0.03)' : 'rgba(10,14,18,0.04)')
        : (light ? 'rgba(255,255,255,0.035)' : 'rgba(80,84,80,0.035)');
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
    for (let i = 0; i < 2500; i += 1) {
      ctx.fillStyle = dark ? 'rgba(160,170,178,0.10)' : 'rgba(60,62,60,0.10)';
      ctx.fillRect(rand() * n, rand() * n, 1.5, 1.5);
    }
    ctx.strokeStyle = dark ? 'rgba(8,10,12,0.55)' : 'rgba(95,98,94,0.55)';
    ctx.lineWidth = 3;
    ctx.strokeRect(0, 0, n, n);
  }, [dark]);
  map.wrapS = map.wrapT = RepeatWrapping;
  map.repeat.set(width / JOINT_M, depth / JOINT_M);
  return (
    <mesh position={[0, 0.041, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[width - 0.2, depth - 0.2]} />
      <meshStandardMaterial map={map} roughness={dark ? 0.62 : 0.55} metalness={0.02} />
    </mesh>
  );
}

const BAY_W = 3.2;
const BAY_D = 3.4;

/**
 * Painted machine bay: a tinted zone fill, a yellow/black hazard border and the zone name.
 */
export function MachineBay({ zone, dark, dimmed }: { zone: Zone | null; dark: boolean; dimmed: boolean }) {
  const paint = zonePaint(zone, dark);
  const label = zone ? translate(ZONE_LABEL[zone]).toUpperCase() : '';
  const decal = useCanvasTexture(512, (ctx, n) => {
    const h = Math.round(n * (BAY_D / BAY_W));
    ctx.canvas.height = h;
    ctx.clearRect(0, 0, n, h);
    ctx.globalAlpha = dark ? 0.22 : 0.18;
    ctx.fillStyle = paint;
    ctx.fillRect(0, 0, n, h);
    ctx.globalAlpha = 1;
    // hazard border
    const band = 16;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, n, h);
    ctx.rect(band, band, n - band * 2, h - band * 2);
    ctx.clip('evenodd');
    ctx.fillStyle = '#1c1c1c';
    ctx.fillRect(0, 0, n, h);
    ctx.fillStyle = dark ? '#d9a91f' : '#e8b520';
    for (let x = -h; x < n + h; x += 28) {
      ctx.beginPath();
      ctx.moveTo(x, 0); ctx.lineTo(x + 14, 0); ctx.lineTo(x + 14 + h, h); ctx.lineTo(x + h, h);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    // inner zone line
    ctx.strokeStyle = paint;
    ctx.lineWidth = 6;
    ctx.strokeRect(band + 10, band + 10, n - (band + 10) * 2, h - (band + 10) * 2);
    if (label) {
      ctx.fillStyle = paint;
      ctx.globalAlpha = 0.9;
      ctx.font = '800 60px "IBM Plex Sans", "Segoe UI", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(label, band + 26, h - band - 26);
      ctx.globalAlpha = 1;
    }
  }, [paint, label, dark]);
  return (
    <mesh position={[0, 0.043, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
      <planeGeometry args={[BAY_W, BAY_D]} />
      <meshBasicMaterial map={decal} transparent opacity={dimmed ? 0.35 : 1} depthWrite={false} polygonOffset polygonOffsetFactor={-2} />
    </mesh>
  );
}

/** Concrete housekeeping plinth under the unit; lives in the unit's rotated frame so it always fits the skid. */
export function MachinePlinth({ dark, dimmed }: { dark: boolean; dimmed: boolean }) {
  return (
    <mesh position={[0, 0.1, 0]} castShadow receiveShadow>
      <boxGeometry args={[2.3, 0.12, 1.55]} />
      <meshStandardMaterial color={dark ? '#3a4147' : '#b9bdb8'} roughness={0.8} transparent={dimmed} opacity={dimmed ? 0.35 : 1} />
    </mesh>
  );
}
