import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DbError } from '../supabase';

const mockState = vi.hoisted(() => ({
  configured: false,
  lastError: null as DbError | null,
  channelHandlers: new Map<string, () => void>(),
  subscribeCallback: null as ((status: string) => void) | null,
  removeChannel: vi.fn(),
  supabaseClient: null as Record<string, unknown> | null,
}));

const dbMocks = vi.hoisted(() => ({
  dbFetchWorkers: vi.fn(),
  dbInsertWorker: vi.fn(),
  dbUpdateWorkerAttendance: vi.fn(),
  dbFetchMaterials: vi.fn(),
  dbInsertMaterial: vi.fn(),
  dbUpdateMaterialStock: vi.fn(),
  dbFetchApprovals: vi.fn(),
  dbInsertApproval: vi.fn(),
  dbUpdateApprovalDecision: vi.fn(),
  dbFetchSiteTasks: vi.fn(),
  dbInsertSiteTask: vi.fn(),
  dbUpdateSiteTaskStatus: vi.fn(),
  dbFetchLeads: vi.fn(),
  dbInsertLead: vi.fn(),
  dbFetchJournalEntries: vi.fn(),
  dbInsertJournalEntry: vi.fn(),
  dbFetchPurchaseOrders: vi.fn(),
  dbInsertPurchaseOrder: vi.fn(),
  dbUpdatePurchaseOrderStatus: vi.fn(),
  dbFetchBoqEstimates: vi.fn(),
  dbInsertBoqEstimate: vi.fn(),
}));

vi.mock('../supabase', () => ({
  getSupabase: () => (mockState.configured ? mockState.supabaseClient : null),
  getLastSupabaseError: () => mockState.lastError,
  ...dbMocks,
}));

import { fieldOpsActions } from '../fieldOpsStore';
import {
  getFieldOpsSyncStatus,
  replayQueuedSupabaseMutation,
  resetFieldOpsSyncStatus,
  startFieldOpsRealtime,
  stopFieldOpsRealtime,
  syncFromSupabase,
} from '../fieldOpsSync';
import { clearOfflineQueue, flushOfflineQueue, getQueuedCount, getQueuedItems } from '../offlineQueue';

const STORAGE_KEY = 'vt_field_ops_v1';

function readPersisted() {
  const raw = window.localStorage.getItem(STORAGE_KEY);
  return raw ? JSON.parse(raw) : null;
}

function makeMockChannelClient() {
  const channel = {
    on(_event: string, filter: { table: string }, cb: () => void) {
      mockState.channelHandlers.set(filter.table, cb);
      return channel;
    },
    subscribe(cb?: (status: string) => void) {
      mockState.subscribeCallback = cb ?? null;
      return channel;
    },
    unsubscribe: vi.fn(),
  };
  return {
    channel: vi.fn(() => channel),
    removeChannel: mockState.removeChannel,
  };
}

function setAllFetchesEmptyOk() {
  dbMocks.dbFetchWorkers.mockResolvedValue([]);
  dbMocks.dbFetchMaterials.mockResolvedValue([]);
  dbMocks.dbFetchApprovals.mockResolvedValue({ ok: true, data: [], error: null });
  dbMocks.dbFetchSiteTasks.mockResolvedValue({ ok: true, data: [], error: null });
  dbMocks.dbFetchLeads.mockResolvedValue({ ok: true, data: [], error: null });
  dbMocks.dbFetchJournalEntries.mockResolvedValue({ ok: true, data: [], error: null });
  dbMocks.dbFetchPurchaseOrders.mockResolvedValue({ ok: true, data: [], error: null });
  dbMocks.dbFetchBoqEstimates.mockResolvedValue({ ok: true, data: [], error: null });
}

