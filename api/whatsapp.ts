// api/whatsapp.ts - Hardened, Flexible Multi-Modal WhatsApp Cloud API Engine
// Supports:
//  • Interactive Reply Buttons (<= 3 buttons, <= 20-char titles per Meta spec)
//  • Interactive List Menu (<= 10 rows for zero-typing site navigation)
//  • Voice Notes (type: "audio") with instant confirmation buttons
//  • Photos (type: "image") classified by caption (stock / safety / progress)
//  • Location Pins (type: "location") for field verification
//  • Free-form EN / Tenglish / Hinglish commands
// Security: HMAC X-Hub-Signature-256, timingSafeEqual, wamid deduplication, strict env secrets.

import crypto from 'node:crypto';

declare const process: any;

const processedMessageIds = new Set<string>();
const MAX_DEDUPE_CACHE = 500;

const accessNotifyCooldown = new Map<string, number>();
const ACCESS_NOTIFY_COOLDOWN_MS = 5 * 60 * 1000;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function resetAccessNotifyCooldownForTests(): void {
  accessNotifyCooldown.clear();
}

export function trackMessageId(id: string): boolean {
  if (!id) return false;
  if (processedMessageIds.has(id)) return true;
  if (processedMessageIds.size >= MAX_DEDUPE_CACHE) {
    const oldest = processedMessageIds.values().next().value;
    if (oldest) processedMessageIds.delete(oldest);
  }
  processedMessageIds.add(id);
  return false;
}

export function normalizeLast10(phone: unknown): string {
  return String(phone || '').replace(/[^0-9]/g, '').slice(-10);
}

export function extractIndianPhone10(text: string): string | null {
  const match = text.match(/(?:^|[^\d])(?:\+?91[\s-]?)?([6-9]\d{4}[\s-]?\d{5})(?!\d)/);
  if (!match) return null;
  return match[1].replace(/\D/g, '');
}

