<div align="center">

<h1>VT BuildOS</h1>

<p><strong>Architectural Construction Operations &amp; Field Intelligence Platform</strong></p>
<p>Zero-jargon voice-first experience for site crews. One-tap clarity for homeowners. Full financial &amp; ERP command for owners.</p>

<p>
  <img alt="React 19" src="https://img.shields.io/badge/React-19-121210?style=flat-square" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5-121210?style=flat-square" />
  <img alt="Vite 8" src="https://img.shields.io/badge/Vite-8-121210?style=flat-square" />
  <img alt="Tailwind CSS v4" src="https://img.shields.io/badge/Tailwind-v4-121210?style=flat-square" />
  <img alt="Supabase RLS" src="https://img.shields.io/badge/Supabase-RLS-8f6b30?style=flat-square" />
  <img alt="WhatsApp Cloud API" src="https://img.shields.io/badge/WhatsApp-Cloud_API-2f7a5b?style=flat-square" />
  <img alt="Offline PWA" src="https://img.shields.io/badge/Offline-PWA-121210?style=flat-square" />
</p>

<p>
  <a href="#how-it-works">How It Works</a> &nbsp;·&nbsp;
  <a href="#workspaces">Workspaces</a> &nbsp;·&nbsp;
  <a href="#key-features">Key Features</a> &nbsp;·&nbsp;
  <a href="#full-16-module-erp">16-Module ERP</a> &nbsp;·&nbsp;
  <a href="#security--reliability">Security</a> &nbsp;·&nbsp;
  <a href="#quick-start">Quick Start</a> &nbsp;·&nbsp;
  <a href="#documentation">Docs</a>
</p>

</div>

---

## One Platform. Zero Friction.

Most construction ERPs fail on real job sites because they force busy workers, storekeepers, and homeowners through dense forms. **VT BuildOS** separates the experience cleanly by role — **without splitting the data**:

- **Speak once, update everything:** Built-in EN / తెలుగు / हिन्दी voice roll parser (*"All came except Raju half day"*, *"10 cement bags came"*, *"Wire danger 2nd floor"*).
- **WhatsApp as the front door:** Crews send voice notes, proof photos, location pins, or tap quick-reply buttons — and storekeepers can draft **1-tap supplier PO messages** straight from low-stock alerts.
- **Proof by default:** Every camera capture is compressed and burned with **Site Name + Timestamp + GPS Coordinates** before reaching Approvals and the Homeowner journal.
- **Unified Atelier Design System:** Obsidian dark mode (`#050505 / #f5f2eb`) and Architectural Daylight light mode (`#f4f1ec / #121210`) with brass accents, Fraunces editorial serif headings, tabular monospace numerals, frosted glass surfaces over an ambient architectural canvas, and a full mobile slide-over drawer at `390px`.

---

## Product Preview

<table>
  <tr>
    <td width="50%" align="center">
      <img src="./docs/screenshots/field-studio.png" alt="Field Studio Voice Aperture" />
      <br /><sub><strong>Field Studio</strong> — Voice Aperture, EN / తెలుగు / हिन्दी &amp; tactile pillars</sub>
    </td>
    <td width="50%" align="center">
      <img src="./docs/screenshots/command-inbox.png" alt="Owner Command Brief and Approvals Inbox" />
      <br /><sub><strong>Owner Command Brief</strong> — Live Approvals Inbox synced from WhatsApp &amp; site</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="./docs/screenshots/money-guard.png" alt="4-Lock Payment Verification Guard" />
      <br /><sub><strong>4-Lock Payment Guard</strong> — Live duplicate-UTR block &amp; 3-way match status</sub>
    </td>
    <td width="50%" align="center">
      <img src="./docs/screenshots/site-gate-audit.png" alt="Site Gate QR Link and Audit Trail" />
      <br /><sub><strong>Site Gate Link &amp; Audit Trail</strong> — Zero-login QR access &amp; immutable log</sub>
    </td>
  </tr>
</table>

---

## How It Works

```mermaid
flowchart LR
  WA["WhatsApp Bot\n(Voice · Photo · Pin · PO Draft)"] --> HUB[("Shared Site Ledger\n(fieldOpsStore + Offline Outbox\n+ Supabase RLS)")]
  QR["Site Gate QR\n(Zero-Login Role Lock)"] --> FS["Field Studio\n(Crew · Stock · Safety · Tasks)"]
  FS --> HUB
  HUB --> CMD["Owner Command Brief\n(7 AM Brief · Approvals · Backups)"]
  HUB --> ERP["16-Module Full ERP\n(BOQ · Finance · Inventory · HSE)"]
  HUB --> HOME["Homeowner Portal\n(Live Milestones · Proof · Escrow)"]
  CMD -->|"4-Lock Payment Guard"| PAY["Verified Payouts\n(PO · Proof · Unique UTR)"]
```

