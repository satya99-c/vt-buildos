import crypto from 'node:crypto';
import { Readable } from 'node:stream';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import handler, {
  extractPaymentAmount,
  isOwnerOrAdminRole,
  isStrictAdminRole,
  sanitizeIlikeToken,
} from '../whatsapp';

function sign(payload: string, secret: string): string {
  return 'sha256=' + crypto.createHmac('sha256', secret).update(payload).digest('hex');
}

function makeSignedPost(bodyObj: Record<string, unknown>, secret: string) {
  const raw = JSON.stringify(bodyObj);
  const stream = Readable.from([Buffer.from(raw, 'utf8')]);
  return Object.assign(stream, {
    method: 'POST',
    headers: {
      'x-hub-signature-256': sign(raw, secret),
      'content-type': 'application/json',
    },
  });
}

function makeInboundText(id: string, from: string, text: string) {
  return {
    entry: [
      {
        changes: [
          {
            value: {
              messages: [
                {
                  id,
                  from,
                  type: 'text',
                  text: { body: text },
                },
              ],
            },
          },
        ],
      },
    ],
  };
}

function makeInboundInteractive(id: string, from: string, buttonId: string, title = 'Tap') {
  return {
    entry: [
      {
        changes: [
          {
            value: {
              messages: [
                {
                  id,
                  from,
                  type: 'interactive',
                  interactive: {
                    type: 'button_reply',
                    button_reply: { id: buttonId, title },
                  },
                },
              ],
            },
          },
        ],
      },
    ],
  };
}

function makeMockRes() {
  let statusCode = 200;
  let body: unknown = undefined;
  const res = {
    setHeader() {},
    status(code: number) {
      statusCode = code;
      return res;
    },
    json(data: unknown) {
      body = data;
      return res;
    },
    send(data: unknown) {
      body = data;
      return res;
    },
    end() {
      return res;
    },
    getStatus: () => statusCode,
    getBody: () => body,
  };
  return res;
}

