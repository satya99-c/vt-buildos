# VT BuildOS — Security, Payment Validity & Production Checklist

## 1. The 4-Lock Payment Proof Chain
No payout or incoming payment is trusted from a screenshot or typed number alone.

| Lock | Control | Where Enforced |
| :--- | :--- | :--- |
| **1. 3-Way Match** | Requires **PO / Work Order** + **GPS/Timestamp-stamped delivery or group proof photo** + **Quantity variance ≤ 2%** | `src/lib/paymentGuard.ts` + `src/lib/proofStamper.ts` |
| **2. Maker ≠ Checker** | Requester (`Supervisor`/`Storekeeper`) can **never** approve their own payout | `CHECK (approved_by IS NULL OR approved_by <> requested_by)` in `supabase_payments_and_whatsapp.sql` + RLS |
| **3. Unique Bank/UPI Proof** | Incoming client payments verified by **signed gateway webhook** (Razorpay/Cashfree HMAC); outgoing payouts verified via penny-drop + unique **`utr_number`** | `UNIQUE(utr_number)` & `UNIQUE(idempotency_key)` in `supabase_payments_and_whatsapp.sql` |
| **4. Append-Only Audit Trail** | Every approval, return, hazard, and stock event is permanently written; `UPDATE`/`DELETE` blocked at Postgres trigger level | `trg_audit_events_immutable` in `supabase_rls_hardening.sql` |

---

## 2. Threat Model & Mitigations

| Risk | Attack / Failure Mode | Mitigation |
| :--- | :--- | :--- |
| **Fake / backdated site photos** | Supervisor reuses old WhatsApp image | `proofStamper.ts` burns site name, live date/time & GPS pin onto the canvas image |
| **Ghost worker attendance** | Inflated headcount on paper muster | Pair morning roll call with 1 stamped group selfie + Owner evening brief |
| **Double payment / flaky 4G retry** | User taps Approve twice or 4G retries POST | Client UUID `idempotency_key` (`UNIQUE` in DB) + `offlineQueue.ts` `BroadcastChannel` lock |
| **Spoofed WhatsApp webhooks** | Attacker posts fake `"approved"` JSON to `/api/whatsapp` | `X-Hub-Signature-256` HMAC-SHA256 verified via `crypto.timingSafeEqual` |
| **Cross-tenant data leak** | User from Company A queries Company B rows | `private.get_user_orgs(auth.uid())` + explicit `WITH CHECK` RLS policies |
| **Frontend crash on budget phone** | Uncaught JS error leaves blank white screen | `ErrorBoundary.tsx` catches errors with calm recovery + local data preserved |
| **Clickjacking / MIME sniffing** | App embedded in malicious iframe | `vercel.json` sends `X-Frame-Options: DENY`, `nosniff`, `HSTS`, scoped `Permissions-Policy` |

---

## 3. Urgent Credential Rotation Checklist (Meta Token Incident)
Earlier commits in git history contained a hardcoded Meta Graph API token in `api/whatsapp.ts` (removed on `dev` in PR `#23`). Complete these steps **before** live pilot:

- [ ] **Revoke** the old token inside **Meta App Dashboard → WhatsApp → API Setup / System Users**.
- [ ] Generate a new **System User permanent token** with only `whatsapp_business_messaging` permission.
- [ ] Rotate `WHATSAPP_VERIFY_TOKEN` to a new random 32+ char string.
- [ ] Add all server-only secrets in **Vercel → Project Settings → Environment Variables**:
  - `WHATSAPP_ACCESS_TOKEN`
  - `WHATSAPP_PHONE_NUMBER_ID`
  - `WHATSAPP_VERIFY_TOKEN`
  - `WHATSAPP_APP_SECRET`
  - `WHATSAPP_ADMIN_TEST_KEY`
  - `ALLOWED_ORIGINS` (e.g., `https://vt-buildos.vercel.app`)
- [ ] Set client-safe keys only with `VITE_` prefix:
  - `VITE_SUPABASE_URL`
  - `VITE_SUPABASE_ANON_KEY`

---

## 4. Supabase Setup Order (Canonical)
Run in **Supabase SQL Editor** in this exact order:
1. `supabase_schema.sql` — core tables (`organizations`, `projects`, `workers`, `daily_attendance`, `materials`, `stock_movements`, `purchase_orders`, `journal_entries`, `crm_leads`)
2. `supabase_rls_hardening.sql` — `organization_members`, private `SECURITY DEFINER` helpers, `audit_events` immutability trigger
3. `supabase_payments_and_whatsapp.sql` — `whatsapp_messages` (`UNIQUE wamid`) and `verified_payments` (`UNIQUE utr_number`, `chk_maker_not_checker`)

*(Note: `schema.sql` is an older draft kept for reference only — do not mix it with `supabase_schema.sql`.)*
