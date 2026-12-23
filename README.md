# VT BuildOS

A private, voice-first construction operations and ERP platform for **VT Developers**. Built with React, Vite, TypeScript, Tailwind CSS, and Supabase.

- **Production**: https://vt-buildos.vercel.app
- **Dev Preview**: https://vt-buildos-dev.vercel.app

## Features

- **Private Access & Approval Flow**: Users sign in or request access by role (`Supervisor`, `Storekeeper`, `Customer`, `Supplier`, `Site Engineer`, `Owner`). New requests stay `pending` until approved by an Admin in **Access Matrix → Pending Access Requests**.
- **Admin Site Assignment**: New signups are saved unassigned. Admins assign the project/site during approval and can pause, restore, or delete team members.
- **Role Workspaces**: Tailored views for Owner/Admin (**VT Command** + **Full ERP** with 16 modules), Site Supervisor, Storekeeper, Homeowner, and Supplier.
- **Direct WhatsApp Integration**: Clicking **WhatsApp** in the app opens WhatsApp directly (`wa.me/15551802984`). The serverless webhook (`api/whatsapp.ts`) supports live replies from Supabase for **stock**, **payments**, and **site status**.
- **Multilingual & Themes**: English, Telugu (`తెలుగు`), and Hindi (`हिन्दी`) with dark and light themes.

## Local Development

```bash
npm install
npm run dev
```

Create a `.env.local` file in the project root (gitignored):

```env
VITE_SUPABASE_URL=https://<your-project>.supabase.co
VITE_SUPABASE_ANON_KEY=<your-anon-key>
```

Build for production:

```bash
npm run build
```

Source maps are disabled in production (`build.sourcemap: false` in `vite.config.ts`).

## Environment Variables (Vercel)

Set these in **Vercel → Project Settings → Environment Variables**:

| Variable | Scope | Purpose |
| :--- | :--- | :--- |
| `VITE_SUPABASE_URL` | Preview & Production | Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | Preview & Production | Supabase public anon key |
| `WHATSAPP_VERIFY_TOKEN` | Server only | Meta webhook verification token |
| `WHATSAPP_APP_SECRET` | Server only | Meta HMAC signature verification |
| `WHATSAPP_ACCESS_TOKEN` | Server only | Meta WhatsApp Cloud API token |
| `WHATSAPP_PHONE_NUMBER_ID` | Server only | Meta WhatsApp Business phone ID |
| `WHATSAPP_ADMIN_TEST_KEY` | Server only | Key for outbound test sends |

## Deployment

Both `dev` and `prod` branches are kept in sync.

```bash
# Push to dev and prod
git push origin dev
git push origin dev:prod

# Deploy Production on Vercel
npx vercel deploy --prod --yes
```

## Operational Guide

See [RUNBOOK.md](./RUNBOOK.md) for user onboarding, admin approvals, WhatsApp setup, database maintenance, and troubleshooting.
