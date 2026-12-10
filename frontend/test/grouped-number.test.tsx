import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, expect, it } from 'vitest';
import GroupedNumberInput, { groupNumber } from '../src/components/GroupedNumberInput';

afterEach(cleanup);
function Fixture() {
  const [raw, setRaw] = useState('');
  return <><GroupedNumberInput aria-label="Tarif" value={raw} onValueChange={setRaw} min={0} max={2000000} step="any" /><output>{raw}</output></>;
}
it('groups thousands and preserves signs, decimals, and unfinished typing', () => {
  expect(groupNumber(1000000)).toBe('1,000,000');
  expect(groupNumber('-1000.50')).toBe('-1,000.50');
  expect(groupNumber('1000.')).toBe('1,000.');
  expect(groupNumber('')).toBe('');
});
it('shows pasted grouping but keeps a raw numeric value for requests', () => {
  render(<Fixture />);
  const input = screen.getByRole('textbox', { name: 'Tarif' }) as HTMLInputElement;
  fireEvent.change(input, { target: { value: '1,000,000.50' } });
  expect(input.value).toBe('1,000,000.50');
  expect(screen.getByRole('status').textContent).toBe('1000000.50');
  expect(Number(screen.getByRole('status').textContent)).toBe(1000000.5);
  fireEvent.change(input, { target: { value: '' } });
  expect(input.value).toBe('');
  fireEvent.change(input, { target: { value: '2000001' } });
  expect(input.checkValidity()).toBe(false);
  fireEvent.change(input, { target: { value: '-1' } });
  expect(input.checkValidity()).toBe(false);
});
it('preserves the caret while editing the middle of a grouped number', () => {
  render(<Fixture />);
  const input = screen.getByRole('textbox', { name: 'Tarif' }) as HTMLInputElement;
  input.focus();
  fireEvent.change(input, { target: { value: '1234567' } });
  fireEvent.change(input, { target: { value: '1,2034,567', selectionStart: 4 } });
  expect(input.value).toBe('12,034,567');
  expect(input.selectionStart).toBe(4);
});
