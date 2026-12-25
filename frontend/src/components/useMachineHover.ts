import { useThree, type ThreeEvent } from '@react-three/fiber';
import { useEffect, useState } from 'react';
import type { Object3D } from 'three';

function isInside(object: Object3D | null, group: Object3D): boolean {
  for (let node = object; node; node = node.parent) if (node === group) return true;
  return false;
}

/**
 * Hover for a whole machine, which is made of many overlapping parts.
 *
 * Does not call stopPropagation. react-three-fiber remembers one part per hovered group, and stopping
 * the event drops the group as soon as another of its parts comes in front: the highlight then blinks,
 * or stays on because "out" never arrives. Every machine under the pointer gets the move instead, and
 * only the one that owns the nearest part lights up.
 */
export function useMachineHover() {
  const gl = useThree((state) => state.gl);
  const [hovered, setHovered] = useState(false);
  useEffect(() => () => { gl.domElement.style.cursor = ''; }, [gl]);
  return {
    hovered,
    handlers: {
      onPointerMove: (event: ThreeEvent<PointerEvent>) => {
        const nearest = isInside(event.intersections[0].object, event.eventObject);
        setHovered(nearest);
        // While a button is held the map is being dragged and shows its own cursor.
        if (nearest && !event.buttons) gl.domElement.style.cursor = 'pointer';
      },
      onPointerOut: () => {
        setHovered(false);
        gl.domElement.style.cursor = '';
      },
    },
  };
}
