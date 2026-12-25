import { useSyncExternalStore } from 'react';
import type { InventoryItem, JournalEntry, PurchaseOrder, WorkerAttendance } from '../types';
import type { ApprovalItem, BOQProposal, ClientLead, FieldTask } from './fieldOpsStore';
import { enqueueMutation, type QueuedMutation } from './offlineQueue';
import {
  dbFetchApprovals,
  dbFetchBoqEstimates,
  dbFetchJournalEntries,
  dbFetchLeads,
  dbFetchMaterials,
  dbFetchPurchaseOrders,
  dbFetchSiteTasks,
  dbFetchWorkers,
  dbInsertApproval,
  dbInsertBoqEstimate,
  dbInsertJournalEntry,
  dbInsertLead,
  dbInsertMaterial,
  dbInsertPurchaseOrder,
  dbInsertSiteTask,
  dbInsertWorker,
  dbUpdateApprovalDecision,
  dbUpdateMaterialStock,
  dbUpdatePurchaseOrderStatus,
  dbUpdateSiteTaskStatus,
  dbUpdateWorkerAttendance,
  getLastSupabaseError,
  getSupabase,
  type DbError,
  type NewJournalEntryInput,
  type NewPurchaseOrderInput,
} from './supabase';

export type SyncMode = 'demo' | 'idle' | 'syncing' | 'synced' | 'offline' | 'error';

export interface FieldOpsSyncCounts {
  workers: number;
  materials: number;
  approvals: number;
  tasks: number;
  leads: number;
  journalEntries: number;
  purchaseOrders: number;
  boqProposals: number;
}

export interface FieldOpsSyncStatus {
  mode: SyncMode;
  configured: boolean;
  realtimeConnected: boolean;
  lastSyncedAt: string | null;
  lastError: string | null;
  syncedCounts: FieldOpsSyncCounts;
}

export interface RemoteHydrationPayload {
  workers?: WorkerAttendance[];
  materials?: InventoryItem[];
  approvals?: ApprovalItem[];
  tasks?: FieldTask[];
  leads?: ClientLead[];
  journalEntries?: JournalEntry[];
  purchaseOrders?: PurchaseOrder[];
  boqProposals?: BOQProposal[];
}

export type ReconcilableEntity =
  | 'worker'
  | 'material'
  | 'approval'
  | 'task'
  | 'lead'
  | 'journal'
  | 'po'
  | 'boq';

export interface FieldOpsSyncBridge {
  getActiveSiteName: () => string;
  hydrateFromRemote: (payload: RemoteHydrationPayload) => void;
  reconcileRemoteId: (entity: ReconcilableEntity, tempId: string, realId: string) => void;
}

export type SyncMutation =
  | { type: 'worker_status'; workerId: string; status: 'P' | 'H' | 'A'; toPayToday: number; site: string }
  | { type: 'worker_insert'; tempId: string; worker: Omit<WorkerAttendance, 'id'> }
  | { type: 'material_stock'; materialId: string; purchased: number; issued: number; site: string }
  | { type: 'material_insert'; tempId: string; material: Omit<InventoryItem, 'id' | 'closingStock'> }
  | {
      type: 'approval_insert';
      tempId: string;
      approval: Omit<ApprovalItem, 'id' | 'createdAt' | 'status'> & { status?: ApprovalItem['status'] };
    }
  | { type: 'approval_decide'; id: string; status: 'approved' | 'returned'; decisionNote?: string }
  | {
      type: 'task_insert';
      tempId: string;
      site: string;
      task: {
        title: string;
        block?: string;
        bucket?: FieldTask['bucket'];
        photoDataUrl?: string;
        createdBy?: string;
      };
    }
  | { type: 'task_status'; id: string; status: 'open' | 'done' }
  | { type: 'lead_insert'; tempId: string; lead: Omit<ClientLead, 'id' | 'dateAdded'> }
  | { type: 'journal_insert'; tempId: string; entry: NewJournalEntryInput }
  | { type: 'po_insert'; tempId: string; po: NewPurchaseOrderInput }
  | { type: 'po_status'; id: string; status: PurchaseOrder['status'] }
  | { type: 'boq_insert'; tempId: string; proposal: Omit<BOQProposal, 'id' | 'savedAt'> };

