import crypto from 'node:crypto';
import { Readable } from 'node:stream';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import handler, {
  extractIndianPhone10,
  extractStockQuantity,
  normalizeLast10,
  patchSupabase,
  replyButtons,
  trackMessageId,
} from '../whatsapp';

function sign(payload: string, secret: string): string {
  return 'sha256=' + crypto.createHmac('sha256', secret).update(payload).digest('hex');
}

function makeMockRes() {
  const headers: Record<string, string> = {};
  let statusCode = 200;
  let body: unknown = undefined;
  const res = {
    setHeader(k: string, v: string) {
      headers[k.toLowerCase()] = v;
    },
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
    getHeaders: () => headers,
  };
  return res;
}

function makeSignedPost(bodyObj: Record<string, unknown>, secret: string) {
  const raw = JSON.stringify(bodyObj);
  const stream = Readable.from([Buffer.from(raw, 'utf8')]) as Readable & {
    method: string;
    headers: Record<string, string>;
    query: Record<string, string>;
  };
  stream.method = 'POST';
  stream.headers = {
    'content-type': 'application/json',
    'x-hub-signature-256': sign(raw, secret),
  };
  stream.query = {};
  return stream;
}

function makeInboundText(id: string, from: string, text: string) {
  return {
    object: 'whatsapp_business_account',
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

describe('api/whatsapp routing, truncation, and DB write fixes', () => {
  const envBackup: Record<string, string | undefined> = {};
  const envKeys = [
    'WHATSAPP_APP_SECRET',
    'WHATSAPP_ACCESS_TOKEN',
    'WHATSAPP_PHONE_NUMBER_ID',
    'SUPABASE_URL',
    'SUPABASE_SERVICE_ROLE_KEY',
    'SUPABASE_ANON_KEY',
    'GROQ_API_KEY',
  ];

  beforeEach(() => {
    for (const k of envKeys) envBackup[k] = process.env[k];
    process.env.WHATSAPP_APP_SECRET = 'test-wa-secret';
    process.env.WHATSAPP_ACCESS_TOKEN = 'test-wa-token';
    process.env.WHATSAPP_PHONE_NUMBER_ID = '1234567890';
    process.env.SUPABASE_URL = 'https://mock.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'mock-service-role-key';
    delete process.env.SUPABASE_ANON_KEY;
    delete process.env.GROQ_API_KEY;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    for (const k of envKeys) {
      if (envBackup[k] === undefined) delete process.env[k];
      else process.env[k] = envBackup[k];
    }
  });

  it('caps replyButtons body text at 1020 characters with ellipsis', () => {
    const longBody = 'A'.repeat(1500);
    const payload = replyButtons('919876543210', longBody, [{ id: 'ok', title: 'OK' }]);
    const text = payload.interactive.body.text;
    expect(text.length).toBeLessThanOrEqual(1020);
    expect(text.endsWith('...')).toBe(true);
    expect(text.length).toBe(1020);
  });

  it('patchSupabase sends Prefer: return=representation and returns false when 0 rows match', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify([]), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify([{ id: '1' }]), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
      );

    const zeroRows = await patchSupabase('purchase_orders?po_number=eq.PO-NONE', { status: 'Approved' });
    expect(zeroRows).toBe(false);
    const firstHeaders = (fetchMock.mock.calls[0][1]?.headers ?? {}) as Record<string, string>;
    expect(firstHeaders.Prefer).toBe('return=representation');

    const oneRow = await patchSupabase('purchase_orders?po_number=eq.PO-12345', { status: 'Approved' });
    expect(oneRow).toBe(true);
  });

  it('rejects short phone numbers without querying Supabase and selects site for valid numbers', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('user_accounts?')) {
        return new Response(JSON.stringify([]), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });

    const resShort = makeMockRes();
    await handler(makeSignedPost(makeInboundText('wamid-short-1', '123', 'status'), 'test-wa-secret'), resShort);
    expect(resShort.getStatus()).toBe(200);
    expect(resShort.getBody()).toEqual({ status: 'ignored_unregistered_number' });
    expect(fetchMock).not.toHaveBeenCalled();

    const resValid = makeMockRes();
    await handler(
      makeSignedPost(makeInboundText('wamid-valid-1', '919876543210', 'status'), 'test-wa-secret'),
      resValid
    );
    expect(resValid.getStatus()).toBe(200);
    const queriedUrl = String(fetchMock.mock.calls[0][0]);
    expect(queriedUrl).toContain('user_accounts?select=id,name,role,phone,status,site');
  });

  it('routes "po: 50 cement 18000" to purchase_orders POST with item instead of stock summary', async () => {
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
              id: 'u-1',
              name: 'Ravi',
              role: 'Supervisor',
              phone: '919876543210',
              status: 'approved',
              site: 'Alpha Towers',
            },
          ]),
          { status: 200, headers: { 'content-type': 'application/json' } }
        );
      }
      if (url.includes('purchase_orders') && method === 'POST') {
        return new Response(null, { status: 201 });
      }
      if (url.includes('graph.facebook.com')) {
        return new Response(JSON.stringify({ messages: [{ id: 'out-1' }] }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }
      return new Response(JSON.stringify([]), { status: 200 });
    });

    const res = makeMockRes();
    await handler(
      makeSignedPost(makeInboundText('wamid-po-1', '919876543210', 'po: 50 cement 18000'), 'test-wa-secret'),
      res
    );
    expect(res.getStatus()).toBe(200);

    const poInsert = calls.find((c) => c.url.includes('/rest/v1/purchase_orders') && c.method === 'POST');
    expect(poInsert).toBeDefined();
    const parsed = JSON.parse(poInsert!.body || '{}') as Record<string, unknown>;
    expect(parsed.item).toBe('50 cement');
    expect(parsed.supplier).toBe('50 cement');
    expect(parsed.amount).toBe(18000);
    expect(calls.some((c) => c.url.includes('/rest/v1/materials'))).toBe(false);
  });

  it('routes Owner "approve po PO-12345" to purchase_orders PATCH instead of user_accounts', async () => {
    const calls: Array<{ url: string; method: string; body?: string }> = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      const method = String(init?.method || 'GET');
      const body = init?.body ? String(init.body) : undefined;
      calls.push({ url, method, body });

      if (url.includes('user_accounts?') && method === 'GET') {
        return new Response(
          JSON.stringify([
            {
              id: 'owner-1',
              name: 'Owner',
              role: 'Owner',
              phone: '919876543211',
              status: 'approved',
              site: 'HQ',
            },
          ]),
          { status: 200, headers: { 'content-type': 'application/json' } }
        );
      }
      if (url.includes('purchase_orders?po_number=eq.PO-12345') && method === 'PATCH') {
        return new Response(JSON.stringify([{ po_number: 'PO-12345', status: 'Approved' }]), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }
      if (url.includes('graph.facebook.com')) {
        return new Response(JSON.stringify({ messages: [{ id: 'out-2' }] }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }
      return new Response(JSON.stringify([]), { status: 200 });
    });

    const res = makeMockRes();
    await handler(
      makeSignedPost(makeInboundText('wamid-approve-po-1', '919876543211', 'approve po PO-12345'), 'test-wa-secret'),
      res
    );
    expect(res.getStatus()).toBe(200);

    const poPatch = calls.find(
      (c) => c.url.includes('purchase_orders?po_number=eq.PO-12345') && c.method === 'PATCH'
    );
    expect(poPatch).toBeDefined();
    expect(calls.some((c) => c.url.includes('user_accounts') && c.method === 'PATCH')).toBe(false);
  });

  it('does not trigger payment summary when message is "report"', async () => {
    const calls: Array<{ url: string; method: string }> = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      const method = String(init?.method || 'GET');
      calls.push({ url, method });

      if (url.includes('user_accounts?')) {
        return new Response(
          JSON.stringify([
            {
              id: 'u-2',
              name: 'Engineer',
              role: 'Site Engineer',
              phone: '919876543212',
              status: 'approved',
              site: 'Alpha Towers',
            },
          ]),
          { status: 200, headers: { 'content-type': 'application/json' } }
        );
      }
      if (url.includes('graph.facebook.com')) {
        return new Response(JSON.stringify({ messages: [{ id: 'out-3' }] }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }
      return new Response(JSON.stringify([]), { status: 200 });
    });

    const res = makeMockRes();
    await handler(
      makeSignedPost(makeInboundText('wamid-report-1', '919876543212', 'report'), 'test-wa-secret'),
      res
    );
    expect(res.getStatus()).toBe(200);
    expect(calls.some((c) => c.url.includes('/rest/v1/journal_entries'))).toBe(false);
    expect(calls.some((c) => c.url.includes('/rest/v1/purchase_orders'))).toBe(false);
  });

  it('trackMessageId does not drop empty IDs and deduplicates non-empty IDs', () => {
    expect(trackMessageId('')).toBe(false);
    const id = `wamid-dedupe-${Date.now()}`;
    expect(trackMessageId(id)).toBe(false);
    expect(trackMessageId(id)).toBe(true);
  });

  it('normalizes formatted phone numbers to last 10 digits', () => {
    expect(normalizeLast10('+91 98765 43210')).toBe('9876543210');
    expect(normalizeLast10('+91-98765-43210')).toBe('9876543210');
  });

  it('extracts standalone Indian 10-digit mobile numbers and ignores plot/sqft digits', () => {
    expect(extractIndianPhone10('send 2400 sqft estimate to +91 98765 43210')).toBe('9876543210');
    expect(extractIndianPhone10('send 2400 sqft estimate for plot 40x60')).toBeNull();
  });

  it('strips site/block/floor prefixes before extracting stock quantities', () => {
    expect(extractStockQuantity('site 2 received 50 cement')).toBe(50);
    expect(extractStockQuantity('block 3 floor 2 used 12.5 steel')).toBe(12.5);
  });

  it('sends customer portal URL on estimate share and patches +50 for "site 2 received 50 cement"', async () => {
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
              id: 'u-3',
              name: 'Supervisor',
              role: 'Supervisor',
              phone: '919876543213',
              status: 'approved',
              site: 'Alpha Towers',
            },
          ]),
          { status: 200, headers: { 'content-type': 'application/json' } }
        );
      }
      if (url.includes('/rest/v1/materials') && method === 'GET') {
        return new Response(
          JSON.stringify([{ id: 'mat-1', name: 'OPC Cement', purchased: 100, issued: 20, closing_stock: 80, unit: 'bags' }]),
          { status: 200, headers: { 'content-type': 'application/json' } }
        );
      }
      if (url.includes('/rest/v1/materials') && method === 'PATCH') {
        return new Response(JSON.stringify([{ id: 'mat-1' }]), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }
      if (url.includes('graph.facebook.com')) {
        return new Response(JSON.stringify({ messages: [{ id: 'out-4' }] }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }
      return new Response(JSON.stringify([]), { status: 200 });
    });

    const estRes = makeMockRes();
    await handler(
      makeSignedPost(
        makeInboundText('wamid-est-1', '919876543213', 'send 2400 sqft estimate to 9876543210'),
        'test-wa-secret'
      ),
      estRes
    );
    expect(estRes.getStatus()).toBe(200);
    const estSend = calls.find(
      (c) => c.url.includes('graph.facebook.com') && c.body?.includes('"to":"919876543210"')
    );
    expect(estSend).toBeDefined();
    expect(estSend!.body).toContain('https://vt-buildos.vercel.app/?mode=user&role=Customer');
    expect(estSend!.body).not.toContain('mode=admin');

    const stockRes = makeMockRes();
    await handler(
      makeSignedPost(
        makeInboundText('wamid-stock-site2', '919876543213', 'site 2 received 50 cement'),
        'test-wa-secret'
      ),
      stockRes
    );
    expect(stockRes.getStatus()).toBe(200);
    const matPatch = calls.find((c) => c.url.includes('/rest/v1/materials') && c.method === 'PATCH');
    expect(matPatch).toBeDefined();
    expect(JSON.parse(matPatch!.body || '{}')).toEqual({ purchased: 150 });
  });
});
