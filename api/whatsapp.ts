// api/whatsapp.ts - Hardened Meta WhatsApp Cloud API Webhook & Outbound Handler
// Security fixes:
//  - Removed all hardcoded Meta access/verify tokens (rotate leaked token in Meta Dashboard!)
//  - HMAC-SHA256 X-Hub-Signature-256 verification via timingSafeEqual
//  - Message ID (wamid) deduplication to prevent duplicate replies on Meta retries
//  - Strict CORS (no wildcard '*' combined with credentials) & outbound phone validation
//  - Interactive reply button fallback menu (<= 20-char button titles per Meta Cloud API spec)

import crypto from 'node:crypto';

declare const process: any;

const processedMessageIds = new Set<string>();
const MAX_DEDUPE_CACHE = 500;

function trackMessageId(id: string): boolean {
  if (!id) return false;
  if (processedMessageIds.has(id)) return true;
  if (processedMessageIds.size >= MAX_DEDUPE_CACHE) {
    const oldest = processedMessageIds.values().next().value;
    if (oldest) processedMessageIds.delete(oldest);
  }
  processedMessageIds.add(id);
  return false;
}

function safeCompareStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function verifyMetaSignature(req: any, appSecret: string): boolean {
  if (!appSecret) return true; // Skip only when secret not configured yet
  const signature = String(req.headers?.['x-hub-signature-256'] || '');
  if (!signature.startsWith('sha256=')) return false;
  const rawBody =
    typeof req.rawBody === 'string' || Buffer.isBuffer(req.rawBody)
      ? req.rawBody
      : JSON.stringify(req.body || {});
  const expected =
    'sha256=' + crypto.createHmac('sha256', appSecret).update(rawBody).digest('hex');
  return safeCompareStrings(signature, expected);
}

