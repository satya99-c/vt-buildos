import { useSyncExternalStore } from 'react';
import { WorkerAttendance, InventoryItem, UserRole, JournalEntry, PurchaseOrder } from '../types';
import { demoWorkers, demoInventory, initialJournalEntries, initialPurchaseOrders } from '../data/mockData';
import { enqueueMutation, flushOfflineQueue } from './offlineQueue';
import { PaymentClaim, validatePaymentClaim } from './paymentGuard';
import {
  pushOptimisticMutation,
  registerFieldOpsSyncBridge,
  replayQueuedSupabaseMutation,
  syncFromSupabase,
  type ReconcilableEntity,
  type RemoteHydrationPayload,
} from './fieldOpsSync';

export type ApprovalKind = 'Safety' | 'Delivery' | 'Material' | 'Photo' | 'Attendance' | 'Voice' | 'Demo' | 'Payment';

export interface ClientLead {
  id: string;
  name: string;
  phone: string;
  email: string;
  location: string;
  buildingType: string;
  budget: number;
  stage: '1. New Enquiries' | '2. Site Survey Done' | '3. BOQ Proposal Sent' | '4. Final Negotiation' | '5. Contract Signed';
  dateAdded: string;
  source?: 'Book a Demo' | 'Manual';
}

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

export interface DailySiteReport {
  id: string;
  timestamp: string;
  date: string;
  engineer: string;
  site: string;
  transcript: string;
  tasksExtracted: string[];
  materialsExtracted: string[];
  status: 'Approved' | 'Audited';
}

export interface SafetyHazard {
  id: string;
  label: string;
  note?: string;
  site: string;
  reporter: string;
  createdAt: string;
  status: 'open' | 'in_progress' | 'resolved';
  photoDataUrl?: string;
  gpsLabel?: string;
}

export interface InspectionRecord {
  id: string;
  project: string;
  item: string;
  engineer: string;
  status: string;
  date: string;
  checklistPassedCount?: number;
  totalChecklistCount?: number;
}

export interface MilestoneItem {
  id: string;
  project: string;
  task: string;
  wbsLevel: string;
  startDate: string;
  endDate: string;
  progress: number;
  status: 'Completed' | 'In Progress' | 'Delayed' | 'Upcoming';
  criticalPath: boolean;
  assignedEngineer: string;
}

export interface BOQProposal {
  id: string;
  refCode: string;
  clientName: string;
  projectName: string;
  plotWidth: number;
  plotLength: number;
  floors: number;
  builtUpPerFloor: number;
  finishQuality: 'Standard' | 'Premium' | 'Luxury';
  contractorMarginPct: number;
  totalBuiltUpArea: number;
  grandTotal: number;
  ratePerSqFt: number;
  savedAt: string;
  linkedProjectId?: string;
  useGovtNorms?: boolean;
  buildingType?: 'individual' | 'group' | 'apartment';
  floorsAboveGround?: number;
  roadWidthM?: number;
  hasStilt?: boolean;
  customSetbacks?: { front?: number; rear?: number; left?: number; right?: number };
  customFloorAreas?: Record<number, number | null>;
  customRates?: Record<string, number | undefined>;
}

export interface SiteRecord {
  id: string;
  name: string;
  createdAt: string;
}

export interface SiteBucket {
  workers: WorkerAttendance[];
  yesterdaySnapshot: Record<string, 'P' | 'H' | 'A'>;
  materials: InventoryItem[];
  approvals: ApprovalItem[];
  auditLog: AuditEntry[];
  photoCount: number;
  tasks: FieldTask[];
}

export interface FieldOpsState {
  activeSiteId: string;
  siteName: string;
  sites: SiteRecord[];
  siteData: Record<string, SiteBucket>;
  workers: WorkerAttendance[];
  yesterdaySnapshot: Record<string, 'P' | 'H' | 'A'>;
  materials: InventoryItem[];
  approvals: ApprovalItem[];
  auditLog: AuditEntry[];
  photoCount: number;
  tasks: FieldTask[];
  team: TeamMember[];
  leads: ClientLead[];
  paymentClaims: PaymentClaim[];
  journalEntries: JournalEntry[];
  purchaseOrders: PurchaseOrder[];
  dailyReports: DailySiteReport[];
  hazards: SafetyHazard[];
  inspections: InspectionRecord[];
  milestones: MilestoneItem[];
  boqProposals: BOQProposal[];
}

const DEFAULT_HAZARDS: SafetyHazard[] = [
  {
    id: 'haz-seed-1',
    label: 'Wire Risk',
    note: 'Uninsulated cable flagged near 2F stairwell',
    site: 'VT Grandeur Luxury Towers',
    reporter: 'Raju Narayana · Supervisor',
    createdAt: new Date(Date.now() - 18 * 60 * 1000).toISOString(),
    status: 'open',
    gpsLabel: '17.4319°N, 78.4071°E',
  },
];

const DEFAULT_MILESTONES: MilestoneItem[] = [
  {
    id: 'MS-101',
    project: 'VT Grandeur Luxury Towers',
    task: 'Piling & Deep Excavation (Basement -2)',
    wbsLevel: 'L1 Substructure',
    startDate: '2025-05-01',
    endDate: '2025-07-15',
    progress: 100,
    status: 'Completed',
    criticalPath: true,
    assignedEngineer: 'Er. K. V. Sharma',
  },
  {
    id: 'MS-102',
    project: 'VT Grandeur Luxury Towers',
    task: 'RCC Raft Foundation & Waterproofing',
    wbsLevel: 'L1 Substructure',
    startDate: '2025-07-20',
    endDate: '2025-09-30',
    progress: 100,
    status: 'Completed',
    criticalPath: true,
    assignedEngineer: 'Er. K. V. Sharma',
  },
  {
    id: 'MS-103',
    project: 'VT Grandeur Luxury Towers',
    task: 'RCC Superstructure Slab Casting (Floors 1 - 10)',
    wbsLevel: 'L2 Superstructure',
    startDate: '2025-10-10',
    endDate: '2026-06-30',
    progress: 100,
    status: 'Completed',
    criticalPath: true,
    assignedEngineer: 'Er. K. V. Sharma',
  },
  {
    id: 'MS-104',
    project: 'VT Grandeur Luxury Towers',
    task: 'Superstructure Slab Casting (Floors 11 - 14)',
    wbsLevel: 'L2 Superstructure',
    startDate: '2026-07-01',
    endDate: '2026-12-15',
    progress: 75,
    status: 'In Progress',
    criticalPath: true,
    assignedEngineer: 'Er. Ramesh Babu',
  },
  {
    id: 'MS-105',
    project: 'VT Grandeur Luxury Towers',
    task: 'AAC Blockwork & Internal Plastering (Floors 1 - 8)',
    wbsLevel: 'L3 Masonry',
    startDate: '2026-09-01',
    endDate: '2027-01-30',
    progress: 45,
    status: 'In Progress',
    criticalPath: false,
    assignedEngineer: 'Er. Mohammed Irfan',
  },
  {
    id: 'MS-106',
    project: 'VT Lakefront Smart Villas',
    task: 'Villa Row A (Units 1-8) Plinth Beam & Grade Slab',
    wbsLevel: 'L1 Substructure',
    startDate: '2026-08-01',
    endDate: '2026-10-15',
    progress: 100,
    status: 'Completed',
    criticalPath: true,
    assignedEngineer: 'Er. Ramesh Babu',
  },
  {
    id: 'MS-107',
    project: 'VT Lakefront Smart Villas',
    task: 'Villa Row A Superstructure & Roof Slab',
    wbsLevel: 'L2 Superstructure',
    startDate: '2026-10-20',
    endDate: '2027-01-10',
    progress: 60,
    status: 'In Progress',
    criticalPath: true,
    assignedEngineer: 'Er. Ramesh Babu',
  },
  {
    id: 'MS-108',
    project: 'VT Horizon Commercial Hub',
    task: 'B2 Basement Retaining Wall Post-Tensioning',
    wbsLevel: 'L1 Substructure',
    startDate: '2026-10-01',
    endDate: '2026-12-31',
    progress: 30,
    status: 'Delayed',
    criticalPath: true,
    assignedEngineer: 'Er. Mohammed Irfan',
  },
];

