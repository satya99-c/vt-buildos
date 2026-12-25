import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

interface QueryCall {
  table: string;
  op: 'select' | 'insert' | 'update' | null;
  payload: unknown;
  filters: Array<[string, unknown]>;
  orders: Array<[string, unknown]>;
  limitValue: number | null;
  singleCalled: boolean;
}

type MockResponse = { data: unknown; error: unknown };

let calls: QueryCall[] = [];
let nextResponse: MockResponse = { data: [], error: null };
let throwError: Error | null = null;

function createMockClient() {
  return {
    from(table: string) {
      const call: QueryCall = {
        table,
        op: null,
        payload: undefined,
        filters: [],
        orders: [],
        limitValue: null,
        singleCalled: false,
      };
      calls.push(call);

      const resolveResponse = () => {
        if (throwError) return Promise.reject(throwError);
        return Promise.resolve(nextResponse);
      };

      const builder: Record<string, unknown> = {
        select(columns?: string) {
          if (call.op === null) {
            call.op = 'select';
            call.payload = columns;
          }
          return builder;
        },
        insert(rows: unknown) {
          call.op = 'insert';
          call.payload = rows;
          return builder;
        },
        update(patch: unknown) {
          call.op = 'update';
          call.payload = patch;
          return builder;
        },
        eq(col: string, val: unknown) {
          call.filters.push([col, val]);
          return builder;
        },
        order(col: string, opts?: unknown) {
          call.orders.push([col, opts]);
          return builder;
        },
        limit(n: number) {
          call.limitValue = n;
          return builder;
        },
        single() {
          call.singleCalled = true;
          return resolveResponse();
        },
        then(onFulfilled: (value: MockResponse) => unknown, onRejected?: (reason: unknown) => unknown) {
          return resolveResponse().then(onFulfilled, onRejected);
        },
      };

      return builder;
    },
  };
}

vi.mock('@supabase/supabase-js', () => ({
  createClient: vi.fn(() => createMockClient()),
}));

import {
  clearLastSupabaseError,
  clearSupabaseCredentials,
  dbFetchApprovals,
  dbFetchAuditEvents,
  dbFetchBoqEstimates,
  dbFetchJournalEntries,
  dbFetchLeads,
  dbFetchMaterials,
  dbFetchProjects,
  dbFetchPurchaseOrders,
  dbFetchSiteTasks,
  dbFetchVerifiedPayments,
  dbFetchWhatsAppMessages,
  dbFetchWorkers,
  dbInsertApproval,
  dbInsertAuditEvent,
  dbInsertBoqEstimate,
  dbInsertJournalEntry,
  dbInsertLead,
  dbInsertPurchaseOrder,
  dbInsertSiteTask,
  dbInsertVerifiedPayment,
  dbInsertWhatsAppMessage,
  dbUpdateApprovalDecision,
  dbUpdateBoqEstimate,
  dbUpdateLeadStage,
  dbUpdateMaterialStock,
  dbUpdatePurchaseOrderStatus,
  dbUpdateSiteTaskStatus,
  dbUpdateVerifiedPaymentStatus,
  formatSupabaseError,
  getLastSupabaseError,
  saveSupabaseCredentials,
} from '../supabase';