export function extractStockQuantity(text: string): number {
  const cleaned = text.replace(/\b(?:site|block|floor|tower|flat|phase|plot)\s*#?\s*\d+\b/gi, ' ');
  const qtyMatch = cleaned.match(/\d+(?:\.\d+)?/);
  return qtyMatch ? Number(qtyMatch[0]) : 0;
}

export function isStrictAdminRole(role: unknown): boolean {
  const r = String(role || '').trim().toLowerCase();
  return r === 'administrator' || r === 'admin';
}

export function isOwnerOrAdminRole(role: unknown): boolean {
  const r = String(role || '').trim().toLowerCase();
  return r === 'owner' || r === 'administrator' || r === 'admin';
}

export function sanitizeIlikeToken(input: string): string {
  return String(input || '')
    .replace(/[,()*%]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60);
}

function applyAmountMultiplier(num: number, suffix?: string): number {
  if (!Number.isFinite(num) || num <= 0) return 0;
  const s = (suffix || '').toLowerCase();
  if (s === 'k') return Math.round(num * 1000);
  if (s === 'l' || s === 'lac' || s === 'lacs' || s === 'lakh' || s === 'lakhs') return Math.round(num * 100000);
  if (s === 'cr' || s === 'crore' || s === 'crores') return Math.round(num * 10000000);
  return num;
}

export function extractPaymentAmount(text: string): number {
  // Normalize commas inside numbers (e.g. 18,000 -> 18000)
  let cleaned = String(text || '').replace(/(\d),(?=\d)/g, '$1');

  // Strip site/project/block/floor/flat/plot/phase/tower/unit/ref codes and Indian mobile numbers
  cleaned = cleaned
    .replace(/(?:^|[^\d])(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?!\d)/g, ' ')
    .replace(/\b(?:site|project|block|floor|flat|plot|phase|tower|unit|ref|po|txn|wa)\s*[-#:]?\s*[a-z]*\d+\b/gi, ' ')
    .replace(/\bp0*\d+\b/gi, ' ');

  // Strip ISO dates, slash/dash dates, month+day/day+month dates, and contextual standalone years
  const monthPat = '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
  cleaned = cleaned
    .replace(/\b\d{4}-\d{2}-\d{2}\b/g, ' ')
    .replace(/\b\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?\b/g, ' ')
    .replace(new RegExp(`\\b\\d{1,2}\\s+${monthPat}(?:\\s+\\d{2,4})?\\b`, 'gi'), ' ')
    .replace(new RegExp(`\\b${monthPat}\\s+\\d{1,2}(?:\\s+\\d{2,4})?\\b`, 'gi'), ' ')
    .replace(/\b(?:in|on|from|since|year|for)\s+(20[23]\d)\b/gi, ' ');

  // Strip quantity + unit phrases (e.g. "50 cement bags", "12.5 tons", "6 masons")
  cleaned = cleaned.replace(
    /\b\d+(?:\.\d+)?\s*(?:bags?|bastas?|bastalu|tons?|mt|kg|kgs|rods?|bars?|pieces?|pcs|trips?|loads?|tippers?|tractors?|bricks?|itukalu|mm|sqft|sq\.?\s*ft|feet|ft|liters?|litres?|hrs?|hours?|days?|masons?|helpers?|workers?|coolies?|laborers?|labourers?)\b/gi,
    ' '
  );

  // Priority 1: explicit currency prefix or suffix
  const prefixMatch = cleaned.match(/(?:rs\.?|₹|inr)\s*(\d+(?:\.\d+)?)\s*(k|lac|lacs|lakh|lakhs|cr|crore|crores|l\b)?/i);
  if (prefixMatch) {
    return applyAmountMultiplier(Number(prefixMatch[1]), prefixMatch[2]);
  }
  const suffixMatch = cleaned.match(/(\d+(?:\.\d+)?)\s*(?:\/-|\s*(?:rs\.?|₹|inr|rupees?))\b/i);
  if (suffixMatch) {
    return applyAmountMultiplier(Number(suffixMatch[1]));
  }

  // Priority 2: explicit shorthand multiplier (e.g. 25k, 1.5L, 2 lakh)
  const shorthandMatch = cleaned.match(/\b(\d+(?:\.\d+)?)\s*(k|lac|lacs|lakh|lakhs|cr|crore|crores|l)\b/i);
  if (shorthandMatch) {
    return applyAmountMultiplier(Number(shorthandMatch[1]), shorthandMatch[2]);
  }

  // Priority 3: largest remaining plain number >= 1
  const plainNums = Array.from(cleaned.matchAll(/\b\d+(?:\.\d+)?\b/g))
    .map((m) => Number(m[0]))
    .filter((n) => Number.isFinite(n) && n >= 1);
  return plainNums.length > 0 ? Math.max(...plainNums) : 0;
}

export function formatWhatsAppPaymentReceipt(opts: {
  reference: string;
  date: string;
  amount: number;
  project: string;
  category: string;
  receiver: string;
  dueBalance?: number;
}): string {
  const lines = [
    '*VT Developers — Payment Receipt*',
    `• Ref / UTR: ${opts.reference}`,
    `• Date: ${opts.date}`,
    `• Receiver / Note: ${opts.receiver}`,
    `• Project: ${opts.project}`,
    `• Category: ${opts.category}`,
    `• Amount Paid: ${formatInr(opts.amount)}`,
  ];
  if (opts.dueBalance !== undefined && Number.isFinite(opts.dueBalance)) {
    lines.push(
      opts.dueBalance <= 0
        ? '• Due Balance: ₹0 (Settled)'
        : `• Due Balance: ${formatInr(opts.dueBalance)}`
    );
  }
  lines.push('', 'Verified via VT BuildOS · www.vtbuildos.in');
  return lines.join('\n');
}

function safeCompareStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export const config = {
  api: {
    bodyParser: false,
  },
};

export async function readRawBody(req: any, maxBytes = 1024 * 1024): Promise<Buffer | null> {
  if (Buffer.isBuffer(req?.rawBody)) {
    if (req.rawBody.length > maxBytes) throw new Error('PAYLOAD_TOO_LARGE');
    return req.rawBody;
  }
  if (typeof req?.rawBody === 'string') {
    const buf = Buffer.from(req.rawBody, 'utf8');
    if (buf.length > maxBytes) throw new Error('PAYLOAD_TOO_LARGE');
    return buf;
  }
  if (Buffer.isBuffer(req?.body)) {
    if (req.body.length > maxBytes) throw new Error('PAYLOAD_TOO_LARGE');
    return req.body;
  }
  if (typeof req?.body === 'string') {
    const buf = Buffer.from(req.body, 'utf8');
    if (buf.length > maxBytes) throw new Error('PAYLOAD_TOO_LARGE');
    return buf;
  }
  if (req && typeof req[Symbol.asyncIterator] === 'function') {
    const chunks: Buffer[] = [];
    let total = 0;
    for await (const chunk of req) {
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      total += buf.length;
      if (total > maxBytes) {
        throw new Error('PAYLOAD_TOO_LARGE');
      }
      chunks.push(buf);
    }
    return Buffer.concat(chunks);
  }
  return null;
}

export function verifyMetaSignature(req: any, appSecret: string, rawBody?: Buffer | null): boolean {
  // Fail closed when WHATSAPP_APP_SECRET is missing
  if (!appSecret) return false;
  const signature = String(req?.headers?.['x-hub-signature-256'] || '');
  if (!signature.startsWith('sha256=')) return false;
  const payload = Buffer.isBuffer(rawBody)
    ? rawBody
    : Buffer.isBuffer(req?.rawBody)
    ? req.rawBody
    : typeof req?.rawBody === 'string'
    ? Buffer.from(req.rawBody, 'utf8')
    : null;
  if (!payload) return false;
  const expected =
    'sha256=' + crypto.createHmac('sha256', appSecret).update(payload).digest('hex');
  return safeCompareStrings(signature, expected);
}

function applyCors(req: any, res: any) {
  const allowedOrigins = (process.env.ALLOWED_ORIGINS || 'https://www.vtbuildos.in,https://vtbuildos.in,https://vt-buildos.vercel.app')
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

async function querySupabase(path: string): Promise<any[] | null> {
  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
  const supabaseKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    '';
  if (!supabaseUrl || !supabaseKey) return null;
  try {
    const resp = await fetch(`${supabaseUrl}/rest/v1/${path}`, {
      headers: {
        apikey: supabaseKey,
        Authorization: `Bearer ${supabaseKey}`,
      },
    });
    if (!resp.ok) return null;
    const data = await resp.json();
    return Array.isArray(data) ? data : null;
  } catch {
    return null;
  }
}

function formatInr(n: number): string {
  return '₹' + Math.round(Number(n) || 0).toLocaleString('en-IN');
}

async function buildStockReply(): Promise<string> {
  const rows = await querySupabase('materials?select=name,closing_stock,unit,min_safety_level&order=name.asc&limit=10');
  if (!rows || rows.length === 0) {
    return 'Stock update: No material records found in Supabase yet.';
  }
  const lines = rows.map((m) => {
    const qty = Number(m.closing_stock || 0);
    const min = Number(m.min_safety_level || 0);
    const flag = min > 0 && qty <= min ? ' (LOW)' : '';
    return `• ${m.name}: ${qty} ${m.unit || ''}${flag}`;
  });
  return `VT BuildOS · Live Stock\n${lines.join('\n')}`;
}

export function categorizePayment(text: string): string {
  const t = text.toLowerCase();
  if (/(fuel|diesel|petrol|gas|bike|car)/.test(t)) return 'Fuel Expenses';
  if (/(watchman|security|guard|gurd)/.test(t)) return 'Watchman / Security';
  if (/(mason|mastry|mestri|maistry|మేస్త్రి|helper|coolie|kuli|worker|labor|labour|pani|salary|jeetham|wage|plumber|electrician|carpenter|painter|barbender|bending|centering|tile|granite|advance)/.test(t)) return 'Labor & Wages';
  if (/(cement|basta|isuka|ituka|kankara|steel|iron|rod|sand|brick|aggregate|material|hardware|pipe|wire|paint|wood|tile|tanker)/.test(t)) return 'Materials';
  if (/(transport|freight|lorry|truck|auto|tractor|rent|jcb|crane|tipper)/.test(t)) return 'Transport & Machinery';
  return 'Site Expense';
}

function extractPaymentFilter(text: string): string {
  const t = text.toLowerCase();
  const keywords = ['watchman', 'security', 'guard', 'fuel', 'diesel', 'petrol', 'mestri', 'mastry', 'maistry', 'mason', 'helper', 'coolie', 'plumber', 'electrician', 'carpenter', 'painter', 'barbender', 'centering', 'cement', 'steel', 'sand', 'isuka', 'brick', 'ituka', 'kankara', 'tanker', 'labor', 'labour', 'salary', 'jeetham', 'wage', 'advance', 'transport', 'lorry', 'tractor', 'jcb', 'crane', 'material'];
  for (const kw of keywords) {
    if (t.includes(kw)) return kw;
  }
  return '';
}

async function buildPaymentReply(filterKeyword = ''): Promise<string> {
  const safeFilter = sanitizeIlikeToken(filterKeyword);
  if (safeFilter) {
    const matched = await querySupabase(
      `journal_entries?select=reference,account,description,debit,credit,entry_date&or=(description.ilike.*${encodeURIComponent(safeFilter)}*,account.ilike.*${encodeURIComponent(safeFilter)}*)&order=entry_date.desc,created_at.desc&limit=50`
    );
    if (!matched || matched.length === 0) {
      return `No payments found matching "${safeFilter}".`;
    }
    const total = matched.reduce((s, j) => s + Number(j.debit || 0) + Number(j.credit || 0), 0);
    const lines = matched.slice(0, 15).map((j) => {
      const amt = Number(j.debit || 0) || Number(j.credit || 0);
      return `• ${j.entry_date || ''} · ${j.description || j.account}: ${formatInr(amt)} [${j.account || 'Site Expense'}]`;
    });
    const suffix = matched.length > 15 ? `\n…and ${matched.length - 15} more entries.` : '';
    return `VT BuildOS · Payments (${safeFilter})\nTotal (${matched.length} txns): ${formatInr(total)}\n\n${lines.join('\n')}${suffix}`;
  }
  const [pos, journals] = await Promise.all([
    querySupabase('purchase_orders?select=po_number,supplier,item,amount,status,payment_due&order=created_at.desc&limit=5'),
    querySupabase('journal_entries?select=reference,account,description,debit,credit,entry_date&order=entry_date.desc,created_at.desc&limit=500'),
  ]);
  const parts: string[] = ['VT BuildOS · Live Payments & Transactions'];
  if (pos && pos.length > 0) {
    const totalPo = pos.reduce((s, p) => s + Number(p.amount || 0), 0);
    parts.push(`\nRecent POs (${formatInr(totalPo)}):`);
    pos.forEach((p) => {
      parts.push(`• ${p.po_number || 'PO'} · ${p.supplier || 'Supplier'}: ${formatInr(p.amount)} (${p.status || 'Open'})`);
    });
  }
  if (journals && journals.length > 0) {
    const totalDebit = journals.reduce((s, j) => s + Number(j.debit || 0), 0);
    const totalCredit = journals.reduce((s, j) => s + Number(j.credit || 0), 0);
    const byCat: Record<string, { count: number; total: number }> = {};
    for (const j of journals) {
      const cat = String(j.account || 'Uncategorized');
      if (!byCat[cat]) byCat[cat] = { count: 0, total: 0 };
      byCat[cat].count += 1;
      byCat[cat].total += Number(j.debit || 0);
    }
    const sortedCats = Object.entries(byCat).sort((a, b) => b[1].total - a[1].total);
    const catLines = sortedCats
      .slice(0, 8)
      .map(([c, v]) => `• ${c} (${v.count}): ${formatInr(v.total)}`);
    if (sortedCats.length > 8) {
      catLines.push(`• …and ${sortedCats.length - 8} more categories`);
    }
    parts.push(`\nTotal (${journals.length} txns): Dr ${formatInr(totalDebit)} / Cr ${formatInr(totalCredit)}`);
    parts.push('\nBy Category:\n' + catLines.join('\n'));
    parts.push('\nLatest 5 Transactions:');
    journals.slice(0, 5).forEach((j) => {
      const amt = Number(j.debit || 0) || Number(j.credit || 0);
      const kind = Number(j.debit || 0) > 0 ? 'Dr' : 'Cr';
      const label = String(j.description || j.account || 'Entry').slice(0, 42);
      parts.push(`• ${label}: ${formatInr(amt)} (${kind})`);
    });
  }
  if ((!pos || pos.length === 0) && (!journals || journals.length === 0)) {
    parts.push('No payment or transaction records found in Supabase yet.');
  }
  return parts.join('\n');
}

async function postSupabase(path: string, payload: Record<string, unknown>): Promise<boolean> {
  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
  const supabaseKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    '';
  if (!supabaseUrl || !supabaseKey) return false;
  try {
    const resp = await fetch(`${supabaseUrl}/rest/v1/${path}`, {
      method: 'POST',
      headers: {
        apikey: supabaseKey,
        Authorization: `Bearer ${supabaseKey}`,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify(payload),
    });
    return resp.ok;
  } catch {
    return false;
  }
}

export async function patchSupabase(path: string, payload: Record<string, unknown>): Promise<boolean> {
  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
  const supabaseKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    '';
  if (!supabaseUrl || !supabaseKey) return false;
  try {
    const resp = await fetch(`${supabaseUrl}/rest/v1/${path}`, {
      method: 'PATCH',
      headers: {
        apikey: supabaseKey,
        Authorization: `Bearer ${supabaseKey}`,
        'Content-Type': 'application/json',
        Prefer: 'return=representation',
      },
      body: JSON.stringify(payload),
    });
    if (!resp.ok) return false;
    const rows = await resp.json();
    return Array.isArray(rows) && rows.length > 0;
  } catch {
    return false;
  }
}

async function buildPendingReply(): Promise<string> {
  const [pending, projects] = await Promise.all([
    querySupabase('user_accounts?select=name,email,role,phone&status=eq.pending&order=created_at.desc&limit=10'),
    querySupabase('projects?select=name&order=created_at.desc&limit=10'),
  ]);
  if (!pending || pending.length === 0) {
    return 'No pending access requests right now.';
  }
  const lines = pending.map((u, i) => `${i + 1}. ${u.name} (${u.role}) · ${u.email}`);
  const projNames = (projects || []).map((p) => p.name).filter(Boolean);
  const parts = ['VT BuildOS · Pending Requests', ...lines];
  if (projNames.length > 0) {
    parts.push(`\nProjects: ${projNames.join(', ')}`);
  }
  parts.push('\nReply:\n• approve <email> <project1, project2>\n• reject <email>');
  return parts.join('\n');
}

async function buildProjectsReply(): Promise<string> {
  const rows = await querySupabase('projects?select=name,status,progress,budget,spent,location&order=created_at.desc&limit=10');
  if (!rows || rows.length === 0) return 'No projects found in Supabase yet.';
  const lines = rows.map(
    (p) => `• ${p.name} (${p.status || 'Active'}) · ${p.progress || 0}% · Spent ${formatInr(p.spent)} / ${formatInr(p.budget)}`
  );
  return `VT BuildOS · Projects (${rows.length})\n${lines.join('\n')}`;
}

async function buildWorkersReply(): Promise<string> {
  const rows = await querySupabase('workers?select=name,role,status,daily_wage,assigned_site&order=created_at.desc&limit=15');
  if (!rows || rows.length === 0) return 'No worker records found in Supabase yet.';
  const present = rows.filter((w) => w.status && w.status !== 'A').length;
  const lines = rows.map((w) => `• ${w.name} (${w.role}) · ${w.status || 'P'} · ${formatInr(w.daily_wage)}/day`);
  return `VT BuildOS · Crew (${present}/${rows.length} Present)\n${lines.join('\n')}`;
}

async function buildTeamReply(): Promise<string> {
  const rows = await querySupabase('user_accounts?select=name,role,phone,site,status&order=created_at.desc&limit=15');
  if (!rows || rows.length === 0) return 'No team accounts found in Supabase yet.';
  const lines = rows.map((u) => `• ${u.name} (${u.role} · ${u.status}) · ${u.site || 'Unassigned'}${u.phone ? ` · ${u.phone}` : ''}`);
  return `VT BuildOS · Team (${rows.length})\n${lines.join('\n')}`;
}

async function buildLeadsReply(): Promise<string> {
  let rows = await querySupabase('leads?select=name,phone,stage,budget&order=created_at.desc&limit=10');
  if (!rows || rows.length === 0) {
    rows = await querySupabase('crm_leads?select=name,phone,stage,estimated_value&limit=10');
  }
  if (!rows || rows.length === 0) return 'No CRM leads found in Supabase yet.';
  const lines = rows.map((l) => `• ${l.name || 'Lead'} (${l.stage || l.status || 'New'})${l.phone ? ` · ${l.phone}` : ''}`);
  return `VT BuildOS · CRM Leads (${rows.length})\n${lines.join('\n')}`;
}

async function transcribeWhatsAppAudio(mediaId: string, accessToken: string): Promise<string | null> {
  const groqKey = process.env.GROQ_API_KEY || '';
  if (!groqKey || !mediaId || !accessToken) return null;
  try {
    const metaRes = await fetch(`https://graph.facebook.com/v21.0/${mediaId}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!metaRes.ok) return null;
    const metaData = await metaRes.json();
    const downloadUrl = metaData?.url;
    if (!downloadUrl) return null;

    const audioRes = await fetch(downloadUrl, {
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(3500),
    });
    if (!audioRes.ok) return null;
    const audioBuffer = await audioRes.arrayBuffer();
    const mimeType = metaData?.mime_type || 'audio/ogg';
    const ext = mimeType.includes('mp4') ? 'm4a' : mimeType.includes('mpeg') ? 'mp3' : 'ogg';

    const form = new FormData();
    form.append('file', new Blob([audioBuffer], { type: mimeType }), `voice.${ext}`);
    form.append('model', 'whisper-large-v3');
    form.append(
      'prompt',
      'Tenglish, Telugu, Hindi, English construction site voice note: mestri, mastry, maistry, helper, coolie, watchman, plumber, electrician, carpenter, painter, barbender, centering, cement bastalu, steel rods, isuka sand, itukalu bricks, kankara, tanker, diesel, petrol, fuel, pay chesam, icham, kattam, advance, bill, kharchu, dabbulu, salary, jeetham, vachayi, techaru, vadam, entha mandi pani chestunnaru, present, absent, half day, rupees.'
    );

    const sttRes = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${groqKey}` },
      body: form,
      signal: AbortSignal.timeout(3500),
    });
    if (!sttRes.ok) return null;
    const sttData = await sttRes.json();
    const text = String(sttData?.text || '').trim();
    return text || null;
  } catch {
    return null;
  }
}

async function extractPaymentFromImage(
  mediaId: string,
  accessToken: string,
  caption = ''
): Promise<{
  type: 'payment' | 'delivery' | 'snag' | 'progress' | 'other';
  amount: number;
  payee: string;
  description: string;
  category: string;
} | null> {
  const baseUrl = (process.env.LLM_BASE_URL || '').replace(/\/$/, '');
  const apiKey = process.env.LLM_API_KEY || '';
  if (!baseUrl || !apiKey || !mediaId || !accessToken) return null;
  try {
    const metaRes = await fetch(`https://graph.facebook.com/v21.0/${mediaId}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(4000),
    });
    if (!metaRes.ok) return null;
    const metaData = await metaRes.json();
    const downloadUrl = metaData?.url;
    if (!downloadUrl) return null;

    const imgRes = await fetch(downloadUrl, {
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(6000),
    });
    if (!imgRes.ok) return null;
    const mimeType = metaData?.mime_type || 'image/jpeg';
    const b64 = Buffer.from(await imgRes.arrayBuffer()).toString('base64');

    const resp = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: process.env.LLM_VISION_MODEL || process.env.LLM_MODEL || 'claude-haiku-5.5',
        max_tokens: 180,
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'text',
                text: `Classify this construction-site WhatsApp photo. Caption: "${caption}". Respond with ONLY valid JSON: {"type":"payment|delivery|snag|progress|other","amount":number,"payee":string,"description":string,"category":string}. Use "payment" for PhonePe/GPay/Paytm/bank receipts/bills, "delivery" for material delivery challans, "snag" for cracks/defects/safety hazards, "progress" for normal construction site progress photos, otherwise "other".`,
              },
              {
                type: 'image_url',
                image_url: { url: `data:${mimeType};base64,${b64}` },
              },
            ],
          },
        ],
      }),
      signal: AbortSignal.timeout(9000),
    });
    if (!resp.ok) return null;
    const data = await resp.json();
    const raw = String(data?.choices?.[0]?.message?.content || '').trim();
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return null;
    const parsed = JSON.parse(jsonMatch[0]);
    const rawType = String(parsed?.type || 'other').toLowerCase();
    const type: 'payment' | 'delivery' | 'snag' | 'progress' | 'other' =
      rawType === 'payment' || rawType === 'delivery' || rawType === 'snag' || rawType === 'progress'
        ? rawType
        : 'other';
    return {
      type,
      amount: Number(parsed?.amount || 0) || 0,
      payee: String(parsed?.payee || '').trim(),
      description: String(parsed?.description || caption || '').trim(),
      category: String(parsed?.category || '').trim(),
    };
  } catch (err) {
    console.error('[WA VISION] error:', err instanceof Error ? err.message : String(err));
    return null;
  }
}

async function askBuildOSAgent(userText: string, user: any): Promise<string | null> {
  const baseUrl = (process.env.LLM_BASE_URL || '').replace(/\/$/, '');
  const apiKey = process.env.LLM_API_KEY || '';
  if (!baseUrl || !apiKey) return null;

  const memoryPhone10 = normalizeLast10(user?.phone);
  const [projects, materials, workers, journals, pos, siteTasks, recentTurns] = await Promise.all([
    querySupabase('projects?select=name,status,progress,budget,spent&limit=10'),
    querySupabase('materials?select=name,closing_stock,unit,min_safety_level&limit=10'),
    querySupabase('workers?select=name,role,status,daily_wage&limit=15'),
    querySupabase('journal_entries?select=entry_date,account,description,debit,credit&order=entry_date.desc,created_at.desc&limit=500'),
    querySupabase('purchase_orders?select=po_number,supplier,amount,status&order=created_at.desc&limit=5'),
    querySupabase('site_tasks?select=site,title,status,created_by&order=created_at.desc&limit=15'),
    memoryPhone10.length === 10
      ? querySupabase(`wa_messages?select=role,content&phone=eq.${encodeURIComponent(memoryPhone10)}&order=created_at.desc&limit=5`)
      : Promise.resolve([]),
  ]);

  const categoryTotals: Record<string, { count: number; total: number }> = {};
  const subCategoryTotals: Record<string, { count: number; total: number }> = {};
  let totalSpent = 0;
  for (const j of journals || []) {
    const cat = String(j.account || 'Uncategorized');
    const sub = String(j.description || cat).split('·')[0].trim().slice(0, 40) || cat;
    const subKey = `${cat} > ${sub}`;
    const amt = Number(j.debit || 0);
    totalSpent += amt;
    if (!categoryTotals[cat]) categoryTotals[cat] = { count: 0, total: 0 };
    categoryTotals[cat].count += 1;
    categoryTotals[cat].total += amt;
    if (!subCategoryTotals[subKey]) subCategoryTotals[subKey] = { count: 0, total: 0 };
    subCategoryTotals[subKey].count += 1;
    subCategoryTotals[subKey].total += amt;
  }

  // Filter matching dated journal entries so queries like "Oct 28" or "siva prasad" see the exact rows
  const queryTokens = userText
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 2);
  const monthMap: Record<string, string> = {
    jan: '-01-', feb: '-02-', mar: '-03-', apr: '-04-', may: '-05-', jun: '-06-',
    jul: '-07-', aug: '-08-', sep: '-09-', sept: '-09-', oct: '-10-', nov: '-11-', dec: '-12-',
  };
  const matchingPayments = (journals || [])
    .filter((j) => {
      const hay = `${j.entry_date || ''} ${j.account || ''} ${j.description || ''}`.toLowerCase();
      return queryTokens.some((tok) => {
        if (monthMap[tok] && String(j.entry_date || '').includes(monthMap[tok])) return true;
        return hay.includes(tok);
      });
    })
    .slice(0, 40);

  const context = JSON.stringify({
    sender: { name: user?.name, role: user?.role, assignedSite: user?.site },
    projects: projects || [],
    materials: materials || [],
    workers: workers || [],
    totalTransactions: (journals || []).length,
    totalSpent,
    categoryTotals,
    subCategoryTotals,
    matchingPayments,
    recentPayments: (journals || []).slice(0, 10),
    recentPOs: pos || [],
    siteTasks: siteTasks || [],
  });

  try {
    const resp = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: process.env.LLM_MODEL || 'claude-haiku-5.5',
        max_tokens: 250,
        messages: [
          {
            role: 'system',
            content:
              'You are VT BuildOS AI on WhatsApp for VT Developers. Answer concisely using ONLY the live Supabase data below. Reply in English by default. If the user writes in Telugu or Tenglish, reply in English or Tenglish. NEVER reply in Hindi unless the user explicitly writes in Devanagari Hindi script. Do not invent numbers. Live data: ' +
              context,
          },
          ...((recentTurns || []).slice().reverse().map((t: any) => ({
            role: t.role === 'assistant' ? 'assistant' : 'user',
            content: String(t.content || '').slice(0, 400),
          }))),
          { role: 'user', content: userText },
        ],
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!resp.ok) {
      console.error('[WA LLM] non-ok status:', resp.status);
      return null;
    }
    const data = await resp.json();
    const answer = data?.choices?.[0]?.message?.content;
    const trimmed = typeof answer === 'string' && answer.trim() ? answer.trim().slice(0, 950) : null;
    if (trimmed && memoryPhone10.length === 10) {
      await postSupabase('wa_messages', { phone: memoryPhone10, role: 'user', content: userText.slice(0, 500) });
      await postSupabase('wa_messages', { phone: memoryPhone10, role: 'assistant', content: trimmed });
    }
    return trimmed;
  } catch (err) {
    console.error('[WA LLM] error:', err instanceof Error ? err.message : String(err));
    return null;
  }
}

async function routeIntentWithLLM(
  text: string,
  user: any
): Promise<{
  intent: string;
  amount?: number;
  category?: string;
  description?: string;
  filter?: string;
  title?: string;
  supplier?: string;
  progress?: number;
} | null> {
  const baseUrl = (process.env.LLM_BASE_URL || '').replace(/\/$/, '');
  const apiKey = process.env.LLM_API_KEY || '';
  if (!baseUrl || !apiKey || !text.trim()) return null;
  try {
    // Load distinct categories & party/sub-category names from live DB so router maps fuzzy spellings accurately
    const jRows = await querySupabase('journal_entries?select=account,description&limit=300');
    const knownCategories = Array.from(
      new Set((jRows || []).map((r) => String(r.account || '').trim()).filter(Boolean))
    ).slice(0, 20);
    const knownParties = Array.from(
      new Set(
        (jRows || [])
          .map((r) => String(r.description || '').split('·')[0].trim().slice(0, 32))
          .filter(Boolean)
      )
    ).slice(0, 40);

    const resp = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: process.env.LLM_MODEL || 'claude-haiku-5.5',
        max_tokens: 180,
        messages: [
          {
            role: 'system',
            content:
              'You are an intent router for VT BuildOS construction ERP on WhatsApp. Understand English, Telugu, and Tenglish automatically, including typos/abbreviations. Map fuzzy names to the closest entry in knownParties or knownCategories when querying. Respond with ONLY valid JSON: {"intent":"log_payment|query_payments|log_attendance|create_task|log_snag|query_tasks|create_po|update_progress|none","amount":number,"category":string,"description":string,"filter":string,"title":string,"supplier":string,"progress":number}.\n' +
              'Examples:\n' +
              '- "document writer ki entha pay chesam" -> {"intent":"query_payments","filter":"doc writer"}\n' +
              '- "old watchman payment cleared 5600" -> {"intent":"log_payment","amount":5600,"category":"Watchman / Security","description":"old watchman payment cleared"}\n' +
              '- "mastry ki 50000 pay chesam" -> {"intent":"log_payment","amount":50000,"category":"Labor & Wages","description":"mastry payment"}\n' +
              '- "em ayina pending tasks unnaya" -> {"intent":"query_tasks"}\n' +
              '- "ee roju 8 coolies 6 mestris vacharu" -> {"intent":"log_attendance","description":"8 coolies, 6 mestris present"}\n' +
              '- "snag crack near pillar 3" -> {"intent":"log_snag","description":"crack near pillar 3"}\n' +
              '- "what all categories did I spend on" -> {"intent":"query_payments","filter":""}\n' +
              'Live knownCategories: ' + JSON.stringify(knownCategories) +
              ' Live knownParties: ' + JSON.stringify(knownParties) +
              ' Sender: ' + JSON.stringify({ name: user?.name, role: user?.role, site: user?.site }),
          },
          { role: 'user', content: text },
        ],
      }),
      signal: AbortSignal.timeout(7000),
    });
    if (!resp.ok) return null;
    const data = await resp.json();
    const raw = String(data?.choices?.[0]?.message?.content || '').trim();
    const m = raw.match(/\{[\s\S]*\}/);
    if (!m) return null;
    const parsed = JSON.parse(m[0]);
    return parsed?.intent ? parsed : null;
  } catch (err) {
    console.error('[WA ROUTER] error:', err instanceof Error ? err.message : String(err));
    return null;
  }
}

async function buildDuesReply(): Promise<string> {
  const [pos, dueJournals] = await Promise.all([
    querySupabase('purchase_orders?select=po_number,supplier,amount,status,payment_due&status=neq.Paid&order=created_at.desc&limit=20'),
    querySupabase('journal_entries?select=reference,account,description,debit,credit,entry_date&or=(credit.gt.0,description.ilike.*DUE*)&order=entry_date.desc&limit=50'),
  ]);
  const parts: string[] = ['VT BuildOS · Pending Dues'];
  let grandTotal = 0;

  if (pos && pos.length > 0) {
    const poTotal = pos.reduce((s, p) => s + Number(p.amount || 0), 0);
    grandTotal += poTotal;
    parts.push(`\nUnpaid Purchase Orders (${formatInr(poTotal)}):`);
    pos.forEach((p) => {
      parts.push(`• ${p.po_number || 'PO'} · ${p.supplier || 'Supplier'}: ${formatInr(p.amount)} (${p.status || 'Pending'})`);
    });
  }

  if (dueJournals && dueJournals.length > 0) {
    const extractDueAmount = (j: any): number => {
      const credit = Number(j.credit || 0);
      if (credit > 0) return credit;
      const m = String(j.description || '').match(/DUE:\s*(?:Rs\.?|₹|INR)?\s*([\d,]+(?:\.\d+)?)/i);
      return m ? Number(m[1].replace(/,/g, '')) || 0 : 0;
    };
    const positiveDueJournals = dueJournals.filter((j) => extractDueAmount(j) > 0);
    if (positiveDueJournals.length > 0) {
      const jTotal = positiveDueJournals.reduce((s, j) => s + extractDueAmount(j), 0);
      grandTotal += jTotal;
      parts.push(`\nLedger Dues (${positiveDueJournals.length} entries · ${formatInr(jTotal)}):`);
      positiveDueJournals.slice(0, 15).forEach((j) => {
        const amt = extractDueAmount(j);
        parts.push(`• ${j.entry_date || ''} · ${j.description || j.account}: ${formatInr(amt)}`);
      });
    }
  }

  if (grandTotal === 0 && (!pos || pos.length === 0)) {
    return 'VT BuildOS · Pending Dues\n\nNo pending dues found! All recorded payments are settled.';
  }
  parts.push(`\nTotal Outstanding Due: *${formatInr(grandTotal)}*`);
  return parts.join('\n');
}

async function buildTasksReply(): Promise<string> {
  const rows = await querySupabase('site_tasks?select=site,title,status,created_by&status=eq.open&order=created_at.desc&limit=15');
  if (!rows || rows.length === 0) return 'No open site tasks right now. Text "task: <work>" to add one.';
  const lines = rows.map((t, i) => `${i + 1}. [${t.site}] ${t.title}`);
  return `VT BuildOS · Pending Site Tasks (${rows.length})\n${lines.join('\n')}\n\nReply "done <keyword>" to complete.`;
}

async function buildStatusReply(): Promise<string> {
  const [projects, workers] = await Promise.all([
    querySupabase('projects?select=name,progress,budget,spent,status&order=created_at.desc&limit=3'),
    querySupabase('workers?select=status'),
  ]);
  const parts: string[] = ['VT BuildOS · Live Site Brief'];
  if (projects && projects.length > 0) {
    projects.forEach((p) => {
      parts.push(`• ${p.name}: ${p.progress || 0}% (${p.status || 'Active'}) · Spent ${formatInr(p.spent)} / ${formatInr(p.budget)}`);
    });
  }
  if (workers && workers.length > 0) {
    const present = workers.filter((w) => w.status && w.status !== 'A').length;
    parts.push(`• Crew on site: ${present}/${workers.length}`);
  }
  parts.push('\nOpen dashboard:\nhttps://www.vtbuildos.in/?mode=command');
  return parts.join('\n');
}

export function replyActionButtons(
  to: string,
  bodyText: string,
  buttons: Array<{ id: string; title: string }>,
) {
  const safeBody = bodyText.length > 1020 ? `${bodyText.slice(0, 1017)}...` : bodyText;
  return {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to,
    type: 'interactive',
    interactive: {
      type: 'button',
      body: { text: safeBody },
      action: {
        buttons: buttons.slice(0, 3).map((b) => ({
          type: 'reply',
          reply: {
            id: b.id,
            title: b.title.slice(0, 20),
          },
        })),
      },
    },
  };
}

export function replyButtons(to: string, bodyText: string, _buttons: Array<{ id: string; title: string }>) {
  // Keep replies clean without unwanted follow-up suggestion buttons
  const safeBody = bodyText.length > 1020 ? `${bodyText.slice(0, 1017)}...` : bodyText;
  return {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to,
    type: 'text',
    text: {
      preview_url: false,
      body: safeBody,
    },
  };
}

function replyListMenu(to: string, userName = '') {
  const firstName = String(userName || '').trim().split(/\s+/)[0];
  const greeting = firstName
    ? `Hi ${firstName}, how can I help you today?`
    : 'Hi, how can I help you today?';
  return {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to,
    type: 'interactive',
    interactive: {
      type: 'list',
      header: { type: 'text', text: 'VT BuildOS' },
      body: {
        text: greeting,
      },
      footer: { text: 'vtbuildos.in' },
      action: {
        button: 'Open Menu',
        sections: [
          {
            title: 'Site Operations',
            rows: [
              { id: 'menu_attendance', title: 'Crew Attendance', description: 'Log or view today\'s workers' },
              { id: 'menu_stock', title: 'Material Stock', description: 'Check stock & low alerts' },
              { id: 'menu_task', title: 'Tasks & Snags', description: 'View open site work & issues' },
              { id: 'menu_safety', title: 'Report Hazard', description: 'Send urgent safety alert' },
            ],
          },
          {
            title: 'Accounts & Admin',
            rows: [
              { id: 'menu_payment', title: 'Payments & Totals', description: 'Category-wise spend & POs' },
              { id: 'menu_status', title: 'Site Status', description: 'Live budget, progress & brief' },
              { id: 'menu_pending', title: 'Pending Approvals', description: 'Approve users & assign sites' },
              { id: 'menu_gate', title: 'Open Web App', description: 'www.vtbuildos.in' },
            ],
          },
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
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      return res.status(200).send(challenge);
    }
    return res.status(403).json({ error: 'Verification token mismatch' });
  }

  // 2. Inbound / Outbound POST
  if (req.method === 'POST') {
    try {
      let rawBody: Buffer | null = null;
      try {
        rawBody = await readRawBody(req);
      } catch (err: any) {
        if (err?.message === 'PAYLOAD_TOO_LARGE') {
          return res.status(413).json({ error: 'Payload too large' });
        }
        throw err;
      }

      let body: any = {};
      if (rawBody && rawBody.length > 0) {
        try {
          body = JSON.parse(rawBody.toString('utf8'));
        } catch {
          return res.status(400).json({ error: 'Invalid JSON body' });
        }
      } else if (req.body && typeof req.body === 'object') {
        body = req.body;
      }

      // 2A-0b. Admin WhatsApp notification for pending access requests & approvals
      if (body.action === 'access_notify') {
        const eventType = String(body.event || '');
        const targetId = String(body.id || '').trim();
        if ((eventType !== 'pending' && eventType !== 'approved') || !UUID_RE.test(targetId)) {
          return res.status(400).json({ error: 'Invalid access_notify event or account id' });
        }

        const cooldownKey = `${eventType}:${targetId.toLowerCase()}`;
        const now = Date.now();
        const lastSentAt = accessNotifyCooldown.get(cooldownKey);
        if (lastSentAt !== undefined && now - lastSentAt < ACCESS_NOTIFY_COOLDOWN_MS) {
          return res.status(200).json({ status: 'already_notified' });
        }

        const matchedAccounts = await querySupabase(
          `user_accounts?select=id,name,email,phone,role,status,site&id=eq.${encodeURIComponent(targetId)}&limit=1`
        );
        if (!matchedAccounts || matchedAccounts.length === 0) {
          return res.status(404).json({ error: 'Account not found' });
        }
        const account = matchedAccounts[0];
        if (String(account.status || '').toLowerCase() !== eventType) {
          return res.status(409).json({ error: 'Account status mismatch' });
        }

        if (!ACCESS_TOKEN || !PHONE_NUMBER_ID) {
          return res.status(200).json({ status: 'whatsapp_unconfigured' });
        }

        const admins = await querySupabase(
          'user_accounts?select=phone&role=in.(Owner,Administrator,Admin)&status=eq.approved&limit=10'
        );
        const adminPhones = Array.from(
          new Set(
            [
              ...(admins || []).map((a) => String(a.phone || '').replace(/[^0-9]/g, '')),
              '918074842779',
            ]
              .map((p) => (p.length === 10 ? `91${p}` : p))
              .filter((p) => p.length >= 10)
          )
        );

        const userName = String(account.name || '').trim().slice(0, 120);
        const userRole = String(account.role || '').trim().slice(0, 60);
        const userEmail = String(account.email || '').trim().slice(0, 160);
        const userPhone = String(account.phone || '').trim().slice(0, 30);
        const assignedSite = String(account.site || 'Unassigned').trim().slice(0, 200);
        const approvedBy = String(body.approvedBy || 'Admin').trim().slice(0, 80) || 'Admin';

        const isPendingInteractive = eventType === 'pending';

        const messageBody =
          eventType === 'approved'
            ? `VT BuildOS · Access Approved\n• User: ${userName || userEmail}\n• Role: ${userRole}\n• Projects: ${assignedSite}\n• By: ${approvedBy}`
            : `VT BuildOS · New Access Request\n• Name: ${userName}\n• Role: ${userRole}\n• Email: ${userEmail}${userPhone ? `\n• Phone: ${userPhone}` : ''}`;

        if (accessNotifyCooldown.size >= MAX_DEDUPE_CACHE) {
          const oldest = accessNotifyCooldown.keys().next().value;
          if (oldest) accessNotifyCooldown.delete(oldest);
        }
        accessNotifyCooldown.set(cooldownKey, now);

        const results = await Promise.all(
          adminPhones.map(async (to) => {
            try {
              const payload = isPendingInteractive
                ? replyActionButtons(to, messageBody, [
                    { id: `wa_pickproj:${targetId}`, title: 'Approve' },
                    { id: `wa_reject:${targetId}`, title: 'Deny' },
                  ])
                : {
                    messaging_product: 'whatsapp',
                    recipient_type: 'individual',
                    to,
                    type: 'text',
                    text: { preview_url: false, body: messageBody },
                  };
              const r = await fetch(`https://graph.facebook.com/v21.0/${PHONE_NUMBER_ID}/messages`, {
                method: 'POST',
                headers: {
                  Authorization: `Bearer ${ACCESS_TOKEN}`,
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify(payload),
              });
              return { ok: r.ok };
            } catch {
              return { ok: false };
            }
          })
        );
        const delivered = results.filter((r) => r.ok).length;
        return res.status(200).json({ status: 'notified', recipients: adminPhones.length, delivered });
      }

      // 2A-0. Public "Book a Demo" Lead Notification (strictly to configured admin WhatsApp)
      if (body.action === 'demo_request') {
        const cleanName = String(body.name || '').trim().slice(0, 120);
        const cleanPhone = String(body.phone || '').trim().slice(0, 30);
        const cleanEmail = String(body.email || '').trim().slice(0, 160);
        const phoneDigits = cleanPhone.replace(/[^0-9]/g, '');

        if (!cleanName || phoneDigits.length < 10 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
          return res.status(400).json({ success: false, error: 'Please provide valid name, phone, and email.' });
        }

        const adminTo = String(process.env.WHATSAPP_ADMIN_PHONE || '918074842779').replace(/[^0-9]/g, '');

        // Note: BookDemoModal.tsx already saves Web demo requests to Supabase crm_leads via fieldOpsActions.addLead().
        // Only dispatch the WhatsApp alert here to avoid creating duplicate rows.

        if (!ACCESS_TOKEN || !PHONE_NUMBER_ID || !adminTo) {
          return res.status(200).json({
            success: true,
            queued: false,
            message: 'Demo request saved to database (server Cloud API not configured).',
          });
        }

        const demoMsg = [
          '🔔 *New Demo Request (Website)*',
          `• Name: ${cleanName}`,
          `• Phone: ${cleanPhone}`,
          `• Email: ${cleanEmail}`,
        ].join('\n');

        const metaRes = await fetch(`https://graph.facebook.com/v21.0/${PHONE_NUMBER_ID}/messages`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${ACCESS_TOKEN}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            recipient_type: 'individual',
            to: adminTo,
            type: 'text',
            text: { preview_url: false, body: demoMsg },
          }),
        });
        const metaData = await metaRes.json();
        return res.status(200).json({
          success: metaRes.ok,
          id: metaData.messages?.[0]?.id || null,
          error: metaRes.ok ? undefined : metaData.error?.message || 'Meta API dispatch failed',
        });
      }

      // 2A. Direct Outbound Test Send
      if (body.action === 'send_test' || (body.to && body.message)) {
        if (!ACCESS_TOKEN || !PHONE_NUMBER_ID) {
          return res.status(503).json({
            success: false,
            error: 'WhatsApp server environment variables are not configured.',
          });
        }
        if (!ADMIN_TEST_KEY) {
          return res.status(503).json({
            success: false,
            error: 'WHATSAPP_ADMIN_TEST_KEY must be configured on the server to allow outbound test sends.',
          });
        }
        const provided = String(req.headers?.['x-vt-admin-key'] || '');
        if (!provided || !safeCompareStrings(provided, ADMIN_TEST_KEY)) {
          return res.status(401).json({ success: false, error: 'Unauthorized outbound request.' });
        }
        const rawTo = String(body.to || '').replace(/[^0-9]/g, '');
        if (rawTo.length < 10 || rawTo.length > 15) {
          return res.status(400).json({
            success: false,
            error: 'Invalid recipient phone number (10–15 digits with country code).',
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
        const rawText = await metaRes.text();
        let metaData: any = {};
        try {
          metaData = rawText ? JSON.parse(rawText) : {};
        } catch {
          metaData = {};
        }
        if (!metaRes.ok) {
          return res.status(metaRes.status).json({
            success: false,
            error: metaData.error?.message || `Meta WhatsApp API Error (HTTP ${metaRes.status})`,
          });
        }
        return res.status(200).json({
          success: true,
          message: 'WhatsApp message dispatched successfully',
          id: metaData.messages?.[0]?.id || null,
        });
      }

      // 2B. Inbound Meta Webhook
      if (!verifyMetaSignature(req, APP_SECRET, rawBody)) {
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
      const last10 = fromNumber.slice(-10);
      console.log('[WA inbound]', { type: firstMsg.type, from: last10, hasAudioId: Boolean(firstMsg.audio?.id) });

      if (last10.length !== 10) {
        return res.status(200).json({ status: 'ignored_unregistered_number' });
      }

      // Only reply to phone numbers registered & approved in the Admin list (public.user_accounts)
      const registeredUsers = await querySupabase(
        `user_accounts?select=id,name,role,phone,status,site&status=eq.approved&phone=ilike.*${last10}*&limit=1`
      );
      if (!registeredUsers || registeredUsers.length === 0) {
        const guestText = String(firstMsg.text?.body || '').trim();
        const guestInteractiveId = String(
          firstMsg.interactive?.button_reply?.id || firstMsg.interactive?.list_reply?.id || ''
        );
        const stateKey = `demo:${last10}`;
        const sendWa = (payload: any) =>
          fetch(`https://graph.facebook.com/v21.0/${PHONE_NUMBER_ID}/messages`, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${ACCESS_TOKEN}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(payload),
          });
        const sendText = (to: string, body: string) =>
          sendWa({
            messaging_product: 'whatsapp',
            recipient_type: 'individual',
            to,
            type: 'text',
            text: { preview_url: false, body },
          });
        const saveState = (state: Record<string, string>) =>
          postSupabase('site_tasks', {
            site: 'DEMO_SESSION',
            title: JSON.stringify(state),
            status: 'done',
            created_by: stateKey,
          });
        const loadState = async (): Promise<{ step?: string; name?: string; phone?: string }> => {
          const rows = await querySupabase(
            `site_tasks?select=title&site=eq.DEMO_SESSION&created_by=eq.${encodeURIComponent(stateKey)}&order=created_at.desc&limit=1`
          );
          if (!rows || rows.length === 0) return {};
          try {
            return JSON.parse(String(rows[0].title || '{}'));
          } catch {
            return {};
          }
        };

        if (guestInteractiveId === 'guest_demo_no') {
          await Promise.all([
            saveState({ step: 'done' }),
            sendText(
              fromNumber,
              "No problem at all! Whenever you're curious, explore us here:\nhttps://www.vtbuildos.in"
            ),
          ]);
          return res.status(200).json({ status: 'guest_demo_declined' });
        }

        if (guestInteractiveId === 'guest_demo_yes') {
          await Promise.all([
            saveState({ step: 'name' }),
            sendText(
              fromNumber,
              "Awesome! Let's get you set up in 20 seconds ⚡\n\n*Step 1/3* · What's your *full name*?"
            ),
          ]);
          return res.status(200).json({ status: 'guest_demo_step_name' });
        }

        const state = await loadState();
        if (state.step === 'name' && guestText) {
          const fullName = guestText.slice(0, 80);
          const first = fullName.split(/\s+/)[0] || fullName;
          await Promise.all([
            saveState({ step: 'phone', name: fullName }),
            sendText(
              fromNumber,
              `Nice to meet you, *${first}*! 🙌\n\n*Step 2/3* · What's the best *phone number* to reach you?`
            ),
          ]);
          return res.status(200).json({ status: 'guest_demo_step_phone' });
        }

        if (state.step === 'phone' && guestText) {
          const digits = guestText.replace(/[^0-9]/g, '');
          if (digits.length < 10) {
            await sendText(fromNumber, 'Please enter a valid 10-digit *phone number* so our team can reach you.');
            return res.status(200).json({ status: 'guest_demo_invalid_phone' });
          }
          await Promise.all([
            saveState({ step: 'email', name: state.name || 'WhatsApp Visitor', phone: digits.slice(-10) }),
            sendText(
              fromNumber,
              "Perfect! Almost done —\n\n*Step 3/3* · What's your *email address*?"
            ),
          ]);
          return res.status(200).json({ status: 'guest_demo_step_email' });
        }

        if (state.step === 'email' && guestText) {
          const emailMatch = guestText.match(/[^\s@]+@[^\s@]+\.[^\s@]+/);
          if (!emailMatch) {
            await sendText(fromNumber, 'Please enter a valid *email address* (e.g. name@gmail.com).');
            return res.status(200).json({ status: 'guest_demo_invalid_email' });
          }
          const email = emailMatch[0];
          const guestName = state.name || 'WhatsApp Visitor';
          const guestPhone = state.phone || last10;

          await saveState({ step: 'done' });
          await postSupabase('crm_leads', {
            name: guestName,
            phone: guestPhone,
            email,
            requirement: 'VT BuildOS Demo (WhatsApp)',
            location: 'WhatsApp Inbound',
            stage: 'Initial Inquiry',
          });

          const adminTo = String(process.env.WHATSAPP_ADMIN_PHONE || '918074842779').replace(/[^0-9]/g, '');
          if (adminTo) {
            await sendText(
              adminTo,
              `🔔 *New Demo Request (WhatsApp)*\n• Name: ${guestName}\n• Phone: ${guestPhone}\n• Email: ${email}`
            );
          }

          await sendText(
            fromNumber,
            `You're all set, *${guestName}*! 🎉\nYour details have been sent to our team — we'll reach out shortly to schedule your free demo.\n\nExplore anytime: https://www.vtbuildos.in`
          );
          return res.status(200).json({ status: 'guest_demo_saved' });
        }

        // Single WhatsApp card with logo image inside header + Yes/No buttons
        await sendWa({
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: fromNumber,
          type: 'interactive',
          interactive: {
            type: 'button',
            header: {
              type: 'image',
              image: { link: 'https://www.vtbuildos.in/vt-buildos-share.png' },
            },
            body: {
              text: 'Hello 😊 Welcome to *VT BuildOS*!\nBuild smarter — track sites, payments, stock & crews right on WhatsApp.\n\nWant a *free demo*?',
            },
            action: {
              buttons: [
                { type: 'reply', reply: { id: 'guest_demo_yes', title: 'Yes' } },
                { type: 'reply', reply: { id: 'guest_demo_no', title: 'No' } },
              ],
            },
          },
        });
        return res.status(200).json({ status: 'greeted_unregistered_number' });
      }

      const registeredUser = registeredUsers[0];
      const isAdminSender = isOwnerOrAdminRole(registeredUser.role);
      const msgType = String(firstMsg.type || '');
      const interactiveId = String(
        firstMsg.interactive?.button_reply?.id || firstMsg.interactive?.list_reply?.id || ''
      );
      const caption = String(firstMsg.image?.caption || '');
      let textBody = String(firstMsg.text?.body || caption || '');
      let voiceTranscript: string | null = null;
      if (msgType === 'audio' && firstMsg.audio?.id) {
        voiceTranscript = await transcribeWhatsAppAudio(String(firstMsg.audio.id), ACCESS_TOKEN);
        if (voiceTranscript) {
          textBody = voiceTranscript;
        }
      }
      const lower = (textBody || interactiveId).toLowerCase();

      let replyPayload: Record<string, unknown>;

      // Forward incoming Stock Requests to all approved Owner/Admin numbers
      if (lower.includes('vt buildos — stock request') || lower.includes('stock request')) {
        const senderLast10 = normalizeLast10(fromNumber);
        const accounts = await querySupabase('user_accounts?select=phone,role,status&status=eq.approved');
        const ownerPhones = new Set<string>();
        for (const acc of accounts || []) {
          if (!isOwnerOrAdminRole(acc?.role)) continue;
          const p = String(acc?.phone || '').replace(/\D/g, '');
          if (p.length >= 10 && normalizeLast10(p) !== senderLast10) {
            ownerPhones.add(p.length === 10 ? `91${p}` : p);
          }
        }
        const envAdmins = (process.env.ADMIN_PHONE_NUMBERS || process.env.NOTIFY_PHONE_NUMBER || '')
          .split(',')
          .map((s) => s.replace(/\D/g, ''))
          .filter((p) => p.length >= 10 && normalizeLast10(p) !== senderLast10);
        for (const p of envAdmins) ownerPhones.add(p.length === 10 ? `91${p}` : p);

        const alertText = `📦 *Stock Request Forwarded*\nFrom: ${registeredUser.name || fromNumber} (${registeredUser.role || 'Staff'})\n\n${textBody}`;
        const targets = [...ownerPhones];
        if (targets.length > 0) {
          await Promise.allSettled(
            targets.map((to) =>
              fetch(`https://graph.facebook.com/v21.0/${PHONE_NUMBER_ID}/messages`, {
                method: 'POST',
                headers: {
                  Authorization: `Bearer ${ACCESS_TOKEN}`,
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                  messaging_product: 'whatsapp',
                  to,
                  type: 'text',
                  text: { body: alertText },
                }),
              }),
            ),
          );
        }
        replyPayload = {
          messaging_product: 'whatsapp',
          to: fromNumber,
          type: 'text',
          text: {
            body:
              targets.length > 0
                ? `Stock request received and forwarded to ${targets.length} Owner/Admin number(s).`
                : 'Stock request received. (No other approved Owner/Admin phone numbers found to forward to.)',
          },
        };
      }
      // Voice note fallback when transcription is unavailable
      else if (msgType === 'audio' && !voiceTranscript) {
        replyPayload = replyActionButtons(
          fromNumber,
          'Voice note received. How should we log it?',
          [
            { id: 'confirm_voice_roll', title: 'Save Attendance' },
            { id: 'confirm_voice_stock', title: 'Save Material' },
            { id: 'confirm_voice_safety', title: 'Flag Safety' },
          ]
        );
      }
      // Photo handling (unified vision router: payment, delivery, snag, progress, or fallback buttons)
      else if (msgType === 'image') {
        const imgId = firstMsg.image?.id ? String(firstMsg.image.id) : '';
        const extracted = imgId ? await extractPaymentFromImage(imgId, ACCESS_TOKEN, caption) : null;
        const siteName = registeredUser.site && registeredUser.site !== 'Unassigned' ? registeredUser.site : 'Project 5 - Duplex';
        const today = new Date().toISOString().slice(0, 10);

        if (extracted?.type === 'payment' && extracted.amount > 0) {
          const ref = `WA-IMG-${Date.now().toString().slice(-5)}`;
          const combined = [extracted.payee, extracted.description, caption].filter(Boolean).join(' · ') || 'Payment screenshot';
          const category = extracted.category || categorizePayment(combined);
          const ok = await postSupabase('journal_entries', {
            entry_date: today,
            reference: ref,
            account: category,
            description: combined.slice(0, 220),
            debit: extracted.amount,
            credit: 0,
            project: siteName,
          });
          replyPayload = replyButtons(
            fromNumber,
            ok
              ? `Screenshot Logged (${ref})\n• Amount: ${formatInr(extracted.amount)}\n• Category: ${category}\n• Details: ${combined.slice(0, 120)}`
              : `Read ${formatInr(extracted.amount)} (${category}), but could not save to database.`,
            [
              { id: 'menu_payment', title: 'Payments' },
              { id: 'menu_status', title: 'Site Status' },
              { id: 'open_menu', title: 'Main Menu' },
            ]
          );
        } else if (extracted?.type === 'delivery') {
          const desc = [extracted.payee, extracted.description, caption].filter(Boolean).join(' · ') || 'Material delivery challan';
          const ok = await postSupabase('journal_entries', {
            entry_date: today,
            reference: `WA-DLV-${Date.now().toString().slice(-5)}`,
            account: 'Materials',
            description: desc.slice(0, 220),
            debit: extracted.amount > 0 ? extracted.amount : 0,
            credit: 0,
            project: siteName,
          });
          replyPayload = replyButtons(
            fromNumber,
            ok ? `Delivery Challan Logged (${siteName})\n• ${desc.slice(0, 140)}` : 'Could not log delivery challan.',
            [
              { id: 'menu_stock', title: 'Stock Check' },
              { id: 'menu_status', title: 'Site Status' },
              { id: 'open_menu', title: 'Main Menu' },
            ]
          );
        } else if (extracted?.type === 'snag') {
          const desc = [extracted.description, caption].filter(Boolean).join(' · ') || 'Photo snag reported';
          const ok = await postSupabase('site_tasks', {
            site: siteName,
            title: `[SNAG] ${desc.slice(0, 150)}`,
            status: 'open',
            created_by: registeredUser.name || 'WhatsApp',
          });
          replyPayload = replyButtons(
            fromNumber,
            ok ? `Snag Logged (${siteName})\n• ${desc.slice(0, 140)}` : 'Could not log snag.',
            [
              { id: 'menu_task', title: 'Open Tasks' },
              { id: 'open_menu', title: 'Main Menu' },
            ]
          );
        } else if (extracted?.type === 'progress') {
          const desc = [extracted.description, caption].filter(Boolean).join(' · ') || 'Site progress photo';
          const ok = await postSupabase('journal_entries', {
            entry_date: today,
            account: 'Site Progress',
            description: desc.slice(0, 220),
            debit: 0,
            credit: 0,
            project: siteName,
          });
          replyPayload = replyButtons(
            fromNumber,
            ok ? `Progress Photo Logged (${siteName})\n• ${desc.slice(0, 140)}` : 'Progress photo received.',
            [
              { id: 'menu_status', title: 'Site Status' },
              { id: 'open_menu', title: 'Main Menu' },
            ]
          );
        } else {
          replyPayload = replyActionButtons(
            fromNumber,
            caption
              ? `Photo received ("${caption.slice(0, 60)}"). Tag it for the site ledger:`
              : 'Photo received. What is this proof for?',
            [
              { id: 'photo_stock', title: 'Delivery / Bill' },
              { id: 'photo_progress', title: 'Site Progress' },
              { id: 'photo_safety', title: 'Safety Hazard' },
            ]
          );
        }
      }
      // Location pin verification
      else if (msgType === 'location') {
        const lat = Number(firstMsg.location?.latitude || 0).toFixed(4);
        const lng = Number(firstMsg.location?.longitude || 0).toFixed(4);
        replyPayload = replyButtons(
          fromNumber,
          `Location pin logged (${lat}, ${lng}). Ready for your next update.`,
          [
            { id: 'menu_attendance', title: 'Crew Attendance' },
            { id: 'menu_stock', title: 'Material Stock' },
            { id: 'open_menu', title: 'All Options' },
          ]
        );
      }
      // Explicit denial for non-admin senders attempting approval / PO-approval commands
      else if (
        !isAdminSender &&
        (interactiveId.startsWith('wa_pickproj:') ||
          interactiveId.startsWith('wa_assign:') ||
          interactiveId.startsWith('wa_reject:') ||
          interactiveId === 'menu_pending' ||
          lower.trim() === 'pending' ||
          lower.trim() === 'requests' ||
          lower.includes('pending request') ||
          /^approve\s+po\s+/i.test(textBody) ||
          /^approve\s+/i.test(textBody) ||
          /^reject\s+/i.test(textBody))
      ) {
        replyPayload = {
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: fromNumber,
          type: 'text',
          text: {
            preview_url: false,
            body: 'Only an Owner or Admin can approve or manage access requests and POs.',
          },
        };
      }
      // Admin-only interactive tap-to-approve flow (zero copying/typing)
      else if (isAdminSender && interactiveId.startsWith('wa_pickproj:')) {
        const targetId = interactiveId.slice('wa_pickproj:'.length).trim();
        const projects = await querySupabase('projects?select=name&order=created_at.desc&limit=8');
        const projectNames = (projects || [])
          .map((p) => String(p.name || '').trim())
          .filter(Boolean);
        const rows = projectNames.map((name) => ({
          id: `wa_assign:${targetId}:${name}`.slice(0, 200),
          title: name.slice(0, 24),
          description: 'Tap to approve & assign',
        }));
        if (projectNames.length > 0) {
          rows.unshift({
            id: `wa_assign:${targetId}:${projectNames.join(', ')}`.slice(0, 200),
            title: 'All Projects',
            description: `Assign all (${projectNames.length})`,
          });
        } else {
          rows.push({
            id: `wa_assign:${targetId}:Unassigned`,
            title: 'Approve (Unassigned)',
            description: 'Assign project later in web',
          });
        }
        replyPayload = {
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: fromNumber,
          type: 'interactive',
          interactive: {
            type: 'list',
            header: { type: 'text', text: 'Assign Project' },
            body: { text: 'Select a project to approve this user:' },
            action: {
              button: 'Choose Project',
              sections: [{ title: 'Available Projects', rows: rows.slice(0, 10) }],
            },
          },
        };
      } else if (isAdminSender && interactiveId.startsWith('wa_assign:')) {
        const rest = interactiveId.slice('wa_assign:'.length);
        const sep = rest.indexOf(':');
        const targetId = sep === -1 ? rest : rest.slice(0, sep);
        const assignedSite = sep === -1 ? 'Unassigned' : rest.slice(sep + 1);
        const ok = await patchSupabase(`user_accounts?id=eq.${encodeURIComponent(targetId)}`, {
          status: 'approved',
          site: assignedSite,
          approved_at: new Date().toISOString(),
          approved_by: `${registeredUser.name || 'Admin'} (WhatsApp)`,
        });
        replyPayload = {
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: fromNumber,
          type: 'text',
          text: {
            preview_url: false,
            body: ok
              ? `Approved and assigned to: ${assignedSite}`
              : 'Could not approve user. Please try again.',
          },
        };
      } else if (isAdminSender && interactiveId.startsWith('wa_reject:')) {
        const targetId = interactiveId.slice('wa_reject:'.length).trim();
        const ok = await patchSupabase(`user_accounts?id=eq.${encodeURIComponent(targetId)}`, {
          status: 'rejected',
          approved_at: new Date().toISOString(),
          approved_by: `${registeredUser.name || 'Admin'} (WhatsApp)`,
        });
        replyPayload = {
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: fromNumber,
          type: 'text',
          text: {
            preview_url: false,
            body: ok ? 'Access request denied.' : 'Could not deny request. Please try again.',
          },
        };
      }
      // Admin-only WhatsApp approval & multi-project assignment
      else if (isAdminSender && (interactiveId === 'menu_pending' || lower === 'pending' || lower === 'requests' || lower.includes('pending request'))) {
        const pendingText = await buildPendingReply();
        replyPayload = {
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: fromNumber,
          type: 'text',
          text: { preview_url: false, body: pendingText },
        };
      } else if (isAdminSender && /^approve\s+po\s+/i.test(textBody)) {
        const poNum = textBody.replace(/^approve\s+po\s+/i, '').trim().toUpperCase();
        const ok = await patchSupabase(`purchase_orders?po_number=eq.${encodeURIComponent(poNum)}`, {
          status: 'Approved',
        });
        replyPayload = replyButtons(
          fromNumber,
          ok ? `PO Approved: *${poNum}*` : `Could not approve PO "${poNum}". Check the PO number.`,
          [
            { id: 'menu_payment', title: 'Payments' },
            { id: 'open_menu', title: 'Main Menu' },
          ]
        );
      } else if (isAdminSender && lower.startsWith('approve ')) {
        const rest = textBody.trim().slice(8).trim();
        const firstSpace = rest.indexOf(' ');
        const targetEmail = (firstSpace === -1 ? rest : rest.slice(0, firstSpace)).trim().toLowerCase();
        const assignedSite = (firstSpace === -1 ? 'Unassigned' : rest.slice(firstSpace + 1).trim()) || 'Unassigned';
        const ok = await patchSupabase(`user_accounts?email=eq.${encodeURIComponent(targetEmail)}`, {
          status: 'approved',
          site: assignedSite,
          approved_at: new Date().toISOString(),
          approved_by: `${registeredUser.name || 'Admin'} (WhatsApp)`,
        });
        replyPayload = {
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: fromNumber,
          type: 'text',
          text: {
            preview_url: false,
            body: ok
              ? `Approved ${targetEmail} and assigned: ${assignedSite}`
              : `Could not approve ${targetEmail}. Check the email and try again.`,
          },
        };
      } else if (isAdminSender && lower.startsWith('reject ')) {
        const targetEmail = textBody.trim().slice(7).trim().toLowerCase();
        const ok = await patchSupabase(`user_accounts?email=eq.${encodeURIComponent(targetEmail)}`, {
          status: 'rejected',
          approved_at: new Date().toISOString(),
          approved_by: `${registeredUser.name || 'Admin'} (WhatsApp)`,
        });
        replyPayload = {
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: fromNumber,
          type: 'text',
          text: {
            preview_url: false,
            body: ok ? `Rejected ${targetEmail}.` : `Could not reject ${targetEmail}.`,
          },
        };
      }
      // End-to-end Action 1: Share Estimate / BOQ to Customer via WhatsApp
      // e.g. "send estimate to 9876543210" or "share boq 9876543210"
      else if (/\b(send|share)\b/i.test(textBody) && /\b(estimate|boq|quote|quotation)\b/i.test(textBody)) {
        const phoneMatch = extractIndianPhone10(textBody);
        if (phoneMatch) {
          const customerTo = `91${phoneMatch}`;
          const estimateMsg =
            `Hello! Here is your construction estimate link from *VT Developers*:\n\n` +
            `• Project: ${registeredUser.site || 'VT BuildOS'}\n` +
            `• View / Download BOQ: https://www.vtbuildos.in/?mode=user&role=Customer\n\n` +
            `Reply here anytime for questions or site updates.`;
          const sendRes = await fetch(`https://graph.facebook.com/v21.0/${PHONE_NUMBER_ID}/messages`, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${ACCESS_TOKEN}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              messaging_product: 'whatsapp',
              recipient_type: 'individual',
              to: customerTo,
              type: 'text',
              text: { preview_url: false, body: estimateMsg },
            }),
          });
          replyPayload = replyButtons(
            fromNumber,
            sendRes.ok
              ? `Estimate sent to +91 ${phoneMatch} on WhatsApp.`
              : `Could not send estimate to +91 ${phoneMatch} (Meta status ${sendRes.status}).`,
            [
              { id: 'menu_status', title: 'Site Status' },
              { id: 'open_menu', title: 'Main Menu' },
            ]
          );
        } else {
          replyPayload = {
            messaging_product: 'whatsapp',
            recipient_type: 'individual',
            to: fromNumber,
            type: 'text',
            text: {
              preview_url: false,
              body: 'Include a 10-digit customer phone number.\nExample: send estimate to 9876543210',
            },
          };
        }
      }
      // End-to-end Action 1B: View or Send Payment Receipt by Reference
      // e.g. "receipt WA-123456" or "send receipt WA-123456 to 9876543210"
      else if (/^(?:send\s+|share\s+)?receipt\s+([A-Za-z0-9_-]{3,40})(?:\s+.*)?$/i.test(textBody.trim())) {
        const refMatch = textBody.trim().match(/^(?:send\s+|share\s+)?receipt\s+([A-Za-z0-9_-]{3,40})(?:\s+.*)?$/i);
        const ref = refMatch ? refMatch[1].trim() : '';
        const rows = ref
          ? await querySupabase(
              `journal_entries?select=reference,entry_date,account,description,debit,credit,project&reference=eq.${encodeURIComponent(ref)}&limit=1`
            )
          : null;
        if (!rows || rows.length === 0) {
          replyPayload = replyButtons(
            fromNumber,
            `No payment entry found with reference *${ref}*.`,
            [
              { id: 'menu_payment', title: 'Payments' },
              { id: 'open_menu', title: 'Main Menu' },
            ]
          );
        } else {
          const row = rows[0];
          const debit = Number(row.debit || 0);
          const credit = Number(row.credit || 0);
          const amount = debit > 0 ? debit : credit;
          const desc = String(row.description || '');
          const dueMatch = desc.match(/DUE:\s*(?:Rs\.?|₹|INR)?\s*([\d,]+(?:\.\d+)?)/i);
          const dueBalance =
            debit > 0 && credit > 0
              ? credit
              : dueMatch
                ? Number(dueMatch[1].replace(/,/g, '')) || 0
                : undefined;
          const receiptText = formatWhatsAppPaymentReceipt({
            reference: String(row.reference || ref),
            date: String(row.entry_date || new Date().toISOString().slice(0, 10)),
            amount,
            project: String(row.project || registeredUser.site || 'VT BuildOS Site'),
            category: String(row.account || 'Site Expense'),
            receiver: desc || String(row.account || 'Payee'),
            dueBalance,
          });
          const phoneMatch = extractIndianPhone10(textBody);
          if (phoneMatch) {
            const receiverTo = `91${phoneMatch}`;
            const sendRes = await fetch(`https://graph.facebook.com/v21.0/${PHONE_NUMBER_ID}/messages`, {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${ACCESS_TOKEN}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                messaging_product: 'whatsapp',
                recipient_type: 'individual',
                to: receiverTo,
                type: 'text',
                text: { preview_url: false, body: receiptText },
              }),
            });
            replyPayload = replyButtons(
              fromNumber,
              sendRes.ok
                ? `Payment receipt for *${ref}* sent to +91 ${phoneMatch} on WhatsApp.`
                : `Could not send receipt for *${ref}* to +91 ${phoneMatch} (Meta status ${sendRes.status}).`,
              [
                { id: 'menu_payment', title: 'Payments' },
                { id: 'open_menu', title: 'Main Menu' },
              ]
            );
          } else {
            replyPayload = replyButtons(
              fromNumber,
              `${receiptText}\n\nTip: Reply "send receipt ${ref} to <10-digit phone>" to send directly.`,
              [
                { id: 'menu_payment', title: 'Payments' },
                { id: 'open_menu', title: 'Main Menu' },
              ]
            );
          }
        }
      }
      // End-to-end Action 2: Add / Use Stock directly in Supabase
      // e.g. "add 50 cement", "received 20 steel", "used 10 cement"
      else if (
        /\b(add|received|came|used|out)\b/i.test(textBody) &&
        /\d+/.test(textBody) &&
        /\b(cement|steel|sand|brick|bricks|aggregate)\b/i.test(textBody) &&
        !/\b(paid|pay|payment|rs\.?|₹|inr|cost|bill|expense|spent|advance)\b/i.test(textBody)
      ) {
        const qty = extractStockQuantity(textBody);
        const matMatch = textBody.toLowerCase().match(/(cement|steel|sand|brick|aggregate)/);
        const matKw = matMatch ? matMatch[1] : '';
        const isOut = /\b(used|out)\b/i.test(textBody);
        const rows = matKw
          ? await querySupabase(`materials?select=id,name,purchased,issued,closing_stock,unit&name=ilike.*${encodeURIComponent(matKw)}*&limit=1`)
          : null;
        if (rows && rows.length > 0 && qty > 0) {
          const item = rows[0];
          const patch = isOut
            ? { issued: Number(item.issued || 0) + qty }
            : { purchased: Number(item.purchased || 0) + qty };
          const ok = await patchSupabase(`materials?id=eq.${encodeURIComponent(item.id)}`, patch);
          const nextClosing = isOut
            ? Number(item.closing_stock || 0) - qty
            : Number(item.closing_stock || 0) + qty;
          replyPayload = replyButtons(
            fromNumber,
            ok
              ? `Stock Updated: ${item.name}\n• ${isOut ? 'Used' : 'Added'}: ${qty} ${item.unit || ''}\n• New Balance: ${nextClosing} ${item.unit || ''}`
              : `Could not update ${item.name} stock. Please try again.`,
            [
              { id: 'menu_stock', title: 'All Stock' },
              { id: 'menu_status', title: 'Site Status' },
              { id: 'open_menu', title: 'Main Menu' },
            ]
          );
        } else {
          replyPayload = replyButtons(fromNumber, `No matching material found for "${matKw}".`, [
            { id: 'menu_stock', title: 'All Stock' },
            { id: 'open_menu', title: 'Main Menu' },
          ]);
        }
      }
      // End-to-end Site Tasks automation (add / list / complete)
      else if (/\b(task|todo)\s*:/i.test(textBody) || lower.includes('pending work:') || (lower.includes('pending in ') && !lower.includes('what is'))) {
        const cleanTitle = textBody.replace(/^(task|todo|pending work)\s*:\s*/i, '').trim().slice(0, 160);
        const siteName = registeredUser.site || 'General Site';
        const ok = await postSupabase('site_tasks', {
          site: siteName,
          title: cleanTitle || textBody.trim().slice(0, 160),
          status: 'open',
          created_by: registeredUser.name || 'WhatsApp',
        });
        replyPayload = replyButtons(
          fromNumber,
          ok ? `Task Saved (${siteName}):\n• ${cleanTitle}` : 'Could not save task. Please try again.',
          [
            { id: 'menu_task', title: 'All Tasks' },
            { id: 'menu_status', title: 'Site Status' },
            { id: 'open_menu', title: 'Main Menu' },
          ]
        );
      } else if (
        lower === 'due' ||
        lower === 'dues' ||
        lower.includes('pending due') ||
        lower.includes('pending payment') ||
        lower.includes('balance due') ||
        lower.includes('entha due') ||
        lower.includes('baki') ||
        lower.includes('unpaid')
      ) {
        const duesText = await buildDuesReply();
        replyPayload = replyButtons(fromNumber, duesText, [
          { id: 'menu_payment', title: 'Payments' },
          { id: 'open_menu', title: 'Main Menu' },
        ]);
      } else if (
        interactiveId === 'menu_task' ||
        lower === 'tasks' ||
        lower === 'todo' ||
        lower.includes('pending work') ||
        lower.includes('pending task') ||
        lower.includes('any pending') ||
        lower.includes('what is pending') ||
        lower.includes('open task') ||
        lower.includes('task status') ||
        lower.includes('peding') ||
        lower.includes('taskunaya') ||
        lower.includes('em pending') ||
        lower.includes('emi pending') ||
        lower.includes('panulu') ||
        lower.includes('migilayi') ||
        lower.includes('migilindi') ||
        lower.includes('పెండింగ్') ||
        lower.includes('పనులు') ||
        (lower.includes('task') && (lower.includes('pending') || lower.includes('unnaya') || lower.includes('unnai') || lower.includes('left')))
      ) {
        const tasksText = await buildTasksReply();
        replyPayload = replyButtons(fromNumber, tasksText, [
          { id: 'menu_status', title: 'Site Status' },
          { id: 'open_menu', title: 'Main Menu' },
        ]);
      } else if (/^(done|completed)\s+/i.test(textBody)) {
        const kw = sanitizeIlikeToken(textBody.replace(/^(done|completed)\s+/i, ''));
        if (!kw) {
          replyPayload = replyButtons(fromNumber, 'Include a task keyword to mark done.\nExample: done curing', [
            { id: 'menu_task', title: 'Open Tasks' },
            { id: 'open_menu', title: 'Main Menu' },
          ]);
        } else {
          const matches = await querySupabase(
            `site_tasks?select=id,title&status=eq.open&title=ilike.*${encodeURIComponent(kw)}*&limit=1`
          );
          if (matches && matches.length > 0) {
            const ok = await patchSupabase(`site_tasks?id=eq.${encodeURIComponent(matches[0].id)}`, {
              status: 'done',
              completed_at: new Date().toISOString(),
            });
            replyPayload = replyButtons(
              fromNumber,
              ok ? `Marked Done:\n• ${matches[0].title}` : 'Could not update task.',
              [
                { id: 'menu_task', title: 'Open Tasks' },
                { id: 'open_menu', title: 'Main Menu' },
              ]
            );
          } else {
            replyPayload = replyButtons(fromNumber, `No open task found matching "${kw}".`, [
              { id: 'menu_task', title: 'Open Tasks' },
              { id: 'open_menu', title: 'Main Menu' },
            ]);
          }
        }
      }
      // Explicit write commands must run before generic payment/stock/keyword routes
      else if (/^(po|order)\s*[:-]?\s+/i.test(textBody) && /\d/.test(textBody)) {
        const cleaned = textBody.replace(/^(po|order)\s*[:-]?\s+/i, '').trim();
        const amtMatch = cleaned.match(/(?:rs\.?|₹|inr)?\s*(\d[\d,]*(?:\.\d+)?)\s*(k|lac|lacs|lakh|lakhs|cr|crore|crores|l)?\s*(?:\/-)?$/i);
        const amount = amtMatch
          ? applyAmountMultiplier(Number(amtMatch[1].replace(/,/g, '')), amtMatch[2])
          : 0;
        if (amount <= 0) {
          replyPayload = replyButtons(
            fromNumber,
            'Include the PO amount at the end.\nExample: po: 50 cement 18000',
            [
              { id: 'menu_payment', title: 'Payments' },
              { id: 'open_menu', title: 'Main Menu' },
            ]
          );
        } else {
          const supplier = (amtMatch ? cleaned.slice(0, amtMatch.index) : cleaned).trim() || 'General Supplier';
          const poNumber = `PO-${Date.now().toString().slice(-5)}`;
          const ok = await postSupabase('purchase_orders', {
            po_number: poNumber,
            supplier,
            item: supplier,
            amount,
            status: 'Pending',
          });
          replyPayload = replyButtons(
            fromNumber,
            ok
              ? `PO Created: *${poNumber}*\n• Supplier/Item: ${supplier}\n• Amount: ₹${amount.toLocaleString('en-IN')}\n• Status: Pending\n\nAdmin can reply "approve po ${poNumber}".`
              : 'Could not create PO. Please try again.',
            [
              { id: 'menu_payment', title: 'Payments' },
              { id: 'menu_stock', title: 'Stock Check' },
              { id: 'open_menu', title: 'Main Menu' },
            ]
          );
        }
      } else if (/^(snag|issue|defect)\s*[:-]?\s+/i.test(textBody)) {
        const desc = textBody.replace(/^(snag|issue|defect)\s*[:-]?\s+/i, '').trim().slice(0, 150);
        const siteName = registeredUser.site || 'General Site';
        const ok = await postSupabase('site_tasks', {
          site: siteName,
          title: `[SNAG] ${desc}`,
          status: 'open',
          created_by: registeredUser.name || 'WhatsApp',
        });
        replyPayload = replyButtons(
          fromNumber,
          ok ? `Snag Logged (${siteName}):\n• ${desc}\n\nReply "done <keyword>" once resolved.` : 'Could not log snag. Please try again.',
          [
            { id: 'menu_task', title: 'Open Tasks' },
            { id: 'menu_status', title: 'Site Status' },
            { id: 'open_menu', title: 'Main Menu' },
          ]
        );
      } else if (
        !textBody.trim().endsWith('?') &&
        !/\b(what|how|check|show)\b/i.test(textBody) &&
        /progress\s*(?:is|to|=|:)?\s*(\d{1,3})\s*%?/i.test(textBody)
      ) {
        const pct = Math.min(100, Math.max(0, Number(textBody.match(/progress\s*(?:is|to|=|:)?\s*(\d{1,3})\s*%?/i)?.[1] || 0)));
        const userSite = registeredUser.site && registeredUser.site !== 'Unassigned' ? sanitizeIlikeToken(registeredUser.site) : '';
        let projRows = userSite
          ? await querySupabase(`projects?select=id,name&name=ilike.*${encodeURIComponent(userSite)}*&limit=1`)
          : null;
        if (!projRows || projRows.length === 0) {
          projRows = await querySupabase('projects?select=id,name&order=created_at.desc&limit=1');
        }
        const target = projRows && projRows[0];
        if (target?.id) {
          const ok = await patchSupabase(`projects?id=eq.${encodeURIComponent(target.id)}`, {
            progress: pct,
          });
          replyPayload = replyButtons(
            fromNumber,
            ok ? `Progress Updated:\n• *${target.name}* is now *${pct}%* complete.` : 'Could not update progress.',
            [
              { id: 'menu_status', title: 'Site Status' },
              { id: 'open_menu', title: 'Main Menu' },
            ]
          );
        } else {
          replyPayload = replyButtons(fromNumber, 'No project found to update progress.', [
            { id: 'open_menu', title: 'Main Menu' },
          ]);
        }
      }
      // Admin-only exact-phrase bulk cleanup keeping only Project 5 - Duplex (P005)
      else if (textBody.trim() === 'CONFIRM CLEANUP KEEP P005') {
        if (!isStrictAdminRole(registeredUser.role)) {
          replyPayload = replyButtons(fromNumber, 'Only an Admin can run bulk cleanup.', [
            { id: 'open_menu', title: 'Main Menu' },
          ]);
        } else {
          const sbUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/$/, '');
          const sbKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
          let ok = false;
          if (sbUrl && sbKey) {
            const headers = { apikey: sbKey, Authorization: `Bearer ${sbKey}` };
            const [r1, r2, r3, r4] = await Promise.all([
              fetch(`${sbUrl}/rest/v1/projects?code=neq.P005`, { method: 'DELETE', headers }),
              fetch(`${sbUrl}/rest/v1/journal_entries?project=neq.${encodeURIComponent('Project 5 - Duplex')}`, { method: 'DELETE', headers }),
              fetch(`${sbUrl}/rest/v1/journal_entries?project=is.null`, { method: 'DELETE', headers }),
              fetch(`${sbUrl}/rest/v1/journal_entries?reference=eq.WA-122062`, { method: 'DELETE', headers }),
            ]);
            ok = r1.ok && r2.ok && r3.ok && r4.ok;
          }
          replyPayload = replyButtons(
            fromNumber,
            ok
              ? 'Cleanup complete! Kept only Project 5 - Duplex (P005) and removed WA-122062.'
              : 'Cleanup failed or Supabase service key is not configured.',
            [{ id: 'menu_payment', title: 'Payments' }],
          );
        }
      }
      // Admin-only single-entry delete by exact reference (e.g. "delete WA-122062")
      else if (/^delete\s+([A-Za-z0-9_-]{3,40})$/i.test(textBody.trim())) {
        const refMatch = textBody.trim().match(/^delete\s+([A-Za-z0-9_-]{3,40})$/i);
        const refToDelete = refMatch ? refMatch[1].trim() : '';
        if (!isStrictAdminRole(registeredUser.role)) {
          replyPayload = replyButtons(fromNumber, 'Only an Admin can delete ledger entries.', [
            { id: 'open_menu', title: 'Main Menu' },
          ]);
        } else {
          const sbUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/$/, '');
          const sbKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
          let deleted = false;
          if (sbUrl && sbKey && refToDelete) {
            const existing = await querySupabase(
              `journal_entries?select=id,reference,debit&reference=eq.${encodeURIComponent(refToDelete)}&limit=1`,
            );
            if (existing && existing.length > 0) {
              const delRes = await fetch(
                `${sbUrl}/rest/v1/journal_entries?reference=eq.${encodeURIComponent(refToDelete)}`,
                {
                  method: 'DELETE',
                  headers: {
                    apikey: sbKey,
                    Authorization: `Bearer ${sbKey}`,
                  },
                },
              );
              deleted = delRes.ok;
            }
          }
          replyPayload = replyButtons(
            fromNumber,
            deleted
              ? `Deleted ledger entry *${refToDelete}* from Supabase.`
              : `No ledger entry found with reference *${refToDelete}*.`,
            [{ id: 'menu_payment', title: 'Payments' }],
          );
        }
      }
      // Fast-path payment logging for short, single-line commands only (multi-line / ambiguous messages fall through to routeIntentWithLLM)
      else if (
        !textBody.includes('\n') &&
        textBody.trim().length <= 80 &&
        !textBody.trim().endsWith('?') &&
        !/\b(check|show|records?|adjust|what|which|when|who|how\s+much|entha|total|summary|list|verify|history|ledger|due|dues|baki|unpaid|pending|status|report)\b/i.test(textBody) &&
        /\b(paid|pay|payment|cleared|settled|released|spent|given|expense|chesam|chesanu|chesamu|icham|ichanu|ichamu|kattam|kattanu|kharchu|karchu|advance)\b/i.test(textBody) &&
        /\d/.test(textBody) &&
        extractPaymentAmount(textBody) > 0
      ) {
        const amount = extractPaymentAmount(textBody);
        const ref = `WA-${Date.now().toString().slice(-6)}`;
        const category = categorizePayment(textBody);
        const entryDate = new Date().toISOString().slice(0, 10);
        const projectName = registeredUser.site || 'General Site';
        const ok = await postSupabase('journal_entries', {
          entry_date: entryDate,
          reference: ref,
          account: category,
          description: textBody.trim().slice(0, 160),
          debit: amount,
          credit: 0,
          project: projectName,
        });
        let receiptNote = `\n• Tip: Reply "send receipt ${ref} to <10-digit phone>"`;
        if (ok) {
          const receiverPhone10 = extractIndianPhone10(textBody);
          if (receiverPhone10) {
            const receiptText = formatWhatsAppPaymentReceipt({
              reference: ref,
              date: entryDate,
              amount,
              project: projectName,
              category,
              receiver: textBody.trim().slice(0, 120),
            });
            try {
              const sendRes = await fetch(`https://graph.facebook.com/v21.0/${PHONE_NUMBER_ID}/messages`, {
                method: 'POST',
                headers: {
                  Authorization: `Bearer ${ACCESS_TOKEN}`,
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                  messaging_product: 'whatsapp',
                  recipient_type: 'individual',
                  to: `91${receiverPhone10}`,
                  type: 'text',
                  text: { preview_url: false, body: receiptText },
                }),
              });
              receiptNote = sendRes.ok
                ? `\n• Receipt sent to +91 ${receiverPhone10}`
                : `\n• Receipt dispatch failed (Meta status ${sendRes.status})`;
            } catch {
              receiptNote = `\n• Receipt dispatch failed for +91 ${receiverPhone10}`;
            }
          }
        }
        replyPayload = replyButtons(
          fromNumber,
          ok
            ? `Payment Logged: ${formatInr(amount)}\n• Category: ${category}\n• Note: ${textBody.trim()}\n• Ref: ${ref}\n• Saved to Supabase ledger.${receiptNote}`
            : `Could not save payment of ${formatInr(amount)}. Please try again.`,
          [
            { id: 'menu_payment', title: 'Payments' },
            { id: 'menu_status', title: 'Site Status' },
            { id: 'open_menu', title: 'Main Menu' },
          ]
        );
      } else if (
        /\d/.test(textBody) &&
        !textBody.trim().endsWith('?') &&
        !/\b(how\s+many|entha\s+mandi|check|show|list|who|what|records?|history|report|paid|payment|expense|due|dues|baki|unpaid)\b/i.test(textBody) &&
        (lower.includes('came') ||
          lower.includes('present') ||
          lower.includes('vacharu') ||
          lower.includes('ochcharu') ||
          lower.includes('వచ్చారు') ||
          lower.includes('లోచ్చారు') ||
          lower.includes('mason') ||
          lower.includes('coolie') ||
          lower.includes('కూలీ') ||
          lower.includes('మేస్త్రి') ||
          lower.includes('మేస్తురు'))
      ) {
        const siteName = registeredUser.site || 'General Site';
        const today = new Date().toISOString().slice(0, 10);
        const ok = await postSupabase('journal_entries', {
          entry_date: today,
          reference: `WA-ATT-${Date.now().toString().slice(-6)}`,
          account: 'Attendance Log',
          description: `${siteName}: ${textBody.slice(0, 180)}`,
          debit: 0,
          credit: 0,
          project: siteName,
        });
        replyPayload = replyButtons(
          fromNumber,
          ok
            ? `Attendance Logged (${siteName} · ${today}):\n• ${textBody.slice(0, 180)}`
            : 'Could not save attendance. Please try again.',
          [
            { id: 'menu_attendance', title: 'Crew Roll' },
            { id: 'menu_status', title: 'Site Status' },
            { id: 'open_menu', title: 'Main Menu' },
          ]
        );
      }
      // Direct button / list reply routing
      else if (interactiveId === 'menu_attendance' || lower.includes('attendance') || lower.includes('crew')) {
        replyPayload = replyActionButtons(
          fromNumber,
          'Crew Roll Call: reply with one voice note (e.g. "All came except Raju half") or tap below:',
          [
            { id: 'confirm_same_yesterday', title: 'Same as Yesterday' },
            { id: 'open_menu', title: 'Main Menu' },
          ]
        );
      } else if (interactiveId === 'confirm_same_yesterday' || interactiveId === 'confirm_voice_roll') {
        const siteName =
          registeredUser.site && registeredUser.site !== 'Unassigned'
            ? registeredUser.site
            : 'Project 5 - Duplex';
        const today = new Date().toISOString().slice(0, 10);
        const note =
          interactiveId === 'confirm_same_yesterday'
            ? 'Same as yesterday (confirmed via WhatsApp)'
            : 'Voice attendance note (confirmed via WhatsApp)';
        const ok = await postSupabase('journal_entries', {
          entry_date: today,
          reference: `WA-ATT-${Date.now().toString().slice(-6)}`,
          account: 'Attendance Log',
          description: `${siteName}: ${note}`,
          debit: 0,
          credit: 0,
          project: siteName,
        });
        replyPayload = replyButtons(
          fromNumber,
          ok
            ? `Attendance Logged (${siteName} · ${today}):\n• ${note}`
            : 'Could not save attendance. Please try again.',
          [
            { id: 'menu_stock', title: 'Log Material' },
            { id: 'menu_safety', title: 'Report Hazard' },
            { id: 'menu_status', title: 'Site Status' },
          ]
        );
      } else if (
        interactiveId === 'menu_stock' ||
        interactiveId === 'confirm_voice_stock' ||
        lower.includes('stock') ||
        lower.includes('inventory') ||
        ((lower.includes('cement') ||
          lower.includes('steel') ||
          lower.includes('sand') ||
          lower.includes('brick') ||
          lower.includes('material')) &&
          !/\b(payment|payments|paid|pay|transaction|transactions|txn|expense|expenses|spent|cost|bill|bills|ledger|balance|money|fuel|diesel|petrol|watchman|security|po)\b/i.test(lower))
      ) {
        const stockText = await buildStockReply();
        replyPayload = replyButtons(
          fromNumber,
          stockText,
          [
            { id: 'menu_payment', title: 'Payments' },
            { id: 'menu_status', title: 'Site Status' },
            { id: 'open_menu', title: 'Main Menu' },
          ]
        );
      } else if (
        interactiveId === 'menu_payment' ||
        /\b(payment|payments|paid|pay|transaction|transactions|txn|expense|expenses|spent|cost|bill|bills|ledger|balance|money|fuel|diesel|petrol|watchman|security|po)\b/i.test(lower)
      ) {
        const filterKw = interactiveId === 'menu_payment' ? '' : extractPaymentFilter(textBody);
        const paymentText = await buildPaymentReply(filterKw);
        replyPayload = replyButtons(
          fromNumber,
          paymentText,
          [
            { id: 'menu_stock', title: 'Stock Check' },
            { id: 'menu_status', title: 'Site Status' },
            { id: 'open_menu', title: 'Main Menu' },
          ]
        );
      } else if (interactiveId === 'photo_stock') {
        const siteName =
          registeredUser.site && registeredUser.site !== 'Unassigned'
            ? registeredUser.site
            : 'Project 5 - Duplex';
        const ok = await postSupabase('journal_entries', {
          entry_date: new Date().toISOString().slice(0, 10),
          reference: `WA-DLV-${Date.now().toString().slice(-6)}`,
          account: 'Materials',
          description: 'Delivery / Bill photo tagged via WhatsApp',
          debit: 0,
          credit: 0,
          project: siteName,
        });
        replyPayload = replyButtons(
          fromNumber,
          ok
            ? `Delivery / Bill photo logged (${siteName}).\nSend stock details anytime (e.g. "add 50 cement").`
            : 'Could not save Delivery / Bill photo tag. Please try again.',
          [
            { id: 'menu_stock', title: 'Stock Check' },
            { id: 'menu_payment', title: 'Payments' },
            { id: 'open_menu', title: 'Main Menu' },
          ]
        );
      } else if (interactiveId === 'photo_progress') {
        const siteName =
          registeredUser.site && registeredUser.site !== 'Unassigned'
            ? registeredUser.site
            : 'Project 5 - Duplex';
        const ok = await postSupabase('journal_entries', {
          entry_date: new Date().toISOString().slice(0, 10),
          reference: `WA-PRG-${Date.now().toString().slice(-6)}`,
          account: 'Site Progress',
          description: 'Site progress photo tagged via WhatsApp',
          debit: 0,
          credit: 0,
          project: siteName,
        });
        replyPayload = replyButtons(
          fromNumber,
          ok
            ? `Site Progress photo saved to journal (${siteName}).\nNeed anything else?`
            : 'Could not save Site Progress photo tag. Please try again.',
          [
            { id: 'menu_status', title: 'Site Status' },
            { id: 'menu_attendance', title: 'Crew Roll' },
            { id: 'open_menu', title: 'Main Menu' },
          ]
        );
      } else if (interactiveId === 'menu_safety') {
        replyPayload = {
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: fromNumber,
          type: 'text',
          text: {
            preview_url: false,
            body: 'Describe the safety hazard or send a quick photo if safe to do so (e.g. "hazard: loose scaffold on floor 3").',
          },
        };
      } else if (interactiveId === 'photo_safety' || interactiveId === 'confirm_voice_safety' || lower.includes('danger') || lower.includes('hazard')) {
        const siteName =
          registeredUser.site && registeredUser.site !== 'Unassigned'
            ? registeredUser.site
            : 'Project 5 - Duplex';
        const detail =
          interactiveId === 'photo_safety'
            ? 'Safety hazard photo tagged via WhatsApp'
            : interactiveId === 'confirm_voice_safety'
              ? 'Safety hazard voice note flagged via WhatsApp'
              : textBody.trim().slice(0, 140) || 'Safety hazard reported via WhatsApp';
        const ok = await postSupabase('site_tasks', {
          site: siteName,
          title: `[SAFETY] ${detail}`.slice(0, 160),
          status: 'open',
          created_by: registeredUser.name || 'WhatsApp',
        });

        const senderLast10 = normalizeLast10(fromNumber);
        const accounts = await querySupabase('user_accounts?select=phone,role,status&status=eq.approved');
        const alertPhones = new Set<string>();
        for (const acc of accounts || []) {
          if (!isOwnerOrAdminRole(acc?.role)) continue;
          const p = String(acc?.phone || '').replace(/\D/g, '');
          if (p.length >= 10 && normalizeLast10(p) !== senderLast10) {
            alertPhones.add(p.length === 10 ? `91${p}` : p);
          }
        }
        const envAdmins = (process.env.ADMIN_PHONE_NUMBERS || process.env.NOTIFY_PHONE_NUMBER || '')
          .split(',')
          .map((s) => s.replace(/\D/g, ''))
          .filter((p) => p.length >= 10 && normalizeLast10(p) !== senderLast10);
        for (const p of envAdmins) alertPhones.add(p.length === 10 ? `91${p}` : p);

        const alertTargets = [...alertPhones];
        if (alertTargets.length > 0) {
          const alertMsg = `⚠️ *Safety Alert (${siteName})*\nFrom: ${registeredUser.name || fromNumber}\n• ${detail}`;
          await Promise.allSettled(
            alertTargets.map((to) =>
              fetch(`https://graph.facebook.com/v21.0/${PHONE_NUMBER_ID}/messages`, {
                method: 'POST',
                headers: {
                  Authorization: `Bearer ${ACCESS_TOKEN}`,
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                  messaging_product: 'whatsapp',
                  recipient_type: 'individual',
                  to,
                  type: 'text',
                  text: { preview_url: false, body: alertMsg },
                }),
              }),
            ),
          );
        }

        replyPayload = {
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: fromNumber,
          type: 'text',
          text: {
            preview_url: false,
            body: ok
              ? `Safety alert logged for ${siteName} and routed to Owner/Admin${alertTargets.length > 0 ? ` (${alertTargets.length} notified)` : ''}. Send a quick photo if safe to do so.`
              : 'Safety alert could not be saved. Please call your Site Owner immediately if urgent.',
          },
        };
      } else if (lower.includes('project') || lower.includes('site')) {
        const projectsText = await buildProjectsReply();
        replyPayload = replyButtons(fromNumber, projectsText, [
          { id: 'menu_stock', title: 'Stock Check' },
          { id: 'menu_payment', title: 'Payments' },
          { id: 'open_menu', title: 'Main Menu' },
        ]);
      } else if (
        lower.includes('worker') ||
        lower.includes('working') ||
        lower.includes('how many') ||
        lower.includes('headcount') ||
        lower.includes('entha mandi') ||
        lower.includes('pani') ||
        lower.includes('vacharu') ||
        lower.includes('ochcharu') ||
        lower.includes('labor') ||
        lower.includes('labour') ||
        lower.includes('present') ||
        lower.includes('absent')
      ) {
        const workersText = await buildWorkersReply();
        replyPayload = replyButtons(fromNumber, workersText, [
          { id: 'menu_attendance', title: 'Crew Roll' },
          { id: 'menu_status', title: 'Site Status' },
          { id: 'open_menu', title: 'Main Menu' },
        ]);
      } else if (lower.includes('team') || lower.includes('user') || lower.includes('member') || lower.includes('staff')) {
        const teamText = await buildTeamReply();
        replyPayload = replyButtons(fromNumber, teamText, [
          { id: 'menu_pending', title: 'Pending Users' },
          { id: 'menu_status', title: 'Site Status' },
          { id: 'open_menu', title: 'Main Menu' },
        ]);
      } else if (lower.includes('lead') || lower.includes('crm') || lower.includes('inquiry') || lower.includes('client')) {
        const leadsText = await buildLeadsReply();
        replyPayload = replyButtons(fromNumber, leadsText, [
          { id: 'menu_status', title: 'Site Status' },
          { id: 'open_menu', title: 'Main Menu' },
        ]);
      } else if (interactiveId === 'menu_status' || lower.includes('status') || lower.includes('summary') || lower.includes('brief')) {
        const statusText = await buildStatusReply();
        replyPayload = replyButtons(
          fromNumber,
          statusText,
          [
            { id: 'menu_payment', title: 'Payments' },
            { id: 'menu_stock', title: 'Stock Check' },
            { id: 'open_menu', title: 'Full Menu' },
          ]
        );
      } else if (interactiveId === 'menu_gate') {
        replyPayload = {
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: fromNumber,
          type: 'text',
          text: {
            preview_url: false,
            body: 'Zero-login Field Studio (Telugu default):\nhttps://www.vtbuildos.in/?mode=user&role=Supervisor&lang=te',
          },
        };
      } else if (
        interactiveId === 'open_menu' ||
        lower === 'hi' ||
        lower === 'hello' ||
        lower === 'menu' ||
        lower === 'help'
      ) {
        // Send website logo right above the startup menu
        await fetch(`https://graph.facebook.com/v21.0/${PHONE_NUMBER_ID}/messages`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${ACCESS_TOKEN}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            recipient_type: 'individual',
            to: fromNumber,
            type: 'image',
            image: {
              link: 'https://www.vtbuildos.in/vt-buildos-share.png',
            },
          }),
        });
        replyPayload = replyListMenu(fromNumber, registeredUser?.name);
      } else {
        const routed = textBody ? await routeIntentWithLLM(textBody, registeredUser) : null;
        const siteName =
          registeredUser.site && registeredUser.site !== 'Unassigned'
            ? registeredUser.site
            : 'Project 5 - Duplex';
        const today = new Date().toISOString().slice(0, 10);

        if (routed?.intent === 'log_payment' && Number(routed.amount) > 0) {
          const amt = Number(routed.amount);
          const ref = `WA-${Date.now().toString().slice(-6)}`;
          const cat = routed.category || categorizePayment(routed.description || textBody);
          const desc = (routed.description || textBody).slice(0, 220);
          if (amt >= 25000 && voiceTranscript) {
            replyPayload = replyButtons(
              fromNumber,
              `Please confirm large payment from voice note:\n• Amount: ${formatInr(amt)}\n• Category: ${cat}\n• Note: ${desc}\n\nReply with text to save: "paid ${amt} ${cat.toLowerCase()} ${desc.slice(0, 40)}"`,
              [
                { id: 'menu_payment', title: 'Payments' },
                { id: 'open_menu', title: 'Cancel' },
              ]
            );
          } else {
            const ok = await postSupabase('journal_entries', {
              entry_date: today,
              reference: ref,
              account: cat,
              description: desc,
              debit: amt,
              credit: 0,
              project: siteName,
            });
            replyPayload = replyButtons(
              fromNumber,
              ok ? `Payment Logged (${ref})\n• Amount: ${formatInr(amt)}\n• Category: ${cat}\n• Note: ${desc}` : 'Could not save payment.',
              [
                { id: 'menu_payment', title: 'Payments' },
                { id: 'menu_status', title: 'Site Status' },
                { id: 'open_menu', title: 'Main Menu' },
              ]
            );
          }
        } else if (routed?.intent === 'query_payments') {
          const paymentText = await buildPaymentReply(routed.filter || '');
          replyPayload = replyButtons(fromNumber, paymentText, [
            { id: 'menu_status', title: 'Site Status' },
            { id: 'open_menu', title: 'Main Menu' },
          ]);
        } else if (routed?.intent === 'query_tasks') {
          const tasksText = await buildTasksReply();
          replyPayload = replyButtons(fromNumber, tasksText, [
            { id: 'menu_status', title: 'Site Status' },
            { id: 'open_menu', title: 'Main Menu' },
          ]);
        } else if (routed?.intent === 'create_task' || routed?.intent === 'log_snag') {
          const prefix = routed.intent === 'log_snag' ? '[SNAG] ' : '';
          const title = (routed.title || routed.description || textBody).slice(0, 150);
          const ok = await postSupabase('site_tasks', {
            site: siteName,
            title: prefix + title,
            status: 'open',
            created_by: registeredUser.name || 'WhatsApp',
          });
          replyPayload = replyButtons(
            fromNumber,
            ok ? `${routed.intent === 'log_snag' ? 'Snag' : 'Task'} Saved (${siteName}):\n• ${title}` : 'Could not save.',
            [
              { id: 'menu_task', title: 'Open Tasks' },
              { id: 'open_menu', title: 'Main Menu' },
            ]
          );
        } else if (routed?.intent === 'log_attendance') {
          const desc = (routed.description || textBody).slice(0, 180);
          const ok = await postSupabase('journal_entries', {
            entry_date: today,
            reference: `WA-ATT-${Date.now().toString().slice(-6)}`,
            account: 'Attendance Log',
            description: `${siteName}: ${desc}`,
            debit: 0,
            credit: 0,
            project: siteName,
          });
          replyPayload = replyButtons(
            fromNumber,
            ok ? `Attendance Logged (${siteName} · ${today}):\n• ${desc}` : 'Could not save attendance.',
            [
              { id: 'menu_attendance', title: 'Crew Roll' },
              { id: 'open_menu', title: 'Main Menu' },
            ]
          );
        } else if (routed?.intent === 'create_po' && Number(routed.amount) > 0) {
          const poNumber = `PO-${Date.now().toString().slice(-5)}`;
          const ok = await postSupabase('purchase_orders', {
            po_number: poNumber,
            supplier: routed.supplier || 'General Supplier',
            item: routed.item || routed.description || routed.supplier || 'Site Material',
            amount: Number(routed.amount),
            status: 'Pending',
          });
          replyPayload = replyButtons(
            fromNumber,
            ok
              ? `PO Created: *${poNumber}*\n• Supplier: ${routed.supplier || 'General Supplier'}\n• Amount: ${formatInr(Number(routed.amount))}`
              : 'Could not create PO.',
            [
              { id: 'menu_payment', title: 'Payments' },
              { id: 'open_menu', title: 'Main Menu' },
            ]
          );
        } else {
          const aiAnswer = textBody ? await askBuildOSAgent(textBody, registeredUser) : null;
          if (aiAnswer) {
            replyPayload = replyButtons(fromNumber, aiAnswer, [
              { id: 'menu_stock', title: 'Stock Check' },
              { id: 'menu_payment', title: 'Payments' },
              { id: 'open_menu', title: 'Main Menu' },
            ]);
          } else if (voiceTranscript) {
            replyPayload = replyButtons(
              fromNumber,
              `Heard: "${voiceTranscript.slice(0, 180)}"\n\nI didn't match an exact action. You can try saying:\n• "paid to mason 5000"\n• "em pending undi" (tasks)\n• "add 50 cement" / "stock"\n• "8 laborers 6 masons came"\n• "po: 50 cement 18000"\n• "snag: crack near pillar"\n• "progress 65%"`,
              [
                { id: 'menu_status', title: 'Site Status' },
                { id: 'menu_task', title: 'Open Tasks' },
                { id: 'open_menu', title: 'Full Menu' },
              ]
            );
          } else {
            replyPayload = replyListMenu(fromNumber, registeredUser?.name);
          }
        }
      }

      const replyRes = await fetch(`https://graph.facebook.com/v21.0/${PHONE_NUMBER_ID}/messages`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${ACCESS_TOKEN}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(replyPayload),
      });
      if (!replyRes.ok) {
        console.error('WhatsApp reply failed with status:', replyRes.status);
        return res.status(502).json({ status: 'reply_failed', upstreamStatus: replyRes.status });
      }

      return res.status(200).json({ status: 'ok' });
    } catch (err: any) {
      console.error('Error handling WhatsApp webhook:', err?.message || err);
      return res.status(500).json({ error: 'Internal webhook processing error' });
    }
  }

  return res.status(405).json({ error: 'Method Not Allowed' });
}
