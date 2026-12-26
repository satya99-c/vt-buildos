import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import dailyBriefHandler from '../daily-brief';
import whatsappHandler, { resetAccessNotifyCooldownForTests } from '../whatsapp';

const VALID_UUID = '11111111-2222-4333-8444-555555555555';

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
  };
  return res;
}

describe('api/daily-brief auth', () => {
  const envBackup = { ...process.env };

  beforeEach(() => {
    vi.restoreAllMocks();
    process.env.CRON_SECRET = 'cron-secret-123';
    process.env.SUPABASE_URL = 'https://example.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role-key';
    process.env.WHATSAPP_ACCESS_TOKEN = 'wa-token';
    process.env.WHATSAPP_PHONE_NUMBER_ID = '123456';
    process.env.WHATSAPP_ADMIN_PHONE = '919000000001';
  });

  afterEach(() => {
    for (const k of Object.keys(process.env)) {
      if (!(k in envBackup)) delete process.env[k];
    }
    Object.assign(process.env, envBackup);
  });

  it('rejects non-GET requests with 405', async () => {
    const res = makeMockRes();
    await dailyBriefHandler({ method: 'POST', headers: {} }, res);
    expect(res.getStatus()).toBe(405);
  });

  it('fails closed with 503 when CRON_SECRET is unset', async () => {
    delete process.env.CRON_SECRET;
    const res = makeMockRes();
    await dailyBriefHandler({ method: 'GET', headers: {} }, res);
    expect(res.getStatus()).toBe(503);
  });

  it('rejects missing or wrong Authorization header with 401', async () => {
    const resMissing = makeMockRes();
    await dailyBriefHandler({ method: 'GET', headers: {} }, resMissing);
    expect(resMissing.getStatus()).toBe(401);

    const resWrong = makeMockRes();
    await dailyBriefHandler(
      { method: 'GET', headers: { authorization: 'Bearer wrong-secret' } },
      resWrong
    );
    expect(resWrong.getStatus()).toBe(401);
  });

  it('sends brief and returns 200 with valid Bearer CRON_SECRET', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('graph.facebook.com')) {
        return new Response(JSON.stringify({ messages: [{ id: 'wamid.brief' }] }), { status: 200 });
      }
      return new Response(JSON.stringify([]), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);

    const res = makeMockRes();
    await dailyBriefHandler(
      { method: 'GET', headers: { authorization: 'Bearer cron-secret-123' } },
      res
    );
    expect(res.getStatus()).toBe(200);
    expect(res.getBody()).toMatchObject({ sent: true, status: 200 });
    expect(fetchMock).toHaveBeenCalled();
  });
});

describe('api/whatsapp access_notify hardening', () => {
  const envBackup = { ...process.env };

  beforeEach(() => {
    vi.restoreAllMocks();
    resetAccessNotifyCooldownForTests();
    process.env.SUPABASE_URL = 'https://example.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role-key';
    process.env.WHATSAPP_ACCESS_TOKEN = 'wa-token';
    process.env.WHATSAPP_PHONE_NUMBER_ID = '123456';
  });

  afterEach(() => {
    for (const k of Object.keys(process.env)) {
      if (!(k in envBackup)) delete process.env[k];
    }
    Object.assign(process.env, envBackup);
  });

  it('returns 400 for invalid event or missing/malformed account id', async () => {
    const r1 = makeMockRes();
    await whatsappHandler(
      { method: 'POST', headers: {}, body: { action: 'access_notify', event: 'hack', id: VALID_UUID } },
      r1
    );
    expect(r1.getStatus()).toBe(400);

    const r2 = makeMockRes();
    await whatsappHandler(
      { method: 'POST', headers: {}, body: { action: 'access_notify', event: 'pending', id: 'not-a-uuid' } },
      r2
    );
    expect(r2.getStatus()).toBe(400);
  });

  it('returns 404 when account UUID does not exist in Supabase', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify([]), { status: 200 }))
    );

    const res = makeMockRes();
    await whatsappHandler(
      { method: 'POST', headers: {}, body: { action: 'access_notify', event: 'pending', id: VALID_UUID } },
      res
    );
    expect(res.getStatus()).toBe(404);
  });

  it('returns 409 when event status does not match DB account status', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(
          JSON.stringify([
            {
              id: VALID_UUID,
              name: 'Real User',
              email: 'real@example.com',
              phone: '9876543210',
              role: 'Supervisor',
              status: 'pending',
              site: 'Site A',
            },
          ]),
          { status: 200 }
        )
      )
    );

    const res = makeMockRes();
    await whatsappHandler(
      { method: 'POST', headers: {}, body: { action: 'access_notify', event: 'approved', id: VALID_UUID } },
      res
    );
    expect(res.getStatus()).toBe(409);
  });

  it('uses DB fields (not spoofed body), hides admin phone numbers, and enforces cooldown', async () => {
    const sentMetaBodies: string[] = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes(`id=eq.${VALID_UUID}`)) {
        return new Response(
          JSON.stringify([
            {
              id: VALID_UUID,
              name: 'Verified Applicant',
              email: 'real@example.com',
              phone: '9876543210',
              role: 'Supervisor',
              status: 'pending',
              site: 'Unassigned',
            },
          ]),
          { status: 200 }
        );
      }
      if (url.includes('role=in.(Owner,Administrator,Admin)')) {
        return new Response(JSON.stringify([{ phone: '919111222333' }]), { status: 200 });
      }
      if (url.includes('graph.facebook.com')) {
        sentMetaBodies.push(String(init?.body || ''));
        return new Response(JSON.stringify({ messages: [{ id: 'wamid.1' }] }), { status: 200 });
      }
      return new Response('[]', { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);

    const payload = {
      method: 'POST',
      headers: {},
      body: {
        action: 'access_notify',
        event: 'pending',
        id: VALID_UUID,
        name: 'SPOOFED NAME',
        role: 'Owner',
        email: 'evil@attacker.com',
      },
    };

    const first = makeMockRes();
    await whatsappHandler(payload, first);
    expect(first.getStatus()).toBe(200);
    const firstBody = first.getBody() as Record<string, unknown>;
    expect(firstBody).toEqual({ status: 'notified', recipients: 2, delivered: 2 });
    expect(JSON.stringify(firstBody)).not.toContain('919111222333');
    expect(JSON.stringify(firstBody)).not.toContain('918074842779');
    expect(sentMetaBodies.length).toBe(2);
    expect(sentMetaBodies[0]).toContain('Verified Applicant');
    expect(sentMetaBodies[0]).toContain('Supervisor');
    expect(sentMetaBodies[0]).not.toContain('SPOOFED NAME');
    expect(sentMetaBodies[0]).not.toContain('evil@attacker.com');

    const second = makeMockRes();
    await whatsappHandler(payload, second);
    expect(second.getStatus()).toBe(200);
    expect(second.getBody()).toEqual({ status: 'already_notified' });
    expect(sentMetaBodies.length).toBe(2);
  });
});
