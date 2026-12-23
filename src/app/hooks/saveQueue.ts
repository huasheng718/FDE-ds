type Snapshot = Record<string, unknown>;
export interface SaveQueueOptions<T extends Snapshot> {
  save: (delta: Partial<T>) => Promise<void>;
  acknowledge: (delta: Partial<T>) => void;
  onSaving?: () => void;
  onSaved?: () => void;
  onFailed?: (error: unknown) => void;
  debounceMs?: number;
  maxRetries?: number;
}

/** One request at a time; failed snapshots are merged behind newer edits. */
export function createSaveQueue<T extends Snapshot>(options: SaveQueueOptions<T>) {
  let pending: Partial<T> = {};
  let active = false;
  let disposed = false;
  let retries = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const hasPending = () => Object.keys(pending).length > 0;
  const schedule = (delay: number) => {
    clearTimeout(timer);
    timer = setTimeout(() => void flush(), delay);
  };
  async function flush(): Promise<void> {
    if (active || disposed || !hasPending()) return;
    const payload = pending;
    pending = {};
    active = true;
    options.onSaving?.();
    try {
      await options.save(payload);
      if (disposed) return;
      options.acknowledge(payload);
      retries = 0;
      if (hasPending()) schedule(0);
      else options.onSaved?.();
    } catch (error) {
      if (disposed) return;
      pending = { ...payload, ...pending };
      if (retries < (options.maxRetries ?? 2)) {
        schedule(500 * 2 ** retries++);
      } else {
        retries = 0;
        options.onFailed?.(error);
      }
    } finally {
      active = false;
    }
  }
  return {
    enqueue(delta: Partial<T>) {
      if (disposed || !Object.keys(delta).length) return;
      pending = { ...pending, ...delta };
      if (!active) schedule(options.debounceMs ?? 120);
    },
    dispose() { disposed = true; pending = {}; clearTimeout(timer); },
  };
}
