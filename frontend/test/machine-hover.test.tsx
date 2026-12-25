import { act, createRoot, events, extend } from '@react-three/fiber';
import * as THREE from 'three';
import { afterEach, describe, expect, it } from 'vitest';
import { useMachineHover } from '../src/components/useMachineHover';

extend(THREE);
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const SIZE = 200;
let hovered: Record<string, boolean> = {};
let unmount: (() => void) | undefined;

/** Two overlapping parts, like the pipes and pump on a real unit. */
function FakeMachine({ id, z = 0 }: { id: string; z?: number }) {
  const hover = useMachineHover();
  hovered[id] = hover.hovered;
  return (
    <group position={[0, 0, z]} {...hover.handlers}>
      <mesh position={[0, 0, 0]}><boxGeometry args={[4, 4, 0.1]} /></mesh>
      <mesh position={[1, 0, 1]}><boxGeometry args={[1, 1, 0.1]} /></mesh>
    </group>
  );
}

async function mount(scene: JSX.Element) {
  const canvas = document.createElement('canvas');
  document.body.appendChild(canvas);
  const gl = { domElement: canvas, render() {}, setSize() {}, setPixelRatio() {}, dispose() {}, shadowMap: {}, xr: { addEventListener() {}, removeEventListener() {} } };
  const root = createRoot(canvas);
  root.configure({
    gl: gl as never, events, frameloop: 'never', orthographic: true, size: { width: SIZE, height: SIZE, top: 0, left: 0 },
    camera: { position: [0, 0, 10], zoom: 20 }, onCreated: (state) => state.events.connect?.(canvas),
  });
  let store!: ReturnType<typeof root.render>;
  await act(async () => { store = root.render(scene); });
  // Nothing is drawn here, so the positions the raycaster reads have to be worked out by hand.
  store.getState().scene.updateMatrixWorld(true);
  store.getState().camera.updateMatrixWorld(true);
  unmount = () => { root.unmount(); canvas.remove(); };
  // World units to canvas pixels: the camera shows 20 px per unit, centred.
  return {
    canvas,
    moveTo: (x: number, y: number) => act(async () => {
      const event = new MouseEvent('pointermove', { bubbles: true });
      Object.defineProperties(event, { offsetX: { value: SIZE / 2 + x * 20 }, offsetY: { value: SIZE / 2 - y * 20 }, pointerId: { value: 1 } });
      canvas.dispatchEvent(event);
    }),
  };
}

afterEach(() => { unmount?.(); unmount = undefined; hovered = {}; });

describe('useMachineHover', () => {
  it('stays on while the pointer crosses from one part of a machine to another', async () => {
    const { canvas, moveTo } = await mount(<FakeMachine id="a" />);
    const seen: [boolean, string][] = [];
    for (const x of [-1, 1, 1.1, -1, 1, -1]) { await moveTo(x, 0); seen.push([hovered.a, canvas.style.cursor]); }
    expect(seen).toEqual(Array.from({ length: 6 }, () => [true, 'pointer']));
  });

  it('turns off when the pointer leaves the machine', async () => {
    const { canvas, moveTo } = await mount(<FakeMachine id="a" />);
    await moveTo(1, 0);
    await moveTo(4, 4);
    expect(hovered.a).toBe(false);
    expect(canvas.style.cursor).toBe('');
  });

  it('highlights only the nearest of two machines under the pointer', async () => {
    const { moveTo } = await mount(<><FakeMachine id="back" z={-3} /><FakeMachine id="front" /></>);
    for (const x of [-1, 1, -1]) { await moveTo(x, 0); expect(hovered).toEqual({ back: false, front: true }); }
  });
});
