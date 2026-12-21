import { useLayoutEffect, useRef, type ComponentPropsWithoutRef } from 'react';
import { translate } from '../i18n/translate';

export function groupNumber(value: string | number | null | undefined): string {
  if (value == null) return '—';
  const [integer, fraction] = String(value).split('.');
  const grouped = integer.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return fraction === undefined ? grouped : `${grouped}.${fraction}`;
}

type Props = Omit<ComponentPropsWithoutRef<'input'>, 'type' | 'value' | 'onChange' | 'defaultValue'> & {
  value: string | number;
  onValueChange: (value: string) => void;
};

export default function GroupedNumberInput({ value, onValueChange, min, max, step = 1, ...props }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const caret = useRef<number | null>(null);
  const display = groupNumber(value);
  useLayoutEffect(() => {
    const element = input.current;
    if (!element) return;
    const number = Number(value);
    let error = '';
    if (String(value) && !Number.isFinite(number)) error = 'Masukkan angka yang valid.';
    else if (String(value) && min !== undefined && number < Number(min)) error = `Nilai minimum ${groupNumber(min)}.`;
    else if (String(value) && max !== undefined && number > Number(max)) error = `Nilai maksimum ${groupNumber(max)}.`;
    else if (String(value) && step !== 'any') {
      const units = (number - Number(min ?? 0)) / Number(step);
      if (Math.abs(units - Math.round(units)) > 1e-8) error = `Gunakan kelipatan ${step}.`;
    }
    element.setCustomValidity(translate(error));
    if (caret.current !== null && document.activeElement === element) {
      let position = 0, digits = 0;
      while (position < display.length && digits < caret.current) {
        if (display[position] !== ',') digits++;
        position++;
      }
      element.setSelectionRange(position, position);
    }
    caret.current = null;
  });
  return <input {...props} ref={input} type="text" inputMode="decimal" value={display} onChange={event => {
    const element = event.currentTarget;
    const raw = element.value.replace(/,/g, '');
    if (!/^-?\d*(?:\.\d*)?$/.test(raw)) { element.value = display; return; }
    caret.current = element.value.slice(0, element.selectionStart ?? element.value.length).replace(/,/g, '').length;
    onValueChange(raw);
  }} />;
}
