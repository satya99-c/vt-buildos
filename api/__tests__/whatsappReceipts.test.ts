import crypto from 'node:crypto';
import { Readable } from 'node:stream';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import handler, { extractPaymentAmount } from '../whatsapp';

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

describe('api/whatsapp payment receipts (#96)', () => {
  const secret = 'receipt-wa-secret';
  const savedEnv: Record<string, string | undefined> = {};
  const envKeys = [
    'WHATSAPP_APP_SECRET',
    'WHATSAPP_ACCESS_TOKEN',
    'WHATSAPP_PHONE_NUMBER_ID',
    'SUPABASE_URL',
    'SUPABASE_SERVICE_ROLE_KEY',
  ];

  beforeEach(() => {
    for (const k of envKeys) savedEnv[k] = process.env[k];
    process.env.WHATSAPP_APP_SECRET = secret;
    process.env.WHATSAPP_ACCESS_TOKEN = 'test-token';
    process.env.WHATSAPP_PHONE_NUMBER_ID = '123456';
    process.env.SUPABASE_URL = 'https://example.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-key';
  });

  afterEach(() => {
    vi.restoreAllMocks();
    for (const k of envKeys) {
      if (savedEnv[k] === undefined) delete process.env[k];
      else process.env[k] = savedEnv[k];
    }
  });

  it('strips Indian 10-digit mobile numbers before extracting payment amount', () => {
    expect(extractPaymentAmount('paid 5000 to mason Raju 9876543210')).toBe(5000);
    expect(extractPaymentAmount('paid 18,500 cement +91 98765 43210')).toBe(18500);
  });

  it('looks up journal_entries and sends formatted receipt to receiver on "send receipt <REF> to <phone>"', async () => {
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
              id: 'u-rcpt',
              name: 'Owner',
              role: 'Owner',
              phone: '919876540100',
              status: 'approved',
              site: 'Project 5 - Duplex',
            },
          ]),
          { status: 200 }
        );
      }
      if (url.includes('journal_entries?') && url.includes('reference=eq.WA-123456')) {
        return new Response(
          JSON.stringify([
            {
              reference: 'WA-123456',
              entry_date: '2026-12-25',
              account: 'Labor & Wages',
              description: 'Raju Mason | DUE: Rs. 1,500',
              debit: 5000,
              credit: 0,
              project: 'Project 5 - Duplex',
            },
          ]),
          { status: 200 }
        );
      }
      if (url.includes('graph.facebook.com')) {
        return new Response(JSON.stringify({ messages: [{ id: 'out-rcpt' }] }), { status: 200 });
      }
      return new Response(JSON.stringify([]), { status: 200 });
    });

    const res = makeMockRes();
    await handler(
      makeSignedPost(makeInboundText('w-rcpt-1', '919876540100', 'send receipt WA-123456 to 9876543210'), secret),
      res
    );
    expect(res.getStatus()).toBe(200);

    const receiverSend = calls.find(
      (c) => c.url.includes('graph.facebook.com') && c.body?.includes('"to":"919876543210"')
    );
    expect(receiverSend).toBeDefined();
    const sentText = JSON.parse(receiverSend!.body || '{}').text?.body || '';
    expect(sentText).toContain('*VT Developers — Payment Receipt*');
    expect(sentText).toContain('WA-123456');
    expect(sentText).toContain('2026-12-25');
    expect(sentText).toContain('Project 5 - Duplex');
    expect(sentText).toContain('Labor & Wages');
    expect(sentText).toContain('5,000');
    expect(sentText).toContain('1,500');

    const ownerReply = calls.find(
      (c) => c.url.includes('graph.facebook.com') && c.body?.includes('"to":"919876540100"')
    );
    expect(ownerReply?.body).toContain('sent to +91 9876543210');
  });

  it('returns formatted receipt to sender when "receipt <REF>" omits receiver phone', async () => {
    const sentBodies: string[] = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.includes('user_accounts?')) {
        return new Response(
          JSON.stringify([
            {
              id: 'u-rcpt-2',
              name: 'Owner',
              role: 'Owner',
              phone: '919876540101',
              status: 'approved',
              site: 'Project 5 - Duplex',
            },
          ]),
          { status: 200 }
        );
      }
      if (url.includes('journal_entries?') && url.includes('reference=eq.WA-123456')) {
        return new Response(
          JSON.stringify([
            {
              reference: 'WA-123456',
              entry_date: '2026-12-25',
              account: 'Materials',
              description: 'Cement 50 bags | DUE: 0',
              debit: 18000,
              credit: 0,
              project: 'Project 5 - Duplex',
            },
          ]),
          { status: 200 }
        );
      }
      if (url.includes('graph.facebook.com')) {
        sentBodies.push(String(init?.body || ''));
        return new Response(JSON.stringify({ messages: [{ id: 'out-rcpt-2' }] }), { status: 200 });
      }
      return new Response(JSON.stringify([]), { status: 200 });
    });

    const res = makeMockRes();
    await handler(makeSignedPost(makeInboundText('w-rcpt-2', '919876540101', 'receipt WA-123456'), secret), res);
    expect(res.getStatus()).toBe(200);
    expect(sentBodies).toHaveLength(1);
    const body = JSON.parse(sentBodies[0]).text?.body || '';
    expect(body).toContain('WA-123456');
    expect(body).toContain('2026-12-25');
    expect(body).toContain('Project 5 - Duplex');
    expect(body).toContain('Materials');
    expect(body).toContain('18,000');
    expect(body).toContain('₹0 (Settled)');
    expect(body).toContain('send receipt WA-123456 to <10-digit phone>');
  });

  it('auto-sends formatted receipt on fast-path payment logging when phone is included', async () => {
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
              id: 'u-rcpt-3',
              name: 'Sup',
              role: 'Supervisor',
              phone: '919876540102',
              status: 'approved',
              site: 'Project 5 - Duplex',
            },
          ]),
          { status: 200 }
        );
      }
      if (url.includes('/rest/v1/journal_entries') && method === 'POST') {
        return new Response(null, { status: 201 });
      }
      if (url.includes('graph.facebook.com')) {
        return new Response(JSON.stringify({ messages: [{ id: 'out-rcpt-3' }] }), { status: 200 });
      }
      return new Response(JSON.stringify([]), { status: 200 });
    });

    const res = makeMockRes();
    await handler(
      makeSignedPost(makeInboundText('w-rcpt-3', '919876540102', 'paid 5000 to Raju 9876543210'), secret),
      res
    );
    expect(res.getStatus()).toBe(200);

    const jePost = calls.find((c) => c.url.includes('/rest/v1/journal_entries') && c.method === 'POST');
    expect(jePost).toBeDefined();
    expect(JSON.parse(jePost!.body || '{}').debit).toBe(5000);

    const receiptSend = calls.find(
      (c) => c.url.includes('graph.facebook.com') && c.body?.includes('"to":"919876543210"')
    );
    expect(receiptSend).toBeDefined();
    expect(JSON.parse(receiptSend!.body || '{}').text?.body).toContain('Payment Receipt');
    expect(JSON.parse(receiptSend!.body || '{}').text?.body).toContain('5,000');

    const senderReply = calls.find(
      (c) => c.url.includes('graph.facebook.com') && c.body?.includes('"to":"919876540102"')
    );
    expect(senderReply?.body).toContain('Receipt sent to +91 9876543210');
  });
});