const EMPTY_COUNTS: FieldOpsSyncCounts = {
  workers: 0,
  materials: 0,
  approvals: 0,
  tasks: 0,
  leads: 0,
  journalEntries: 0,
  purchaseOrders: 0,
  boqProposals: 0,
};

function createInitialStatus(): FieldOpsSyncStatus {
  const configured = Boolean(getSupabase());
  return {
    mode: configured ? 'idle' : 'demo',
    configured,
    realtimeConnected: false,
    lastSyncedAt: null,
    lastError: null,
    syncedCounts: { ...EMPTY_COUNTS },
  };
}

let bridge: FieldOpsSyncBridge | null = null;
let status: FieldOpsSyncStatus = createInitialStatus();
const listeners = new Set<() => void>();

interface RealtimeChannelLike {
  on: (...args: unknown[]) => RealtimeChannelLike;
  subscribe: (callback?: (channelStatus: string) => void) => RealtimeChannelLike;
  unsubscribe?: () => unknown;
}

let activeChannel: RealtimeChannelLike | null = null;
let realtimeDebounceTimer: ReturnType<typeof setTimeout> | null = null;

function updateStatus(patch: Partial<FieldOpsSyncStatus>): void {
  status = { ...status, ...patch };
  listeners.forEach((l) => l());
}

export function registerFieldOpsSyncBridge(nextBridge: FieldOpsSyncBridge): void {
  bridge = nextBridge;
}

export function getFieldOpsSyncStatus(): FieldOpsSyncStatus {
  return status;
}

export function useFieldOpsSyncStatus(): FieldOpsSyncStatus {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => status,
    () => status
  );
}

export function resetFieldOpsSyncStatus(): void {
  stopFieldOpsRealtime();
  status = createInitialStatus();
  listeners.forEach((l) => l());
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string): boolean {
  return UUID_RE.test(value);
}

const NON_RETRYABLE_CODES = new Set(['42501', 'VALIDATION_ERROR', '23514', '23505', '22P02']);

function formatDbError(err: DbError | null, fallback: string): string {
  if (!err) return fallback;
  return err.hint || err.message || fallback;
}

function isRetryableError(err: DbError | null): boolean {
  if (!err) return true;
  return !NON_RETRYABLE_CODES.has(err.code);
}

interface RemoteMutationOutcome {
  ok: boolean;
  skipped?: boolean;
  retryable: boolean;
  error?: string;
}

function failFromDbError(err: DbError | null, fallback: string): RemoteMutationOutcome {
  return {
    ok: false,
    retryable: isRetryableError(err),
    error: formatDbError(err, fallback),
  };
}

