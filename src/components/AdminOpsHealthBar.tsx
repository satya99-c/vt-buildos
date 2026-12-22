import React, { useEffect, useState } from 'react';
import { getSupabaseCredentials } from '../lib/supabase';
import { getQueuedCount } from '../lib/offlineQueue';
import { fieldOpsActions } from '../lib/fieldOpsStore';

export const AdminOpsHealthBar: React.FC = () => {
  const { url, key } = getSupabaseCredentials();
  const dbConnected = Boolean(url && key);
  const [queued, setQueued] = useState<number>(() => getQueuedCount());
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    const syncNetwork = () => setIsOnline(navigator.onLine);
    const syncQueue = () => setQueued(getQueuedCount());
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'vt_offline_outbox_v1') syncQueue();
    };
    window.addEventListener('online', syncNetwork);
    window.addEventListener('offline', syncNetwork);
    window.addEventListener('vt:offline-queue', syncQueue);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('online', syncNetwork);
      window.removeEventListener('offline', syncNetwork);
      window.removeEventListener('vt:offline-queue', syncQueue);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  useEffect(() => {
    if (!confirmReset) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setConfirmReset(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [confirmReset]);

  return (
    <>
      <section
        className="vt-surface rounded-2xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs"
        aria-label="System health"
      >
        <div className="flex flex-wrap items-center gap-4">
          <span className="flex items-center gap-1.5" style={{ color: 'var(--vt-ink)' }}>
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: isOnline ? 'var(--vt-ok)' : 'var(--vt-warn)' }} />
            <span>{isOnline ? 'Online' : 'Offline Mode'}</span>
          </span>
          <span className="flex items-center gap-1.5" style={{ color: 'var(--vt-ink)' }}>
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: dbConnected ? 'var(--vt-ok)' : 'var(--vt-warn)' }} />
            <span>{dbConnected ? 'Supabase Live' : 'Local Store (Demo)'}</span>
          </span>
          <span className="vt-num" style={{ color: 'var(--vt-muted)' }}>
            Outbox: {queued} pending
          </span>
        </div>

        <button
          type="button"
          onClick={() => setConfirmReset(true)}
          className="vt-tactile px-3 py-1.5 rounded-lg text-[11px] font-medium cursor-pointer border"
          style={{ backgroundColor: 'var(--vt-bg)', borderColor: 'var(--vt-border)', color: 'var(--vt-muted)' }}
        >
          Reset Demo Data
        </button>
      </section>

      {confirmReset && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-demo-title"
          onClick={() => setConfirmReset(false)}
        >
          <div
            className="vt-surface rounded-2xl p-6 max-w-sm w-full space-y-4 shadow-2xl"
            style={{ backgroundColor: 'var(--vt-bg)', borderColor: 'var(--vt-border-strong)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-1.5">
              <h3 id="reset-demo-title" className="vt-display text-lg font-medium" style={{ color: 'var(--vt-ink)' }}>
                Reset demo site data?
              </h3>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--vt-muted)' }}>
                This restores local attendance, stock, approvals, tasks, and audit history back to defaults.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="vt-tactile px-4 py-2 rounded-xl text-xs font-medium cursor-pointer border"
                style={{ borderColor: 'var(--vt-border)', color: 'var(--vt-muted)' }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  fieldOpsActions.resetDemoState();
                  setConfirmReset(false);
                }}
                className="vt-tactile px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer border"
                style={{
                  backgroundColor: 'var(--vt-danger-bg)',
                  borderColor: 'var(--vt-danger-border)',
                  color: 'var(--vt-danger)',
                }}
              >
                Reset Data
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
