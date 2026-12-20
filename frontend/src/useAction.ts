import { useRef, useState } from 'react';
import { errorMessage } from './usePolling';
export { errorMessage };

/** Runs one server action at a time and keeps its error for display. */
export function useAction() {
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const run = async (fn: () => Promise<unknown>) => {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError('');
    try { await fn(); } catch (e: unknown) { setError(errorMessage(e)); } finally { lock.current = false; setBusy(false); }
  };
  return { busy, error, run };
}
