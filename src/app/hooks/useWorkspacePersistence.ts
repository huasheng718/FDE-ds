import { useEffect, useRef, type MutableRefObject } from 'react';
import type { UserRole } from '@/src/types/fde';
import type { WorkspaceCollections } from '@/src/server/db';

export interface UseWorkspacePersistenceOptions {
  enabled: boolean;
  snapshot: WorkspaceCollections;
  role: UserRole;
  lastSyncedRef: MutableRefObject<Partial<WorkspaceCollections>>;
  save: (delta: Partial<WorkspaceCollections>) => Promise<void>;
  onSaving?: () => void;
  onSaved?: () => void;
  onFailed?: (error: unknown) => void;
  debounceMs?: number;
  maxRetries?: number;
}

export function computeWorkspaceDelta(
  snapshot: WorkspaceCollections,
  lastSynced: Partial<WorkspaceCollections>,
  role: UserRole,
): Partial<WorkspaceCollections> {
  const delta: Partial<WorkspaceCollections> = {};
  (Object.keys(snapshot) as Array<keyof WorkspaceCollections>).forEach((key) => {
    if (role === 'bp_viewer' && key !== 'notifications') return;
    if (snapshot[key] !== lastSynced[key]) {
      (delta as Record<string, unknown>)[key] = snapshot[key];
    }
  });
  return delta;
}

export function useWorkspacePersistence(options: UseWorkspacePersistenceOptions): void {
  const {
    enabled,
    snapshot,
    role,
    lastSyncedRef,
    save,
    onSaving,
    onSaved,
    onFailed,
    debounceMs = 120,
    maxRetries = 2,
  } = options;
  const retryRef = useRef(0);
  const handlersRef = useRef({ save, onSaving, onSaved, onFailed });
  handlersRef.current = { save, onSaving, onSaved, onFailed };

  useEffect(() => {
    if (!enabled) return;
    const delta = computeWorkspaceDelta(snapshot, lastSyncedRef.current, role);
    const changedKeys = Object.keys(delta) as Array<keyof WorkspaceCollections>;
    if (changedKeys.length === 0) return;

    const timer = window.setTimeout(() => {
      changedKeys.forEach((key) => {
        (lastSyncedRef.current as Record<string, unknown>)[key] = delta[key];
      });
      handlersRef.current.onSaving?.();
      const commit = async (): Promise<void> => {
        try {
          await handlersRef.current.save(delta);
          retryRef.current = 0;
          handlersRef.current.onSaved?.();
        } catch (error) {
          const attempt = retryRef.current;
          if (attempt < maxRetries) {
            retryRef.current = attempt + 1;
            window.setTimeout(() => void commit(), 500 * 2 ** attempt);
            return;
          }
          handlersRef.current.onFailed?.(error);
        }
      };
      void commit();
    }, debounceMs);

    return () => window.clearTimeout(timer);
  }, [enabled, snapshot, role, lastSyncedRef, debounceMs, maxRetries]);
}
