import { useSyncExternalStore } from 'react';
import { WorkerAttendance, InventoryItem, UserRole } from '../types';
import { demoWorkers, demoInventory } from '../data/mockData';

export type ApprovalKind = 'Safety' | 'Delivery' | 'Material' | 'Photo' | 'Attendance' | 'Voice';

export interface FieldTask {
  id: string;
  title: string;
  block: string;
  bucket: 'today' | 'upcoming' | 'done';
  done: boolean;
  photoDataUrl?: string;
  createdBy?: string;
}

export interface TeamMember {
  id: string;
  name: string;
  role: UserRole;
  site: string;
  lang: 'en' | 'te' | 'hi';
  easyMode: boolean;
  active: boolean;
  contact: string;
}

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
  tasks: FieldTask[];
  team: TeamMember[];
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
  tasks: [
    { id: 'tsk-1', title: '2nd floor column curing & water check', block: 'Block B', bucket: 'today', done: false },
    { id: 'tsk-2', title: 'Inspect stairwell rebar tie spacing', block: 'Block A', bucket: 'today', done: false },
    { id: 'tsk-3', title: 'Slab shuttering leveling verification', block: 'Block B', bucket: 'upcoming', done: false },
    { id: 'tsk-4', title: 'Foundation concrete pour & slump sign-off', block: 'Block A', bucket: 'done', done: true },
  ],
  team: [
    { id: 'tm-1', name: 'Raju Narayana', role: 'Supervisor', site: 'VT Grandeur Luxury Towers', lang: 'te', easyMode: true, active: true, contact: '+91 98480 11223' },
    { id: 'tm-2', name: 'Lakshmi Devi', role: 'Storekeeper', site: 'VT Grandeur Luxury Towers', lang: 'te', easyMode: true, active: true, contact: '+91 98480 33114' },
    { id: 'tm-3', name: 'Ananya Rao', role: 'Customer', site: 'VT Lakefront Smart Villas', lang: 'en', easyMode: true, active: true, contact: '+91 98480 77889' },
    { id: 'tm-4', name: 'Suresh Sharma', role: 'Project Manager', site: 'All 3 Active Sites', lang: 'en', easyMode: false, active: true, contact: '+91 98480 55442' },
    { id: 'tm-5', name: 'Kiran Steel Co.', role: 'Supplier', site: 'VT Horizon Commercial Hub', lang: 'hi', easyMode: true, active: true, contact: '+91 98480 66221' },
  ],
});

