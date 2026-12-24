# VT BuildOS Runbook

Step-by-step operational guide for admins, site teams, and developers running **VT BuildOS** (`https://vt-buildos.vercel.app`).

---

## 1. User Onboarding & Approval Flow

1. **New user opens** `https://vt-buildos.vercel.app`.
2. Clicks **Sign In** → switches to **Request Access**.
3. Selects **Role**, enters **Full Name**, **Email**, optional **Phone**, and **Password** (minimum 4 characters), then clicks **Submit for Admin Approval**.
   - No project/site is shown or auto-assigned during signup.
   - The request is stored in Supabase `public.user_accounts` with `status = 'pending'` and `site = ''`.
4. **Admin reviews the request**:
   - Signs in and opens **VT Command → Access Matrix → Pending Access Requests**.
   - Clicks **Refresh** if needed.
   - Enters the project/site name in **Assign site / project**.
   - Clicks **Approve** (or **Reject**).
5. On **Approve**:
   - `public.user_accounts` is updated to `status = 'approved'` with the assigned `site`.
   - The user is added to the active team directory.
   - The user can now sign in with their email/phone and password.

## 2. Managing Team Members

Inside **Access Matrix**:
- **Change Language**: Use the inline `AtelierSelect` dropdown (`EN` / `తెలుగు` / `हिन्दी`).
- **Easy Mode**: Toggle `Easy: ON` / `Easy: OFF` for field-friendly simplified controls.
- **Pause / Restore**: Temporarily suspend or re-enable a member.
- **Delete**: Click the trash icon next to **Pause / Restore** to remove a member from the directory (logged in the audit log).
- **Sign Out**: Use the **Sign Out** button in the top bar (clears session and returns to login).

## 3. Supabase Database Setup

Active Supabase project: `vt-buildos` (`knfvxhmufnknrlahbpcz`, `ap-south-1`).

Core tables:
- `organizations`, `projects`, `workers`, `daily_attendance`, `materials`, `stock_movements`, `purchase_orders`, `journal_entries`, `crm_leads`
- `user_accounts` (stores individual logins, roles, hashed passwords, approval status, and assigned site)

Before launch:
- Replace any default/test passwords in `public.user_accounts`.
- Remove test accounts.
- Tighten Row-Level Security (RLS) policies before storing sensitive production financial/client data.

## 4. Live WhatsApp Integration (Meta Cloud API)

The in-app **WhatsApp** buttons open WhatsApp directly via `https://wa.me/917550372193` with the user's role and site prefilled.

### Setup Steps
1. Add all 5 server-side env vars in Vercel:
   - `WHATSAPP_VERIFY_TOKEN`
   - `WHATSAPP_APP_SECRET`
   - `WHATSAPP_ACCESS_TOKEN`
   - `WHATSAPP_PHONE_NUMBER_ID`
   - `WHATSAPP_ADMIN_TEST_KEY`
2. In **Meta Developer Dashboard → WhatsApp → Configuration**:
   - **Callback URL**: `https://vt-buildos.vercel.app/api/whatsapp`
   - **Verify Token**: exact same string as `WHATSAPP_VERIFY_TOKEN`
   - Click **Verify and Save**, then subscribe to **`messages`**.
3. Redeploy Production (`npx vercel deploy --prod --yes`).

### Supported WhatsApp Commands
When a message hits `api/whatsapp.ts`, it queries Supabase live and replies with quick-tap buttons:
- **Stock**: `stock`, `cement`, `steel`, `sand`, `brick`, `inventory`, `material`
- **Payments**: `payment`, `pay`, `money`, `ledger`, `balance`, `po`
- **Site Status**: `status`, `summary`, `brief`

## 5. Deployment Checklist

1. Run local build check:
   ```bash
   npm run build
   ```
2. Push to both branches:
   ```bash
   git push origin dev
   git push origin dev:prod
   ```
3. Deploy Production:
   ```bash
   npx vercel deploy --prod --yes
   ```
4. Verify live on `https://vt-buildos.vercel.app`:
   - Sign in works without `"Database is not connected yet."`
   - Pending access requests appear in **Access Matrix**
   - Dropdowns align cleanly with their triggers
   - **Sign Out** returns to the login screen

## 6. Troubleshooting

| Issue | Cause | Fix |
| :--- | :--- | :--- |
| `Database is not connected yet.` | `VITE_SUPABASE_URL` or `VITE_SUPABASE_ANON_KEY` missing on Vercel | Add both in Vercel env vars for the target environment and redeploy |
| `Invalid login credentials` | Account missing from Supabase Auth and `user_accounts` | Create/approve the user in `public.user_accounts` or check password |
| Pending request not visible in Admin | Request wrote to wrong table | Ensure `authService.ts` uses `public.user_accounts` |
| WhatsApp replies fail | Missing Meta env vars or webhook not subscribed | Verify all 5 `WHATSAPP_*` vars in Vercel and subscribe to `messages` in Meta |
| Old UI still showing | Browser/service-worker cache | Hard-refresh (`Ctrl+Shift+R`) or click **Reload** on the update banner |