describe('fieldOpsSync', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    clearOfflineQueue();
    mockState.configured = false;
    mockState.lastError = null;
    mockState.channelHandlers.clear();
    mockState.subscribeCallback = null;
    mockState.supabaseClient = makeMockChannelClient();
    Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
    setAllFetchesEmptyOk();
    fieldOpsActions.resetDemoState();
    resetFieldOpsSyncStatus();
  });

  afterEach(() => {
    stopFieldOpsRealtime();
    vi.useRealTimers();
    Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
  });

  it('stays in demo mode without enqueuing outbox mutations when unconfigured', async () => {
    mockState.configured = false;
    const res = await syncFromSupabase();
    expect(res).toEqual({ ok: false, reason: 'not_configured' });
    expect(getFieldOpsSyncStatus().mode).toBe('demo');

    fieldOpsActions.addTask({ title: 'Demo offline check', block: 'A', bucket: 'today' }, 'Supervisor');
    await Promise.resolve();
    expect(getQueuedCount()).toBe(0);
    expect(dbMocks.dbInsertSiteTask).not.toHaveBeenCalled();
  });

  it('hydrates all 8 slices from remote Supabase rows and updates syncedCounts', async () => {
    mockState.configured = true;
    const workerUuid = '11111111-1111-4111-8111-111111111111';
    const matUuid = '22222222-2222-4222-8222-222222222222';
    const taskUuid = '33333333-3333-4333-8333-333333333333';

    dbMocks.dbFetchWorkers.mockResolvedValue([
      {
        id: workerUuid,
        name: 'Remote Mason',
        role: 'Mason',
        category: 'Mason',
        dailyWage: 900,
        assignedSite: 'VT Grandeur Luxury Towers',
        status: 'P',
        toPayToday: 900,
        mobile: '9876543210',
      },
    ]);
    dbMocks.dbFetchMaterials.mockResolvedValue([
      {
        id: matUuid,
        name: 'Remote Cement',
        category: 'Cement',
        unit: 'Bags',
        openingStock: 100,
        purchased: 20,
        issued: 10,
        closingStock: 110,
        minSafetyLevel: 25,
        unitRate: 390,
        lastUpdated: 'Just now',
      },
    ]);
    dbMocks.dbFetchApprovals.mockResolvedValue({
      ok: true,
      error: null,
      data: [
        {
          id: '44444444-4444-4444-8444-444444444444',
          kind: 'Delivery',
          title: 'Remote Delivery',
          detail: 'Gate 1',
          from: 'Raju',
          site: 'VT Grandeur Luxury Towers',
          createdAt: '2026-12-25T00:00:00Z',
          urgent: false,
          status: 'pending',
        },
      ],
    });
    dbMocks.dbFetchSiteTasks.mockResolvedValue({
      ok: true,
      error: null,
      data: [
        {
          id: taskUuid,
          site: 'VT Grandeur Luxury Towers',
          title: 'Remote Task',
          block: 'Block B',
          bucket: 'today',
          status: 'open',
          done: false,
          createdAt: '2026-12-25T00:00:00Z',
        },
      ],
    });
    dbMocks.dbFetchLeads.mockResolvedValue({
      ok: true,
      error: null,
      data: [
        {
          id: '55555555-5555-4555-8555-555555555555',
          name: 'Remote Lead',
          phone: '9999999999',
          email: 'lead@example.com',
          location: 'Vizag',
          buildingType: 'Villa',
          budget: 5000000,
          stage: '1. New Enquiries',
          dateAdded: '2026-12-25T00:00:00Z',
        },
      ],
    });
    dbMocks.dbFetchJournalEntries.mockResolvedValue({
      ok: true,
      error: null,
      data: [
        {
          id: '66666666-6666-4666-8666-666666666666',
          date: '2026-12-25',
          reference: 'JV-REMOTE-1',
          account: 'Cement',
          description: 'Remote entry',
          debit: 10000,
          credit: 0,
        },
      ],
    });
    dbMocks.dbFetchPurchaseOrders.mockResolvedValue({
      ok: true,
      error: null,
      data: [
        {
          id: '77777777-7777-4777-8777-777777777777',
          poNumber: 'PO-REM-1',
          supplier: 'UltraTech',
          item: 'Cement',
          amount: 20000,
          status: 'Approved',
        },
      ],
    });
    dbMocks.dbFetchBoqEstimates.mockResolvedValue({
      ok: true,
      error: null,
      data: [
        {
          id: '88888888-8888-4888-8888-888888888888',
          refCode: 'BOQ-REM-1',
          clientName: 'Sita',
          projectName: 'Remote Villa',
          plotWidth: 40,
          plotLength: 60,
          floors: 2,
          builtUpPerFloor: 1500,
          finishQuality: 'Standard',
          contractorMarginPct: 12,
          totalBuiltUpArea: 3000,
          grandTotal: 6000000,
          ratePerSqFt: 2000,
          savedAt: '2026-12-25T00:00:00Z',
        },
      ],
    });

    const res = await syncFromSupabase();
    expect(res.ok).toBe(true);
    const st = getFieldOpsSyncStatus();
    expect(st.mode).toBe('synced');
    expect(st.syncedCounts).toEqual({
      workers: 1,
      materials: 1,
      approvals: 1,
      tasks: 1,
      leads: 1,
      journalEntries: 1,
      purchaseOrders: 1,
      boqProposals: 1,
    });

    const persisted = readPersisted();
    expect(persisted.workers[0].name).toBe('Remote Mason');
    expect(persisted.materials[0].name).toBe('Remote Cement');
    expect(persisted.tasks[0].title).toBe('Remote Task');
    expect(persisted.approvals[0].title).toBe('Remote Delivery');
    expect(persisted.leads[0].name).toBe('Remote Lead');
    expect(persisted.journalEntries[0].reference).toBe('JV-REMOTE-1');
    expect(persisted.purchaseOrders[0].poNumber).toBe('PO-REM-1');
    expect(persisted.boqProposals[0].refCode).toBe('BOQ-REM-1');
  });

  it('hydrates healthy slices and surfaces RLS error hints on partial failure', async () => {
    mockState.configured = true;
    dbMocks.dbFetchWorkers.mockResolvedValue([
      {
        id: '11111111-1111-4111-8111-111111111111',
        name: 'Synced Worker',
        role: 'Mason',
        category: 'Mason',
        dailyWage: 800,
        assignedSite: 'VT Grandeur Luxury Towers',
        status: 'P',
        toPayToday: 800,
        mobile: '',
      },
    ]);
    dbMocks.dbFetchApprovals.mockResolvedValue({
      ok: false,
      data: null,
      error: {
        code: '42501',
        message: 'permission denied',
        hint: 'Permission denied by Row-Level Security (RLS) on "approvals".',
      },
    });

    const res = await syncFromSupabase();
    expect(res.ok).toBe(true);
    expect(res.error).toContain('Row-Level Security');
    expect(getFieldOpsSyncStatus().lastError).toContain('Row-Level Security');
    expect(readPersisted().workers[0].name).toBe('Synced Worker');
  });

  it('reconciles temp ID to real UUID on insert and uses it for subsequent toggle', async () => {
    mockState.configured = true;
    const realUuid = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
    dbMocks.dbInsertSiteTask.mockResolvedValue({
      ok: true,
      error: null,
      data: {
        id: realUuid,
        site: 'VT Grandeur Luxury Towers',
        title: 'Inspect beam',
        block: 'Block A',
        bucket: 'today',
        status: 'open',
        done: false,
        createdAt: '2026-12-25T00:00:00Z',
      },
    });
    dbMocks.dbUpdateSiteTaskStatus.mockResolvedValue({
      ok: true,
      error: null,
      data: {
        id: realUuid,
        site: 'VT Grandeur Luxury Towers',
        title: 'Inspect beam',
        block: 'Block A',
        bucket: 'done',
        status: 'done',
        done: true,
        createdAt: '2026-12-25T00:00:00Z',
      },
    });

    fieldOpsActions.addTask({ title: 'Inspect beam', block: 'Block A', bucket: 'today' }, 'Supervisor');
    await Promise.resolve();
    await Promise.resolve();

    expect(dbMocks.dbInsertSiteTask).toHaveBeenCalledTimes(1);
    const afterInsert = readPersisted();
    expect(afterInsert.tasks[0].id).toBe(realUuid);

    fieldOpsActions.toggleTask(realUuid, 'Supervisor');
    await Promise.resolve();
    expect(dbMocks.dbUpdateSiteTaskStatus).toHaveBeenCalledWith(realUuid, 'done');
  });

  it('skips remote UPDATE calls for non-UUID local demo IDs', async () => {
    mockState.configured = false;
    fieldOpsActions.addWorker({
      name: 'Local Mason',
      role: 'Mason',
      category: 'Skilled',
      dailyWage: 700,
      assignedSite: 'Project 5 - Duplex',
      status: 'P',
      mobile: '9999999993',
    });
    fieldOpsActions.addMaterial({
      name: 'Local Cement',
      category: 'Cement',
      unit: 'Qty',
      openingStock: 25,
      minSafetyLevel: 5,
      unitRate: 300,
    });
    mockState.configured = true;
    const initial = readPersisted();
    fieldOpsActions.setWorkerStatus(initial.workers[0].id, 'H', 'Supervisor');
    fieldOpsActions.stepMaterial(initial.materials[0].id, 10, 'Supervisor');
    await Promise.resolve();
    await Promise.resolve();

    expect(dbMocks.dbUpdateWorkerAttendance).not.toHaveBeenCalled();
    expect(dbMocks.dbUpdateMaterialStock).not.toHaveBeenCalled();
  });

  it('queues mutations offline and replays them cleanly once back online', async () => {
    mockState.configured = true;
    Object.defineProperty(navigator, 'onLine', { value: false, configurable: true });

    fieldOpsActions.addTask({ title: 'Offline queued task', block: 'B', bucket: 'today' }, 'Supervisor');
    await Promise.resolve();

    const items = getQueuedItems();
    const supabaseItem = items.find((i) => i.endpoint === 'supabase:task_insert');
    expect(supabaseItem).toBeDefined();
    expect(getFieldOpsSyncStatus().mode).toBe('offline');
    expect(dbMocks.dbInsertSiteTask).not.toHaveBeenCalled();

    Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
    dbMocks.dbInsertSiteTask.mockResolvedValue({
      ok: true,
      error: null,
      data: {
        id: '99999999-9999-4999-8999-999999999999',
        site: 'VT Grandeur Luxury Towers',
        title: 'Offline queued task',
        block: 'B',
        bucket: 'today',
        status: 'open',
        done: false,
        createdAt: '2026-12-25T00:00:00Z',
      },
    });

    const synced = await flushOfflineQueue(replayQueuedSupabaseMutation);
    expect(synced).toBe(1);
    expect(dbMocks.dbInsertSiteTask).toHaveBeenCalledTimes(1);
    expect(getQueuedCount()).toBe(0);
  });

  it('manages Realtime channel lifecycle and debounces remote change refreshes', async () => {
    vi.useFakeTimers();
    mockState.configured = true;

    const started = startFieldOpsRealtime();
    expect(started).toBe(true);
    expect([...mockState.channelHandlers.keys()].sort()).toEqual([
      'approvals',
      'materials',
      'site_tasks',
      'workers',
    ]);

    mockState.subscribeCallback?.('SUBSCRIBED');
    expect(getFieldOpsSyncStatus().realtimeConnected).toBe(true);

    // Trigger rapid bursts on two tables — should debounce to 1 syncFromSupabase() call
    mockState.channelHandlers.get('workers')?.();
    mockState.channelHandlers.get('materials')?.();
    expect(dbMocks.dbFetchWorkers).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(450);
    expect(dbMocks.dbFetchWorkers).toHaveBeenCalledTimes(1);

    stopFieldOpsRealtime();
    expect(mockState.removeChannel).toHaveBeenCalledTimes(1);
    expect(getFieldOpsSyncStatus().realtimeConnected).toBe(false);
  });
});