export function getSiteMilestoneStats(milestones: MilestoneItem[], siteName: string) {
  const siteMatches = milestones.filter((m) => m.project.toLowerCase() === siteName.toLowerCase());
  const pool = siteMatches.length > 0 ? siteMatches : milestones;
  if (pool.length === 0) return { pct: 0, completed: 0, total: 0 };
  const completed = pool.filter((m) => m.status === 'Completed' || m.progress >= 100).length;
  const pct = Math.round(pool.reduce((sum, m) => sum + m.progress, 0) / pool.length);
  return { pct, completed, total: pool.length };
}

const DEFAULT_DAILY_REPORTS: DailySiteReport[] = [
  {
    id: 'DSR-2026-089',
    date: 'Today, 10:45 AM',
    timestamp: '10:45 AM',
    engineer: 'P. Satyanarayana (Site In-charge)',
    site: 'VT Grandeur Luxury Towers · Block B',
    transcript:
      'Completed 2nd floor structural column casting. Used 12 cum RMC Grade M25. Curing ongoing on ground floor slabs. Require 100 bags cement tomorrow morning.',
    tasksExtracted: [
      'Second floor column casting completed (12 m³ pour)',
      'Water curing maintenance on ground floor slab',
    ],
    materialsExtracted: [
      'RMC M25 Concrete: 12 m³ consumed',
      'Requisition: 100 Bags PPC Cement dispatched to Site B',
    ],
    status: 'Approved',
  },
];

export const KNOWN_BANK_UTRS = ['UTR9988776655', 'IMPS4411223344'];

const DEFAULT_PAYMENT_CLAIMS: PaymentClaim[] = [
  {
    id: 'clm-1',
    amount: 192500,
    vendorOrPayee: 'UltraTech Cement Plant',
    requestedBy: 'Lakshmi Devi',
    approvedBy: 'Owner / Admin',
    hasOrderRef: true,
    hasStampedDeliveryProof: true,
    utrNumber: 'UTR20261222001',
    orderedQty: 500,
    receivedQty: 500,
  },
  {
    id: 'clm-2',
    amount: 64500,
    vendorOrPayee: 'Local Sand Contractor',
    requestedBy: 'Raju Narayana',
    hasOrderRef: false,
    hasStampedDeliveryProof: false,
    orderedQty: 10,
    receivedQty: 8,
  },
  {
    id: 'clm-3',
    amount: 42000,
    vendorOrPayee: 'Duplicate Slip Test',
    requestedBy: 'Vendor Portal',
    hasOrderRef: true,
    hasStampedDeliveryProof: true,
    utrNumber: 'UTR9988776655',
  },
];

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

export function slugifySiteId(name: string): string {
  const slug = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || 'default-site';
}

const DEFAULT_SITE_NAMES = [
  'VT Grandeur Luxury Towers',
  'VT Lakefront Smart Villas',
  'VT Horizon Commercial Hub',
] as const;

