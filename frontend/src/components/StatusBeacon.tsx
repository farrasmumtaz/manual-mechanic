import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { AdditiveBlending, CanvasTexture, NormalBlending, Mesh, MeshBasicMaterial, MeshStandardMaterial } from 'three';
import type { Pump } from '../types';

type State = Pump['status']['state'];

export const STATUS_COLOR: Record<State, string> = {
  normal: '#16845a', waspada: '#df9b22', kritis: '#d74438', sensor: '#778899',
  ml_error: '#778899', 'tidak ada data': '#778899',
};

/** Colour and pulse rate of a machine's beacon; only waspada and kritis pulse. */
export function beaconStyle(state: State): { color: string; pulseHz: number } {
  const pulseHz = state === 'kritis' ? 2 : state === 'waspada' ? 1 : 0;
  return { color: STATUS_COLOR[state] ?? '#778899', pulseHz };
}

function useGlowTexture() {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.45, 'rgba(255,255,255,0.45)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 128, 128);
    }
    return new CanvasTexture(canvas);
  }, []);
  useEffect(() => () => texture.dispose(), [texture]);
  return texture;
}

/** Stack light on a mast at the plinth corner (in the unit's rotated frame). */
export function StackLight({ state, pulse }: { state: State; pulse: boolean }) {
  const lamp = useRef<Mesh>(null);
  const { color, pulseHz } = beaconStyle(state);
  const steady = state === 'normal' ? 0.9 : pulseHz ? 1.6 : 0.35;
  useLayoutEffect(() => {
    if (lamp.current) (lamp.current.material as MeshStandardMaterial).emissiveIntensity = steady;
  }, [steady, pulse]);
  useFrame(({ clock }) => {
    if (!lamp.current || !pulse || !pulseHz) return;
    const wave = 0.5 + 0.5 * Math.sin(clock.elapsedTime * Math.PI * 2 * pulseHz);
    (lamp.current.material as MeshStandardMaterial).emissiveIntensity = 0.5 + wave * 2.2;
  });
  return (
    <group position={[1.04, 0.16, 0.66]}>
      <mesh position={[0, 0.72, 0]} castShadow><cylinderGeometry args={[0.022, 0.022, 1.44, 8]} /><meshStandardMaterial color="#3d464c" metalness={0.6} roughness={0.4} /></mesh>
      <mesh position={[0, 1.47, 0]}><cylinderGeometry args={[0.1, 0.1, 0.06, 20]} /><meshStandardMaterial color="#22282c" metalness={0.4} /></mesh>
      <mesh ref={lamp} position={[0, 1.65, 0]}>
        <cylinderGeometry args={[0.1, 0.1, 0.3, 24]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={steady} transparent opacity={0.92} roughness={0.25} toneMapped={false} />
      </mesh>
      <mesh position={[0, 1.8, 0]}><sphereGeometry args={[0.1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#cfd6da" metalness={0.3} roughness={0.3} /></mesh>
    </group>
  );
}

/** Coloured light pool on the floor under the machine; pulses with the beacon for waspada and kritis. */
export function FloorGlow({ state, pulse, dark }: { state: State; pulse: boolean; dark: boolean }) {
  const glow = useRef<Mesh>(null);
  const map = useGlowTexture();
  const { invalidate } = useThree();
  const { color, pulseHz } = beaconStyle(state);
  const base = state === 'normal' ? (dark ? 0.22 : 0.2) : pulseHz ? (dark ? 0.6 : 0.55) : (dark ? 0.16 : 0.14);
  useLayoutEffect(() => {
    if (glow.current) { (glow.current.material as MeshBasicMaterial).opacity = base; invalidate(); }
  }, [base, pulse, invalidate]);
  useFrame(({ clock }) => {
    if (!glow.current || !pulse || !pulseHz) return;
    const wave = 0.5 + 0.5 * Math.sin(clock.elapsedTime * Math.PI * 2 * pulseHz);
    (glow.current.material as MeshBasicMaterial).opacity = base * (0.45 + wave * 0.75);
  });
  return (
    <mesh ref={glow} position={[0, 0.047, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={2}>
      <planeGeometry args={[pulseHz ? 4.2 : 3.4, pulseHz ? 4.2 : 3.4]} />
      <meshBasicMaterial map={map} color={color} transparent opacity={base} blending={dark ? AdditiveBlending : NormalBlending} depthWrite={false} toneMapped={false} />
    </mesh>
  );
}

/** Thin rectangular outline around the machine bay for hover (subtle) and selection (solid). */
export function BayOutline({ selected, hovered, dark }: { selected: boolean; hovered: boolean; dark: boolean }) {
  if (!selected && !hovered) return null;
  const color = dark ? '#60a5fa' : '#1d4ed8';
  const w = 3.32;
  const d = 3.52;
  const t = selected ? 0.05 : 0.03;
  const opacity = selected ? 1 : 0.7;
  const bars: [number, number, number, number][] = [[0, -d / 2, w + t, t], [0, d / 2, w + t, t], [-w / 2, 0, t, d], [w / 2, 0, t, d]];
  return (
    <group position={[0, 0.05, 0]}>
      {bars.map(([x, z, bw, bd], i) => (
        <mesh key={i} position={[x, 0, z]}><boxGeometry args={[bw, 0.012, bd]} /><meshBasicMaterial color={color} transparent opacity={opacity} toneMapped={false} /></mesh>
      ))}
    </group>
  );
}