async function executeRemoteMutation(mutation: SyncMutation): Promise<RemoteMutationOutcome> {
  try {
    switch (mutation.type) {
      case 'worker_status': {
        if (!isUuid(mutation.workerId)) return { ok: true, skipped: true, retryable: false };
        const ok = await dbUpdateWorkerAttendance(mutation.workerId, mutation.status, mutation.toPayToday);
        return ok
          ? { ok: true, retryable: false }
          : failFromDbError(getLastSupabaseError(), 'Failed to update worker attendance.');
      }

      case 'worker_insert': {
        const created = await dbInsertWorker(mutation.worker);
        if (!created) {
          return failFromDbError(getLastSupabaseError(), 'Failed to save worker to Supabase.');
        }
        bridge?.reconcileRemoteId('worker', mutation.tempId, created.id);
        return { ok: true, retryable: false };
      }

      case 'material_stock': {
        if (!isUuid(mutation.materialId)) return { ok: true, skipped: true, retryable: false };
        const res = await dbUpdateMaterialStock(mutation.materialId, mutation.purchased, mutation.issued);
        return res.ok
          ? { ok: true, retryable: false }
          : failFromDbError(res.error, 'Failed to update material stock.');
      }

      case 'material_insert': {
        const created = await dbInsertMaterial(mutation.material);
        if (!created) {
          return failFromDbError(getLastSupabaseError(), 'Failed to save material to Supabase.');
        }
        bridge?.reconcileRemoteId('material', mutation.tempId, created.id);
        return { ok: true, retryable: false };
      }

      case 'approval_insert': {
        const res = await dbInsertApproval(mutation.approval);
        if (!res.ok) return failFromDbError(res.error, 'Failed to save approval.');
        bridge?.reconcileRemoteId('approval', mutation.tempId, res.data.id);
        return { ok: true, retryable: false };
      }

      case 'approval_decide': {
        if (!isUuid(mutation.id)) return { ok: true, skipped: true, retryable: false };
        const res = await dbUpdateApprovalDecision(mutation.id, mutation.status, mutation.decisionNote);
        return res.ok
          ? { ok: true, retryable: false }
          : failFromDbError(res.error, 'Failed to update approval decision.');
      }

      case 'task_insert': {
        const res = await dbInsertSiteTask({ site: mutation.site, ...mutation.task });
        if (!res.ok) return failFromDbError(res.error, 'Failed to save task.');
        bridge?.reconcileRemoteId('task', mutation.tempId, res.data.id);
        return { ok: true, retryable: false };
      }

      case 'task_status': {
        if (!isUuid(mutation.id)) return { ok: true, skipped: true, retryable: false };
        const res = await dbUpdateSiteTaskStatus(mutation.id, mutation.status);
        return res.ok
          ? { ok: true, retryable: false }
          : failFromDbError(res.error, 'Failed to update task status.');
      }

      case 'lead_insert': {
        const res = await dbInsertLead(mutation.lead);
        if (!res.ok) return failFromDbError(res.error, 'Failed to save lead.');
        bridge?.reconcileRemoteId('lead', mutation.tempId, res.data.id);
        return { ok: true, retryable: false };
      }

      case 'journal_insert': {
        const res = await dbInsertJournalEntry(mutation.entry);
        if (!res.ok) return failFromDbError(res.error, 'Failed to save journal entry.');
        bridge?.reconcileRemoteId('journal', mutation.tempId, res.data.id);
        return { ok: true, retryable: false };
      }

      case 'po_insert': {
        const res = await dbInsertPurchaseOrder(mutation.po);
        if (!res.ok) return failFromDbError(res.error, 'Failed to save purchase order.');
        bridge?.reconcileRemoteId('po', mutation.tempId, res.data.id);
        return { ok: true, retryable: false };
      }

      case 'po_status': {
        if (!isUuid(mutation.id)) return { ok: true, skipped: true, retryable: false };
        const res = await dbUpdatePurchaseOrderStatus(mutation.id, mutation.status);
        return res.ok
          ? { ok: true, retryable: false }
          : failFromDbError(res.error, 'Failed to update purchase order status.');
      }

      case 'boq_insert': {
        const res = await dbInsertBoqEstimate(mutation.proposal);
        if (!res.ok) return failFromDbError(res.error, 'Failed to save BOQ estimate.');
        bridge?.reconcileRemoteId('boq', mutation.tempId, res.data.id);
        return { ok: true, retryable: false };
      }
    }
  } catch (err) {
    return {
      ok: false,
      retryable: true,
      error: err instanceof Error ? err.message : 'Unexpected sync error.',
    };
  }
}

function enqueueSyncMutation(mutation: SyncMutation): void {
  try {
    enqueueMutation(`supabase:${mutation.type}`, mutation as unknown as Record<string, unknown>);
  } catch {
    // Ignore storage-full errors gracefully so optimistic local updates never break UI.
  }
}

