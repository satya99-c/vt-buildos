import { useSyncExternalStore } from 'react';
import { WorkerAttendance, InventoryItem } from '../types';
import { demoWorkers, demoInventory } from '../data/mockData';

export type ApprovalKind = 'Safety' | 'Delivery' | 'Material' | 'Photo' | 'Attendance' | 'Voice';

export interface ApprovalItem {
  id: string;
  kind: ApprovalKind;
  title: string;
  detail: string;
  from: string;
  site: string;
  createdAt: string;
  urgent: boolean;
  status: 'pending' | 'approved' | 'returned';
  decisionNote?: string;
  photoDataUrl?: string;
  gpsLabel?: string;
}

export interface AuditEntry {
  id: string;
  at: string;
  actor: string;
  action: string;
  site: string;
  kind: ApprovalKind | 'System';
}

export interface FieldOpsState {
  siteName: string;
  workers: WorkerAttendance[];
  yesterdaySnapshot: Record<string, 'P' | 'H' | 'A'>;
  materials: InventoryItem[];
  approvals: ApprovalItem[];
  auditLog: AuditEntry[];
  photoCount: number;
}

const STORAGE_KEY = 'vt_field_ops_v1';

const DEFAULT_MATERIALS: InventoryItem[] = [
  demoInventory[0], // Cement
  demoInventory[1], // Steel 16mm
  demoInventory[3], // River Sand
  demoInventory[4], // Red Bricks
].filter(Boolean);

const DEFAULT_WORKERS: WorkerAttendance[] = demoWorkers.slice(0, 6).map((w) => ({
  ...w,
}));

const buildDefaultState = (): FieldOpsState => ({
  siteName: 'VT Grandeur Luxury Towers',
  workers: DEFAULT_WORKERS,
  yesterdaySnapshot: DEFAULT_WORKERS.reduce<Record<string, 'P' | 'H' | 'A'>>((acc, w) => {
    acc[w.id] = w.status === 'H' ? 'H' : 'P';
    return acc;
  }, {}),
  materials: DEFAULT_MATERIALS,
  approvals: [
    {
      id: 'apr-seed-1',
      kind: 'Safety',
      title: 'Uninsulated cable flagged near 2F stairwell',
      detail: 'Submitted from Block B inspection walk. Electrical team notified.',
      from: 'Raju Narayana · Supervisor',
      site: 'VT Grandeur Luxury Towers',
      createdAt: new Date(Date.now() - 18 * 60 * 1000).toISOString(),
      urgent: true,
      status: 'pending',
      gpsLabel: '17.4319°N, 78.4071°E',
    },
    {
      id: 'apr-seed-2',
      kind: 'Material',
      title: 'Request: 50 bags OPC 53 Cement for slab pour',
      detail: 'Reserve approaches minimum safety threshold if pour starts tomorrow.',
      from: 'Lakshmi Devi · Storekeeper',
      site: 'VT Grandeur Luxury Towers',
      createdAt: new Date(Date.now() - 65 * 60 * 1000).toISOString(),
      urgent: false,
      status: 'pending',
    },
  ],
  auditLog: [
    {
      id: 'aud-seed-1',
      at: new Date(Date.now() - 95 * 60 * 1000).toISOString(),
      actor: 'System',
      action: 'Initialized daily muster from yesterday baseline',
      site: 'VT Grandeur Luxury Towers',
      kind: 'System',
    },
  ],
  photoCount: 0,
});

function loadState(): FieldOpsState {
  if (typeof window === 'undefined') return buildDefaultState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return buildDefaultState();
    const parsed = JSON.parse(raw) as Partial<FieldOpsState>;
    if (!Array.isArray(parsed.workers) || !Array.isArray(parsed.materials)) {
      return buildDefaultState();
    }
    return {
      ...buildDefaultState(),
      ...parsed,
    };
  } catch {
    return buildDefaultState();
  }
}

let state: FieldOpsState = loadState();
const listeners = new Set<() => void>();

function emit() {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota overflow (e.g., very large photos) cleanly
  }
  listeners.forEach((l) => l());
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === STORAGE_KEY) {
      state = loadState();
      listeners.forEach((l) => l());
    }
  });
}

function makeAudit(actor: string, action: string, kind: AuditEntry['kind'], site = state.siteName): AuditEntry {
  return {
    id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    at: new Date().toISOString(),
    actor,
    action,
    site,
    kind,
  };
}

