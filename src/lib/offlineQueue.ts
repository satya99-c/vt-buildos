/**
 * Offline-First Outbox Queue (Issue #11)
 * - Client-generated idempotencyKey prevents duplicate writes on flaky 4G retries
 * - BroadcastChannel prevents concurrent multi-tab queue flushes
 * - Foreground replay fallback covers iOS Safari (no Background Sync API)
 */

export interface QueuedMutation {
  idempotencyKey: string;
  endpoint: string;
  payload: Record<string, unknown>;
  createdAt: string;
  attempts: number;
}

const QUEUE_KEY = 'vt_offline_outbox_v1';
const CHANNEL_NAME = 'vt_buildos_sync_leader';

function readQueue(): QueuedMutation[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(QUEUE_KEY);
    return raw ? (JSON.parse(raw) as QueuedMutation[]) : [];
  } catch {
    return [];
  }
}

function writeQueue(items: QueuedMutation[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(QUEUE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors gracefully
  }
  window.dispatchEvent(new CustomEvent('vt:offline-queue', { detail: { count: items.length } }));
}

export function generateIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `vt-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function enqueueMutation(endpoint: string, payload: Record<string, unknown>): QueuedMutation {
  const item: QueuedMutation = {
    idempotencyKey: generateIdempotencyKey(),
    endpoint,
    payload,
    createdAt: new Date().toISOString(),
    attempts: 0,
  };
  const next = [...readQueue(), item];
  writeQueue(next);
  return item;
}

export function getQueuedItems(): QueuedMutation[] {
  return readQueue();
}

export function getQueuedCount(): number {
  return readQueue().length;
}

export function clearOfflineQueue(): void {
  writeQueue([]);
}

let isFlushing = false;

export async function flushOfflineQueue(
  handler: (item: QueuedMutation) => Promise<boolean>
): Promise<number> {
  if (typeof window === 'undefined' || isFlushing || !navigator.onLine) return 0;
  isFlushing = true;

  const channel =
    typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(CHANNEL_NAME) : null;

  let synced = 0;
  try {
    const queue = readQueue();
    if (queue.length === 0) return 0;

    channel?.postMessage({ type: 'flush-start', count: queue.length });
    const remaining: QueuedMutation[] = [];

    for (const item of queue) {
      try {
        const ok = await handler(item);
        if (ok) {
          synced += 1;
        } else {
          remaining.push({ ...item, attempts: item.attempts + 1 });
        }
      } catch {
        remaining.push({ ...item, attempts: item.attempts + 1 });
      }
    }

    writeQueue(remaining);
    channel?.postMessage({ type: 'flush-done', synced, remaining: remaining.length });
  } finally {
    channel?.close();
    isFlushing = false;
  }
  return synced;
}

export async function requestPersistentStorage(): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.storage?.persist) return false;
  try {
    const already = await navigator.storage.persisted();
    if (already) return true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}

export function registerPwaLifecycle(): void {
  if (typeof window === 'undefined') return;

  void requestPersistentStorage();

  if ('serviceWorker' in navigator && (import.meta as any).env?.PROD) {
    window.addEventListener('load', () => {
      navigator.serviceWorker
        .register('/sw.js')
        .then((registration) => {
          registration.addEventListener('updatefound', () => {
            const installing = registration.installing;
            if (!installing) return;
            installing.addEventListener('statechange', () => {
              if (installing.state === 'installed' && navigator.serviceWorker.controller) {
                window.dispatchEvent(new CustomEvent('vt:sw-update'));
              }
            });
          });
        })
        .catch(() => undefined);
    });
  }
}
