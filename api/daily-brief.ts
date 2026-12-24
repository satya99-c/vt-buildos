import crypto from 'node:crypto';

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const CRON_SECRET = process.env.CRON_SECRET || '';
  if (!CRON_SECRET) {
    return res.status(503).json({ error: 'CRON_SECRET is not configured' });
  }

  const authHeader = String(req?.headers?.authorization || '');
  if (!safeEqual(authHeader, `Bearer ${CRON_SECRET}`)) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const SUPABASE_URL = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '';
  const SUPABASE_KEY =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    '';
  const ACCESS_TOKEN = process.env.WHATSAPP_ACCESS_TOKEN || '';
  const PHONE_NUMBER_ID = process.env.WHATSAPP_PHONE_NUMBER_ID || '';
  const ADMIN_TO = String(process.env.WHATSAPP_ADMIN_PHONE || '918074842779').replace(/[^0-9]/g, '');

  if (!SUPABASE_URL || !SUPABASE_KEY || !ACCESS_TOKEN || !PHONE_NUMBER_ID || !ADMIN_TO) {
    return res.status(200).json({ skipped: true, reason: 'Missing required env vars' });
  }

  const today = new Date().toISOString().slice(0, 10);
  const headers = { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` };
  const q = async (path: string) => {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { headers });
    return r.ok ? await r.json() : [];
  };

  const [todayJournals, openTasks, pendingUsers, projects] = await Promise.all([
    q(`journal_entries?select=account,description,debit&entry_date=eq.${today}&limit=200`),
    q('site_tasks?select=site,title&status=eq.open&limit=20'),
    q('user_accounts?select=name,role&status=eq.pending&limit=20'),
    q('projects?select=name,progress,budget,spent&spent=gt.0&limit=5'),
  ]);

  const todaySpent = (todayJournals || []).reduce((s: number, j: any) => s + (Number(j.debit) || 0), 0);
  const fmt = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;
  const active = projects && projects[0];

  const lines = [
    `*VT BuildOS · Daily Brief (${today})*`,
    active ? `• Active Project: ${active.name} (${fmt(Number(active.spent || 0))} / ${fmt(Number(active.budget || 0))})` : '',
    `• Today's Spend: ${fmt(todaySpent)} (${(todayJournals || []).length} entries)`,
    `• Open Tasks / Snags: ${(openTasks || []).length}`,
    `• Pending Approvals: ${(pendingUsers || []).length}`,
    '',
    'Reply "payments", "tasks", or "status" anytime for live details.',
  ].filter(Boolean);

  const metaRes = await fetch(`https://graph.facebook.com/v21.0/${PHONE_NUMBER_ID}/messages`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${ACCESS_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: ADMIN_TO,
      type: 'interactive',
      interactive: {
        type: 'button',
        body: { text: lines.join('\n') },
        action: {
          buttons: [
            { type: 'reply', reply: { id: 'menu_payment', title: 'Payments' } },
            { type: 'reply', reply: { id: 'menu_task', title: 'Open Tasks' } },
            { type: 'reply', reply: { id: 'menu_pending', title: 'Approvals' } },
          ],
        },
      },
    }),
  });

  return res.status(200).json({ sent: metaRes.ok, status: metaRes.status, todaySpent, openTasks: (openTasks || []).length });
}