export const fieldOpsActions = {
  setSiteName(siteName: string) {
    state = { ...state, siteName };
    emit();
  },

  setWorkerStatus(workerId: string, status: 'P' | 'H' | 'A', actor = 'Supervisor') {
    const nextWorkers = state.workers.map((w) => {
      if (w.id !== workerId) return w;
      const toPayToday =
        status === 'P' ? w.dailyWage : status === 'H' ? Math.round(w.dailyWage / 2) : 0;
      return { ...w, status, toPayToday };
    });
    const target = nextWorkers.find((w) => w.id === workerId);
    const label = status === 'P' ? 'Full Day' : status === 'H' ? 'Half Day' : 'Absent';
    state = {
      ...state,
      workers: nextWorkers,
      auditLog: target
        ? [makeAudit(actor, `Marked ${target.name} as ${label}`, 'Attendance'), ...state.auditLog].slice(0, 60)
        : state.auditLog,
    };
    emit();
  },

  applySameAsYesterday(actor = 'Supervisor') {
    const nextWorkers = state.workers.map((w) => {
      const status = state.yesterdaySnapshot[w.id] || 'P';
      const toPayToday =
        status === 'P' ? w.dailyWage : status === 'H' ? Math.round(w.dailyWage / 2) : 0;
      return { ...w, status, toPayToday };
    });
    state = {
      ...state,
      workers: nextWorkers,
      auditLog: [makeAudit(actor, 'Applied Same as Yesterday crew roll call', 'Attendance'), ...state.auditLog].slice(0, 60),
    };
    emit();
  },

  applyBulkWorkerStatuses(
    updates: Array<{ id: string; status: 'P' | 'H' | 'A' }>,
    summary: string,
    actor = 'Voice Roll'
  ) {
    const map = new Map(updates.map((u) => [u.id, u.status]));
    const nextWorkers = state.workers.map((w) => {
      const next = map.get(w.id);
      if (!next) return w;
      const toPayToday =
        next === 'P' ? w.dailyWage : next === 'H' ? Math.round(w.dailyWage / 2) : 0;
      return { ...w, status: next, toPayToday };
    });
    const totalPay = nextWorkers.reduce((s, w) => s + w.toPayToday, 0);
    const approval: ApprovalItem = {
      id: `apr-${Date.now()}`,
      kind: 'Attendance',
      title: `Voice roll call: ${summary}`,
      detail: `Updated live payroll to ₹${totalPay.toLocaleString('en-IN')}.`,
      from: `${actor} · Field Studio`,
      site: state.siteName,
      createdAt: new Date().toISOString(),
      urgent: false,
      status: 'pending',
    };
    state = {
      ...state,
      workers: nextWorkers,
      approvals: [approval, ...state.approvals].slice(0, 50),
      auditLog: [makeAudit(actor, `Voice roll: ${summary}`, 'Voice'), ...state.auditLog].slice(0, 60),
    };
    emit();
  },

  stepMaterial(materialId: string, delta: number, actor = 'Storekeeper') {
    const nextMaterials = state.materials.map((m) => {
      if (m.id !== materialId) return m;
      const nextClosing = Math.max(0, m.closingStock + delta);
      return {
        ...m,
        purchased: delta > 0 ? m.purchased + delta : m.purchased,
        issued: delta < 0 ? m.issued + Math.abs(delta) : m.issued,
        closingStock: nextClosing,
        lastUpdated: new Date().toISOString().slice(0, 10),
      };
    });
    const mat = nextMaterials.find((m) => m.id === materialId);
    const actionLabel = delta > 0 ? `Added +${delta}` : `Issued ${delta}`;
    state = {
      ...state,
      materials: nextMaterials,
      auditLog: mat
        ? [makeAudit(actor, `${actionLabel} ${mat.name} (now ${mat.closingStock})`, 'Material'), ...state.auditLog].slice(0, 60)
        : state.auditLog,
    };
    emit();
  },

  submitApproval(input: {
    kind: ApprovalKind;
    title: string;
    detail: string;
    from: string;
    urgent?: boolean;
    photoDataUrl?: string;
    gpsLabel?: string;
  }) {
    const item: ApprovalItem = {
      id: `apr-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      kind: input.kind,
      title: input.title,
      detail: input.detail,
      from: input.from,
      site: state.siteName,
      createdAt: new Date().toISOString(),
      urgent: Boolean(input.urgent),
      status: 'pending',
      photoDataUrl: input.photoDataUrl,
      gpsLabel: input.gpsLabel,
    };
    state = {
      ...state,
      photoCount: input.photoDataUrl ? state.photoCount + 1 : state.photoCount,
      approvals: [item, ...state.approvals].slice(0, 50),
      auditLog: [makeAudit(input.from, `${input.kind}: ${input.title}`, input.kind), ...state.auditLog].slice(0, 60),
    };
    emit();
  },

  decideApproval(id: string, decision: 'approved' | 'returned', note = '', actor = 'Owner / Admin') {
    const target = state.approvals.find((a) => a.id === id);
    if (!target) return;
    state = {
      ...state,
      approvals: state.approvals.map((a) =>
        a.id === id ? { ...a, status: decision, decisionNote: note.trim() || undefined } : a
      ),
      auditLog: [
        makeAudit(
          actor,
          `${decision === 'approved' ? 'Approved' : 'Returned'} "${target.title}"${note ? ` — ${note}` : ''}`,
          target.kind,
          target.site
        ),
        ...state.auditLog,
      ].slice(0, 60),
    };
    emit();
  },

  resetDemoState() {
    state = buildDefaultState();
    emit();
  },
};

export function useFieldOps(): FieldOpsState {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => state,
    () => state
  );
}