---

## Workspaces

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>01 · Field Studio</h3>
      <p>Built for <strong>Supervisors, Storekeepers &amp; Suppliers</strong> operating outdoors on phones.</p>
      <ul>
        <li>Precision acoustic <strong>Voice Aperture</strong> with spoken confirmation (EN / తెలుగు / हिन्दी)</li>
        <li><strong>Same as Yesterday</strong> 1-tap attendance roll call</li>
        <li>Textured material steppers (Cement, Steel, Sand, Bricks)</li>
        <li><strong>3-Tap Safety Hazard Modal</strong> synced live to Approvals &amp; HSE</li>
        <li><strong>Delivery Check-In</strong> &amp; <strong>My Work Today</strong> checklist</li>
        <li><strong>Site Gate QR Lock</strong> hiding role-switch &amp; admin controls</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>02 · Owner Command Brief</h3>
      <p>Built for <strong>Owners, Admins &amp; Project Managers</strong> running active sites.</p>
      <ul>
        <li><strong>7:00 AM Money &amp; Risk Brief</strong> (payroll, flags, stock radar)</li>
        <li>Unified <strong>Approvals Inbox</strong> with zoomable GPS-stamped proof</li>
        <li><strong>Money &amp; Claims Board</strong> enforcing 4-lock payout checks</li>
        <li><strong>Owner / Admin Sign-In Guard</strong> (optional 4-digit PIN + Supabase Auth)</li>
        <li><strong>Offline Sync Outbox Drawer</strong> with manual <em>Retry Sync</em> &amp; queue clear</li>
        <li><strong>1-Click Full Site Backup</strong> (<code>Backup JSON</code> &amp; <code>Export CSV</code>)</li>
      </ul>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>03 · Homeowner Portal</h3>
      <p>Built for <strong>Clients</strong> who want calm, verified transparency without chasing calls.</p>
      <ul>
        <li><strong>Foundation → Handover</strong> visual milestone rail</li>
        <li>Live completion % driven directly from <code>fieldOpsStore</code> milestones</li>
        <li>Contract, Paid &amp; Proof-Locked Remaining summary</li>
        <li>Real GPS-stamped photo journal + <strong>Share Live Link</strong> button</li>
        <li>Unified data across both Atelier &amp; Classic Customer Portals</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>04 · WhatsApp Bridge</h3>
      <p>Built for <strong>everyone who prefers not to open another app</strong>.</p>
      <ul>
        <li>Meta Cloud API interactive reply buttons &amp; list menu</li>
        <li>Voice notes, proof photos &amp; live location pin routing</li>
        <li><strong>1-Tap Supplier PO Draft</strong> (<code>WA PO</code>) on low-stock inventory rows</li>
        <li>Direct <strong>WhatsApp</strong> buttons open <code>wa.me/917550372193</code> with role &amp; site prefilled</li>
        <li>Live Supabase replies via <code>api/whatsapp.ts</code> for <strong>stock</strong>, <strong>payments</strong> &amp; <strong>site status</strong></li>
        <li>Hardened webhook: fail-closed HMAC-SHA256 + <code>wamid</code> deduplication</li>
      </ul>
    </td>
  </tr>
</table>

---

## Key Features

### Parametric BOQ & Construction Cost Estimator (Kakinada / AP G.O. 119)
- **Simple by default:** Clean `Kakinada Norms | Manual Area` toggle, 3 core inputs (`Plot Width`, `Plot Length`, `Finish Quality`), plus spacious `Building Type` (`Individual House` | `Group House` | `Apartment`) and `Floors` (`G+0`..`G+3` | `Custom` with inline `− G+N +` stepper up to `G+20`) pill rails.
- **Auto-computed AP Building Rules 2017 (G.O.Ms.No.119 · Table-17) setbacks:** Computes front/rear/side setbacks (m & ft), net buildable footprint, coverage %, stilt parking (`55%` BOQ basis), and compliance warnings.
- **Progressive `More options` drawer:** Client & Project Name, Road Width, Stilt Parking toggle, independent Front/Rear/Left/Right setback overrides, per-floor custom area overrides (partial top floors / terraces), and custom unit rates for **all 12 turnkey scopes** (including Woodwork, Painting/Waterproofing, Sanitary/Kitchen, and Excavation/Shuttering).
- **Single-source-of-truth proposals:** Save, reopen, duplicate, delete, export branded **jsPDF** / Print quotations, and **promote estimates directly into `ProjectsView`**.