export async function pushOptimisticMutation(mutation: SyncMutation): Promise<boolean> {
  if (!getSupabase()) {
    if (status.mode !== 'demo' || status.configured) {
      updateStatus({ mode: 'demo', configured: false, realtimeConnected: false, lastError: null });
    }
    return true;
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    enqueueSyncMutation(mutation);
    updateStatus({ mode: 'offline', configured: true });
    return false;
  }

  const outcome = await executeRemoteMutation(mutation);
  if (outcome.ok) {
    if (!outcome.skipped) {
      updateStatus({
        mode: 'synced',
        configured: true,
        lastSyncedAt: new Date().toISOString(),
        lastError: null,
      });
    }
    return true;
  }

  if (outcome.retryable) {
    enqueueSyncMutation(mutation);
  }
  updateStatus({
    mode: 'error',
    configured: true,
    lastError: outcome.error || 'Failed to sync change to Supabase.',
  });
  return false;
}

export async function replayQueuedSupabaseMutation(item: QueuedMutation): Promise<boolean> {
  if (!item.endpoint.startsWith('supabase:')) {
    return true;
  }
  if (!getSupabase()) {
    return false;
  }
  const outcome = await executeRemoteMutation(item.payload as unknown as SyncMutation);
  if (outcome.ok) {
    return true;
  }
  updateStatus({
    mode: 'error',
    configured: true,
    lastError: outcome.error || 'Failed to replay queued Supabase update.',
  });
  // Drop non-retryable errors (e.g., RLS 42501 / check constraint) to avoid infinite retry loops.
  return !outcome.retryable;
}

export async function syncFromSupabase(
  siteOverride?: string
): Promise<{ ok: boolean; reason?: 'not_configured' | 'offline' | 'error'; error?: string }> {
  if (!getSupabase()) {
    updateStatus({ mode: 'demo', configured: false, realtimeConnected: false, lastError: null });
    return { ok: false, reason: 'not_configured' };
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    updateStatus({ mode: 'offline', configured: true });
    return { ok: false, reason: 'offline' };
  }

  updateStatus({ mode: 'syncing', configured: true });
  const activeSite = siteOverride || bridge?.getActiveSiteName() || 'VT Grandeur Luxury Towers';
  const activeSiteLower = activeSite.toLowerCase();

  try {
    const [
      workersRes,
      materialsRes,
      approvalsRes,
      tasksRes,
      leadsRes,
      journalsRes,
      posRes,
      boqRes,
    ] = await Promise.all([
      dbFetchWorkers().then((data) => ({ data, error: data === null ? getLastSupabaseError() : null })),
      dbFetchMaterials().then((data) => ({ data, error: data === null ? getLastSupabaseError() : null })),
      dbFetchApprovals({ site: activeSite }),
      dbFetchSiteTasks({ site: activeSite }),
      dbFetchLeads(),
      dbFetchJournalEntries(),
      dbFetchPurchaseOrders(),
      dbFetchBoqEstimates(),
    ]);

    let successes = 0;
    let firstError: string | null = null;
    const recordErr = (err: DbError | null, fallback: string) => {
      if (!firstError) firstError = formatDbError(err, fallback);
    };

    const payload: RemoteHydrationPayload = {};
    const counts: FieldOpsSyncCounts = { ...EMPTY_COUNTS };

    if (workersRes.data !== null) {
      successes += 1;
      const matching = workersRes.data.filter(
        (w) => (w.assignedSite || '').trim().toLowerCase() === activeSiteLower
      );
      const selected = matching.length > 0 ? matching : workersRes.data;
      counts.workers = selected.length;
      if (selected.length > 0) payload.workers = selected;
    } else {
      recordErr(workersRes.error, 'Failed to fetch workers.');
    }

    if (materialsRes.data !== null) {
      successes += 1;
      counts.materials = materialsRes.data.length;
      if (materialsRes.data.length > 0) payload.materials = materialsRes.data;
    } else {
      recordErr(materialsRes.error, 'Failed to fetch materials.');
    }

    if (approvalsRes.ok) {
      successes += 1;
      counts.approvals = approvalsRes.data.length;
      if (approvalsRes.data.length > 0) payload.approvals = approvalsRes.data;
    } else {
      recordErr(approvalsRes.error, 'Failed to fetch approvals.');
    }

    if (tasksRes.ok) {
      successes += 1;
      counts.tasks = tasksRes.data.length;
      if (tasksRes.data.length > 0) payload.tasks = tasksRes.data;
    } else {
      recordErr(tasksRes.error, 'Failed to fetch tasks.');
    }

    if (leadsRes.ok) {
      successes += 1;
      counts.leads = leadsRes.data.length;
      if (leadsRes.data.length > 0) payload.leads = leadsRes.data;
    } else {
      recordErr(leadsRes.error, 'Failed to fetch CRM leads.');
    }

    if (journalsRes.ok) {
      successes += 1;
      counts.journalEntries = journalsRes.data.length;
      if (journalsRes.data.length > 0) payload.journalEntries = journalsRes.data;
    } else {
      recordErr(journalsRes.error, 'Failed to fetch journal entries.');
    }

    if (posRes.ok) {
      successes += 1;
      counts.purchaseOrders = posRes.data.length;
      if (posRes.data.length > 0) payload.purchaseOrders = posRes.data;
    } else {
      recordErr(posRes.error, 'Failed to fetch purchase orders.');
    }

    if (boqRes.ok) {
      successes += 1;
      counts.boqProposals = boqRes.data.length;
      if (boqRes.data.length > 0) payload.boqProposals = boqRes.data;
    } else {
      recordErr(boqRes.error, 'Failed to fetch BOQ estimates.');
    }

    if (successes === 0) {
      const errorMsg = firstError || 'Failed to sync with Supabase.';
      updateStatus({ mode: 'error', configured: true, lastError: errorMsg });
      return { ok: false, reason: 'error', error: errorMsg };
    }

    if (Object.keys(payload).length > 0) {
      bridge?.hydrateFromRemote(payload);
    }

    updateStatus({
      mode: 'synced',
      configured: true,
      lastSyncedAt: new Date().toISOString(),
      lastError: firstError,
      syncedCounts: counts,
    });

    return firstError ? { ok: true, error: firstError } : { ok: true };
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : 'Failed to sync with Supabase.';
    updateStatus({ mode: 'error', configured: true, lastError: errorMsg });
    return { ok: false, reason: 'error', error: errorMsg };
  }
}