function createIsolatedSiteBucket(siteName: string, siteId: string, seededDefault = false): SiteBucket {
  if (seededDefault) {
    const workers = DEFAULT_WORKERS.map((w) => ({ ...w }));
    const materials = DEFAULT_MATERIALS.map((m) => ({ ...m }));
    return {
      workers,
      yesterdaySnapshot: workers.reduce<Record<string, 'P' | 'H' | 'A'>>((acc, w) => {
        acc[w.id] = w.status === 'H' ? 'H' : 'P';
        return acc;
      }, {}),
      materials,
      approvals: [
        {
          id: 'apr-seed-1',
          kind: 'Safety',
          title: 'Uninsulated cable flagged near 2F stairwell',
          detail: 'Submitted from Block B inspection walk. Electrical team notified.',
          from: 'Raju Narayana · Supervisor',
          site: siteName,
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
          site: siteName,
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
          site: siteName,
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
    };
  }

  const workers = DEFAULT_WORKERS.map((w, idx) => ({
    ...w,
    id: `${siteId}-w-${idx + 1}`,
    assignedSite: siteName,
    status: 'P' as const,
    toPayToday: w.dailyWage,
  }));
  const materials = DEFAULT_MATERIALS.map((m, idx) => ({
    ...m,
    id: `${siteId}-m-${idx + 1}`,
  }));

  return {
    workers,
    yesterdaySnapshot: workers.reduce<Record<string, 'P' | 'H' | 'A'>>((acc, w) => {
      acc[w.id] = 'P';
      return acc;
    }, {}),
    materials,
    approvals: [],
    auditLog: [
      {
        id: `aud-init-${siteId}`,
        at: new Date().toISOString(),
        actor: 'System',
        action: `Initialized isolated workspace for ${siteName}`,
        site: siteName,
        kind: 'System',
      },
    ],
    photoCount: 0,
    tasks: [],
  };
}

function buildSnapshotFromWorkers(workers: WorkerAttendance[]): Record<string, 'P' | 'H' | 'A'> {
  return workers.reduce<Record<string, 'P' | 'H' | 'A'>>((acc, w) => {
    acc[w.id] = w.status === 'H' ? 'H' : w.status === 'A' ? 'A' : 'P';
    return acc;
  }, {});
}

function syncActiveSiteBucket(current: FieldOpsState): FieldOpsState {
  const bucket: SiteBucket = {
    workers: current.workers,
    yesterdaySnapshot: current.yesterdaySnapshot,
    materials: current.materials,
    approvals: current.approvals,
    auditLog: current.auditLog,
    photoCount: current.photoCount,
    tasks: current.tasks,
  };
  return {
    ...current,
    siteData: {
      ...current.siteData,
      [current.activeSiteId]: bucket,
    },
  };
}

function projectSiteBucket(current: FieldOpsState, targetSite: SiteRecord, bucket: SiteBucket): FieldOpsState {
  return {
    ...current,
    activeSiteId: targetSite.id,
    siteName: targetSite.name,
    workers: bucket.workers,
    yesterdaySnapshot: bucket.yesterdaySnapshot,
    materials: bucket.materials,
    approvals: bucket.approvals,
    auditLog: bucket.auditLog,
    photoCount: bucket.photoCount,
    tasks: bucket.tasks,
    siteData: {
      ...current.siteData,
      [targetSite.id]: bucket,
    },
  };
}

function normalizeSiteBucket(raw: Partial<SiteBucket> | undefined, siteName: string, siteId: string): SiteBucket {
  if (!raw || !Array.isArray(raw.workers) || !Array.isArray(raw.materials)) {
    return createIsolatedSiteBucket(siteName, siteId, false);
  }
  const workers = raw.workers;
  const yesterdaySnapshot =
    raw.yesterdaySnapshot && typeof raw.yesterdaySnapshot === 'object' && !Array.isArray(raw.yesterdaySnapshot)
      ? raw.yesterdaySnapshot
      : buildSnapshotFromWorkers(workers);
  return {
    workers,
    yesterdaySnapshot,
    materials: raw.materials,
    approvals: Array.isArray(raw.approvals) ? raw.approvals : [],
    auditLog: Array.isArray(raw.auditLog) ? raw.auditLog : [],
    photoCount: typeof raw.photoCount === 'number' && Number.isFinite(raw.photoCount) ? raw.photoCount : 0,
    tasks: Array.isArray(raw.tasks) ? raw.tasks : [],
  };
}

const buildDefaultState = (): FieldOpsState => {
  const nowIso = new Date().toISOString();
  const sites: SiteRecord[] = DEFAULT_SITE_NAMES.map((name) => ({
    id: slugifySiteId(name),
    name,
    createdAt: nowIso,
  }));
  const siteData: Record<string, SiteBucket> = {};
  sites.forEach((site, idx) => {
    siteData[site.id] = createIsolatedSiteBucket(site.name, site.id, idx === 0);
  });
  const activeSite = sites[0];
  const activeBucket = siteData[activeSite.id];

  return {
    activeSiteId: activeSite.id,
    siteName: activeSite.name,
    sites,
    siteData,
    workers: activeBucket.workers,
    yesterdaySnapshot: activeBucket.yesterdaySnapshot,
    materials: activeBucket.materials,
    approvals: activeBucket.approvals,
    auditLog: activeBucket.auditLog,
    photoCount: activeBucket.photoCount,
    tasks: activeBucket.tasks,
    team: [
      { id: 'tm-1', name: 'Raju Narayana', role: 'Supervisor', site: 'VT Grandeur Luxury Towers', lang: 'te', easyMode: true, active: true, contact: '+91 98480 11223' },
      { id: 'tm-2', name: 'Lakshmi Devi', role: 'Supervisor', site: 'VT Grandeur Luxury Towers', lang: 'te', easyMode: true, active: true, contact: '+91 98480 33114' },
      { id: 'tm-3', name: 'Ananya Rao', role: 'Customer', site: 'VT Lakefront Smart Villas', lang: 'en', easyMode: true, active: true, contact: '+91 98480 77889' },
      { id: 'tm-4', name: 'Suresh Sharma', role: 'Owner', site: 'All 3 Active Sites', lang: 'en', easyMode: false, active: true, contact: '+91 98480 55442' },
      { id: 'tm-5', name: 'Kiran Steel Co.', role: 'Supplier', site: 'VT Horizon Commercial Hub', lang: 'hi', easyMode: true, active: true, contact: '+91 98480 66221' },
    ],
    leads: [],
    paymentClaims: DEFAULT_PAYMENT_CLAIMS,
    journalEntries: initialJournalEntries,
    purchaseOrders: initialPurchaseOrders,
    dailyReports: DEFAULT_DAILY_REPORTS,
    hazards: DEFAULT_HAZARDS,
    inspections: [],
    milestones: DEFAULT_MILESTONES,
    boqProposals: [],
  };
};

function normalizeLegacyRole(role: string): TeamMember['role'] {
  if (role === 'Administrator' || role === 'Finance Manager' || role === 'Project Manager') {
    return 'Owner';
  }
  if (role === 'Storekeeper') {
    return 'Supervisor';
  }
  return role as TeamMember['role'];
}

function loadState(): FieldOpsState {
  if (typeof window === 'undefined') return buildDefaultState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return buildDefaultState();
    const parsed = JSON.parse(raw) as Partial<FieldOpsState>;
    const defaults = buildDefaultState();
    const team = Array.isArray(parsed.team)
      ? parsed.team.map((m) => ({
          ...m,
          role: normalizeLegacyRole(m.role as string),
        }))
      : defaults.team;

    const sharedFields = {
      team,
      leads: Array.isArray(parsed.leads) ? parsed.leads : [],
      paymentClaims: Array.isArray(parsed.paymentClaims) ? parsed.paymentClaims : DEFAULT_PAYMENT_CLAIMS,
      journalEntries: Array.isArray(parsed.journalEntries) ? parsed.journalEntries : initialJournalEntries,
      purchaseOrders: Array.isArray(parsed.purchaseOrders) ? parsed.purchaseOrders : initialPurchaseOrders,
      dailyReports: Array.isArray(parsed.dailyReports) ? parsed.dailyReports : DEFAULT_DAILY_REPORTS,
      hazards: Array.isArray(parsed.hazards) ? parsed.hazards : DEFAULT_HAZARDS,
      inspections: Array.isArray(parsed.inspections) ? parsed.inspections : [],
      milestones: Array.isArray(parsed.milestones) ? parsed.milestones : DEFAULT_MILESTONES,
      boqProposals: Array.isArray(parsed.boqProposals) ? parsed.boqProposals : [],
    };

    const hasSiteData =
      parsed.siteData !== null &&
      typeof parsed.siteData === 'object' &&
      !Array.isArray(parsed.siteData);

    // Migrate legacy flat vt_field_ops_v1 payloads cleanly into the active site bucket.
    if (!hasSiteData) {
      if (!Array.isArray(parsed.workers) || !Array.isArray(parsed.materials)) {
        return defaults;
      }
      const legacySiteName =
        typeof parsed.siteName === 'string' && parsed.siteName.trim()
          ? parsed.siteName.trim()
          : defaults.siteName;
      const legacySiteId = slugifySiteId(legacySiteName);
      const migratedBucket: SiteBucket = {
        workers: parsed.workers,
        yesterdaySnapshot:
          parsed.yesterdaySnapshot &&
          typeof parsed.yesterdaySnapshot === 'object' &&
          !Array.isArray(parsed.yesterdaySnapshot)
            ? parsed.yesterdaySnapshot
            : buildSnapshotFromWorkers(parsed.workers),
        materials: parsed.materials,
        approvals: Array.isArray(parsed.approvals) ? parsed.approvals : defaults.approvals,
        auditLog: Array.isArray(parsed.auditLog) ? parsed.auditLog : defaults.auditLog,
        photoCount:
          typeof parsed.photoCount === 'number' && Number.isFinite(parsed.photoCount)
            ? parsed.photoCount
            : 0,
        tasks: Array.isArray(parsed.tasks) ? parsed.tasks : defaults.tasks,
      };

      const existingDefault = defaults.sites.find((s) => s.id === legacySiteId);
      const targetSite: SiteRecord = existingDefault ?? {
        id: legacySiteId,
        name: legacySiteName,
        createdAt: new Date().toISOString(),
      };
      const mergedSites = existingDefault ? [...defaults.sites] : [targetSite, ...defaults.sites];
      const mergedSiteData: Record<string, SiteBucket> = {
        ...defaults.siteData,
        [legacySiteId]: migratedBucket,
      };

      return projectSiteBucket(
        {
          ...defaults,
          ...sharedFields,
          sites: mergedSites,
          siteData: mergedSiteData,
        },
        targetSite,
        migratedBucket
      );
    }

    const rawSites = Array.isArray(parsed.sites)
      ? parsed.sites.filter(
          (s): s is SiteRecord =>
            Boolean(s) && typeof s.id === 'string' && s.id.trim() !== '' && typeof s.name === 'string' && s.name.trim() !== ''
        )
      : [];
    const sites = rawSites.length > 0 ? rawSites : defaults.sites;
    const rawSiteData = parsed.siteData as Record<string, Partial<SiteBucket>>;
    const normalizedSiteData: Record<string, SiteBucket> = {};
    for (const site of sites) {
      normalizedSiteData[site.id] = normalizeSiteBucket(rawSiteData[site.id], site.name, site.id);
    }
    const activeSite =
      sites.find((s) => s.id === parsed.activeSiteId) ??
      sites.find((s) => s.name === parsed.siteName) ??
      sites[0];
    const activeBucket = normalizedSiteData[activeSite.id];

    return projectSiteBucket(
      {
        ...defaults,
        ...sharedFields,
        sites,
        siteData: normalizedSiteData,
      },
      activeSite,
      activeBucket
    );
  } catch {
    return buildDefaultState();
  }
}

let state: FieldOpsState = loadState();
const listeners = new Set<() => void>();

function emit() {
  state = syncActiveSiteBucket(state);
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Quota fallback: drop oldest base64 photos from approvals across active & stored site buckets
    try {
      const trimmedSiteData: Record<string, SiteBucket> = {};
      for (const [siteId, bucket] of Object.entries(state.siteData)) {
        trimmedSiteData[siteId] = {
          ...bucket,
          approvals: bucket.approvals.map((a, idx) => (idx >= 5 ? { ...a, photoDataUrl: undefined } : a)),
        };
      }
      const trimmed: FieldOpsState = {
        ...state,
        approvals: state.approvals.map((a, idx) => (idx >= 5 ? { ...a, photoDataUrl: undefined } : a)),
        siteData: trimmedSiteData,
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

  window.addEventListener('online', () => {
    void flushOfflineQueue(replayQueuedSupabaseMutation).then((synced) => {
      if (synced > 0) {
        state = {
          ...state,
          auditLog: [
            makeAudit('Offline Sync', `Synced ${synced} queued offline ${synced === 1 ? 'action' : 'actions'}`, 'System'),
            ...state.auditLog,
          ].slice(0, 60),
        };
        emit();
      }
      void syncFromSupabase();
    });
  });
}

function queueIfOffline(endpoint: string, payload: Record<string, unknown>) {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    enqueueMutation(endpoint, payload);
  }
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
  hydrateFromRemote(payload: RemoteHydrationPayload) {
    const next: FieldOpsState = { ...state };
    if (Array.isArray(payload.workers)) {
      next.workers = payload.workers;
      next.yesterdaySnapshot = buildSnapshotFromWorkers(payload.workers);
    }
    if (Array.isArray(payload.materials)) next.materials = payload.materials;
    if (Array.isArray(payload.approvals)) next.approvals = payload.approvals;
    if (Array.isArray(payload.tasks)) next.tasks = payload.tasks;
    if (Array.isArray(payload.leads)) next.leads = payload.leads;
    if (Array.isArray(payload.journalEntries)) next.journalEntries = payload.journalEntries;
    if (Array.isArray(payload.purchaseOrders)) next.purchaseOrders = payload.purchaseOrders;
    if (Array.isArray(payload.boqProposals)) next.boqProposals = payload.boqProposals;
    state = next;
    emit();
  },

  reconcileRemoteId(entity: ReconcilableEntity, tempId: string, realId: string) {
    if (!tempId || !realId || tempId === realId) return;
    let changed = false;
    const next: FieldOpsState = { ...state };
    const swap = <T extends { id: string }>(items: T[]): T[] => {
      if (!items.some((item) => item.id === tempId)) return items;
      changed = true;
      return items.map((item) => (item.id === tempId ? { ...item, id: realId } : item));
    };

    switch (entity) {
      case 'worker':
        next.workers = swap(state.workers);
        if (changed && Object.prototype.hasOwnProperty.call(state.yesterdaySnapshot, tempId)) {
          const snap = { ...state.yesterdaySnapshot };
          snap[realId] = snap[tempId];
          delete snap[tempId];
          next.yesterdaySnapshot = snap;
        }
        break;
      case 'material':
        next.materials = swap(state.materials);
        break;
      case 'approval':
        next.approvals = swap(state.approvals);
        break;
      case 'task':
        next.tasks = swap(state.tasks);
        break;
      case 'lead':
        next.leads = swap(state.leads);
        break;
      case 'journal':
        next.journalEntries = swap(state.journalEntries);
        break;
      case 'po':
        next.purchaseOrders = swap(state.purchaseOrders);
        break;
      case 'boq':
        next.boqProposals = swap(state.boqProposals);
        break;
    }

    if (changed) {
      state = next;
      emit();
    }
  },

  selectSite(siteIdOrName: string): SiteRecord | null {
    const trimmed = siteIdOrName.trim();
    if (!trimmed) return null;
    const synced = syncActiveSiteBucket(state);
    const slug = slugifySiteId(trimmed);
    const lower = trimmed.toLowerCase();
    const matched = synced.sites.find(
      (s) => s.id === trimmed || s.id === slug || s.name.toLowerCase() === lower
    );
    if (matched) {
      const bucket = synced.siteData[matched.id] ?? createIsolatedSiteBucket(matched.name, matched.id, false);
      state = projectSiteBucket(synced, matched, bucket);
      emit();
      void syncFromSupabase(matched.name);
      return matched;
    }
    return fieldOpsActions.createSite(trimmed);
  },

  createSite(name: string): SiteRecord | null {
    const trimmed = name.trim();
    if (!trimmed) return null;
    const synced = syncActiveSiteBucket(state);
    const siteId = slugifySiteId(trimmed);
    const lower = trimmed.toLowerCase();
    const existing = synced.sites.find(
      (s) => s.id === siteId || s.name.toLowerCase() === lower
    );
    if (existing) {
      const bucket = synced.siteData[existing.id] ?? createIsolatedSiteBucket(existing.name, existing.id, false);
      state = projectSiteBucket(synced, existing, bucket);
      emit();
      return existing;
    }
    const newSite: SiteRecord = {
      id: siteId,
      name: trimmed,
      createdAt: new Date().toISOString(),
    };
    const newBucket = createIsolatedSiteBucket(trimmed, siteId, false);
    state = projectSiteBucket(
      {
        ...synced,
        sites: [...synced.sites, newSite],
      },
      newSite,
      newBucket
    );
    emit();
    return newSite;
  },

  setSiteName(siteName: string) {
    fieldOpsActions.selectSite(siteName);
  },

  reloadFromStorage() {
    state = loadState();
    listeners.forEach((l) => l());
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
    queueIfOffline('/api/field/attendance', { workerId, status, actor, site: state.siteName });
    if (target) {
      void pushOptimisticMutation({
        type: 'worker_status',
        workerId: target.id,
        status,
        toPayToday: target.toPayToday,
        site: state.siteName,
      });
    }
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
    queueIfOffline('/api/field/attendance/yesterday', { actor, site: state.siteName });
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
    queueIfOffline('/api/field/attendance/bulk', { updates, summary, actor, site: state.siteName });
    emit();
  },

  stepMaterial(materialId: string, delta: number, actor = 'Supervisor') {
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
    queueIfOffline('/api/field/materials', { materialId, delta: effectiveDelta, actor, site: state.siteName });
    if (mat) {
      void pushOptimisticMutation({
        type: 'material_stock',
        materialId: mat.id,
        purchased: mat.purchased,
        issued: mat.issued,
        site: state.siteName,
      });
    }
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
    queueIfOffline('/api/field/approvals', {
      kind: input.kind,
      title: input.title,
      from: input.from,
      urgent: Boolean(input.urgent),
      site: state.siteName,
    });
    void pushOptimisticMutation({
      type: 'approval_insert',
      tempId: item.id,
      approval: {
        kind: item.kind,
        title: item.title,
        detail: item.detail,
        from: item.from,
        site: item.site,
        urgent: item.urgent,
        status: item.status,
        photoDataUrl: item.photoDataUrl,
        gpsLabel: item.gpsLabel,
      },
    });
    emit();
  },

  decideApproval(id: string, decision: 'approved' | 'returned', note = '', actor = 'Owner / Admin') {
    const target = state.approvals.find((a) => a.id === id);
    if (!target) return;
    const trimmedNote = note.trim() || undefined;
    state = {
      ...state,
      approvals: state.approvals.map((a) =>
        a.id === id ? { ...a, status: decision, decisionNote: trimmedNote } : a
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
    void pushOptimisticMutation({
      type: 'approval_decide',
      id,
      status: decision,
      decisionNote: trimmedNote,
    });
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
    void pushOptimisticMutation({
      type: 'task_insert',
      tempId: newTask.id,
      site: state.siteName,
      task: {
        title: newTask.title,
        block: newTask.block,
        bucket: newTask.bucket,
        createdBy: newTask.createdBy,
      },
    });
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
    void pushOptimisticMutation({
      type: 'task_status',
      id: taskId,
      status: nextDone ? 'done' : 'open',
    });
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

  removeTeamMember(memberId: string) {
    const target = state.team.find((m) => m.id === memberId);
    if (!target) return;
    state = {
      ...state,
      team: state.team.filter((m) => m.id !== memberId),
      auditLog: [makeAudit('Owner / Admin', `Removed ${target.name}`, 'System'), ...state.auditLog].slice(0, 60),
    };
    emit();
  },

  addTeamMember(member: Omit<TeamMember, 'id' | 'active'>) {
    const newMember: TeamMember = {
      ...member,
      id: `tm-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      active: true,
    };
    state = {
      ...state,
      team: [newMember, ...state.team],
      auditLog: [makeAudit('Owner / Admin', `Added ${member.name} (${member.role}) to ${member.site}`, 'System'), ...state.auditLog].slice(0, 60),
    };
    emit();
  },

  addLead(lead: Omit<ClientLead, 'id' | 'dateAdded'>) {
    const newLead: ClientLead = {
      ...lead,
      id: `LD-${Date.now().toString().slice(-4)}`,
      dateAdded: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
    };
    state = {
      ...state,
      leads: [newLead, ...state.leads],
      auditLog: [makeAudit(lead.source === 'Book a Demo' ? 'Demo Form' : 'Owner / Admin', `Added CRM lead: ${lead.name}`, 'Demo'), ...state.auditLog].slice(0, 60),
    };
    emit();
    void pushOptimisticMutation({
      type: 'lead_insert',
      tempId: newLead.id,
      lead,
    });
    return newLead;
  },

  addPaymentClaim(input: Omit<PaymentClaim, 'id'>) {
    const claim: PaymentClaim = {
      ...input,
      id: `clm-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    };
    const existingUtrs = new Set<string>(KNOWN_BANK_UTRS.map((u) => u.toUpperCase()));
    for (const existing of state.paymentClaims) {
      if (existing.utrNumber) {
        existingUtrs.add(existing.utrNumber.trim().toUpperCase());
      }
    }
    const check = validatePaymentClaim(claim, existingUtrs);
    const statusLabel =
      check.level === 'verified' ? 'Verified Match' : check.level === 'review' ? 'Needs Proof' : 'Blocked';
    const approval: ApprovalItem = {
      id: `apr-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      kind: 'Payment',
      title: `Payout claim: ₹${claim.amount.toLocaleString('en-IN')} · ${claim.vendorOrPayee}`,
      detail: `${statusLabel} — ${check.reasons.join(' · ')}${claim.utrNumber ? ` (UTR: ${claim.utrNumber})` : ''}`,
      from: `${claim.requestedBy} · Money Board`,
      site: state.siteName,
      createdAt: new Date().toISOString(),
      urgent: check.level === 'blocked',
      status: 'pending',
    };
    state = {
      ...state,
      paymentClaims: [claim, ...state.paymentClaims],
      approvals: [approval, ...state.approvals].slice(0, 50),
      auditLog: [
        makeAudit(claim.requestedBy, `Payment claim (${statusLabel}): ₹${claim.amount.toLocaleString('en-IN')} to ${claim.vendorOrPayee}`, 'Payment'),
        ...state.auditLog,
      ].slice(0, 60),
    };
    queueIfOffline('/api/field/payments', {
      claimId: claim.id,
      amount: claim.amount,
      vendorOrPayee: claim.vendorOrPayee,
      utrNumber: claim.utrNumber ?? null,
      level: check.level,
      site: state.siteName,
    });
    emit();
    return { claim, check };
  },

  addJournalEntry(input: {
    reference: string;
    account: string;
    description: string;
    debit: number;
    credit: number;
    postedBy?: string;
    utrNumber?: string;
    hasOrderRef?: boolean;
    hasStampedDeliveryProof?: boolean;
  }): { ok: boolean; error?: string; level?: 'verified' | 'review' | 'blocked'; entry?: JournalEntry } {
    const amount = input.debit > 0 ? input.debit : input.credit;
    const isDebit = input.debit > 0;
    const refTrim = input.reference.trim();
    const utrTrim = input.utrNumber?.trim() || undefined;

    const existingRefs = new Set<string>(KNOWN_BANK_UTRS.map((u) => u.toUpperCase()));
    for (const c of state.paymentClaims) {
      if (c.utrNumber) existingRefs.add(c.utrNumber.trim().toUpperCase());
    }
    for (const je of state.journalEntries) {
      if (je.reference) existingRefs.add(je.reference.trim().toUpperCase());
    }

    const checkRef = utrTrim || refTrim;
    if (isDebit) {
      const check = validatePaymentClaim(
        {
          id: `je-check-${Date.now()}`,
          amount,
          vendorOrPayee: input.account,
          requestedBy: input.postedBy || 'Finance Controller',
          hasOrderRef: input.hasOrderRef ?? true,
          hasStampedDeliveryProof: input.hasStampedDeliveryProof ?? true,
          utrNumber: checkRef || undefined,
        },
        existingRefs
      );
      if (check.level === 'blocked') {
        return { ok: false, level: 'blocked', error: check.reasons[0] || 'Blocked by payment guard.' };
      }
      const entry: JournalEntry = {
        id: `je-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        date: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
        reference: refTrim || `JV-2026-${state.journalEntries.length + 101}`,
        account: input.account,
        description: input.description.trim(),
        debit: Number(input.debit),
        credit: Number(input.credit),
        postedBy: input.postedBy || 'Finance Controller',
      };
      const needsApproval = check.level === 'review';
      const approval: ApprovalItem = {
        id: `apr-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        kind: 'Payment',
        title: `Ledger debit: ₹${amount.toLocaleString('en-IN')} · ${entry.reference}`,
        detail: `${needsApproval ? 'Needs Proof' : 'Verified Match'} — ${input.account}: ${entry.description} (${check.reasons.join(' · ')})`,
        from: `${entry.postedBy} · Finance Ledger`,
        site: state.siteName,
        createdAt: new Date().toISOString(),
        urgent: false,
        status: 'pending',
      };
      state = {
        ...state,
        journalEntries: [entry, ...state.journalEntries],
        approvals: [approval, ...state.approvals].slice(0, 50),
        auditLog: [
          makeAudit(entry.postedBy, `Posted debit ${entry.reference} (₹${amount.toLocaleString('en-IN')}) — ${needsApproval ? 'Needs Proof' : 'Verified'}`, 'Payment'),
          ...state.auditLog,
        ].slice(0, 60),
      };
      queueIfOffline('/api/field/ledger', { reference: entry.reference, debit: entry.debit, credit: entry.credit, account: entry.account, site: state.siteName });
      void pushOptimisticMutation({
        type: 'journal_insert',
        tempId: entry.id,
        entry: {
          reference: entry.reference || '',
          account: entry.account || '',
          description: entry.description,
          debit: entry.debit,
          credit: entry.credit,
          project: state.siteName,
        },
      });
      emit();
      return { ok: true, level: check.level, entry };
    }

    if (checkRef && existingRefs.has(checkRef.toUpperCase())) {
      return { ok: false, level: 'blocked', error: `Duplicate reference/UTR blocked (${checkRef.toUpperCase()})` };
    }
    const entry: JournalEntry = {
      id: `je-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      date: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
      reference: refTrim || `JV-2026-${state.journalEntries.length + 101}`,
      account: input.account,
      description: input.description.trim(),
      debit: Number(input.debit),
      credit: Number(input.credit),
      postedBy: input.postedBy || 'Finance Controller',
    };
    state = {
      ...state,
      journalEntries: [entry, ...state.journalEntries],
      auditLog: [
        makeAudit(entry.postedBy, `Posted credit ${entry.reference} (₹${amount.toLocaleString('en-IN')})`, 'Payment'),
        ...state.auditLog,
      ].slice(0, 60),
    };
    queueIfOffline('/api/field/ledger', { reference: entry.reference, debit: entry.debit, credit: entry.credit, account: entry.account, site: state.siteName });
    void pushOptimisticMutation({
      type: 'journal_insert',
      tempId: entry.id,
      entry: {
        reference: entry.reference || '',
        account: entry.account || '',
        description: entry.description,
        debit: entry.debit,
        credit: entry.credit,
        project: state.siteName,
      },
    });
    emit();
    return { ok: true, level: 'verified', entry };
  },

  addWorker(input: Omit<WorkerAttendance, 'id' | 'toPayToday'>, actor = 'HR / Muster') {
    const cleanName = input.name.trim();
    if (!cleanName) return null;
    const toPayToday =
      input.status === 'P' ? input.dailyWage : input.status === 'H' ? Math.round(input.dailyWage / 2) : 0;
    const worker: WorkerAttendance = {
      ...input,
      id: `w-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      name: cleanName,
      toPayToday,
    };
    state = {
      ...state,
      workers: [...state.workers, worker],
      yesterdaySnapshot: { ...state.yesterdaySnapshot, [worker.id]: worker.status },
      auditLog: [makeAudit(actor, `Added worker ${worker.name} (${worker.role}, ₹${worker.dailyWage}/day)`, 'Attendance'), ...state.auditLog].slice(0, 60),
    };
    queueIfOffline('/api/field/workers', { name: worker.name, role: worker.role, dailyWage: worker.dailyWage, site: worker.assignedSite });
    void pushOptimisticMutation({
      type: 'worker_insert',
      tempId: worker.id,
      worker: {
        name: worker.name,
        role: worker.role,
        category: worker.category,
        dailyWage: worker.dailyWage,
        assignedSite: worker.assignedSite,
        status: worker.status,
        toPayToday: worker.toPayToday,
        mobile: worker.mobile,
      },
    });
    emit();
    return worker;
  },

  addMaterial(
    input: Omit<InventoryItem, 'id' | 'purchased' | 'issued' | 'closingStock' | 'lastUpdated'>,
    actor = 'Inventory Manager'
  ) {
    const cleanName = input.name.trim();
    if (!cleanName) return null;
    const opening = Math.max(0, Number(input.openingStock) || 0);
    const item: InventoryItem = {
      ...input,
      id: `mat-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      name: cleanName,
      openingStock: opening,
      purchased: 0,
      issued: 0,
      closingStock: opening,
      lastUpdated: new Date().toISOString().slice(0, 10),
    };
    state = {
      ...state,
      materials: [...state.materials, item],
      auditLog: [makeAudit(actor, `Added material ${item.name} (${opening} ${item.unit})`, 'Material'), ...state.auditLog].slice(0, 60),
    };
    queueIfOffline('/api/field/materials/create', { name: item.name, category: item.category, openingStock: opening, site: state.siteName });
    void pushOptimisticMutation({
      type: 'material_insert',
      tempId: item.id,
      material: {
        name: item.name,
        category: item.category,
        unit: item.unit,
        openingStock: item.openingStock,
        purchased: item.purchased,
        issued: item.issued,
        minSafetyLevel: item.minSafetyLevel,
        unitRate: item.unitRate,
        lastUpdated: item.lastUpdated,
      },
    });
    emit();
    return item;
  },

  updateMaterial(
    materialId: string,
    patch: Partial<Pick<InventoryItem, 'name' | 'category' | 'unit' | 'unitRate' | 'openingStock' | 'purchased' | 'issued' | 'minSafetyLevel'>>,
    actor = 'Inventory Manager'
  ) {
    let updated: InventoryItem | null = null;
    const nextMaterials = state.materials.map((m) => {
      if (m.id !== materialId) return m;
      const openingStock = Math.max(0, Number(patch.openingStock ?? m.openingStock) || 0);
      const purchased = Math.max(0, Number(patch.purchased ?? m.purchased) || 0);
      const issued = Math.max(0, Number(patch.issued ?? m.issued) || 0);
      const unitRate = Math.max(0, Number(patch.unitRate ?? m.unitRate) || 0);
      const minSafetyLevel = Math.max(0, Number(patch.minSafetyLevel ?? m.minSafetyLevel) || 0);
      const nextName = patch.name !== undefined ? patch.name.trim() || m.name : m.name;
      const nextUnit = patch.unit !== undefined ? patch.unit.trim() || m.unit : m.unit;
      updated = {
        ...m,
        ...patch,
        name: nextName,
        unit: nextUnit,
        unitRate,
        openingStock,
        purchased,
        issued,
        closingStock: Math.max(0, openingStock + purchased - issued),
        minSafetyLevel,
        lastUpdated: new Date().toISOString().slice(0, 10),
      };
      return updated;
    });
    if (!updated) return null;
    const mat = updated as InventoryItem;
    state = {
      ...state,
      materials: nextMaterials,
      auditLog: [
        makeAudit(actor, `Updated ${mat.name} (₹${mat.unitRate}/${mat.unit}, stock ${mat.closingStock}, min ${mat.minSafetyLevel})`, 'Material'),
        ...state.auditLog,
      ].slice(0, 60),
    };
    queueIfOffline('/api/field/materials/update', {
      materialId,
      name: mat.name,
      unitRate: mat.unitRate,
      closingStock: mat.closingStock,
      minSafetyLevel: mat.minSafetyLevel,
      site: state.siteName,
    });
    emit();
    return mat;
  },

  deleteMaterial(materialId: string, actor = 'Inventory Manager') {
    const target = state.materials.find((m) => m.id === materialId);
    if (!target) return false;
    state = {
      ...state,
      materials: state.materials.filter((m) => m.id !== materialId),
      auditLog: [makeAudit(actor, `Deleted material ${target.name}`, 'Material'), ...state.auditLog].slice(0, 60),
    };
    queueIfOffline('/api/field/materials/delete', { materialId, name: target.name, site: state.siteName });
    emit();
    return true;
  },

  addPurchaseOrder(
    input: Omit<PurchaseOrder, 'id' | 'poNumber' | 'date'>,
    actor = 'Procurement'
  ) {
    const po: PurchaseOrder = {
      ...input,
      id: `po-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      poNumber: `PO-2026-${(state.purchaseOrders.length + 101).toString()}`,
      date: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
    };
    const nextApprovals =
      po.status === 'Pending Approval'
        ? [
            {
              id: `apr-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
              kind: 'Material' as const,
              title: `PO approval: ${po.poNumber} · ${po.supplier}`,
              detail: `${po.item} · ₹${po.amount.toLocaleString('en-IN')}`,
              from: `${actor} · Procurement`,
              site: state.siteName,
              createdAt: new Date().toISOString(),
              urgent: false,
              status: 'pending' as const,
            },
            ...state.approvals,
          ].slice(0, 50)
        : state.approvals;
    state = {
      ...state,
      purchaseOrders: [po, ...state.purchaseOrders],
      approvals: nextApprovals,
      auditLog: [makeAudit(actor, `Created ${po.poNumber} for ${po.supplier} (₹${po.amount.toLocaleString('en-IN')})`, 'Material'), ...state.auditLog].slice(0, 60),
    };
    queueIfOffline('/api/field/procurement', { poNumber: po.poNumber, supplier: po.supplier, amount: po.amount, status: po.status, site: state.siteName });
    void pushOptimisticMutation({
      type: 'po_insert',
      tempId: po.id,
      po: {
        poNumber: po.poNumber || '',
        supplier: po.supplier,
        item: po.item || '',
        quantity: po.quantity,
        unit: po.unit,
        amount: po.amount ?? po.totalAmount ?? 0,
        orderDate: po.orderDate,
        deliveryDate: po.deliveryDate,
        status: po.status,
        paymentDue: po.paymentDue,
      },
    });
    emit();
    return po;
  },

  updatePurchaseOrderStatus(poId: string, status: PurchaseOrder['status'], actor = 'Procurement') {
    const target = state.purchaseOrders.find((p) => p.id === poId);
    if (!target) return;
    state = {
      ...state,
      purchaseOrders: state.purchaseOrders.map((p) => (p.id === poId ? { ...p, status } : p)),
      auditLog: [makeAudit(actor, `Updated ${target.poNumber} status → ${status}`, 'Material'), ...state.auditLog].slice(0, 60),
    };
    queueIfOffline('/api/field/procurement/status', { poNumber: target.poNumber, status, site: state.siteName });
    void pushOptimisticMutation({
      type: 'po_status',
      id: poId,
      status,
    });
    emit();
  },

  addDailyReport(input: Omit<DailySiteReport, 'id' | 'date'>, actor = 'Site Engineer') {
    const report: DailySiteReport = {
      ...input,
      id: `DSR-2026-${100 + state.dailyReports.length + 1}`,
      date: `Today, ${input.timestamp}`,
    };
    const task: FieldTask = {
      id: `tsk-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      title: `Site Progress: ${input.transcript.slice(0, 48)}${input.transcript.length > 48 ? '…' : ''}`,
      block: input.site || state.siteName,
      bucket: 'done',
      done: true,
      createdBy: actor,
    };
    state = {
      ...state,
      dailyReports: [report, ...state.dailyReports],
      tasks: [task, ...state.tasks],
      auditLog: [makeAudit(actor, `Posted daily report ${report.id} (${input.site})`, 'Voice'), ...state.auditLog].slice(0, 60),
    };
    queueIfOffline('/api/field/daily-reports', { id: report.id, site: report.site, engineer: report.engineer });
    emit();
    return report;
  },

  addSafetyHazard(input: {
    label: string;
    note?: string;
    reporter: string;
    site?: string;
    photoDataUrl?: string;
    gpsLabel?: string;
  }) {
    const site = input.site || state.siteName;
    const hazard: SafetyHazard = {
      id: `haz-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      label: input.label,
      note: input.note?.trim() || undefined,
      site,
      reporter: input.reporter,
      createdAt: new Date().toISOString(),
      status: 'open',
      photoDataUrl: input.photoDataUrl,
      gpsLabel: input.gpsLabel,
    };
    const title = `Hazard: ${hazard.label}${hazard.note ? ` — ${hazard.note}` : ''}`;
    const approval: ApprovalItem = {
      id: `apr-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      kind: 'Safety',
      title,
      detail: `3-tap safety report from ${site}${hazard.gpsLabel ? ` · ${hazard.gpsLabel}` : ''}`,
      from: `${hazard.reporter} · Safety Reporter`,
      site,
      createdAt: hazard.createdAt,
      urgent: true,
      status: 'pending',
      photoDataUrl: hazard.photoDataUrl,
      gpsLabel: hazard.gpsLabel,
    };
    state = {
      ...state,
      photoCount: hazard.photoDataUrl ? state.photoCount + 1 : state.photoCount,
      hazards: [hazard, ...state.hazards],
      approvals: [approval, ...state.approvals].slice(0, 50),
      auditLog: [makeAudit(hazard.reporter, title, 'Safety', site), ...state.auditLog].slice(0, 60),
    };
    queueIfOffline('/api/field/safety', { hazardId: hazard.id, label: hazard.label, site });
    emit();
    return hazard;
  },

  updateHazardStatus(hazardId: string, status: SafetyHazard['status'], actor = 'Safety Officer') {
    const target = state.hazards.find((h) => h.id === hazardId);
    if (!target) return;
    state = {
      ...state,
      hazards: state.hazards.map((h) => (h.id === hazardId ? { ...h, status } : h)),
      auditLog: [
        makeAudit(actor, `Marked hazard "${target.label}" as ${status.replace('_', ' ')}`, 'Safety', target.site),
        ...state.auditLog,
      ].slice(0, 60),
    };
    queueIfOffline('/api/field/safety/status', { hazardId, status, site: target.site });
    emit();
  },

  addInspection(input: Omit<InspectionRecord, 'id' | 'date'>, actor = 'QA Engineer') {
    const record: InspectionRecord = {
      ...input,
      id: `INS-${400 + state.inspections.length + 1}`,
      date: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
    };
    state = {
      ...state,
      inspections: [record, ...state.inspections],
      auditLog: [makeAudit(actor, `Logged inspection ${record.id}: ${record.status}`, 'Safety', record.project), ...state.auditLog].slice(0, 60),
    };
    queueIfOffline('/api/field/inspections', { id: record.id, project: record.project, status: record.status });
    emit();
    return record;
  },

  addMilestone(input: Omit<MilestoneItem, 'id'>, actor = 'Scheduler') {
    const item: MilestoneItem = {
      ...input,
      id: `MS-${state.milestones.length + 101}`,
    };
    state = {
      ...state,
      milestones: [item, ...state.milestones],
      auditLog: [makeAudit(actor, `Added milestone ${item.id}: ${item.task}`, 'System', item.project), ...state.auditLog].slice(0, 60),
    };
    queueIfOffline('/api/field/milestones', { id: item.id, project: item.project, task: item.task });
    emit();
    return item;
  },

  updateMilestoneProgress(milestoneId: string, delta: number, actor = 'Scheduler') {
    const target = state.milestones.find((m) => m.id === milestoneId);
    if (!target) return;
    const nextVal = Math.min(100, Math.max(0, target.progress + delta));
    const nextStatus: MilestoneItem['status'] =
      nextVal === 100 ? 'Completed' : nextVal === 0 ? 'Upcoming' : target.status === 'Delayed' ? 'Delayed' : 'In Progress';
    state = {
      ...state,
      milestones: state.milestones.map((m) =>
        m.id === milestoneId ? { ...m, progress: nextVal, status: nextStatus } : m
      ),
      auditLog: [
        makeAudit(actor, `Updated ${target.id} progress → ${nextVal}% (${nextStatus})`, 'System', target.project),
        ...state.auditLog,
      ].slice(0, 60),
    };
    queueIfOffline('/api/field/milestones/progress', { id: target.id, progress: nextVal, status: nextStatus });
    emit();
  },

  saveBOQProposal(input: Omit<BOQProposal, 'id' | 'refCode' | 'savedAt'>, actor = 'Estimator') {
    const proposal: BOQProposal = {
      ...input,
      id: `boq-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      refCode: `VT-QUOT-${Date.now().toString().slice(-6)}`,
      savedAt: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
    };
    state = {
      ...state,
      boqProposals: [proposal, ...state.boqProposals],
      auditLog: [
        makeAudit(actor, `Saved BOQ quote ${proposal.refCode}: ${proposal.projectName} (₹${proposal.grandTotal.toLocaleString('en-IN')})`, 'System'),
        ...state.auditLog,
      ].slice(0, 60),
    };
    queueIfOffline('/api/field/boq', { refCode: proposal.refCode, projectName: proposal.projectName, grandTotal: proposal.grandTotal });
    void pushOptimisticMutation({
      type: 'boq_insert',
      tempId: proposal.id,
      proposal: {
        refCode: proposal.refCode,
        clientName: proposal.clientName,
        projectName: proposal.projectName,
        plotWidth: proposal.plotWidth,
        plotLength: proposal.plotLength,
        floors: proposal.floors,
        builtUpPerFloor: proposal.builtUpPerFloor,
        finishQuality: proposal.finishQuality,
        contractorMarginPct: proposal.contractorMarginPct,
        totalBuiltUpArea: proposal.totalBuiltUpArea,
        grandTotal: proposal.grandTotal,
        ratePerSqFt: proposal.ratePerSqFt,
        linkedProjectId: proposal.linkedProjectId,
        useGovtNorms: proposal.useGovtNorms,
        buildingType: proposal.buildingType,
        floorsAboveGround: proposal.floorsAboveGround,
        roadWidthM: proposal.roadWidthM,
        hasStilt: proposal.hasStilt,
        customSetbacks: proposal.customSetbacks,
        customFloorAreas: proposal.customFloorAreas,
        customRates: proposal.customRates,
      },
    });
    emit();
    return proposal;
  },

  deleteBOQProposal(id: string, actor = 'Estimator') {
    const target = state.boqProposals.find((b) => b.id === id);
    if (!target) return;
    state = {
      ...state,
      boqProposals: state.boqProposals.filter((b) => b.id !== id),
      auditLog: [makeAudit(actor, `Deleted BOQ quote ${target.refCode}`, 'System'), ...state.auditLog].slice(0, 60),
    };
    emit();
  },

  duplicateBOQProposal(id: string, actor = 'Estimator') {
    const target = state.boqProposals.find((b) => b.id === id);
    if (!target) return null;
    const copy: BOQProposal = {
      ...target,
      id: `boq-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      refCode: `VT-QUOT-${Date.now().toString().slice(-6)}`,
      projectName: `${target.projectName} (Copy)`,
      linkedProjectId: undefined,
      savedAt: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
    };
    state = {
      ...state,
      boqProposals: [copy, ...state.boqProposals],
      auditLog: [makeAudit(actor, `Duplicated BOQ quote ${target.refCode} → ${copy.refCode}`, 'System'), ...state.auditLog].slice(0, 60),
    };
    emit();
    return copy;
  },

  linkBOQProposalProject(proposalId: string, projectId: string, actor = 'Estimator') {
    const target = state.boqProposals.find((b) => b.id === proposalId);
    if (!target) return;
    state = {
      ...state,
      boqProposals: state.boqProposals.map((b) => (b.id === proposalId ? { ...b, linkedProjectId: projectId } : b)),
      auditLog: [makeAudit(actor, `Promoted BOQ ${target.refCode} to Project ${projectId}`, 'System'), ...state.auditLog].slice(0, 60),
    };
    emit();
  },

  resetDemoState() {
    state = buildDefaultState();
    emit();
  },
};

registerFieldOpsSyncBridge({
  getActiveSiteName: () => state.siteName,
  hydrateFromRemote: (payload) => fieldOpsActions.hydrateFromRemote(payload),
  reconcileRemoteId: (entity, tempId, realId) => fieldOpsActions.reconcileRemoteId(entity, tempId, realId),
});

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
