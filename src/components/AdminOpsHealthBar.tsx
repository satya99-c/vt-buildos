import React, { useState, useEffect } from 'react';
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

  useEffect(() => {
    const syncHealth = () => {
      setIsOnline(typeof navigator !== 'undefined' ? navigator.onLine : true);
      setQueued(getQueuedCount());
    };
    window.addEventListener('online', syncHealth);
    window.addEventListener('offline', syncHealth);
    window.addEventListener('storage', syncHealth);
    return () => {
      window.removeEventListener('online', syncHealth);
      window.removeEventListener('offline', syncHealth);
      window.removeEventListener('storage', syncHealth);
    };
  }, []);

  return (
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
        onClick={() => {
          if (window.confirm('Reset local demo attendance, stock, approvals & tasks to defaults?')) {
            fieldOpsActions.resetDemoState();
          }
        }}
        className="vt-tactile px-3 py-1.5 rounded-lg text-[11px] font-medium cursor-pointer border"
        style={{ backgroundColor: 'var(--vt-bg)', borderColor: 'var(--vt-border)', color: 'var(--vt-muted)' }}
      >
        Reset Demo Data
      </button>
    </section>
  );
};