export function stopFieldOpsRealtime(): void {
  if (realtimeDebounceTimer) {
    clearTimeout(realtimeDebounceTimer);
    realtimeDebounceTimer = null;
  }

  const channel = activeChannel;
  activeChannel = null;
  if (channel) {
    const supabase = getSupabase() as
      | (ReturnType<typeof getSupabase> & { removeChannel?: (ch: unknown) => unknown })
      | null;
    try {
      if (supabase && typeof supabase.removeChannel === 'function') {
        supabase.removeChannel(channel);
      } else if (typeof channel.unsubscribe === 'function') {
        channel.unsubscribe();
      }
    } catch {
      // Ignore teardown errors cleanly.
    }
  }

  if (status.realtimeConnected) {
    updateStatus({ realtimeConnected: false });
  }
}

export function startFieldOpsRealtime(): boolean {
  stopFieldOpsRealtime();

  const supabase = getSupabase() as
    | (ReturnType<typeof getSupabase> & { channel?: (name: string) => RealtimeChannelLike })
    | null;
  if (!supabase || typeof supabase.channel !== 'function') {
    return false;
  }

  const scheduleRefresh = () => {
    if (realtimeDebounceTimer) clearTimeout(realtimeDebounceTimer);
    realtimeDebounceTimer = setTimeout(() => {
      realtimeDebounceTimer = null;
      void syncFromSupabase();
    }, 400);
  };

  let channel = supabase.channel('vt-buildos-field-ops');
  for (const table of ['workers', 'materials', 'approvals', 'site_tasks']) {
    channel = channel.on(
      'postgres_changes',
      { event: '*', schema: 'public', table },
      scheduleRefresh
    );
  }
  channel.subscribe((channelStatus: string) => {
    updateStatus({ realtimeConnected: channelStatus === 'SUBSCRIBED' });
  });

  activeChannel = channel;
  return true;
}
