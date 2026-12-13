import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSaveQueue } from '../src/app/hooks/saveQueue';
const deferred = () => {
  let resolve!: () => void; let reject!: (reason: Error) => void;
  const promise = new Promise<void>((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
};
describe('serial workspace save queue', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());
  it('acknowledges only after persistence succeeds', async () => {
    const request = deferred(); const ack = vi.fn();
    const queue = createSaveQueue({ save: () => request.promise, acknowledge: ack });
    queue.enqueue({ tasks: ['first'] }); await vi.advanceTimersByTimeAsync(120);
    expect(ack).not.toHaveBeenCalled(); request.resolve(); await vi.advanceTimersByTimeAsync(0);
    expect(ack).toHaveBeenCalledWith({ tasks: ['first'] }); queue.dispose();
  });
  it('serializes new edits behind in-flight saves', async () => {
    const request = deferred(); const save = vi.fn().mockImplementationOnce(() => request.promise).mockResolvedValue(undefined);
    const queue = createSaveQueue({ save, acknowledge: vi.fn() });
    queue.enqueue({ tasks: ['old'] }); await vi.advanceTimersByTimeAsync(120);
    queue.enqueue({ tasks: ['new'] }); await vi.advanceTimersByTimeAsync(1000);
    expect(save).toHaveBeenCalledTimes(1); request.resolve(); await vi.advanceTimersByTimeAsync(1);
    expect(save).toHaveBeenLastCalledWith({ tasks: ['new'] }); queue.dispose();
  });
  it('retries newest edits instead of replaying stale data', async () => {
    const request = deferred(); const save = vi.fn().mockImplementationOnce(() => request.promise).mockResolvedValue(undefined);
    const queue = createSaveQueue({ save, acknowledge: vi.fn() });
    queue.enqueue({ tasks: ['old'] }); await vi.advanceTimersByTimeAsync(120);
    queue.enqueue({ tasks: ['new'] }); request.reject(new Error('offline'));
    await vi.advanceTimersByTimeAsync(501);
    expect(save).toHaveBeenLastCalledWith({ tasks: ['new'] }); queue.dispose();
  });
  it('cancels pending work and callbacks on disposal', async () => {
    const save = vi.fn(); const queue = createSaveQueue({ save, acknowledge: vi.fn() });
    queue.enqueue({ tasks: [] }); queue.dispose(); await vi.runAllTimersAsync();
    expect(save).not.toHaveBeenCalled();
  });
});
