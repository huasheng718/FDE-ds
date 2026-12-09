import { useEffect, useRef } from 'react';

export function useWorkspacePersistence(enabled: boolean, save: () => Promise<void>, onError: (error: unknown) => void): void {
  const saveRef = useRef(save); saveRef.current = save; const errorRef = useRef(onError); errorRef.current = onError;
  useEffect(() => { if (!enabled) return; const timer = window.setTimeout(() => { void saveRef.current().catch((error) => errorRef.current(error)); }, 120); return () => window.clearTimeout(timer); }, [enabled]);
}