### Live Data, Offline Resilience & Global Search
- **Persistent `fieldOpsStore`:** Shared live state across Workforce, Inventory, Procurement, SiteOps, Finance (double-entry journal + guarded payout claims), Quality & Safety (hazards, inspections), Scheduling milestones, CRM leads, and BOQ proposals.
- **Live `Ctrl+K` / `⌘K` Command Search (`Header.tsx`):** Searches live Projects, Purchase Orders, BOQ Quotes, Workers, Materials (flagging `Low Stock`), Safety Hazards, and ERP Modules in real time.
- **Offline-First Outbox (`src/lib/offlineQueue.ts`):** Queues mutations offline with `idempotencyKey`, deduplicates multi-tab flushes via `BroadcastChannel`, auto-flushes on reconnect, and exposes a clickable **Outbox Drawer** with manual `Retry Sync` and `Clear Queue`.
- **1-Click Full Site Backup:** Instant `Backup JSON` (complete state snapshot) and `Export CSV` (Workers, Inventory, POs, BOQ Quotes, Safety, Journal) from the System Health bar.
- **Installable PWA & Update Toast:** App-shell service worker (`public/sw.js`) with a dismissible **“New version available — Reload”** banner (`SwUpdateToast.tsx`).

### Real CSV Data Import & Demo Lead Sync
- **Data Import Center:** Parses real CSV uploads for **Workers, Materials, and Projects** with header/row validation, downloadable templates, sample CSV loader, and direct persistence into `fieldOpsStore` & `ProjectsView`.
- **Demo / Site Requests → CRM:** Landing inquiries flow directly into `CRMView` pipeline.

### Authentication & Access Control (Optional, Off by Default)
- **4-Digit Owner PIN Lock (`src/lib/authService.ts`):** Salted SHA-256 hash stored locally, session-scoped unlock (`sessionStorage`), 5-attempt / 30-second lockout, and direct URL gating (`?mode=command`, `?mode=admin`).
- **Option A Public Homepage & Approval Gate (ON by default):** Unapproved visitors — even without Supabase connected — land **only** on a calm public homepage (`Sign In`, `Sign Up`, `Book a Demo`, and 3 generic overview cards). No internal site names, crew/stock numbers, role cards, Field Studio, Command Suite, or ERP modules are shown, and direct URLs (`?mode=admin`, `?mode=command`, `?mode=user`) are blocked until an admin approves the account. To opt into the open local demo launcher, explicitly set `VITE_PRIVATE_MODE=false` in `.env.local`.
- **Individual Login, Admin Approval &amp; Site Assignment (`UserLoginModal.tsx`, `AdminAccessPanel.tsx`):** Users request access with role and credentials (minimum 4-character password, saved unassigned in Supabase `public.user_accounts` with `status = 'pending'`). Pending users cannot sign in until an Admin assigns a site/project and approves them in **Access Matrix → Pending Access Requests**. Admins can also pause, restore, or delete team members, and **Sign Out** clears the session cleanly.
- **Auto-Activating Supabase Auth Adapter:** Sign In, Create Account, and Magic Link tabs inside the lazy-loaded Atelier `AuthGateModal.tsx` when Supabase credentials are configured.
- **Site Gate QR Role Lock:** Field links with `?mode=user&role=...` hide `Switch Role` and `Command Suite` navigation automatically.

### Responsive Full ERP Shell & Deep-Link Routing
- **Unified Dark & Light Atelier Themes:** Full ERP shares the exact `--vt-*` Obsidian / Architectural Daylight palette, ambient architectural canvas, frosted glass panels, and high-contrast Light-mode pills.
- **Mobile-Ready at `390×844`:** Collapsible slide-over sidebar drawer (`×`, dimmed backdrop, `Escape`, auto-close on nav tap), compact mobile header, swipeable tabs, and `document.body`-portaled modals (`z-[100]`, `Escape` close, ARIA dialogs).
- **URL-Synced Navigation:** Browser Back/Forward (`popstate`) stays perfectly synchronized across Landing, Field Studio, Command Brief, Homeowner Portal, and all ERP tabs.

---

## Full 16-Module ERP

<details>
<summary><strong>Expand all 16 ERP modules (accessible from Command Brief &amp; Sidebar)</strong></summary>

<br />

