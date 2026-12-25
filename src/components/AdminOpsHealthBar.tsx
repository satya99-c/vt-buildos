import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, RefreshCw, Trash2, X } from 'lucide-react';
import { getSupabaseCredentials } from '../lib/supabase';
import {
  clearOfflineQueue,
  flushOfflineQueue,
  getQueuedCount,
  getQueuedItems,
  QueuedMutation,
} from '../lib/offlineQueue';
import { fieldOpsActions, useFieldOps } from '../lib/fieldOpsStore';
import {
  replayQueuedSupabaseMutation,
  syncFromSupabase,
  useFieldOpsSyncStatus,
} from '../lib/fieldOpsSync';
import { useDialogA11y } from '../hooks/useDialogA11y';

function triggerDownload(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function csvCell(value: unknown): string {
  const str = String(value ?? '').replace(/"/g, '""');
  return `"${str}"`;
}

export const AdminOpsHealthBar: React.FC = () => {
  const ops = useFieldOps();
  const syncStatus = useFieldOpsSyncStatus();
  const { url, key } = getSupabaseCredentials();
  const dbConnected = Boolean(url && key);
  const [queued, setQueued] = useState<number>(() => getQueuedCount());
  const [queueItems, setQueueItems] = useState<QueuedMutation[]>(() => getQueuedItems());
  const [showOutbox, setShowOutbox] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [confirmReset, setConfirmReset] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 2600);
  };

  useEffect(() => {
    const syncNetwork = () => setIsOnline(navigator.onLine);
    const syncQueue = () => {
      setQueued(getQueuedCount());
      setQueueItems(getQueuedItems());
    };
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

  const outboxDialogRef = useDialogA11y(showOutbox, () => setShowOutbox(false));
  const resetDialogRef = useDialogA11y(confirmReset, () => setConfirmReset(false));

  const handleBackupJson = () => {
    const stamp = new Date().toISOString().slice(0, 10);
    const payload = {
      exportedAt: new Date().toISOString(),
      app: 'VT BuildOS',
      siteName: ops.siteName,
      data: ops,
    };
    triggerDownload(
      `vt-buildos-backup-${stamp}.json`,
      JSON.stringify(payload, null, 2),
      'application/json'
    );
    flashNotice('Full JSON backup downloaded');
  };

  const handleExportCsv = () => {
    const stamp = new Date().toISOString().slice(0, 10);
    const lines: string[] = [
      ['Section', 'Name / Ref', 'Category / Role', 'Status / Qty', 'Amount / Rate', 'Date / Note']
        .map(csvCell)
        .join(','),
    ];
    ops.workers.forEach((w) => {
      lines.push(['Worker', w.name, w.role || w.category, w.status, w.dailyWage, w.assignedSite || ops.siteName].map(csvCell).join(','));
    });
    ops.materials.forEach((m) => {
      lines.push(
        ['Inventory', m.name, m.category, `${m.closingStock} ${m.unit}`, m.unitRate, `Min ${m.minSafetyLevel}`]
          .map(csvCell)
          .join(',')
      );
    });
    ops.purchaseOrders.forEach((po) => {
      lines.push(
        ['PO', po.poNumber || po.id, po.supplier, po.status, po.totalAmount ?? po.amount ?? 0, po.deliveryDate || po.orderDate || po.date || '']
          .map(csvCell)
          .join(',')
      );
    });
    ops.boqProposals.forEach((b) => {
      lines.push(['BOQ Quote', b.refCode, b.clientName, `${b.totalBuiltUpArea} sq.ft`, b.grandTotal, b.projectName].map(csvCell).join(','));
    });
    ops.hazards.forEach((h) => {
      lines.push(['Safety', h.label, h.site, h.status, '', h.note].map(csvCell).join(','));
    });
    ops.journalEntries.forEach((j) => {
      lines.push(
        ['Journal', j.referenceNo || j.reference || j.id, j.type || j.account || 'Ledger', j.status || 'Posted', j.amount ?? j.debit ?? j.credit ?? 0, j.description]
          .map(csvCell)
          .join(',')
      );
    });
    triggerDownload(`vt-buildos-site-report-${stamp}.csv`, lines.join('\n'), 'text/csv;charset=utf-8;');
    flashNotice('Site report CSV downloaded');
  };

  const handleRetrySync = async () => {
    if (!isOnline) {
      flashNotice('Still offline — reconnect to sync');
      return;
    }
    setSyncing(true);
    const synced = await flushOfflineQueue(replayQueuedSupabaseMutation);
    const pullRes = dbConnected ? await syncFromSupabase() : null;
    setSyncing(false);
    setQueued(getQueuedCount());
    setQueueItems(getQueuedItems());
    if (pullRes && !pullRes.ok && pullRes.reason === 'error') {
      flashNotice(pullRes.error || 'Sync failed — check Supabase setup');
    } else if (pullRes?.error) {
      flashNotice(`Synced with warning: ${pullRes.error}`);
    } else if (synced > 0) {
      flashNotice(`Synced ${synced} queued update${synced === 1 ? '' : 's'}`);
    } else if (dbConnected) {
      flashNotice('Supabase synced');
    } else {
      flashNotice('Outbox is clear');
    }
  };

  const dbStatusLabel = !dbConnected
    ? 'Local Store (Demo)'
    : syncStatus.mode === 'syncing'
      ? 'Syncing…'
      : syncStatus.mode === 'error'
        ? 'Sync Error'
        : syncStatus.realtimeConnected
          ? 'Supabase Live · Realtime'
          : 'Supabase Live';

  const dbDotColor =
    !dbConnected || syncStatus.mode === 'error' || syncStatus.mode === 'offline'
      ? 'var(--vt-warn)'
      : 'var(--vt-ok)';

  return (
    <>
      <section
        className="vt-surface rounded-2xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs"
        aria-label="System health"
      >
        <div className="flex flex-wrap items-center gap-3 sm:gap-4">
          <span className="flex items-center gap-1.5" style={{ color: 'var(--vt-ink)' }}>
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: isOnline ? 'var(--vt-ok)' : 'var(--vt-warn)' }} />
            <span>{isOnline ? 'Online' : 'Offline Mode'}</span>
          </span>
          <span
            className="flex items-center gap-1.5"
            style={{ color: 'var(--vt-ink)' }}
            title={syncStatus.lastError || undefined}
          >
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: dbDotColor }} />
            <span>{dbStatusLabel}</span>
          </span>
          <button
            type="button"
            onClick={() => {
              setQueueItems(getQueuedItems());
              setShowOutbox(true);
            }}
            className="vt-num underline-offset-2 hover:underline cursor-pointer"
            style={{ color: queued > 0 ? 'var(--vt-warn)' : 'var(--vt-muted)' }}
          >
            Outbox: {queued} pending
          </button>
          {dbConnected && (
            <button
              type="button"
              onClick={() => void handleRetrySync()}
              disabled={syncing || syncStatus.mode === 'syncing'}
              className="vt-tactile px-2.5 py-1 rounded-lg text-[11px] font-medium cursor-pointer border inline-flex items-center gap-1.5 disabled:opacity-60"
              style={{ backgroundColor: 'var(--vt-bg)', borderColor: 'var(--vt-border)', color: 'var(--vt-ink)' }}
            >
              <RefreshCw
                className={`w-3 h-3 ${syncing || syncStatus.mode === 'syncing' ? 'animate-spin' : ''}`}
              />
              <span>Sync Now</span>
            </button>
          )}
          {notice && (
            <span className="text-[11px] font-medium" style={{ color: 'var(--vt-ok)' }}>
              {notice}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleBackupJson}
            className="vt-tactile px-3 py-1.5 rounded-lg text-[11px] font-medium cursor-pointer border inline-flex items-center gap-1.5"
            style={{ backgroundColor: 'var(--vt-bg)', borderColor: 'var(--vt-border)', color: 'var(--vt-ink)' }}
          >
            <Download className="w-3 h-3" />
            <span>Backup JSON</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="vt-tactile px-3 py-1.5 rounded-lg text-[11px] font-medium cursor-pointer border inline-flex items-center gap-1.5"
            style={{ backgroundColor: 'var(--vt-bg)', borderColor: 'var(--vt-border)', color: 'var(--vt-ink)' }}
          >
            <Download className="w-3 h-3" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="vt-tactile px-3 py-1.5 rounded-lg text-[11px] font-medium cursor-pointer border"
            style={{ backgroundColor: 'var(--vt-bg)', borderColor: 'var(--vt-border)', color: 'var(--vt-muted)' }}
          >
            Reset Demo Data
          </button>
        </div>
      </section>

      {showOutbox &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
            ref={outboxDialogRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby="outbox-drawer-title"
            onClick={() => setShowOutbox(false)}
          >
            <div
              className="vt-surface rounded-2xl p-5 max-w-md w-full space-y-4 shadow-2xl"
              style={{ backgroundColor: 'var(--vt-bg)', borderColor: 'var(--vt-border-strong)' }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b pb-3" style={{ borderColor: 'var(--vt-border)' }}>
                <div>
                  <h3 id="outbox-drawer-title" className="vt-display text-lg font-medium" style={{ color: 'var(--vt-ink)' }}>
                    Offline Sync Outbox
                  </h3>
                  <p className="text-[11px]" style={{ color: 'var(--vt-muted)' }}>
                    {isOnline ? 'Connection active — ready to flush queued edits.' : 'Offline — updates stay safe on device until reconnected.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowOutbox(false)}
                  aria-label="Close outbox drawer"
                  className="p-1.5 rounded-lg border cursor-pointer"
                  style={{ borderColor: 'var(--vt-border)', color: 'var(--vt-muted)' }}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="max-h-64 overflow-y-auto space-y-2 text-xs">
                {queueItems.length === 0 ? (
                  <p className="py-6 text-center" style={{ color: 'var(--vt-muted)' }}>
                    All site updates are synced. Nothing waiting in outbox.
                  </p>
                ) : (
                  queueItems.map((item) => (
                    <div
                      key={item.idempotencyKey}
                      className="rounded-xl p-3 border space-y-1"
                      style={{ backgroundColor: 'var(--vt-surface)', borderColor: 'var(--vt-border)' }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-semibold" style={{ color: 'var(--vt-ink)' }}>
                          {item.endpoint}
                        </span>
                        <span className="text-[10px] font-mono" style={{ color: 'var(--vt-muted)' }}>
                          {new Date(item.createdAt).toLocaleTimeString()}
                        </span>
                      </div>
                      <div className="text-[11px] truncate" style={{ color: 'var(--vt-muted)' }}>
                        Key: {item.idempotencyKey.slice(0, 14)}… · Attempts: {item.attempts}
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t" style={{ borderColor: 'var(--vt-border)' }}>
                <button
                  type="button"
                  disabled={queueItems.length === 0}
                  onClick={() => {
                    clearOfflineQueue();
                    setQueued(0);
                    setQueueItems([]);
                    flashNotice('Outbox cleared');
                  }}
                  className="vt-tactile px-3 py-1.5 rounded-xl text-[11px] font-medium border inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                  style={{ borderColor: 'var(--vt-border)', color: 'var(--vt-danger)' }}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear Queue</span>
                </button>
                <button
                  type="button"
                  disabled={syncing || !isOnline || queueItems.length === 0}
                  onClick={() => void handleRetrySync()}
                  className="vt-tactile vt-accent-btn px-4 py-1.5 rounded-xl text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
                  <span>{syncing ? 'Syncing…' : 'Retry Sync'}</span>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {confirmReset &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
            ref={resetDialogRef}
            tabIndex={-1}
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
          </div>,
          document.body
        )}
    </>
  );
};