describe('supabase typed CRUD & error surfacing', () => {
  beforeEach(() => {
    calls = [];
    nextResponse = { data: [], error: null };
    throwError = null;
    clearLastSupabaseError();
    saveSupabaseCredentials('https://example.supabase.co', 'anon-key-123');
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    clearSupabaseCredentials();
    clearLastSupabaseError();
    vi.restoreAllMocks();
  });

  it('returns NOT_CONFIGURED and records lastDbError when credentials are missing', async () => {
    clearSupabaseCredentials();
    const res = await dbFetchApprovals();
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe('NOT_CONFIGURED');
      expect(res.error.table).toBe('approvals');
    }
    expect(getLastSupabaseError()?.code).toBe('NOT_CONFIGURED');
  });

  it('formats Postgres/PostgREST error codes with actionable hints', () => {
    expect(formatSupabaseError({ code: '42P01', message: 'relation missing' }, 'approvals').hint).toContain(
      'Run the SQL migrations'
    );
    expect(formatSupabaseError({ code: 'PGRST205', message: 'not in schema cache' }, 'site_tasks').hint).toContain(
      'site_tasks'
    );
    expect(formatSupabaseError({ code: '42501', message: 'rls blocked' }, 'verified_payments').hint).toContain(
      'Row-Level Security'
    );
    expect(formatSupabaseError({ code: '23505', message: 'duplicate key' }, 'verified_payments').hint).toContain(
      'Duplicate record'
    );
    expect(formatSupabaseError({ code: '23514', message: 'check failed' }, 'site_tasks').hint).toContain(
      'check constraint'
    );
  });

  it('catches thrown network exceptions cleanly instead of rejecting', async () => {
    throwError = new Error('Network unreachable');
    const res = await dbFetchSiteTasks();
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.message).toBe('Network unreachable');
      expect(res.error.table).toBe('site_tasks');
    }
    expect(getLastSupabaseError()?.message).toBe('Network unreachable');
  });

  it('keeps legacy helpers backward-compatible while surfacing errors', async () => {
    nextResponse = { data: null, error: { code: '42501', message: 'denied' } };
    expect(await dbFetchProjects()).toBeNull();
    expect(getLastSupabaseError()?.table).toBe('projects');

    expect(await dbFetchWorkers()).toBeNull();
    expect(getLastSupabaseError()?.table).toBe('workers');

    expect(await dbFetchMaterials()).toBeNull();
    expect(getLastSupabaseError()?.table).toBe('materials');

    nextResponse = { data: [], error: null };
    expect(await dbFetchProjects()).toEqual([]);
    expect(getLastSupabaseError()).toBeNull();
  });

  it('handles approvals fetch, insert, and decision updates', async () => {
    nextResponse = {
      data: [
        {
          id: 'app-1',
          kind: 'Delivery',
          title: '50 Cement Bags',
          detail: 'Gate 2 arrival',
          requested_by_label: 'Raju',
          site: 'VT Grandeur',
          urgent: true,
          status: 'pending',
          created_at: '2026-12-25T00:00:00Z',
          photo_url: 'https://cdn.example/p.jpg',
          gps_label: '17.43°N',
        },
      ],
      error: null,
    };
    const fetched = await dbFetchApprovals({ site: 'VT Grandeur', status: 'pending', limit: 999 });
    expect(fetched.ok).toBe(true);
    if (fetched.ok) {
      expect(fetched.data[0]).toMatchObject({
        id: 'app-1',
        from: 'Raju',
        photoDataUrl: 'https://cdn.example/p.jpg',
        gpsLabel: '17.43°N',
      });
    }
    expect(calls[0].limitValue).toBe(500);
    expect(calls[0].filters).toEqual([
      ['site', 'VT Grandeur'],
      ['status', 'pending'],
    ]);

    nextResponse = {
      data: {
        id: 'app-2',
        kind: 'Safety',
        title: 'Helmet issue',
        detail: 'Block B',
        requested_by_label: 'Suresh',
        site: 'VT Grandeur',
        urgent: true,
        status: 'pending',
        created_at: '2026-12-25T01:00:00Z',
      },
      error: null,
    };
    const inserted = await dbInsertApproval({
      kind: 'Safety',
      title: 'Helmet issue',
      detail: 'Block B',
      from: 'Suresh',
      site: 'VT Grandeur',
      urgent: true,
    });
    expect(inserted.ok).toBe(true);
    expect(calls[1].payload).toEqual([
      expect.objectContaining({ requested_by_label: 'Suresh', status: 'pending' }),
    ]);

    nextResponse = {
      data: {
        id: 'app-2',
        kind: 'Safety',
        title: 'Helmet issue',
        detail: 'Block B',
        requested_by_label: 'Suresh',
        site: 'VT Grandeur',
        urgent: true,
        status: 'approved',
        decision_note: 'Issued 5 helmets',
        created_at: '2026-12-25T01:00:00Z',
      },
      error: null,
    };
    const updated = await dbUpdateApprovalDecision('app-2', 'approved', 'Issued 5 helmets');
    expect(updated.ok).toBe(true);
    if (updated.ok) expect(updated.data.decisionNote).toBe('Issued 5 helmets');
    const updPayload = calls[2].payload as Record<string, unknown>;
    expect(updPayload.status).toBe('approved');
    expect(updPayload.decision_note).toBe('Issued 5 helmets');
    expect(typeof updPayload.decided_at).toBe('string');
  });

  it('handles append-only audit_events fetch and insert', async () => {
    nextResponse = {
      data: [
        {
          id: 'aud-1',
          organization_id: 'org-1',
          actor_id: 'user-1',
          actor_label: 'Owner',
          kind: 'Payment',
          action: 'Approved PO-12',
          site_name: 'Site A',
          idempotency_key: 'idem-1',
          created_at: '2026-12-25T00:00:00Z',
        },
      ],
      error: null,
    };
    const fetched = await dbFetchAuditEvents({ organizationId: 'org-1', siteName: 'Site A' });
    expect(fetched.ok).toBe(true);
    if (fetched.ok) {
      expect(fetched.data[0]).toMatchObject({
        organizationId: 'org-1',
        actorId: 'user-1',
        actor: 'Owner',
        site: 'Site A',
        idempotencyKey: 'idem-1',
      });
    }

    nextResponse = {
      data: {
        id: 'aud-2',
        organization_id: 'org-1',
        actor_id: 'user-1',
        actor_label: 'Owner',
        kind: 'System',
        action: 'Synced',
        site_name: 'Site A',
        created_at: '2026-12-25T01:00:00Z',
      },
      error: null,
    };
    const inserted = await dbInsertAuditEvent({
      organizationId: 'org-1',
      actorId: 'user-1',
      actorLabel: 'Owner',
      kind: 'System',
      action: 'Synced',
      siteName: 'Site A',
    });
    expect(inserted.ok).toBe(true);
    expect(calls[1].payload).toEqual([
      expect.objectContaining({ organization_id: 'org-1', actor_id: 'user-1', actor_label: 'Owner' }),
    ]);
  });

  it('handles site_tasks fetch, insert, done, and reopen transitions', async () => {
    nextResponse = {
      data: [
        {
          id: 'task-1',
          site: 'Site A',
          title: 'Cure slab',
          block: 'Block 1',
          bucket: 'today',
          status: 'open',
          created_by: 'Raju',
          created_at: '2026-12-25T00:00:00Z',
        },
      ],
      error: null,
    };
    const fetched = await dbFetchSiteTasks({ site: 'Site A', status: 'open' });
    expect(fetched.ok).toBe(true);
    if (fetched.ok) expect(fetched.data[0].done).toBe(false);

    nextResponse = {
      data: {
        id: 'task-2',
        site: 'Site A',
        title: 'Check rebar',
        block: 'General',
        bucket: 'today',
        status: 'open',
        created_by: 'Field App',
        created_at: '2026-12-25T01:00:00Z',
      },
      error: null,
    };
    const inserted = await dbInsertSiteTask({ site: 'Site A', title: 'Check rebar' });
    expect(inserted.ok).toBe(true);

    nextResponse = {
      data: {
        id: 'task-2',
        site: 'Site A',
        title: 'Check rebar',
        block: 'General',
        bucket: 'done',
        status: 'done',
        completed_at: '2026-12-25T02:00:00Z',
        created_at: '2026-12-25T01:00:00Z',
      },
      error: null,
    };
    const doneRes = await dbUpdateSiteTaskStatus('task-2', 'done');
    expect(doneRes.ok).toBe(true);
    const donePayload = calls[2].payload as Record<string, unknown>;
    expect(donePayload.bucket).toBe('done');
    expect(donePayload.status).toBe('done');
    expect(typeof donePayload.completed_at).toBe('string');

    nextResponse = {
      data: {
        id: 'task-2',
        site: 'Site A',
        title: 'Check rebar',
        block: 'General',
        bucket: 'today',
        status: 'open',
        completed_at: null,
        created_at: '2026-12-25T01:00:00Z',
      },
      error: null,
    };
    const reopenRes = await dbUpdateSiteTaskStatus('task-2', 'open');
    expect(reopenRes.ok).toBe(true);
    expect(calls[3].payload).toEqual({ status: 'open', bucket: 'today', completed_at: null });
  });

  it('enforces RLS and immutability guards on verified_payments', async () => {
    const badAmount = await dbInsertVerifiedPayment({
      organizationId: 'org-1',
      payeeName: 'Vendor',
      direction: 'outflow',
      amount: 0,
      idempotencyKey: 'key-0',
      requestedBy: 'user-1',
    });
    expect(badAmount.ok).toBe(false);
    if (!badAmount.ok) expect(badAmount.error.code).toBe('VALIDATION_ERROR');
    expect(calls).toHaveLength(0);

    nextResponse = {
      data: {
        id: 'pay-1',
        organization_id: 'org-1',
        project_id: null,
        payee_name: 'Vendor',
        direction: 'outflow',
        amount: 25000,
        idempotency_key: 'key-1',
        requested_by: 'user-1',
        approved_by: null,
        status: 'pending',
        received_qty: 0,
        created_at: '2026-12-25T00:00:00Z',
      },
      error: null,
    };
    const inserted = await dbInsertVerifiedPayment({
      organizationId: 'org-1',
      payeeName: 'Vendor',
      direction: 'outflow',
      amount: 25000,
      idempotencyKey: 'key-1',
      requestedBy: 'user-1',
      receivedQty: 0,
    });
    expect(inserted.ok).toBe(true);
    if (inserted.ok) expect(inserted.data.receivedQty).toBe(0);
    const insPayload = (calls[0].payload as Array<Record<string, unknown>>)[0];
    expect(insPayload.status).toBe('pending');
    expect(insPayload.approved_by).toBeNull();

    const blockedVerify = await dbUpdateVerifiedPaymentStatus('pay-1', {
      status: 'verified',
      approvedBy: 'owner-1',
    });
    expect(blockedVerify.ok).toBe(false);
    if (!blockedVerify.ok) {
      expect(blockedVerify.error.code).toBe('VALIDATION_ERROR');
      expect(blockedVerify.error.message).toContain('utrNumber');
      expect(blockedVerify.error.message).toContain('poReference');
      expect(blockedVerify.error.message).toContain('proofPhotoUrl');
    }

    nextResponse = {
      data: {
        id: 'pay-1',
        organization_id: 'org-1',
        project_id: null,
        payee_name: 'Vendor',
        direction: 'outflow',
        amount: 25000,
        utr_number: 'UTR-99',
        idempotency_key: 'key-1',
        po_reference: 'PO-99',
        proof_photo_url: 'https://cdn.example/proof.jpg',
        requested_by: 'user-1',
        approved_by: 'owner-1',
        status: 'verified',
        created_at: '2026-12-25T00:00:00Z',
      },
      error: null,
    };
    const verified = await dbUpdateVerifiedPaymentStatus('pay-1', {
      status: 'verified',
      approvedBy: 'owner-1',
      utrNumber: 'UTR-99',
      poReference: 'PO-99',
      proofPhotoUrl: 'https://cdn.example/proof.jpg',
    });
    expect(verified.ok).toBe(true);
    const updPayload = calls[1].payload as Record<string, unknown>;
    expect(updPayload).not.toHaveProperty('requested_by');
    expect(updPayload).not.toHaveProperty('amount');
    expect(updPayload).not.toHaveProperty('organization_id');

    nextResponse = { data: [nextResponse.data], error: null };
    const fetched = await dbFetchVerifiedPayments({ organizationId: 'org-1', status: 'verified' });
    expect(fetched.ok).toBe(true);
    expect(calls[2].filters).toEqual([
      ['organization_id', 'org-1'],
      ['status', 'verified'],
    ]);
  });

  it('handles journal_entries fetch and insert', async () => {
    nextResponse = {
      data: [
        {
          id: 'je-1',
          entry_date: '2026-12-25',
          reference: 'JV-01',
          account: 'Cement Expense',
          description: '50 bags',
          debit: 18000,
          credit: 0,
          project: 'VT Grandeur',
        },
      ],
      error: null,
    };
    const fetched = await dbFetchJournalEntries({ project: 'VT Grandeur' });
    expect(fetched.ok).toBe(true);
    if (fetched.ok) {
      expect(fetched.data[0]).toMatchObject({ referenceNo: 'JV-01', debit: 18000, credit: 0 });
    }
    expect(calls[0].filters).toEqual([['project', 'VT Grandeur']]);

    nextResponse = {
      data: {
        id: 'je-2',
        entry_date: '2026-12-25',
        reference: 'JV-02',
        account: 'Steel',
        description: 'Rebar',
        debit: 50000,
        credit: 0,
      },
      error: null,
    };
    const inserted = await dbInsertJournalEntry({
      reference: 'JV-02',
      account: 'Steel',
      description: 'Rebar',
      debit: 50000,
    });
    expect(inserted.ok).toBe(true);
  });

  it('handles purchase_orders fetch, insert, and status update', async () => {
    nextResponse = {
      data: [
        {
          id: 'po-1',
          po_number: 'PO-101',
          supplier: 'UltraTech',
          item: 'OPC 53 Cement',
          quantity: 100,
          unit: 'Bags',
          amount: 36000,
          order_date: '2026-12-25',
          status: 'Requested',
        },
      ],
      error: null,
    };
    const fetched = await dbFetchPurchaseOrders({ status: 'Requested' });
    expect(fetched.ok).toBe(true);
    if (fetched.ok) expect(fetched.data[0]).toMatchObject({ poNumber: 'PO-101', totalAmount: 36000 });

    nextResponse = { data: (nextResponse.data as unknown[])[0], error: null };
    const inserted = await dbInsertPurchaseOrder({
      poNumber: 'PO-101',
      supplier: 'UltraTech',
      item: 'OPC 53 Cement',
      quantity: 100,
      unit: 'Bags',
      amount: 36000,
    });
    expect(inserted.ok).toBe(true);

    nextResponse = {
      data: {
        ...(nextResponse.data as Record<string, unknown>),
        status: 'Approved',
      },
      error: null,
    };
    const updated = await dbUpdatePurchaseOrderStatus('po-1', 'Approved');
    expect(updated.ok).toBe(true);
    if (updated.ok) expect(updated.data.status).toBe('Approved');
  });

  it('handles crm_leads fetch, insert, and stage update with column mapping', async () => {
    nextResponse = {
      data: [
        {
          id: 'lead-1',
          name: 'Arjun',
          phone: '9876543210',
          email: 'arjun@example.com',
          requirement: 'G+2 Villa',
          location: 'Vizag',
          stage: '2. Site Survey Done',
          estimated_value: 7500000,
          created_at: '2026-12-25T00:00:00Z',
        },
      ],
      error: null,
    };
    const fetched = await dbFetchLeads({ stage: '2. Site Survey Done' });
    expect(fetched.ok).toBe(true);
    if (fetched.ok) {
      expect(fetched.data[0]).toMatchObject({
        buildingType: 'G+2 Villa',
        budget: 7500000,
        stage: '2. Site Survey Done',
      });
    }

    nextResponse = { data: (nextResponse.data as unknown[])[0], error: null };
    const inserted = await dbInsertLead({
      name: 'Arjun',
      phone: '9876543210',
      email: 'arjun@example.com',
      location: 'Vizag',
      buildingType: 'G+2 Villa',
      budget: 7500000,
      stage: '2. Site Survey Done',
    });
    expect(inserted.ok).toBe(true);
    expect(calls[1].payload).toEqual([
      expect.objectContaining({ requirement: 'G+2 Villa', estimated_value: 7500000 }),
    ]);

    nextResponse = {
      data: { ...(nextResponse.data as Record<string, unknown>), stage: '3. BOQ Proposal Sent' },
      error: null,
    };
    const updated = await dbUpdateLeadStage('lead-1', '3. BOQ Proposal Sent');
    expect(updated.ok).toBe(true);
    if (updated.ok) expect(updated.data.stage).toBe('3. BOQ Proposal Sent');
  });

  it('round-trips boq_estimates preserving zero roadWidthM, hasStilt, and JSON overrides', async () => {
    const row = {
      id: 'boq-1',
      ref_code: 'BOQ-2026-01',
      client_name: 'Kiran',
      project_name: 'Kiran Residency',
      plot_width: 40,
      plot_length: 60,
      floors: 3,
      built_up_per_floor: 1800,
      finish_quality: 'Premium',
      contractor_margin_pct: 12,
      total_built_up_area: 5400,
      grand_total: 10800000,
      rate_per_sqft: 2000,
      use_govt_norms: true,
      building_type: 'apartment',
      floors_above_ground: 3,
      road_width_m: 0,
      has_stilt: true,
      custom_setbacks: { front: 3, rear: 2 },
      custom_floor_areas: { 0: 1500, 1: 1800 },
      custom_rates: { Cement: 390 },
      updated_at: '2026-12-25T00:00:00Z',
    };
    nextResponse = { data: [row], error: null };
    const fetched = await dbFetchBoqEstimates();
    expect(fetched.ok).toBe(true);
    if (fetched.ok) {
      expect(fetched.data[0]).toMatchObject({
        roadWidthM: 0,
        hasStilt: true,
        buildingType: 'apartment',
        customSetbacks: { front: 3, rear: 2 },
        customFloorAreas: { 0: 1500, 1: 1800 },
        customRates: { Cement: 390 },
      });
    }

    nextResponse = { data: row, error: null };
    const inserted = await dbInsertBoqEstimate({
      refCode: 'BOQ-2026-01',
      clientName: 'Kiran',
      projectName: 'Kiran Residency',
      plotWidth: 40,
      plotLength: 60,
      floors: 3,
      builtUpPerFloor: 1800,
      finishQuality: 'Premium',
      contractorMarginPct: 12,
      totalBuiltUpArea: 5400,
      grandTotal: 10800000,
      ratePerSqFt: 2000,
      useGovtNorms: true,
      buildingType: 'apartment',
      floorsAboveGround: 3,
      roadWidthM: 0,
      hasStilt: true,
      customSetbacks: { front: 3, rear: 2 },
      customFloorAreas: { 0: 1500, 1: 1800 },
      customRates: { Cement: 390 },
    });
    expect(inserted.ok).toBe(true);
    expect(calls[1].payload).toEqual([
      expect.objectContaining({ road_width_m: 0, has_stilt: true, custom_rates: { Cement: 390 } }),
    ]);

    nextResponse = { data: { ...row, has_stilt: false }, error: null };
    const updated = await dbUpdateBoqEstimate('boq-1', { hasStilt: false, roadWidthM: 0 });
    expect(updated.ok).toBe(true);
    const updPayload = calls[2].payload as Record<string, unknown>;
    expect(updPayload.has_stilt).toBe(false);
    expect(updPayload.road_width_m).toBe(0);
    expect(typeof updPayload.updated_at).toBe('string');
  });

  it('handles whatsapp_messages fetch and insert', async () => {
    const row = {
      id: 'wa-1',
      organization_id: 'org-1',
      wamid: 'wamid.123',
      sender_phone: '919876543210',
      direction: 'inbound',
      msg_type: 'audio',
      transcript: '50 bags delivered',
      routed_entity: 'material',
      created_at: '2026-12-25T00:00:00Z',
    };
    nextResponse = { data: [row], error: null };
    const fetched = await dbFetchWhatsAppMessages({ organizationId: 'org-1', direction: 'inbound' });
    expect(fetched.ok).toBe(true);
    if (fetched.ok) {
      expect(fetched.data[0]).toMatchObject({
        wamid: 'wamid.123',
        msgType: 'audio',
        transcript: '50 bags delivered',
        routedEntity: 'material',
      });
    }
    expect(calls[0].filters).toEqual([
      ['organization_id', 'org-1'],
      ['direction', 'inbound'],
    ]);

    nextResponse = { data: row, error: null };
    const inserted = await dbInsertWhatsAppMessage({
      organizationId: 'org-1',
      wamid: 'wamid.123',
      senderPhone: '919876543210',
      direction: 'inbound',
      msgType: 'audio',
      transcript: '50 bags delivered',
      routedEntity: 'material',
    });
    expect(inserted.ok).toBe(true);
  });

  it('updates material stock without sending generated closing_stock column', async () => {
    nextResponse = {
      data: {
        id: 'mat-uuid-1',
        name: 'OPC 53 Cement',
        category: 'Cement',
        unit: 'Bags',
        opening_stock: 100,
        purchased: 50,
        issued: 20,
        closing_stock: 130,
        min_safety_level: 30,
        unit_rate: 390,
        last_updated: '2026-12-25T00:00:00Z',
      },
      error: null,
    };

    const res = await dbUpdateMaterialStock('mat-uuid-1', 50, 20);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.purchased).toBe(50);
      expect(res.data.issued).toBe(20);
      expect(res.data.closingStock).toBe(130);
    }
    const updPayload = calls[0].payload as Record<string, unknown>;
    expect(updPayload.purchased).toBe(50);
    expect(updPayload.issued).toBe(20);
    expect(typeof updPayload.last_updated).toBe('string');
    expect(updPayload).not.toHaveProperty('closing_stock');
  });
});
