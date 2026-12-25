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

const MAX_ATTEMPTS = 5;

function readQueue(): QueuedMutation[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as QueuedMutation[]) : [];
  } catch {
    return [];
  }
}

function writeQueue(items: QueuedMutation[]): boolean {
  if (typeof window === 'undefined') return false;
  try {
    window.localStorage.setItem(QUEUE_KEY, JSON.stringify(items));
    window.dispatchEvent(new CustomEvent('vt:offline-queue', { detail: { count: items.length } }));
    return true;
  } catch {
    return false;
  }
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
  if (!writeQueue(next)) {
    throw new Error('Offline outbox storage full; unable to persist mutation');
  }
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
let remoteFlushActive = false;

export async function flushOfflineQueue(
  handler: (item: QueuedMutation) => Promise<boolean>
): Promise<number> {
  if (typeof window === 'undefined' || isFlushing || remoteFlushActive || !navigator.onLine) return 0;
  isFlushing = true;

  const channel =
    typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(CHANNEL_NAME) : null;
  if (channel) {
    channel.onmessage = (event: MessageEvent) => {
      if (event.data?.type === 'flush-start') remoteFlushActive = true;
      if (event.data?.type === 'flush-done') remoteFlushActive = false;
    };
  }

  let synced = 0;
  try {
    const snapshot = readQueue();
    if (snapshot.length === 0) return 0;

    channel?.postMessage({ type: 'flush-start', count: snapshot.length });
    const processedIds = new Set(snapshot.map((i) => i.idempotencyKey));
    const retried: QueuedMutation[] = [];

    for (const item of snapshot) {
      if (item.attempts >= MAX_ATTEMPTS) continue;
      try {
        const ok = await handler(item);
        if (ok) {
          synced += 1;
        } else if (item.attempts + 1 < MAX_ATTEMPTS) {
          retried.push({ ...item, attempts: item.attempts + 1 });
        }
      } catch {
        if (item.attempts + 1 < MAX_ATTEMPTS) {
          retried.push({ ...item, attempts: item.attempts + 1 });
        }
      }
    }

    // Re-read to preserve mutations enqueued while the async flush was running
    const newlyAdded = readQueue().filter((item) => !processedIds.has(item.idempotencyKey));
    const remaining = [...retried, ...newlyAdded];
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
    const register = () => {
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
    };
    if (document.readyState === 'complete') {
      register();
    } else {
      window.addEventListener('load', register, { once: true });
    }
  }
}
