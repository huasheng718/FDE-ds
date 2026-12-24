import { useEffect, useRef, type MutableRefObject } from 'react';
import type { UserRole } from '@/types/fde';
import type { WorkspaceCollections } from '@/server/db';
import { createSaveQueue } from './saveQueue';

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
  snapshot: WorkspaceCollections, lastSynced: Partial<WorkspaceCollections>, role: UserRole,
): Partial<WorkspaceCollections> {
  const delta: Partial<WorkspaceCollections> = {};
  (Object.keys(snapshot) as Array<keyof WorkspaceCollections>).forEach(key => {
    if (role === 'bp_viewer' && key !== 'notifications') return;
    // 知识目录由 fde-agent 仓库同步维护，客户端不从通用提交回写。
    if (key === 'knowledgeLayers') return;
    if (snapshot[key] !== lastSynced[key]) {
      (delta as Record<string, unknown>)[key] = snapshot[key];
    }
  });
  return delta;
}

export function useWorkspacePersistence(options: UseWorkspacePersistenceOptions): void {
  const latest = useRef(options);
  latest.current = options;
  const queue = useRef<ReturnType<typeof createSaveQueue<Record<string, unknown>>> | null>(null);
  const { enabled, role, lastSyncedRef, debounceMs, maxRetries, snapshot } = options;
  useEffect(() => {
    if (!enabled) return;
    const writer = createSaveQueue<Record<string, unknown>>({
      save: delta => latest.current.save(delta as Partial<WorkspaceCollections>),
      acknowledge: delta => Object.assign(lastSyncedRef.current, delta),
      onSaving: () => latest.current.onSaving?.(),
      onSaved: () => latest.current.onSaved?.(),
      onFailed: error => latest.current.onFailed?.(error),
      debounceMs, maxRetries,
    });
    queue.current = writer;
    return () => { writer.dispose(); queue.current = null; };
  }, [enabled, role, lastSyncedRef, debounceMs, maxRetries]);
  useEffect(() => {
    if (enabled) queue.current?.enqueue(computeWorkspaceDelta(snapshot, lastSyncedRef.current, role));
  }, [enabled, snapshot, role, lastSyncedRef, debounceMs, maxRetries]);
}