describe('api/whatsapp #97 audit helpers & routing fixes', () => {
  const secret = 'audit-wa-secret';
  const savedEnv: Record<string, string | undefined> = {};
  const envKeys = [
    'WHATSAPP_APP_SECRET',
    'WHATSAPP_ACCESS_TOKEN',
    'WHATSAPP_PHONE_NUMBER_ID',
    'SUPABASE_URL',
    'SUPABASE_SERVICE_ROLE_KEY',
    'GROQ_API_KEY',
    'LLM_BASE_URL',
    'LLM_API_KEY',
    'ADMIN_PHONE_NUMBERS',
    'NOTIFY_PHONE_NUMBER',
  ];

  beforeEach(() => {
    for (const k of envKeys) savedEnv[k] = process.env[k];
    process.env.WHATSAPP_APP_SECRET = secret;
    process.env.WHATSAPP_ACCESS_TOKEN = 'test-token';
    process.env.WHATSAPP_PHONE_NUMBER_ID = '123456';
    process.env.SUPABASE_URL = 'https://example.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-key';
    delete process.env.GROQ_API_KEY;
    delete process.env.LLM_BASE_URL;
    delete process.env.LLM_API_KEY;
    delete process.env.ADMIN_PHONE_NUMBERS;
    delete process.env.NOTIFY_PHONE_NUMBER;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    for (const k of envKeys) {
      if (savedEnv[k] === undefined) delete process.env[k];
      else process.env[k] = savedEnv[k];
    }
  });

  it('evaluates role helpers strictly and sanitizes PostgREST ilike tokens', () => {
    expect(isStrictAdminRole('Administrator')).toBe(true);
    expect(isStrictAdminRole('admin')).toBe(true);
    expect(isStrictAdminRole('Owner')).toBe(false);
    expect(isStrictAdminRole('Supervisor')).toBe(false);

    expect(isOwnerOrAdminRole('Owner')).toBe(true);
    expect(isOwnerOrAdminRole('Administrator')).toBe(true);
    expect(isOwnerOrAdminRole('admin')).toBe(true);
    expect(isOwnerOrAdminRole('Supervisor')).toBe(false);

    expect(sanitizeIlikeToken('cement,account.eq.*(test)%')).toBe('cement account.eq. test');
    expect(sanitizeIlikeToken('  pvc   pipe  ')).toBe('pvc pipe');
  });

  it('parses Indian rupee payment amounts across prefixes, dates, quantities, and shorthand', () => {
    expect(extractPaymentAmount('paid site 2 mason 950')).toBe(950);
    expect(extractPaymentAmount('paid 25k advance')).toBe(25000);
    expect(extractPaymentAmount('paid 1.5L cement')).toBe(150000);
    expect(extractPaymentAmount('paid ₹5,000/- to plumber')).toBe(5000);
    expect(extractPaymentAmount('paid 18000 for 50 cement')).toBe(18000);
    expect(extractPaymentAmount('paid 50 cement 18000')).toBe(18000);
    expect(extractPaymentAmount('paid 20 bags on 24 dec')).toBe(0);
    expect(extractPaymentAmount('paid on 2026-12-24')).toBe(0);
    expect(extractPaymentAmount('paid in 2026')).toBe(0);
  });

  it('enforces Owner/Admin approval roles and strict Admin-only delete', async () => {
    let activeUser = {
      id: 'u-adm',
      name: 'Admin User',
      role: 'Administrator',
      phone: '919876540001',
      status: 'approved',
      site: 'Project 5 - Duplex',
    };
    const calls: Array<{ url: string; method: string; body?: string }> = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      const method = String(init?.method || 'GET');
      const body = init?.body ? String(init.body) : undefined;
      calls.push({ url, method, body });

      if (url.includes('user_accounts?')) {
        return new Response(JSON.stringify([activeUser]), { status: 200 });
      }
      if (url.includes('purchase_orders?po_number=eq.PO-999') && method === 'PATCH') {
        return new Response(JSON.stringify([{ po_number: 'PO-999', status: 'Approved' }]), { status: 200 });
      }
      if (url.includes('journal_entries?select=id,reference,debit') && method === 'GET') {
        return new Response(JSON.stringify([{ id: 'j-1', reference: 'WA-123456', debit: 500 }]), { status: 200 });
      }
      if (url.includes('journal_entries?reference=eq.WA-123456') && method === 'DELETE') {
        return new Response(null, { status: 204 });
      }
      if (url.includes('graph.facebook.com')) {
        return new Response(JSON.stringify({ messages: [{ id: 'out-role' }] }), { status: 200 });
      }
      return new Response(JSON.stringify([]), { status: 200 });
    });

    // Administrator can approve PO
    const r1 = makeMockRes();
    await handler(makeSignedPost(makeInboundText('w-role-1', '919876540001', 'approve po PO-999'), secret), r1);
    expect(r1.getStatus()).toBe(200);
    expect(calls.some((c) => c.url.includes('purchase_orders?po_number=eq.PO-999') && c.method === 'PATCH')).toBe(true);

    // Non-admin is explicitly denied without touching purchase_orders or journal_entries
    calls.length = 0;
    activeUser = { ...activeUser, id: 'u-sup', name: 'Sup', role: 'Supervisor', phone: '919876540002' };
    const r2 = makeMockRes();
    await handler(makeSignedPost(makeInboundText('w-role-2', '919876540002', 'approve po PO-999'), secret), r2);
    expect(r2.getStatus()).toBe(200);
    expect(calls.some((c) => c.url.includes('purchase_orders') || c.url.includes('journal_entries'))).toBe(false);
    const supMsg = calls.find((c) => c.url.includes('graph.facebook.com'))?.body || '';
    expect(supMsg).toContain('Only an Owner or Admin');

    // Owner is denied delete WA-123456
    calls.length = 0;
    activeUser = { ...activeUser, id: 'u-own', name: 'Owner', role: 'Owner', phone: '919876540003' };
    const r3 = makeMockRes();
    await handler(makeSignedPost(makeInboundText('w-role-3', '919876540003', 'delete WA-123456'), secret), r3);
    expect(r3.getStatus()).toBe(200);
    expect(calls.some((c) => c.method === 'DELETE')).toBe(false);
    const ownMsg = calls.find((c) => c.url.includes('graph.facebook.com'))?.body || '';
    expect(ownMsg).toContain('Only an Admin can delete');

    // Administrator succeeds delete WA-123456
    calls.length = 0;
    activeUser = { ...activeUser, id: 'u-adm', name: 'Admin', role: 'Administrator', phone: '919876540004' };
    const r4 = makeMockRes();
    await handler(makeSignedPost(makeInboundText('w-role-4', '919876540004', 'delete WA-123456'), secret), r4);
    expect(r4.getStatus()).toBe(200);
    expect(calls.some((c) => c.url.includes('journal_entries?reference=eq.WA-123456') && c.method === 'DELETE')).toBe(true);
  });

  it('sends real interactive buttons for audio fallback, image fallback, and menu_attendance', async () => {
    const sentPayloads: Array<any> = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.includes('user_accounts?')) {
        return new Response(
          JSON.stringify([
            { id: 'u-btn', name: 'Sup', role: 'Supervisor', phone: '919876540010', status: 'approved', site: 'P5' },
          ]),
          { status: 200 }
        );
      }
      if (url.includes('graph.facebook.com')) {
        sentPayloads.push(JSON.parse(String(init?.body || '{}')));
        return new Response(JSON.stringify({ messages: [{ id: 'out-btn' }] }), { status: 200 });
      }
      return new Response(JSON.stringify([]), { status: 200 });
    });

    await handler(
      makeSignedPost(
        { entry: [{ changes: [{ value: { messages: [{ id: 'w-aud-1', from: '919876540010', type: 'audio', audio: { id: 'm1' } }] } }] }] },
        secret
      ),
      makeMockRes()
    );
    await handler(
      makeSignedPost(
        { entry: [{ changes: [{ value: { messages: [{ id: 'w-img-1', from: '919876540010', type: 'image', image: { id: 'i1' } }] } }] }] },
        secret
      ),
      makeMockRes()
    );
    await handler(
      makeSignedPost(makeInboundInteractive('w-att-menu-1', '919876540010', 'menu_attendance', 'Crew'), secret),
      makeMockRes()
    );

    expect(sentPayloads).toHaveLength(3);
    for (const payload of sentPayloads) {
      expect(payload.type).toBe('interactive');
      expect(payload.interactive?.type).toBe('button');
      expect(payload.interactive?.action?.buttons?.length).toBeGreaterThan(0);
    }
  });

  it('fixes routing collisions and prevents false DB writes on queries and malformed POs', async () => {
    const calls: Array<{ url: string; method: string; body?: string }> = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      const method = String(init?.method || 'GET');
      const body = init?.body ? String(init.body) : undefined;
      calls.push({ url, method, body });

      if (url.includes('user_accounts?')) {
        return new Response(
          JSON.stringify([
            {
              id: 'u-route',
              name: 'Site Eng',
              role: 'Site Engineer',
              phone: '919876540020',
              status: 'approved',
              site: 'Project 5 - Duplex',
            },
          ]),
          { status: 200 }
        );
      }
      if (url.includes('projects?')) {
        return new Response(JSON.stringify([{ id: 'p-5', name: 'Project 5 - Duplex' }]), { status: 200 });
      }
      if (url.includes('graph.facebook.com')) {
        return new Response(JSON.stringify({ messages: [{ id: 'out-route' }] }), { status: 200 });
      }
      if (method === 'POST') return new Response(null, { status: 201 });
      if (method === 'PATCH') return new Response(JSON.stringify([{ id: 'p-5' }]), { status: 200 });
      return new Response(JSON.stringify([]), { status: 200 });
    });

    // 1. "cement payments" -> journal_entries with cement filter, NOT materials
    await handler(makeSignedPost(makeInboundText('w-rt-1', '919876540020', 'cement payments'), secret), makeMockRes());
    expect(calls.some((c) => c.url.includes('journal_entries') && c.url.includes('cement'))).toBe(true);
    expect(calls.some((c) => c.url.includes('/rest/v1/materials'))).toBe(false);

    // 2. "paid 18000 for 50 cement received" -> debit 18000 in journal_entries, NOT materials PATCH
    calls.length = 0;
    await handler(
      makeSignedPost(makeInboundText('w-rt-2', '919876540020', 'paid 18000 for 50 cement received'), secret),
      makeMockRes()
    );
    const payPost = calls.find((c) => c.url.includes('/rest/v1/journal_entries') && c.method === 'POST');
    expect(payPost).toBeDefined();
    expect(JSON.parse(payPost!.body || '{}').debit).toBe(18000);
    expect(calls.some((c) => c.url.includes('/rest/v1/materials') && c.method === 'PATCH')).toBe(false);

    // 3. "how much paid in 2026" -> NO POST to journal_entries
    calls.length = 0;
    await handler(makeSignedPost(makeInboundText('w-rt-3', '919876540020', 'how much paid in 2026'), secret), makeMockRes());
    expect(calls.some((c) => c.url.includes('/rest/v1/journal_entries') && c.method === 'POST')).toBe(false);

    // 4. "how many masons came on Oct 28" -> NO POST Attendance Log
    calls.length = 0;
    await handler(
      makeSignedPost(makeInboundText('w-rt-4', '919876540020', 'how many masons came on Oct 28'), secret),
      makeMockRes()
    );
    expect(calls.some((c) => c.url.includes('/rest/v1/journal_entries') && c.method === 'POST')).toBe(false);

    // 5. "po: cement 50 bags" -> NO ₹0 PO created; "po: 50 cement 18k" -> amount 18000
    calls.length = 0;
    await handler(makeSignedPost(makeInboundText('w-rt-5', '919876540020', 'po: cement 50 bags'), secret), makeMockRes());
    expect(calls.some((c) => c.url.includes('/rest/v1/purchase_orders') && c.method === 'POST')).toBe(false);

    calls.length = 0;
    await handler(makeSignedPost(makeInboundText('w-rt-6', '919876540020', 'po: 50 cement 18k'), secret), makeMockRes());
    const poPost = calls.find((c) => c.url.includes('/rest/v1/purchase_orders') && c.method === 'POST');
    expect(poPost).toBeDefined();
    expect(JSON.parse(poPost!.body || '{}').amount).toBe(18000);

    // 6. "progress 65%" -> queries projects filtered by registeredUser.site
    calls.length = 0;
    await handler(makeSignedPost(makeInboundText('w-rt-7', '919876540020', 'progress 65%'), secret), makeMockRes());
    expect(calls.some((c) => c.url.includes('projects?select=id,name&name=ilike.*Project%205'))).toBe(true);
    expect(calls.some((c) => c.url.includes('projects?id=eq.p-5') && c.method === 'PATCH')).toBe(true);
  });

  it('filters zero-due entries from dues reply and sums positive dues cleanly', async () => {
    let sentBody = '';
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.includes('user_accounts?')) {
        return new Response(
          JSON.stringify([
            { id: 'u-due', name: 'Owner', role: 'Owner', phone: '919876540030', status: 'approved', site: 'P5' },
          ]),
          { status: 200 }
        );
      }
      if (url.includes('purchase_orders?')) {
        return new Response(JSON.stringify([]), { status: 200 });
      }
      if (url.includes('journal_entries?')) {
        return new Response(
          JSON.stringify([
            { reference: 'T1', account: 'Cement', description: 'Paid in full | DUE: 0', debit: 1000, credit: 0, entry_date: '2026-12-20' },
            { reference: 'T2', account: 'Steel', description: 'TMT order | DUE: Rs. 23,000', debit: 50000, credit: 0, entry_date: '2026-12-21' },
          ]),
          { status: 200 }
        );
      }
      if (url.includes('graph.facebook.com')) {
        sentBody = String(init?.body || '');
        return new Response(JSON.stringify({ messages: [{ id: 'out-due' }] }), { status: 200 });
      }
      return new Response(JSON.stringify([]), { status: 200 });
    });

    await handler(makeSignedPost(makeInboundText('w-due-1', '919876540030', 'dues'), secret), makeMockRes());
    expect(sentBody).toContain('Ledger Dues (1 entries');
    expect(sentBody).toContain('23,000');
    expect(sentBody).not.toContain('Paid in full');
  });

  it('persists confirm_same_yesterday, photo_progress, and safety hazard alerts to Supabase', async () => {
    const calls: Array<{ url: string; method: string; body?: string }> = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      const method = String(init?.method || 'GET');
      const body = init?.body ? String(init.body) : undefined;
      calls.push({ url, method, body });

      if (url.includes('user_accounts?select=id,name,role,phone,status,site')) {
        return new Response(
          JSON.stringify([
            {
              id: 'u-p',
              name: 'Sup',
              role: 'Supervisor',
              phone: '919876540040',
              status: 'approved',
              site: 'Project 5 - Duplex',
            },
          ]),
          { status: 200 }
        );
      }
      if (url.includes('user_accounts?select=phone,role,status')) {
        return new Response(
          JSON.stringify([{ phone: '919876549999', role: 'Owner', status: 'approved' }]),
          { status: 200 }
        );
      }
      if (url.includes('graph.facebook.com')) {
        return new Response(JSON.stringify({ messages: [{ id: 'out-p' }] }), { status: 200 });
      }
      if (method === 'POST') return new Response(null, { status: 201 });
      return new Response(JSON.stringify([]), { status: 200 });
    });

    await handler(
      makeSignedPost(makeInboundInteractive('w-p-1', '919876540040', 'confirm_same_yesterday', 'Same'), secret),
      makeMockRes()
    );
    expect(
      calls.some(
        (c) =>
          c.url.includes('/rest/v1/journal_entries') &&
          c.method === 'POST' &&
          JSON.parse(c.body || '{}').account === 'Attendance Log'
      )
    ).toBe(true);

    calls.length = 0;
    await handler(
      makeSignedPost(makeInboundInteractive('w-p-2', '919876540040', 'photo_progress', 'Progress'), secret),
      makeMockRes()
    );
    expect(
      calls.some(
        (c) =>
          c.url.includes('/rest/v1/journal_entries') &&
          c.method === 'POST' &&
          JSON.parse(c.body || '{}').account === 'Site Progress'
      )
    ).toBe(true);

    calls.length = 0;
    await handler(
      makeSignedPost(makeInboundText('w-p-3', '919876540040', 'hazard: loose scaffold on floor 3'), secret),
      makeMockRes()
    );
    expect(
      calls.some(
        (c) =>
          c.url.includes('/rest/v1/site_tasks') &&
          c.method === 'POST' &&
          String(JSON.parse(c.body || '{}').title).startsWith('[SAFETY]')
      )
    ).toBe(true);
    expect(
      calls.some((c) => c.url.includes('graph.facebook.com') && c.body?.includes('"to":"919876549999"'))
    ).toBe(true);
  });
});
