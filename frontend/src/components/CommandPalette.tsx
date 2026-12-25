import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api';
import { queryClient } from '../queryClient';
import type { Overview } from '../types';
import { CASE, STATE_LABEL } from './ui';
import { translate } from '../i18n/translate';

export interface PaletteCommand { id: string; group: string; label: string; hint?: string; keywords?: string; run: () => void }

function score(text: string, query: string): number {
  if (!query) return 1;
  const t = text.toLowerCase();
  const q = query.toLowerCase().trim();
  if (t.startsWith(q)) return 3;
  if (t.includes(q)) return 2;
  // every query word must appear somewhere
  return q.split(/\s+/).every((w) => t.includes(w)) ? 1 : 0;
}

export default function CommandPalette({ open, onClose, ov, commands, onOpenUnit, onOpenCase }: {
  open: boolean;
  onClose: () => void;
  ov: Overview | undefined;
  commands: PaletteCommand[];
  onOpenUnit: (id: string) => void;
  onOpenCase: (id: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const cases = useQuery({ queryKey: ['cases', 'all'], queryFn: ({ signal }) => api.cases(signal), enabled: open, staleTime: 15000 }, queryClient);

  useEffect(() => { if (open) { setQuery(''); setActive(0); requestAnimationFrame(() => input.current?.focus()); } }, [open]);

  const items = useMemo(() => {
    const all: PaletteCommand[] = [
      ...commands,
      ...(ov?.pumps ?? []).map((p) => ({
        id: `unit:${p.id}`, group: 'Mesin', label: `${p.id}, ${p.name}`, hint: p.danger_case ? 'Bahaya belum selesai' : STATE_LABEL[p.status.state] ?? p.status.state, keywords: `${p.location} ${p.model}`,
        run: () => onOpenUnit(p.id),
      })),
      ...(cases.data ?? []).slice(0, 40).map((c) => ({
        id: `case:${c.id}`, group: 'Masalah', label: `${c.id}${c.pump_id ? `, ${c.pump_id}` : ''}`, hint: CASE[c.status]?.[1] ?? c.status, keywords: c.summary ?? '',
        run: () => onOpenCase(c.id),
      })),
    ];
    return all
      .map((item) => ({ item, s: score([translate(item.label), item.label, item.keywords, translate(item.group), item.group].join(' '), query) }))
      .filter((x) => x.s > 0)
      .sort((a, b) => (query ? b.s - a.s : 0))
      .slice(0, 30)
      .map((x) => x.item);
  }, [commands, ov, cases.data, query, onOpenUnit, onOpenCase]);

  useEffect(() => { setActive(0); }, [query]);
  useEffect(() => { list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView?.({ block: 'nearest' }); }, [active]);

  if (!open) return null;
  const choose = (item: PaletteCommand | undefined) => { if (!item) return; onClose(); item.run(); };
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(items.length - 1, a + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
    else if (e.key === 'Enter') { e.preventDefault(); choose(items[active]); }
    else if (e.key === 'Escape') { e.preventDefault(); onClose(); }
  };

  let lastGroup = '';
  return (
    <div className="palette-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="palette" role="dialog" aria-modal="true" aria-label="Cari" onKeyDown={onKeyDown}>
        <div className="palette-input">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <input
            ref={input}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari mesin, masalah, atau halaman…"
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-list"
            aria-activedescendant={items[active] ? `pal-${items[active].id}` : undefined}
            aria-label="Cari"
          />
          <span className="kbd">Esc</span>
        </div>
        <ul className="palette-list" id="palette-list" role="listbox" ref={list}>
          {items.length === 0 && <li className="palette-group" role="presentation">Tidak ada yang cocok dengan “{query}”.</li>}
          {items.map((item, i) => {
            const header = item.group !== lastGroup ? item.group : null;
            lastGroup = item.group;
            return [
              header && <li key={`g-${header}-${i}`} className="palette-group" role="presentation">{header}</li>,
              <li
                key={item.id}
                id={`pal-${item.id}`}
                role="option"
                aria-selected={i === active}
                className="palette-item"
                onMouseMove={() => setActive(i)}
                onClick={() => choose(item)}
              >
                <span>{item.label}</span>
                {item.hint && <span className="hint">{item.hint}</span>}
              </li>,
            ];
          })}
        </ul>
        <div className="palette-foot"><span><span className="kbd">↑</span> <span className="kbd">↓</span> pilih</span><span><span className="kbd">Enter</span> buka</span><span><span className="kbd">Ctrl</span> <span className="kbd">K</span> buka dari mana saja</span></div>
      </div>
    </div>
  );
}
