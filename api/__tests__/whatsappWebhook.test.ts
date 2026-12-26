import crypto from 'node:crypto';
import { Readable } from 'node:stream';
import { describe, it, expect, afterEach } from 'vitest';
import handler, {
  categorizePayment,
  config,
  readRawBody,
  replyActionButtons,
  verifyMetaSignature,
} from '../whatsapp';

function sign(payload: string | Buffer, secret: string): string {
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

describe('api/whatsapp webhook security & payment categorization', () => {
  const originalSecret = process.env.WHATSAPP_APP_SECRET;

  afterEach(() => {
    if (originalSecret === undefined) {
      delete process.env.WHATSAPP_APP_SECRET;
    } else {
      process.env.WHATSAPP_APP_SECRET = originalSecret;
    }
  });

  it('disables Vercel default bodyParser so raw bytes stay readable', () => {
    expect(config.api.bodyParser).toBe(false);
  });

  it('fails closed when secret, header, signature, or rawBody is missing or invalid', () => {
    const raw = Buffer.from('{"entry":[]}', 'utf8');
    const secret = 'test-secret';
    const validSig = sign(raw, secret);

    expect(verifyMetaSignature({ headers: { 'x-hub-signature-256': validSig } }, '', raw)).toBe(false);
    expect(verifyMetaSignature({ headers: {} }, secret, raw)).toBe(false);
    expect(verifyMetaSignature({ headers: { 'x-hub-signature-256': 'sha256=fake' } }, secret, raw)).toBe(false);
    expect(
      verifyMetaSignature(
        { headers: { 'x-hub-signature-256': validSig }, body: { entry: [] } },
        secret,
        null
      )
    ).toBe(false);
  });

  it('reads raw bytes from an async iterable stream and verifies HMAC-SHA256', async () => {
    const secret = 'stream-secret';
    const payload = '{"object":"whatsapp_business_account","entry":[]}';
    const stream = Readable.from([Buffer.from(payload.slice(0, 15)), Buffer.from(payload.slice(15))]);
    const req = Object.assign(stream, {
      headers: { 'x-hub-signature-256': sign(payload, secret) },
    });

    const raw = await readRawBody(req);
    expect(raw?.toString('utf8')).toBe(payload);
    expect(verifyMetaSignature(req, secret, raw)).toBe(true);
  });

  it('throws PAYLOAD_TOO_LARGE when stream exceeds maxBytes', async () => {
    const stream = Readable.from([Buffer.alloc(64, 'a'), Buffer.alloc(64, 'b')]);
    await expect(readRawBody(stream, 100)).rejects.toThrow('PAYLOAD_TOO_LARGE');
  });

  it('handler returns 403 for spoofed signature on pre-parsed POST body', async () => {
    process.env.WHATSAPP_APP_SECRET = 'live-secret';
    const req = {
      method: 'POST',
      headers: { 'x-hub-signature-256': 'sha256=fake' },
      body: { entry: [{ changes: [{ value: { messages: [{ id: 'wamid.1', from: '919999999999' }] } }] }] },
    };
    const res = makeMockRes();
    await handler(req, res);
    expect(res.getStatus()).toBe(403);
    expect(res.getBody()).toEqual({ error: 'Invalid webhook signature' });
  });

  it('categorizePayment maps construction expenses cleanly', () => {
    expect(categorizePayment('UltraTech cement 50 bags')).toBe('Materials');
    expect(categorizePayment('TMT steel rods delivery')).toBe('Materials');
    expect(categorizePayment('Paid mason and helper wages')).toBe('Labor & Wages');
    expect(categorizePayment('Diesel for generator')).toBe('Fuel Expenses');
    expect(categorizePayment('Watchman salary')).toBe('Watchman / Security');
    expect(categorizePayment('JCB rent')).toBe('Transport & Machinery');
    expect(categorizePayment('Tea and snacks')).toBe('Site Expense');
  });

  it('replyActionButtons returns interactive WhatsApp button payload (max 3 buttons, 20-char titles)', () => {
    const payload = replyActionButtons('918074842779', 'New Access Request', [
      { id: 'approve_1', title: 'Approve' },
      { id: 'reject_1', title: 'Reject' },
    ]);
    expect(payload.type).toBe('interactive');
    expect(payload.interactive.type).toBe('button');
    expect(payload.interactive.action.buttons).toEqual([
      { type: 'reply', reply: { id: 'approve_1', title: 'Approve' } },
      { type: 'reply', reply: { id: 'reject_1', title: 'Reject' } },
    ]);
  });
});