function loadState(): FieldOpsState {
  if (typeof window === 'undefined') return buildDefaultState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return buildDefaultState();
    const parsed = JSON.parse(raw) as Partial<FieldOpsState>;
    const defaults = buildDefaultState();
    if (!Array.isArray(parsed.workers) || !Array.isArray(parsed.materials)) {
      return defaults;
    }
    return {
      ...defaults,
      ...parsed,
      approvals: Array.isArray(parsed.approvals) ? parsed.approvals : defaults.approvals,
      auditLog: Array.isArray(parsed.auditLog) ? parsed.auditLog : defaults.auditLog,
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : defaults.tasks,
      team: Array.isArray(parsed.team) ? parsed.team : defaults.team,
      siteName: typeof parsed.siteName === 'string' && parsed.siteName.trim() ? parsed.siteName : defaults.siteName,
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
    // Quota fallback: drop oldest base64 photos from approvals while preserving ledger rows
    try {
      const trimmed: FieldOpsState = {
        ...state,
        approvals: state.approvals.map((a, idx) => (idx >= 5 ? { ...a, photoDataUrl: undefined } : a)),
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
      state = trimmed;
    } catch {
      // Last resort: keep in-memory state updated without crashing UI
    }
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
    if (updates.length === 0) return;
    const map = new Map(updates.map((u) => [u.id, u.status]));
    let matchedCount = 0;
    const nextWorkers = state.workers.map((w) => {
      const next = map.get(w.id);
      if (!next) return w;
      matchedCount += 1;
      const toPayToday =
        next === 'P' ? w.dailyWage : next === 'H' ? Math.round(w.dailyWage / 2) : 0;
      return { ...w, status: next, toPayToday };
    });
    if (matchedCount === 0) return;
    const totalPay = nextWorkers.reduce((s, w) => s + w.toPayToday, 0);
    const approval: ApprovalItem = {
      id: `apr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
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
    if (!Number.isFinite(delta) || delta === 0) return;
    let effectiveDelta = 0;
    const nextMaterials = state.materials.map((m) => {
      if (m.id !== materialId) return m;
      const nextClosing = Math.max(0, m.closingStock + delta);
      effectiveDelta = nextClosing - m.closingStock;
      if (effectiveDelta === 0) return m;
      return {
        ...m,
        purchased: effectiveDelta > 0 ? m.purchased + effectiveDelta : m.purchased,
        issued: effectiveDelta < 0 ? m.issued + Math.abs(effectiveDelta) : m.issued,
        closingStock: nextClosing,
        lastUpdated: new Date().toISOString().slice(0, 10),
      };
    });
    if (effectiveDelta === 0) return;
    const mat = nextMaterials.find((m) => m.id === materialId);
    const actionLabel = effectiveDelta > 0 ? `Added +${effectiveDelta}` : `Issued ${effectiveDelta}`;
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

  addTask(
    input: { title: string; block: string; bucket: 'today' | 'upcoming' },
    actor = 'Supervisor'
  ) {
    const cleanTitle = input.title.trim();
    if (!cleanTitle) return;
    const cleanBlock = input.block.trim() || 'Block A';
    const newTask: FieldTask = {
      id: `tsk-${Date.now()}`,
      title: cleanTitle,
      block: cleanBlock,
      bucket: input.bucket,
      done: false,
      createdBy: actor,
    };
    state = {
      ...state,
      tasks: [newTask, ...state.tasks],
      auditLog: [
        makeAudit(actor, `Added task "${cleanTitle}" (${cleanBlock} · ${input.bucket === 'today' ? 'Today' : 'Coming Up'})`, 'Attendance'),
        ...state.auditLog,
      ].slice(0, 60),
    };
    emit();
  },

  deleteTask(taskId: string, actor = 'Supervisor') {
    const target = state.tasks.find((t) => t.id === taskId);
    if (!target) return;
    state = {
      ...state,
      tasks: state.tasks.filter((t) => t.id !== taskId),
      auditLog: [
        makeAudit(actor, `Removed task "${target.title}"`, 'Attendance'),
        ...state.auditLog,
      ].slice(0, 60),
    };
    emit();
  },

  toggleTask(taskId: string, actor = 'Supervisor') {
    const target = state.tasks.find((t) => t.id === taskId);
    if (!target) return;
    const nextDone = !target.done;
    state = {
      ...state,
      tasks: state.tasks.map((t) =>
        t.id === taskId ? { ...t, done: nextDone, bucket: nextDone ? 'done' : 'today' } : t
      ),
      auditLog: [
        makeAudit(actor, `${nextDone ? 'Completed' : 'Reopened'} task "${target.title}"`, 'Attendance'),
        ...state.auditLog,
      ].slice(0, 60),
    };
    emit();
  },

  attachTaskPhoto(taskId: string, photoDataUrl: string, gpsLabel: string, actor = 'Supervisor') {
    const target = state.tasks.find((t) => t.id === taskId);
    if (!target) return;
    state = {
      ...state,
      photoCount: state.photoCount + 1,
      tasks: state.tasks.map((t) => (t.id === taskId ? { ...t, photoDataUrl } : t)),
      approvals: [
        {
          id: `apr-${Date.now()}`,
          kind: 'Photo' as const,
          title: `Task proof: ${target.title}`,
          detail: `Stamped proof attached for ${target.block} · ${gpsLabel}`,
          from: `${actor} · Work Checklist`,
          site: state.siteName,
          createdAt: new Date().toISOString(),
          urgent: false,
          status: 'pending' as const,
          photoDataUrl,
          gpsLabel,
        },
        ...state.approvals,
      ].slice(0, 50),
      auditLog: [makeAudit(actor, `Attached proof photo to "${target.title}"`, 'Photo'), ...state.auditLog].slice(0, 60),
    };
    emit();
  },

  toggleTeamEasyMode(memberId: string) {
    const target = state.team.find((m) => m.id === memberId);
    if (!target) return;
    const next = !target.easyMode;
    state = {
      ...state,
      team: state.team.map((m) => (m.id === memberId ? { ...m, easyMode: next } : m)),
      auditLog: [makeAudit('Owner / Admin', `Set Easy Mode ${next ? 'ON' : 'OFF'} for ${target.name}`, 'System'), ...state.auditLog].slice(0, 60),
    };
    emit();
  },

  setTeamMemberLang(memberId: string, lang: 'en' | 'te' | 'hi') {
    const target = state.team.find((m) => m.id === memberId);
    if (!target) return;
    state = {
      ...state,
      team: state.team.map((m) => (m.id === memberId ? { ...m, lang } : m)),
      auditLog: [makeAudit('Owner / Admin', `Changed ${target.name} default language to ${lang.toUpperCase()}`, 'System'), ...state.auditLog].slice(0, 60),
    };
    emit();
  },

  toggleTeamActive(memberId: string) {
    const target = state.team.find((m) => m.id === memberId);
    if (!target) return;
    const next = !target.active;
    state = {
      ...state,
      team: state.team.map((m) => (m.id === memberId ? { ...m, active: next } : m)),
      auditLog: [makeAudit('Owner / Admin', `${next ? 'Activated' : 'Suspended'} ${target.name}`, 'System'), ...state.auditLog].slice(0, 60),
    };
    emit();
  },

  addTeamMember(member: Omit<TeamMember, 'id' | 'active'>) {
    const newMember: TeamMember = {
      ...member,
      id: `tm-${Date.now()}`,
      active: true,
    };
    state = {
      ...state,
      team: [newMember, ...state.team],
      auditLog: [makeAudit('Owner / Admin', `Added ${member.name} (${member.role}) to ${member.site}`, 'System'), ...state.auditLog].slice(0, 60),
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