function applyCors(req: any, res: any) {
  const allowedOrigins = (process.env.ALLOWED_ORIGINS || 'https://vt-buildos.vercel.app')
    .split(',')
    .map((o: string) => o.trim())
    .filter(Boolean);
  const reqOrigin = String(req.headers?.origin || '');
  if (reqOrigin && allowedOrigins.includes(reqOrigin)) {
    res.setHeader('Access-Control-Allow-Origin', reqOrigin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,POST');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-VT-Admin-Key');
}

function buildInteractiveMenuReply(to: string) {
  return {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to,
    type: 'interactive',
    interactive: {
      type: 'button',
      body: {
        text: 'VT BuildOS Site Assistant\nTap a button below or send a voice note / photo:',
      },
      action: {
        buttons: [
          { type: 'reply', reply: { id: 'menu_attendance', title: 'Attendance' } },
          { type: 'reply', reply: { id: 'menu_stock', title: 'Material Stock' } },
          { type: 'reply', reply: { id: 'menu_status', title: 'Site Status' } },
        ],
      },
    },
  };
}

export default async function handler(req: any, res: any) {
  applyCors(req, res);

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  const VERIFY_TOKEN = process.env.WHATSAPP_VERIFY_TOKEN || '';
  const ACCESS_TOKEN = process.env.WHATSAPP_ACCESS_TOKEN || '';
  const PHONE_NUMBER_ID = process.env.WHATSAPP_PHONE_NUMBER_ID || '';
  const APP_SECRET = process.env.WHATSAPP_APP_SECRET || '';
  const ADMIN_TEST_KEY = process.env.WHATSAPP_ADMIN_TEST_KEY || '';

  // 1. Meta Webhook Verification (GET)
  if (req.method === 'GET') {
    if (!VERIFY_TOKEN) {
      return res.status(503).json({ error: 'WHATSAPP_VERIFY_TOKEN is not configured' });
    }
    const mode = String(req.query?.['hub.mode'] || '');
    const token = String(req.query?.['hub.verify_token'] || '');
    const challenge = String(req.query?.['hub.challenge'] || '');

    if (mode === 'subscribe' && token && safeCompareStrings(token, VERIFY_TOKEN)) {
      return res.status(200).send(challenge);
    }
    return res.status(403).json({ error: 'Verification token mismatch' });
  }

  // 2. Outbound / Inbound Handler (POST)
  if (req.method === 'POST') {
    try {
      const body = req.body || {};

      // 2A. Direct Outbound Test Message (requires server credentials + admin key when configured)
      if (body.action === 'send_test' || (body.to && body.message)) {
        if (!ACCESS_TOKEN || !PHONE_NUMBER_ID) {
          return res.status(503).json({
            success: false,
            error: 'WhatsApp server environment variables are not configured.',
          });
        }
        if (ADMIN_TEST_KEY) {
          const provided = String(req.headers?.['x-vt-admin-key'] || '');
          if (!provided || !safeCompareStrings(provided, ADMIN_TEST_KEY)) {
            return res.status(401).json({ success: false, error: 'Unauthorized outbound request.' });
          }
        }

        const rawTo = String(body.to || '').replace(/[^0-9]/g, '');
        if (rawTo.length < 10 || rawTo.length > 15) {
          return res.status(400).json({
            success: false,
            error: 'Invalid recipient phone number. Include country code (10–15 digits).',
          });
        }

        const textMessage = String(body.message || 'VT BuildOS notification').slice(0, 1000);
        const useTemplate = body.useTemplate !== false && body.template === 'hello_world';

        const payload = useTemplate
          ? {
              messaging_product: 'whatsapp',
              to: rawTo,
              type: 'template',
              template: { name: 'hello_world', language: { code: 'en_US' } },
            }
          : {
              messaging_product: 'whatsapp',
              recipient_type: 'individual',
              to: rawTo,
              type: 'text',
              text: { preview_url: false, body: textMessage },
            };

        const metaRes = await fetch(`https://graph.facebook.com/v21.0/${PHONE_NUMBER_ID}/messages`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${ACCESS_TOKEN}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(payload),
        });

        const metaData = await metaRes.json();
        if (!metaRes.ok) {
          return res.status(metaRes.status).json({
            success: false,
            error: metaData.error?.message || 'Meta WhatsApp API Error',
          });
        }

        return res.status(200).json({
          success: true,
          message: 'WhatsApp message dispatched successfully',
          id: metaData.messages?.[0]?.id || null,
        });
      }

      // 2B. Inbound Meta Webhook — verify HMAC signature first
      if (!verifyMetaSignature(req, APP_SECRET)) {
        return res.status(403).json({ error: 'Invalid webhook signature' });
      }

      const entries = Array.isArray(body.entry) ? body.entry : [];
      const firstMsg = entries[0]?.changes?.[0]?.value?.messages?.[0];

      if (!firstMsg) {
        return res.status(200).json({ status: 'ignored_non_message_event' });
      }

      const messageId = String(firstMsg.id || '');
      if (trackMessageId(messageId)) {
        return res.status(200).json({ status: 'duplicate_ignored' });
      }

      if (!ACCESS_TOKEN || !PHONE_NUMBER_ID) {
        return res.status(200).json({ status: 'received_but_unconfigured' });
      }

      const fromNumber = String(firstMsg.from || '').replace(/[^0-9]/g, '');
      const interactiveId = String(firstMsg.interactive?.button_reply?.id || '');
      const textBody = String(firstMsg.text?.body || '');
      const msgType = String(firstMsg.type || '');
      const lower = (textBody || interactiveId).toLowerCase();

      let replyPayload: Record<string, unknown>;

      if (msgType === 'audio') {
        replyPayload = {
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: fromNumber,
          type: 'text',
          text: {
            preview_url: false,
            body: 'Voice note received! Open VT BuildOS Field Studio for instant transcription or reply with one of the menu buttons.',
          },
        };
      } else if (lower.includes('status') || interactiveId === 'menu_status') {
        replyPayload = {
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: fromNumber,
          type: 'text',
          text: {
            preview_url: false,
            body: 'Site Status: Open https://vt-buildos.vercel.app/?mode=command for live progress and pending approvals.',
          },
        };
      } else if (lower.includes('stock') || lower.includes('cement') || interactiveId === 'menu_stock') {
        replyPayload = {
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: fromNumber,
          type: 'text',
          text: {
            preview_url: false,
            body: 'Material Stock: Open Field Studio to step Cement, Steel, Sand & Bricks with live proof photos.',
          },
        };
      } else if (lower.includes('worker') || lower.includes('attendance') || interactiveId === 'menu_attendance') {
        replyPayload = {
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: fromNumber,
          type: 'text',
          text: {
            preview_url: false,
            body: 'Crew Attendance: Tap https://vt-buildos.vercel.app/?mode=user for 1-tap Same as Yesterday roll call.',
          },
        };
      } else {
        replyPayload = buildInteractiveMenuReply(fromNumber);
      }

      await fetch(`https://graph.facebook.com/v21.0/${PHONE_NUMBER_ID}/messages`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${ACCESS_TOKEN}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(replyPayload),
      });

      return res.status(200).json({ status: 'ok' });
    } catch (err: any) {
      console.error('Error handling WhatsApp webhook:', err?.message || err);
      return res.status(500).json({ error: 'Internal webhook processing error' });
    }
  }

  return res.status(405).json({ error: 'Method Not Allowed' });
}
