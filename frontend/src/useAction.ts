import { useRef, useState } from 'react';
import { errorMessage } from './usePolling';
export { errorMessage };

/** Runs one server action at a time and keeps its error for display. Call `saved` once the server has stored the change: `busy` still covers the reload after it, `saving` does not. */
export function useAction() {
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const run = async (fn: (saved: () => void) => Promise<unknown>) => {
    if (lock.current) return;
    lock.current = true; setBusy(true); setSaving(true); setError('');
    try { await fn(() => setSaving(false)); } catch (e: unknown) { setError(errorMessage(e)); } finally { lock.current = false; setBusy(false); setSaving(false); }
  };
  return { busy, saving, error, run };
}
