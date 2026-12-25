import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  clearOfflineQueue,
  enqueueMutation,
  flushOfflineQueue,
  getQueuedCount,
  getQueuedItems,
} from '../offlineQueue';

describe('offlineQueue', () => {
  beforeEach(() => {
    clearOfflineQueue();
    vi.restoreAllMocks();
  });

  it('enqueues mutations with unique idempotency keys and persists to localStorage', () => {
    const a = enqueueMutation('/api/field/attendance', { workerId: 'w-1', status: 'P' });
    const b = enqueueMutation('/api/field/materials', { materialId: 'm-1', delta: 10 });
    expect(a.idempotencyKey).not.toBe(b.idempotencyKey);
    expect(getQueuedCount()).toBe(2);
    expect(getQueuedItems().map((x) => x.endpoint)).toEqual([
      '/api/field/attendance',
      '/api/field/materials',
    ]);
  });

  it('clears the queue completely', () => {
    enqueueMutation('/api/field/tasks', { title: 'Check curing' });
    expect(getQueuedCount()).toBe(1);
    clearOfflineQueue();
    expect(getQueuedCount()).toBe(0);
  });

  it('flushes successful mutations and retains failed ones with incremented attempts', async () => {
    enqueueMutation('/api/ok', { n: 1 });
    enqueueMutation('/api/fail', { n: 2 });

    Object.defineProperty(globalThis.navigator, 'onLine', { configurable: true, value: true });

    const synced = await flushOfflineQueue(async (item) => item.endpoint === '/api/ok');
    expect(synced).toBe(1);

    const remaining = getQueuedItems();
    expect(remaining).toHaveLength(1);
    expect(remaining[0].endpoint).toBe('/api/fail');
    expect(remaining[0].attempts).toBe(1);
  });
});
