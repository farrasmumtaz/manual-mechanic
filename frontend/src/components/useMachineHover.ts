import { useThree, type ThreeEvent } from '@react-three/fiber';
import { useEffect, useState } from 'react';

/**
 * Hover for a whole machine, which is made of many overlapping parts.
 *
 * Listens to move, not over. When the pointer crosses onto another part while the first one is still
 * behind it, stopPropagation makes react-three-fiber send "out" for the machine with no new "over",
 * so the highlight would drop until the next move. The move that follows "out" in the same event sets it again.
 */
export function useMachineHover() {
  const gl = useThree((state) => state.gl);
  const [hovered, setHovered] = useState(false);
  useEffect(() => () => { gl.domElement.style.cursor = ''; }, [gl]);
  return {
    hovered,
    handlers: {
      onPointerMove: (event: ThreeEvent<PointerEvent>) => {
        // Only the nearest machine lights up when two overlap on screen.
        event.stopPropagation();
        setHovered(true);
        // While a button is held the map is being dragged and shows its own cursor.
        if (!event.buttons) gl.domElement.style.cursor = 'pointer';
      },
      onPointerOut: () => {
        setHovered(false);
        gl.domElement.style.cursor = '';
      },
    },
  };
}
