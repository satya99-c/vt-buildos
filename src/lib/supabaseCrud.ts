import type { JournalEntry, PurchaseOrder } from '../types';
import type {
  ApprovalItem,
  ApprovalKind,
  AuditEntry,
  BOQProposal,
  ClientLead,
  FieldTask,
} from './fieldOpsStore';
import {
  DbResult,
  formatSupabaseError,
  getSupabase,
  notConfiguredResult,
  recordSupabaseError,
} from './supabase';

// -------------------------------------------------------------
// Shared helpers & exported record types
// -------------------------------------------------------------

function clampLimit(limit?: number, fallback = 100): number {
  const value = limit ?? fallback;
  if (!Number.isFinite(value)) return fallback;
  return Math.max(1, Math.min(Math.floor(value), 500));
}

function fail<T>(err: unknown, table: string): DbResult<T> {
  const dbError = formatSupabaseError(err, table);
  recordSupabaseError(dbError);
  return { ok: false, data: null, error: dbError };
}

function validationFail<T>(message: string, table: string): DbResult<T> {
  const dbError = { code: 'VALIDATION_ERROR', message, table };
  recordSupabaseError(dbError);
  return { ok: false, data: null, error: dbError };
}

function ok<T>(data: T): DbResult<T> {
  recordSupabaseError(null);
  return { ok: true, data, error: null };
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function asOptionalString(value: unknown): string | undefined {
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}

function asNumber(value: unknown, fallback = 0): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

function asOptionalNumber(value: unknown): number | undefined {
  if (value === null || value === undefined) return undefined;
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
}

const LEAD_STAGES: ReadonlyArray<ClientLead['stage']> = [
  '1. New Enquiries',
  '2. Site Survey Done',
  '3. BOQ Proposal Sent',
  '4. Final Negotiation',
  '5. Contract Signed',
];

const APPROVAL_KINDS: ReadonlyArray<ApprovalKind> = [
  'Safety',
  'Delivery',
  'Material',
  'Photo',
  'Attendance',
  'Voice',
  'Demo',
  'Payment',
];

const APPROVAL_STATUSES: ReadonlyArray<ApprovalItem['status']> = ['pending', 'approved', 'returned'];
const TASK_BUCKETS: ReadonlyArray<FieldTask['bucket']> = ['today', 'upcoming', 'done'];
const FINISH_QUALITIES: ReadonlyArray<BOQProposal['finishQuality']> = ['Standard', 'Premium', 'Luxury'];
const BUILDING_TYPES: ReadonlyArray<NonNullable<BOQProposal['buildingType']>> = [
  'individual',
  'group',
  'apartment',
];

// -------------------------------------------------------------
// Exported entity types
// -------------------------------------------------------------

export interface AuditEventRecord extends AuditEntry {
  organizationId: string;
  actorId: string | null;
  idempotencyKey?: string;
}

export interface NewAuditEventInput {
  organizationId: string;
  actorId: string;
  actorLabel: string;
  kind: AuditEntry['kind'];
  action: string;
  siteName?: string;
  idempotencyKey?: string;
}

export interface SiteTaskRecord extends FieldTask {
  site: string;
  status: 'open' | 'done';
  createdAt: string;
  completedAt?: string;
}

export interface NewSiteTaskInput {
  site: string;
  title: string;
  block?: string;
  bucket?: FieldTask['bucket'];
  photoDataUrl?: string;
  createdBy?: string;
}

export type VerifiedPaymentDirection = 'inflow' | 'outflow';
export type VerifiedPaymentStatus = 'pending' | 'verified' | 'paid' | 'blocked' | 'returned';

export interface VerifiedPaymentRecord {
  id: string;
  organizationId: string;
  projectId: string | null;
  payeeName: string;
  direction: VerifiedPaymentDirection;
  amount: number;
  utrNumber?: string;
  idempotencyKey: string;
  poReference?: string;
  proofPhotoUrl?: string;
  orderedQty?: number;
  receivedQty?: number;
  requestedBy: string;
  approvedBy: string | null;
  status: VerifiedPaymentStatus;
  createdAt: string;
}

export interface NewVerifiedPaymentInput {
  organizationId: string;
  projectId?: string | null;
  payeeName: string;
  direction: VerifiedPaymentDirection;
  amount: number;
  utrNumber?: string;
  idempotencyKey: string;
  poReference?: string;
  proofPhotoUrl?: string;
  orderedQty?: number;
  receivedQty?: number;
  requestedBy: string;
}

export interface UpdateVerifiedPaymentPatch {
  status: VerifiedPaymentStatus;
  approvedBy?: string | null;
  utrNumber?: string;
  poReference?: string;
  proofPhotoUrl?: string;
  orderedQty?: number;
  receivedQty?: number;
}

export interface NewJournalEntryInput {
  date?: string;
  reference: string;
  account: string;
  description: string;
  debit?: number;
  credit?: number;
  project?: string;
}

export interface NewPurchaseOrderInput {
  poNumber: string;
  supplier: string;
  item: string;
  quantity?: number;
  unit?: string;
  amount: number;
  orderDate?: string;
  deliveryDate?: string;
  status?: PurchaseOrder['status'];
  paymentDue?: string;
}

export type WhatsAppMessageDirection = 'inbound' | 'outbound';
export type WhatsAppMessageType = 'text' | 'audio' | 'image' | 'location' | 'interactive' | 'template';

export interface WhatsAppMessageRecord {
  id: string;
  organizationId: string;
  wamid: string;
  senderPhone: string;
  direction: WhatsAppMessageDirection;
  msgType: WhatsAppMessageType;
  bodyText?: string;
  mediaUrl?: string;
  transcript?: string;
  routedEntity?: string;
  createdAt: string;
}

export interface NewWhatsAppMessageInput {
  organizationId: string;
  wamid: string;
  senderPhone: string;
  direction: WhatsAppMessageDirection;
  msgType: WhatsAppMessageType;
  bodyText?: string;
  mediaUrl?: string;
  transcript?: string;
  routedEntity?: string;
}

// -------------------------------------------------------------
// 1. Approvals (public.approvals)
// -------------------------------------------------------------

function mapApprovalRow(raw: unknown): ApprovalItem {
  const row = asRecord(raw);
  const kind = APPROVAL_KINDS.includes(row.kind as ApprovalKind)
    ? (row.kind as ApprovalKind)
    : 'Material';
  const status = APPROVAL_STATUSES.includes(row.status as ApprovalItem['status'])
    ? (row.status as ApprovalItem['status'])
    : 'pending';

  return {
    id: asString(row.id),
    kind,
    title: asString(row.title),
    detail: asString(row.detail),
    from: asString(row.requested_by_label),
    site: asString(row.site, 'General Site'),
    createdAt: asString(row.created_at),
    urgent: Boolean(row.urgent),
    status,
    ...(asOptionalString(row.decision_note) ? { decisionNote: asOptionalString(row.decision_note) } : {}),
    ...(asOptionalString(row.photo_url) ? { photoDataUrl: asOptionalString(row.photo_url) } : {}),
    ...(asOptionalString(row.gps_label) ? { gpsLabel: asOptionalString(row.gps_label) } : {}),
  };
}

export async function dbFetchApprovals(options?: {
  site?: string;
  status?: ApprovalItem['status'];
  limit?: number;
}): Promise<DbResult<ApprovalItem[]>> {
  const table = 'approvals';
  const supabase = getSupabase();
  if (!supabase) return notConfiguredResult(table);

  try {
    let query = supabase
      .from(table)
      .select('*')
      .order('created_at', { ascending: false })
      .limit(clampLimit(options?.limit));

    if (options?.site) query = query.eq('site', options.site);
    if (options?.status) query = query.eq('status', options.status);

    const { data, error } = await query;
    if (error) return fail(error, table);

    return ok((data || []).map(mapApprovalRow));
  } catch (err) {
    return fail(err, table);
  }
}

export async function dbInsertApproval(
  input: Omit<ApprovalItem, 'id' | 'createdAt' | 'status'> & { status?: ApprovalItem['status'] }
): Promise<DbResult<ApprovalItem>> {
  const table = 'approvals';
  const supabase = getSupabase();
  if (!supabase) return notConfiguredResult(table);

  try {
    const { data, error } = await supabase
      .from(table)
      .insert([
        {
          kind: input.kind,
          title: input.title,
          detail: input.detail,
          requested_by_label: input.from,
          site: input.site,
          urgent: input.urgent,
          status: input.status ?? 'pending',
          decision_note: input.decisionNote ?? null,
          photo_url: input.photoDataUrl ?? null,
          gps_label: input.gpsLabel ?? null,
        },
      ])
      .select()
      .single();

    if (error) return fail(error, table);
    return ok(mapApprovalRow(data));
  } catch (err) {
    return fail(err, table);
  }
}

export async function dbUpdateApprovalDecision(
  id: string,
  status: 'approved' | 'returned',
  decisionNote?: string
): Promise<DbResult<ApprovalItem>> {
  const table = 'approvals';
  const supabase = getSupabase();
  if (!supabase) return notConfiguredResult(table);

  try {
    const { data, error } = await supabase
      .from(table)
      .update({
        status,
        decision_note: decisionNote ?? null,
        decided_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select()
      .single();

    if (error) return fail(error, table);
    return ok(mapApprovalRow(data));
  } catch (err) {
    return fail(err, table);
  }
}

// -------------------------------------------------------------
// 2. Audit Events (public.audit_events — append-only)
// -------------------------------------------------------------

function mapAuditEventRow(raw: unknown): AuditEventRecord {
  const row = asRecord(raw);
  const rawKind = asString(row.kind, 'System');
  const kind: AuditEntry['kind'] =
    rawKind === 'System' || APPROVAL_KINDS.includes(rawKind as ApprovalKind)
      ? (rawKind as AuditEntry['kind'])
      : 'System';

  return {
    id: asString(row.id),
    organizationId: asString(row.organization_id),
    actorId: typeof row.actor_id === 'string' ? row.actor_id : null,
    at: asString(row.created_at),
    actor: asString(row.actor_label),
    action: asString(row.action),
    site: asString(row.site_name, 'General Site'),
    kind,
    ...(asOptionalString(row.idempotency_key) ? { idempotencyKey: asOptionalString(row.idempotency_key) } : {}),
  };
}

export async function dbFetchAuditEvents(options?: {
  organizationId?: string;
  siteName?: string;
  limit?: number;
}): Promise<DbResult<AuditEventRecord[]>> {
  const table = 'audit_events';
  const supabase = getSupabase();
  if (!supabase) return notConfiguredResult(table);

  try {
    let query = supabase
      .from(table)
      .select('*')
      .order('created_at', { ascending: false })
      .limit(clampLimit(options?.limit));

    if (options?.organizationId) query = query.eq('organization_id', options.organizationId);
    if (options?.siteName) query = query.eq('site_name', options.siteName);

    const { data, error } = await query;
    if (error) return fail(error, table);

    return ok((data || []).map(mapAuditEventRow));
  } catch (err) {
    return fail(err, table);
  }
}

export async function dbInsertAuditEvent(input: NewAuditEventInput): Promise<DbResult<AuditEventRecord>> {
  const table = 'audit_events';
  const supabase = getSupabase();
  if (!supabase) return notConfiguredResult(table);

  try {
    const { data, error } = await supabase
      .from(table)
      .insert([
        {
          organization_id: input.organizationId,
          actor_id: input.actorId,
          actor_label: input.actorLabel,
          kind: input.kind,
          action: input.action,
          site_name: input.siteName ?? null,
          idempotency_key: input.idempotencyKey ?? null,
        },
      ])
      .select()
      .single();

    if (error) return fail(error, table);
    return ok(mapAuditEventRow(data));
  } catch (err) {
    return fail(err, table);
  }
}

// -------------------------------------------------------------
// 3. Site Tasks (public.site_tasks)
// -------------------------------------------------------------

function mapSiteTaskRow(raw: unknown): SiteTaskRecord {
  const row = asRecord(raw);
  const status: 'open' | 'done' = row.status === 'done' ? 'done' : 'open';
  const bucket: FieldTask['bucket'] = TASK_BUCKETS.includes(row.bucket as FieldTask['bucket'])
    ? (row.bucket as FieldTask['bucket'])
    : status === 'done'
      ? 'done'
      : 'today';

  return {
    id: asString(row.id),
    site: asString(row.site, 'General Site'),
    title: asString(row.title),
    block: asString(row.block, 'General'),
    bucket,
    status,
    done: status === 'done',
    createdAt: asString(row.created_at),
    ...(asOptionalString(row.photo_url) ? { photoDataUrl: asOptionalString(row.photo_url) } : {}),
    ...(asOptionalString(row.created_by) ? { createdBy: asOptionalString(row.created_by) } : {}),
    ...(asOptionalString(row.completed_at) ? { completedAt: asOptionalString(row.completed_at) } : {}),
  };
}

export async function dbFetchSiteTasks(options?: {
  site?: string;
  status?: 'open' | 'done';
  limit?: number;
}): Promise<DbResult<SiteTaskRecord[]>> {
  const table = 'site_tasks';
  const supabase = getSupabase();
  if (!supabase) return notConfiguredResult(table);

  try {
    let query = supabase
      .from(table)
      .select('*')
      .order('created_at', { ascending: false })
      .limit(clampLimit(options?.limit));

    if (options?.site) query = query.eq('site', options.site);
    if (options?.status) query = query.eq('status', options.status);

    const { data, error } = await query;
    if (error) return fail(error, table);

    return ok((data || []).map(mapSiteTaskRow));
  } catch (err) {
    return fail(err, table);
  }
}

export async function dbInsertSiteTask(input: NewSiteTaskInput): Promise<DbResult<SiteTaskRecord>> {
  const table = 'site_tasks';
  const supabase = getSupabase();
  if (!supabase) return notConfiguredResult(table);

  const bucket = input.bucket ?? 'today';
  const status: 'open' | 'done' = bucket === 'done' ? 'done' : 'open';

  try {
    const { data, error } = await supabase
      .from(table)
      .insert([
        {
          site: input.site,
          title: input.title,
          block: input.block ?? 'General',
          bucket,
          status,
          photo_url: input.photoDataUrl ?? null,
          created_by: input.createdBy ?? 'Field App',
          completed_at: status === 'done' ? new Date().toISOString() : null,
        },
      ])
      .select()
      .single();

    if (error) return fail(error, table);
    return ok(mapSiteTaskRow(data));
  } catch (err) {
    return fail(err, table);
  }
}

export async function dbUpdateSiteTaskStatus(
  id: string,
  status: 'open' | 'done'
): Promise<DbResult<SiteTaskRecord>> {
  const table = 'site_tasks';
  const supabase = getSupabase();
  if (!supabase) return notConfiguredResult(table);

  try {
    const { data, error } = await supabase
      .from(table)
      .update({
        status,
        bucket: status === 'done' ? 'done' : 'today',
        completed_at: status === 'done' ? new Date().toISOString() : null,
      })
      .eq('id', id)
      .select()
      .single();

    if (error) return fail(error, table);
    return ok(mapSiteTaskRow(data));
  } catch (err) {
    return fail(err, table);
  }
}

// -------------------------------------------------------------
// 4. Verified Payments (public.verified_payments)
// -------------------------------------------------------------

function mapVerifiedPaymentRow(raw: unknown): VerifiedPaymentRecord {
  const row = asRecord(raw);
  const direction: VerifiedPaymentDirection = row.direction === 'inflow' ? 'inflow' : 'outflow';
  const allowedStatuses: ReadonlyArray<VerifiedPaymentStatus> = [
    'pending',
    'verified',
    'paid',
    'blocked',
    'returned',
  ];
  const status: VerifiedPaymentStatus = allowedStatuses.includes(row.status as VerifiedPaymentStatus)
    ? (row.status as VerifiedPaymentStatus)
    : 'pending';

  return {
    id: asString(row.id),
    organizationId: asString(row.organization_id),
    projectId: typeof row.project_id === 'string' ? row.project_id : null,
    payeeName: asString(row.payee_name),
    direction,
    amount: asNumber(row.amount, 0),
    ...(asOptionalString(row.utr_number) ? { utrNumber: asOptionalString(row.utr_number) } : {}),
    idempotencyKey: asString(row.idempotency_key),
    ...(asOptionalString(row.po_reference) ? { poReference: asOptionalString(row.po_reference) } : {}),
    ...(asOptionalString(row.proof_photo_url) ? { proofPhotoUrl: asOptionalString(row.proof_photo_url) } : {}),
    ...(asOptionalNumber(row.ordered_qty) !== undefined ? { orderedQty: asOptionalNumber(row.ordered_qty) } : {}),
    ...(asOptionalNumber(row.received_qty) !== undefined ? { receivedQty: asOptionalNumber(row.received_qty) } : {}),
    requestedBy: asString(row.requested_by),
    approvedBy: typeof row.approved_by === 'string' ? row.approved_by : null,
    status,
    createdAt: asString(row.created_at),
  };
}

export async function dbFetchVerifiedPayments(options?: {
  organizationId?: string;
  status?: VerifiedPaymentStatus;
  limit?: number;
}): Promise<DbResult<VerifiedPaymentRecord[]>> {
  const table = 'verified_payments';
  const supabase = getSupabase();
  if (!supabase) return notConfiguredResult(table);

  try {
    let query = supabase
      .from(table)
      .select('*')
      .order('created_at', { ascending: false })
      .limit(clampLimit(options?.limit));

    if (options?.organizationId) query = query.eq('organization_id', options.organizationId);
    if (options?.status) query = query.eq('status', options.status);

    const { data, error } = await query;
    if (error) return fail(error, table);

    return ok((data || []).map(mapVerifiedPaymentRow));
  } catch (err) {
    return fail(err, table);
  }
}

export async function dbInsertVerifiedPayment(
  input: NewVerifiedPaymentInput
): Promise<DbResult<VerifiedPaymentRecord>> {
  const table = 'verified_payments';
  if (!Number.isFinite(input.amount) || input.amount <= 0) {
    return validationFail('Payment amount must be greater than zero.', table);
  }
  if (!input.organizationId.trim() || !input.payeeName.trim() || !input.idempotencyKey.trim() || !input.requestedBy.trim()) {
    return validationFail('organizationId, payeeName, idempotencyKey, and requestedBy are required.', table);
  }

  const supabase = getSupabase();
  if (!supabase) return notConfiguredResult(table);

  try {
    // Always insert as pending with approved_by = null to satisfy RLS policy "Members create pending payments".
    const { data, error } = await supabase
      .from(table)
      .insert([
        {
          organization_id: input.organizationId,
          project_id: input.projectId ?? null,
          payee_name: input.payeeName,
          direction: input.direction,
          amount: input.amount,
          utr_number: input.utrNumber ?? null,
          idempotency_key: input.idempotencyKey,
          po_reference: input.poReference ?? null,
          proof_photo_url: input.proofPhotoUrl ?? null,
          ordered_qty: input.orderedQty ?? null,
          received_qty: input.receivedQty ?? null,
          requested_by: input.requestedBy,
          approved_by: null,
          status: 'pending',
        },
      ])
      .select()
      .single();

    if (error) return fail(error, table);
    return ok(mapVerifiedPaymentRow(data));
  } catch (err) {
    return fail(err, table);
  }
}

export async function dbUpdateVerifiedPaymentStatus(
  id: string,
  patch: UpdateVerifiedPaymentPatch
): Promise<DbResult<VerifiedPaymentRecord>> {
  const table = 'verified_payments';

  if (patch.status === 'verified' || patch.status === 'paid') {
    const missing: string[] = [];
    if (!patch.approvedBy?.trim()) missing.push('approvedBy');
    if (!patch.utrNumber?.trim()) missing.push('utrNumber');
    if (!patch.poReference?.trim()) missing.push('poReference');
    if (!patch.proofPhotoUrl?.trim()) missing.push('proofPhotoUrl');
    if (missing.length > 0) {
      return validationFail(
        `Cannot mark payment as "${patch.status}" without: ${missing.join(', ')}.`,
        table
      );
    }
  }

  const supabase = getSupabase();
  if (!supabase) return notConfiguredResult(table);

  // Never include immutable columns (requested_by, amount, organization_id).
  const payload: Record<string, unknown> = { status: patch.status };
  if (patch.approvedBy !== undefined) payload.approved_by = patch.approvedBy;
  if (patch.utrNumber !== undefined) payload.utr_number = patch.utrNumber;
  if (patch.poReference !== undefined) payload.po_reference = patch.poReference;
  if (patch.proofPhotoUrl !== undefined) payload.proof_photo_url = patch.proofPhotoUrl;
  if (patch.orderedQty !== undefined) payload.ordered_qty = patch.orderedQty;
  if (patch.receivedQty !== undefined) payload.received_qty = patch.receivedQty;

  try {
    const { data, error } = await supabase
      .from(table)
      .update(payload)
      .eq('id', id)
      .select()
      .single();

    if (error) return fail(error, table);
    return ok(mapVerifiedPaymentRow(data));
  } catch (err) {
    return fail(err, table);
  }
}

// -------------------------------------------------------------
// 5. General Ledger / Journal Entries (public.journal_entries)
// -------------------------------------------------------------

function mapJournalEntryRow(raw: unknown): JournalEntry {
  const row = asRecord(raw);
  const reference = asString(row.reference);
  return {
    id: asString(row.id),
    date: asString(row.entry_date),
    reference,
    referenceNo: reference,
    account: asString(row.account),
    description: asString(row.description),
    debit: row.debit != null ? asNumber(row.debit, 0) : 0,
    credit: row.credit != null ? asNumber(row.credit, 0) : 0,
    ...(asOptionalString(row.project) ? { project: asOptionalString(row.project) } : {}),
  };
}

export async function dbFetchJournalEntries(options?: {
  project?: string;
  limit?: number;
}): Promise<DbResult<JournalEntry[]>> {
  const table = 'journal_entries';
  const supabase = getSupabase();
  if (!supabase) return notConfiguredResult(table);

  try {
    let query = supabase
      .from(table)
      .select('*')
      .order('entry_date', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(clampLimit(options?.limit));

    if (options?.project) query = query.eq('project', options.project);

    const { data, error } = await query;
    if (error) return fail(error, table);

    return ok((data || []).map(mapJournalEntryRow));
  } catch (err) {
    return fail(err, table);
  }
}

export async function dbInsertJournalEntry(input: NewJournalEntryInput): Promise<DbResult<JournalEntry>> {
  const table = 'journal_entries';
  const supabase = getSupabase();
  if (!supabase) return notConfiguredResult(table);

  try {
    const { data, error } = await supabase
      .from(table)
      .insert([
        {
          entry_date: input.date ?? new Date().toISOString().slice(0, 10),
          reference: input.reference,
          account: input.account,
          description: input.description,
          debit: input.debit ?? 0,
          credit: input.credit ?? 0,
          project: input.project ?? null,
        },
      ])
      .select()
      .single();

    if (error) return fail(error, table);
    return ok(mapJournalEntryRow(data));
  } catch (err) {
    return fail(err, table);
  }
}

// -------------------------------------------------------------
// 6. Purchase Orders (public.purchase_orders)
// -------------------------------------------------------------

const PO_STATUSES: ReadonlyArray<PurchaseOrder['status']> = [
  'Draft',
  'Requested',
  'Pending Approval',
  'Approved',
  'Dispatched',
  'In Transit',
  'Delivered',
  'Paid',
];

function mapPurchaseOrderRow(raw: unknown): PurchaseOrder {
  const row = asRecord(raw);
  const amount = asNumber(row.amount, 0);
  const orderDate = asString(row.order_date);
  const status: PurchaseOrder['status'] = PO_STATUSES.includes(row.status as PurchaseOrder['status'])
    ? (row.status as PurchaseOrder['status'])
    : 'Requested';

  return {
    id: asString(row.id),
    poNumber: asString(row.po_number),
    supplier: asString(row.supplier),
    item: asString(row.item),
    quantity: row.quantity != null ? asNumber(row.quantity, 1) : 1,
    ...(asOptionalString(row.unit) ? { unit: asOptionalString(row.unit) } : {}),
    amount,
    totalAmount: amount,
    date: orderDate,
    orderDate,
    ...(asOptionalString(row.delivery_date) ? { deliveryDate: asOptionalString(row.delivery_date) } : {}),
    status,
    ...(asOptionalString(row.payment_due) ? { paymentDue: asOptionalString(row.payment_due) } : {}),
  };
}

export async function dbFetchPurchaseOrders(options?: {
  status?: PurchaseOrder['status'];
  limit?: number;
}): Promise<DbResult<PurchaseOrder[]>> {
  const table = 'purchase_orders';
  const supabase = getSupabase();
  if (!supabase) return notConfiguredResult(table);

  try {
    let query = supabase
      .from(table)
      .select('*')
      .order('created_at', { ascending: false })
      .limit(clampLimit(options?.limit));

    if (options?.status) query = query.eq('status', options.status);

    const { data, error } = await query;
    if (error) return fail(error, table);

    return ok((data || []).map(mapPurchaseOrderRow));
  } catch (err) {
    return fail(err, table);
  }
}

export async function dbInsertPurchaseOrder(
  input: NewPurchaseOrderInput
): Promise<DbResult<PurchaseOrder>> {
  const table = 'purchase_orders';
  const supabase = getSupabase();
  if (!supabase) return notConfiguredResult(table);

  try {
    const { data, error } = await supabase
      .from(table)
      .insert([
        {
          po_number: input.poNumber,
          supplier: input.supplier,
          item: input.item,
          quantity: input.quantity ?? 1,
          unit: input.unit ?? null,
          amount: input.amount,
          order_date: input.orderDate ?? new Date().toISOString().slice(0, 10),
          delivery_date: input.deliveryDate ?? null,
          status: input.status ?? 'Requested',
          payment_due: input.paymentDue ?? null,
        },
      ])
      .select()
      .single();

    if (error) return fail(error, table);
    return ok(mapPurchaseOrderRow(data));
  } catch (err) {
    return fail(err, table);
  }
}

export async function dbUpdatePurchaseOrderStatus(
  id: string,
  status: PurchaseOrder['status']
): Promise<DbResult<PurchaseOrder>> {
  const table = 'purchase_orders';
  const supabase = getSupabase();
  if (!supabase) return notConfiguredResult(table);

  try {
    const { data, error } = await supabase
      .from(table)
      .update({ status })
      .eq('id', id)
      .select()
      .single();

    if (error) return fail(error, table);
    return ok(mapPurchaseOrderRow(data));
  } catch (err) {
    return fail(err, table);
  }
}

// -------------------------------------------------------------
// 7. CRM Leads (public.crm_leads)
// -------------------------------------------------------------

function mapLeadRow(raw: unknown): ClientLead {
  const row = asRecord(raw);
  const stage: ClientLead['stage'] = LEAD_STAGES.includes(row.stage as ClientLead['stage'])
    ? (row.stage as ClientLead['stage'])
    : '1. New Enquiries';

  return {
    id: asString(row.id),
    name: asString(row.name),
    phone: asString(row.phone),
    email: asString(row.email),
    location: asString(row.location),
    buildingType: asString(row.requirement),
    budget: row.estimated_value != null ? asNumber(row.estimated_value, 0) : 0,
    stage,
    dateAdded: asString(row.created_at),
  };
}

export async function dbFetchLeads(options?: {
  stage?: ClientLead['stage'];
  limit?: number;
}): Promise<DbResult<ClientLead[]>> {
  const table = 'crm_leads';
  const supabase = getSupabase();
  if (!supabase) return notConfiguredResult(table);

  try {
    let query = supabase
      .from(table)
      .select('*')
      .order('created_at', { ascending: false })
      .limit(clampLimit(options?.limit));

    if (options?.stage) query = query.eq('stage', options.stage);

    const { data, error } = await query;
    if (error) return fail(error, table);

    return ok((data || []).map(mapLeadRow));
  } catch (err) {
    return fail(err, table);
  }
}

export async function dbInsertLead(
  lead: Omit<ClientLead, 'id' | 'dateAdded'>
): Promise<DbResult<ClientLead>> {
  const table = 'crm_leads';
  const supabase = getSupabase();
  if (!supabase) return notConfiguredResult(table);

  try {
    const { data, error } = await supabase
      .from(table)
      .insert([
        {
          name: lead.name,
          phone: lead.phone,
          email: lead.email,
          requirement: lead.buildingType,
          location: lead.location,
          stage: lead.stage,
          estimated_value: lead.budget,
        },
      ])
      .select()
      .single();

    if (error) return fail(error, table);
    return ok(mapLeadRow(data));
  } catch (err) {
    return fail(err, table);
  }
}

export async function dbUpdateLeadStage(
  id: string,
  stage: ClientLead['stage']
): Promise<DbResult<ClientLead>> {
  const table = 'crm_leads';
  const supabase = getSupabase();
  if (!supabase) return notConfiguredResult(table);

  try {
    const { data, error } = await supabase
      .from(table)
      .update({ stage })
      .eq('id', id)
      .select()
      .single();

    if (error) return fail(error, table);
    return ok(mapLeadRow(data));
  } catch (err) {
    return fail(err, table);
  }
}

// -------------------------------------------------------------
// 8. BOQ Estimates (public.boq_estimates)
// -------------------------------------------------------------

function mapBoqEstimateRow(raw: unknown): BOQProposal {
  const row = asRecord(raw);
  const finishQuality: BOQProposal['finishQuality'] = FINISH_QUALITIES.includes(
    row.finish_quality as BOQProposal['finishQuality']
  )
    ? (row.finish_quality as BOQProposal['finishQuality'])
    : 'Standard';
  const buildingType = BUILDING_TYPES.includes(
    row.building_type as NonNullable<BOQProposal['buildingType']>
  )
    ? (row.building_type as NonNullable<BOQProposal['buildingType']>)
    : undefined;
  const roadWidthM = asOptionalNumber(row.road_width_m);
  const floorsAboveGround = asOptionalNumber(row.floors_above_ground);

  return {
    id: asString(row.id),
    refCode: asString(row.ref_code),
    clientName: asString(row.client_name),
    projectName: asString(row.project_name),
    plotWidth: asNumber(row.plot_width, 0),
    plotLength: asNumber(row.plot_length, 0),
    floors: asNumber(row.floors, 1),
    builtUpPerFloor: asNumber(row.built_up_per_floor, 0),
    finishQuality,
    contractorMarginPct: asNumber(row.contractor_margin_pct, 12),
    totalBuiltUpArea: asNumber(row.total_built_up_area, 0),
    grandTotal: asNumber(row.grand_total, 0),
    ratePerSqFt: asNumber(row.rate_per_sqft, 0),
    savedAt: asString(row.updated_at) || asString(row.created_at),
    ...(asOptionalString(row.linked_project_id)
      ? { linkedProjectId: asOptionalString(row.linked_project_id) }
      : {}),
    ...(typeof row.use_govt_norms === 'boolean' ? { useGovtNorms: row.use_govt_norms } : {}),
    ...(buildingType ? { buildingType } : {}),
    ...(floorsAboveGround !== undefined ? { floorsAboveGround } : {}),
    ...(roadWidthM !== undefined ? { roadWidthM } : {}),
    ...(typeof row.has_stilt === 'boolean' ? { hasStilt: row.has_stilt } : {}),
    ...(row.custom_setbacks && typeof row.custom_setbacks === 'object'
      ? { customSetbacks: row.custom_setbacks as BOQProposal['customSetbacks'] }
      : {}),
    ...(row.custom_floor_areas && typeof row.custom_floor_areas === 'object'
      ? { customFloorAreas: row.custom_floor_areas as BOQProposal['customFloorAreas'] }
      : {}),
    ...(row.custom_rates && typeof row.custom_rates === 'object'
      ? { customRates: row.custom_rates as BOQProposal['customRates'] }
      : {}),
  };
}

function toBoqPatchPayload(patch: Partial<Omit<BOQProposal, 'id' | 'savedAt'>>): Record<string, unknown> {
  const payload: Record<string, unknown> = {};
  if (patch.refCode !== undefined) payload.ref_code = patch.refCode;
  if (patch.clientName !== undefined) payload.client_name = patch.clientName;
  if (patch.projectName !== undefined) payload.project_name = patch.projectName;
  if (patch.plotWidth !== undefined) payload.plot_width = patch.plotWidth;
  if (patch.plotLength !== undefined) payload.plot_length = patch.plotLength;
  if (patch.floors !== undefined) payload.floors = patch.floors;
  if (patch.builtUpPerFloor !== undefined) payload.built_up_per_floor = patch.builtUpPerFloor;
  if (patch.finishQuality !== undefined) payload.finish_quality = patch.finishQuality;
  if (patch.contractorMarginPct !== undefined) payload.contractor_margin_pct = patch.contractorMarginPct;
  if (patch.totalBuiltUpArea !== undefined) payload.total_built_up_area = patch.totalBuiltUpArea;
  if (patch.grandTotal !== undefined) payload.grand_total = patch.grandTotal;
  if (patch.ratePerSqFt !== undefined) payload.rate_per_sqft = patch.ratePerSqFt;
  if (patch.linkedProjectId !== undefined) payload.linked_project_id = patch.linkedProjectId || null;
  if (patch.useGovtNorms !== undefined) payload.use_govt_norms = patch.useGovtNorms;
  if (patch.buildingType !== undefined) payload.building_type = patch.buildingType;
  if (patch.floorsAboveGround !== undefined) payload.floors_above_ground = patch.floorsAboveGround;
  if (patch.roadWidthM !== undefined) payload.road_width_m = patch.roadWidthM;
  if (patch.hasStilt !== undefined) payload.has_stilt = patch.hasStilt;
  if (patch.customSetbacks !== undefined) payload.custom_setbacks = patch.customSetbacks;
  if (patch.customFloorAreas !== undefined) payload.custom_floor_areas = patch.customFloorAreas;
  if (patch.customRates !== undefined) payload.custom_rates = patch.customRates;
  return payload;
}

export async function dbFetchBoqEstimates(options?: {
  linkedProjectId?: string;
  limit?: number;
}): Promise<DbResult<BOQProposal[]>> {
  const table = 'boq_estimates';
  const supabase = getSupabase();
  if (!supabase) return notConfiguredResult(table);

  try {
    let query = supabase
      .from(table)
      .select('*')
      .order('created_at', { ascending: false })
      .limit(clampLimit(options?.limit));

    if (options?.linkedProjectId) query = query.eq('linked_project_id', options.linkedProjectId);

    const { data, error } = await query;
    if (error) return fail(error, table);

    return ok((data || []).map(mapBoqEstimateRow));
  } catch (err) {
    return fail(err, table);
  }
}

export async function dbInsertBoqEstimate(
  proposal: Omit<BOQProposal, 'id' | 'savedAt'>
): Promise<DbResult<BOQProposal>> {
  const table = 'boq_estimates';
  const supabase = getSupabase();
  if (!supabase) return notConfiguredResult(table);

  try {
    const payload = {
      ...toBoqPatchPayload(proposal),
      use_govt_norms: proposal.useGovtNorms ?? false,
      has_stilt: proposal.hasStilt ?? false,
      linked_project_id: proposal.linkedProjectId || null,
    };

    const { data, error } = await supabase
      .from(table)
      .insert([payload])
      .select()
      .single();

    if (error) return fail(error, table);
    return ok(mapBoqEstimateRow(data));
  } catch (err) {
    return fail(err, table);
  }
}

export async function dbUpdateBoqEstimate(
  id: string,
  patch: Partial<Omit<BOQProposal, 'id' | 'savedAt'>>
): Promise<DbResult<BOQProposal>> {
  const table = 'boq_estimates';
  const supabase = getSupabase();
  if (!supabase) return notConfiguredResult(table);

  try {
    const payload = {
      ...toBoqPatchPayload(patch),
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await supabase
      .from(table)
      .update(payload)
      .eq('id', id)
      .select()
      .single();

    if (error) return fail(error, table);
    return ok(mapBoqEstimateRow(data));
  } catch (err) {
    return fail(err, table);
  }
}

// -------------------------------------------------------------
// 9. WhatsApp Messages (public.whatsapp_messages)
// -------------------------------------------------------------

const WA_MSG_TYPES: ReadonlyArray<WhatsAppMessageType> = [
  'text',
  'audio',
  'image',
  'location',
  'interactive',
  'template',
];

function mapWhatsAppMessageRow(raw: unknown): WhatsAppMessageRecord {
  const row = asRecord(raw);
  const direction: WhatsAppMessageDirection = row.direction === 'outbound' ? 'outbound' : 'inbound';
  const msgType: WhatsAppMessageType = WA_MSG_TYPES.includes(row.msg_type as WhatsAppMessageType)
    ? (row.msg_type as WhatsAppMessageType)
    : 'text';

  return {
    id: asString(row.id),
    organizationId: asString(row.organization_id),
    wamid: asString(row.wamid),
    senderPhone: asString(row.sender_phone),
    direction,
    msgType,
    ...(asOptionalString(row.body_text) ? { bodyText: asOptionalString(row.body_text) } : {}),
    ...(asOptionalString(row.media_url) ? { mediaUrl: asOptionalString(row.media_url) } : {}),
    ...(asOptionalString(row.transcript) ? { transcript: asOptionalString(row.transcript) } : {}),
    ...(asOptionalString(row.routed_entity) ? { routedEntity: asOptionalString(row.routed_entity) } : {}),
    createdAt: asString(row.created_at),
  };
}

export async function dbFetchWhatsAppMessages(options?: {
  organizationId?: string;
  direction?: WhatsAppMessageDirection;
  limit?: number;
}): Promise<DbResult<WhatsAppMessageRecord[]>> {
  const table = 'whatsapp_messages';
  const supabase = getSupabase();
  if (!supabase) return notConfiguredResult(table);

  try {
    let query = supabase
      .from(table)
      .select('*')
      .order('created_at', { ascending: false })
      .limit(clampLimit(options?.limit));

    if (options?.organizationId) query = query.eq('organization_id', options.organizationId);
    if (options?.direction) query = query.eq('direction', options.direction);

    const { data, error } = await query;
    if (error) return fail(error, table);

    return ok((data || []).map(mapWhatsAppMessageRow));
  } catch (err) {
    return fail(err, table);
  }
}

export async function dbInsertWhatsAppMessage(
  input: NewWhatsAppMessageInput
): Promise<DbResult<WhatsAppMessageRecord>> {
  const table = 'whatsapp_messages';
  const supabase = getSupabase();
  if (!supabase) return notConfiguredResult(table);

  try {
    const { data, error } = await supabase
      .from(table)
      .insert([
        {
          organization_id: input.organizationId,
          wamid: input.wamid,
          sender_phone: input.senderPhone,
          direction: input.direction,
          msg_type: input.msgType,
          body_text: input.bodyText ?? null,
          media_url: input.mediaUrl ?? null,
          transcript: input.transcript ?? null,
          routed_entity: input.routedEntity ?? null,
        },
      ])
      .select()
      .single();

    if (error) return fail(error, table);
    return ok(mapWhatsAppMessageRow(data));
  } catch (err) {
    return fail(err, table);
  }
}