| Module | Scope |
| :--- | :--- |
| Executive Dashboard | WBS Level 1–5 divergence, cost distribution & S-Curve |
| Projects & Portfolio | Multi-site tracking, CPI / SPI indicators & BOQ promotions |
| Workforce & Wages | Persistent muster roll, trade categories & payout totals |
| Inventory & Materials | Permanent stock ledger, inline `−10 / +10`, `LOW` badges & 1-tap `WA PO` |
| Procurement & Orders | 8-stage PO workflow, inline status updates & approval routing |
| Finance & Audited Ledger | Persistent double-entry journal & cross-view 4-Lock `paymentGuard` |
| BOQ & Cost Estimator | Simplified Kakinada / AP G.O. 119 estimator, 12 scopes, jsPDF & project promo |
| Site Operations & AI Voice | Persistent daily site reports (DSRs), synced tasks & browser speech capture |
| Quality & Safety (HSE) | Synced hazards (`open → in_progress → resolved`), cube tests & inspections |
| Scheduling & Timeline | Persistent milestones driving live Homeowner progress % |
| CRM & Client Pipeline | Leads, site surveys, landing inquiries & proposal tracking |
| Customer Portal | Live milestone, proof & escrow view with Share Link |
| Mobile App Simulator | Interactive mobile field preview |
| Reference Gallery | Visual reference snapshots |
| Data Import Center | Real CSV parser & validator (Workers, Materials, Projects) |
| WhatsApp Autonomous Sync | Live API tester, simulator & webhook reference |

</details>

---

## Security & Reliability

| Layer | Implementation |
| :--- | :--- |
| **4-Lock Payment Guard** | 3-way match (PO + GPS-stamped proof + `≤ 2%` variance), Maker ≠ Checker, cross-view duplicate `utr_number` & `idempotency_key` blocking (`src/lib/paymentGuard.ts`) |
| **Owner PIN & Auth Gate** | Optional salted SHA-256 4-digit PIN (5-try lockout), Supabase Auth adapter, Site Gate QR role lock (`src/lib/authService.ts`, `AuthGateModal.tsx`) |
| **Webhook Security** | Fail-closed env-only secrets, `X-Hub-Signature-256` HMAC (`crypto.timingSafeEqual`), `wamid` deduplication, explicit CORS allowlist (`api/whatsapp.ts`) |
| **Database RBAC & RLS** | Private `SECURITY DEFINER` helpers, `SET search_path = ''`, explicit `WITH CHECK`, append-only `audit_events` trigger (`supabase_rls_hardening.sql`) |
| **Edge Security Headers** | `X-Content-Type-Options`, `X-Frame-Options: DENY`, `HSTS`, `Referrer-Policy`, scoped `Permissions-Policy` (`vercel.json`), and `build.sourcemap: false` (`vite.config.ts`) |
| **Crash & Offline Resilience** | Atelier `ErrorBoundary`, installable PWA (`sw.js` + `SwUpdateToast`), `BroadcastChannel` outbox queue (`src/lib/offlineQueue.ts`) & 1-click JSON/CSV backups |

---

## Quick Start

```bash
git clone https://github.com/satya99-c/vt-buildos.git
cd vt-buildos
npm ci
cp .env.example .env.local
npm run dev
```

Open **`http://localhost:3000`** — or jump directly to any workspace:

```text
# Field Studio (zero-login Site Gate link, Telugu)
http://localhost:3000/?mode=user&role=Supervisor&site=Skyline%20Block%20B&lang=te

# Owner Command Brief
http://localhost:3000/?mode=command

# Full ERP — BOQ & Cost Estimator
http://localhost:3000/?mode=admin&tab=boq
```

<details>
<summary><strong>Project Structure &amp; Supabase SQL Setup Order</strong></summary>

<br />

```text
vt-buildos/
├── api/whatsapp.ts                       # Hardened multi-modal Meta Cloud API webhook
├── docs/                                 # Flows, security guide, pilot runbook, CI YAML
├── public/                               # manifest.webmanifest, icon.svg, sw.js
├── src/
│   ├── App.tsx                           # Role, URL-synced ERP & QR deep-link router
│   ├── index.css                         # Unified --vt-* tokens, glass & animation system
│   ├── main.tsx                          # ErrorBoundary + SwUpdateToast + PWA lifecycle
│   ├── lib/
│   │   ├── apBuildingNorms.ts            # Kakinada / AP G.O. 119 Table-17 calculator
│   │   ├── authService.ts                # Salted SHA-256 PIN lock & Supabase Auth adapter
│   │   ├── fieldOpsStore.ts              # Shared persistent operational & financial ledger
│   │   ├── offlineQueue.ts               # Idempotent outbox, BroadcastChannel & SW events
│   │   ├── paymentGuard.ts               # 4-Lock verification & duplicate-UTR checks
│   │   ├── proofStamper.ts               # Image compression + Site/Time/GPS watermark
│   │   ├── supabase.ts                   # Optional live Supabase client & health check
│   │   └── voiceRollParser.ts            # EN / తెలుగు / हिन्दी voice command parser
│   └── components/                       # Field Studio, Command Brief, Homeowner Portal,
│                                         # AuthGateModal, SwUpdateToast, AdminOpsHealthBar,
│                                         # BOQEstimatorView, + 15 other ERP modules
├── supabase_schema.sql                   # 1. Core tables (canonical)
├── supabase_rls_hardening.sql            # 2. Multi-tenant RBAC, RLS & immutable audit log
├── supabase_payments_and_whatsapp.sql    # 3. whatsapp_messages & verified_payments
└── supabase_auth_profiles.sql            # 4. Supabase Auth profiles & RLS admin approval
```

