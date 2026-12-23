import React, { useEffect, useState } from 'react';
import { RefreshCw, X } from 'lucide-react';

export const SwUpdateToast: React.FC = () => {
  const [hasUpdate, setHasUpdate] = useState(false);

  useEffect(() => {
    const onUpdate = () => setHasUpdate(true);
    window.addEventListener('vt:sw-update', onUpdate);
    return () => window.removeEventListener('vt:sw-update', onUpdate);
  }, []);

  if (!hasUpdate) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[120] flex items-center gap-3 px-4 py-2.5 rounded-full shadow-2xl border text-xs"
      style={{
        backgroundColor: 'var(--vt-accent)',
        color: 'var(--vt-accent-ink)',
        borderColor: 'var(--vt-border-strong)',
      }}
    >
      <span className="font-medium whitespace-nowrap">New version available</span>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-bold text-[11px] cursor-pointer border"
        style={{
          backgroundColor: 'var(--vt-accent-ink)',
          color: 'var(--vt-accent)',
          borderColor: 'transparent',
        }}
      >
        <RefreshCw className="w-3 h-3" />
        <span>Reload</span>
      </button>
      <button
        type="button"
        onClick={() => setHasUpdate(false)}
        aria-label="Dismiss update notification"
        className="opacity-70 hover:opacity-100 cursor-pointer"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
