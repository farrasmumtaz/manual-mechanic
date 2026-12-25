import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { MachineLabelContent } from '../src/components/MachineLabel';
import type { Pump } from '../src/types';

const pump = { id: 'Pump-01', name: 'Unit', location: 'A', status: { state: 'normal' } } as unknown as Pump;

it('keeps the machine hovered while the pointer is on its label, and lets go when the label leaves', () => {
  const onHover = vi.fn();
  const { unmount } = render(<MachineLabelContent pump={pump} hovered={false} active={false} dimmed={false} onSelect={() => undefined} onHover={onHover} />);
  const label = screen.getByRole('button');
  fireEvent.pointerEnter(label);
  expect(onHover).toHaveBeenLastCalledWith(true);
  fireEvent.pointerLeave(label);
  expect(onHover).toHaveBeenLastCalledWith(false);
  fireEvent.pointerEnter(label);
  unmount();
  expect(onHover).toHaveBeenLastCalledWith(false);
});