Run those 4 SQL files **in exact order** inside **Supabase Dashboard → SQL Editor** (the obsolete duplicate `schema.sql` has been removed).

**Typecheck:** `npm run typecheck` &nbsp;·&nbsp; **Production build:** `npm run build` → `dist/` &nbsp;·&nbsp; **CI template:** move `docs/ci-workflow.yml` to `.github/workflows/ci.yml`.

</details>

---

## Latest Production Updates (`2026-12-25`)

- **Custom Domain Live:** [`https://vtbuildos.in`](https://vtbuildos.in) & [`https://www.vtbuildos.in`](https://www.vtbuildos.in) verified with SSL on Vercel.
- **WhatsApp Cloud API (`+91 75503 72193`):**
  - Single-card **VT BuildOS logo header** (`vt-buildos-share.png`) + **Yes / No** free demo flow for new visitors (**Name → Phone → Email** saved to `public.crm_leads` + Admin alert to `918074842779`).
  - Personalized startup menu (**Header:** `VT BuildOS`, **Body:** `Hi [FirstName], how can I help you today?`, **Footer:** `vtbuildos.in`).
  - LLM Intent Router & Unified Vision Router (EN / Telugu / Tenglish voice, text, payment/bill screenshots, delivery challans, snags, progress photos).
  - Full category & sub-category payment totals (`journal_entries`) + 9:00 PM IST interactive daily brief (`api/daily-brief.ts`).
  - Clean plain-text replies (no unwanted suggestion buttons) and all links pointed to `https://www.vtbuildos.in`.
- **Book a Demo (Web):** Clean **`Submit`** button sends Admin WhatsApp alert internally (no popup) and shows **`Submitted!`** with **`Open WhatsApp`**.
- **CRM & Client Pipeline:** One-click **`Pending` / `Completed`** status toggle and permanent **`Delete`** button synced to Supabase `crm_leads` (zero duplicate rows).
- **UI & PR #92:** Easy Mode icon Home Dashboard & site cards (`#7`), visual workforce & stock steppers (`#4`), Telugu/Hindi/English toggle & Read-Aloud (`#2`), and clean top search bar.
- **Database:** Loaded 8 projects (`P001`–`P008`) and real `Transaction Master` payments into `Project 5 - Duplex` (`P005`), with test/sample rows cleared.

---

## Documentation

| Guide | Purpose |
| :--- | :--- |
| **[`RUNBOOK.md`](./RUNBOOK.md)** | Operational runbook: user onboarding, admin approvals, WhatsApp setup, deploys & troubleshooting |
| **[`USER_STORIES.md`](./USER_STORIES.md)** | 4 personas, Tier 1 (Basics ≤ 3 taps) & Tier 2 (Aim Big) stories, 8-screen UI roadmap |
| **[`BEST_PRACTICES.md`](./BEST_PRACTICES.md)** | Low-literacy UX, Android Chrome Telugu/Hindi speech, WCAG 2.2, PWA & RLS playbook |
| **[`docs/WHATSAPP_FLOWS.md`](./docs/WHATSAPP_FLOWS.md)** | Multi-modal bot sequence diagram, persona flows, Meta limits & Site Gate QR setup |
| **[`docs/SECURITY_AND_PAYMENTS.md`](./docs/SECURITY_AND_PAYMENTS.md)** | 4-Lock Payment Chain, threat model, Meta token rotation & SQL setup order |
| **[`docs/PILOT_RUNBOOK.md`](./docs/PILOT_RUNBOOK.md)** | 7-day real construction site pilot schedule, metrics & outdoor test checklist |

---

<div align="center">
  <p><sub>Built by <strong>VT Developers</strong> &nbsp;·&nbsp; Track open work on <a href="https://github.com/satya99-c/vt-buildos/issues">GitHub Issues</a> &nbsp;·&nbsp; Branch: <code>dev</code>.</sub></p>
</div>
