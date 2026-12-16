import { useEffect, useId, useRef, type ReactNode } from 'react';

/** Modal that sits at the bottom on phones and in the middle on larger screens. */
export default function Sheet({ title, children, closeLabel = 'Mengerti', onClose, wide = false }: { title: string; children: ReactNode; closeLabel?: string | null; onClose: () => void; wide?: boolean }) {
  const id = useId();
  const box = useRef<HTMLElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    box.current?.focus();
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { close.current(); return; }
      if (event.key !== 'Tab' || !box.current) return;
      const stops = [...box.current.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], input, select, textarea, summary')];
      if (!stops.length) return;
      const edge = event.shiftKey ? stops[0] : stops[stops.length - 1];
      if (document.activeElement === edge || document.activeElement === box.current && event.shiftKey) { event.preventDefault(); (event.shiftKey ? stops[stops.length - 1] : stops[0]).focus(); }
    };
    window.addEventListener('keydown', key);
    return () => { window.removeEventListener('keydown', key); previous?.focus(); };
  }, []);
  return <div className="sheet-backdrop" role="presentation" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
    <section ref={box} tabIndex={-1} className={`sheet${wide ? ' is-wide' : ''}`} role="dialog" aria-modal="true" aria-labelledby={id}>
      <h2 id={id}>{title}</h2>{children}
      {closeLabel && <button type="button" className="btn primary big" onClick={onClose}>{closeLabel}</button>}
    </section>
  </div>;
}
