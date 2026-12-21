<div align="center">

<h1>VT BuildOS</h1>

<p><strong>Architectural Construction Operations &amp; Field Intelligence Platform</strong></p>
<p>Zero-jargon voice-first experience for site crews. One-tap clarity for homeowners. Full financial command for owners.</p>

<p>
  <img alt="React 19" src="https://img.shields.io/badge/React-19-16302b?style=flat-square" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5-16302b?style=flat-square" />
  <img alt="Vite 8" src="https://img.shields.io/badge/Vite-8-16302b?style=flat-square" />
  <img alt="Tailwind CSS v4" src="https://img.shields.io/badge/Tailwind-v4-16302b?style=flat-square" />
  <img alt="Supabase RLS" src="https://img.shields.io/badge/Supabase-RLS-16302b?style=flat-square" />
  <img alt="WhatsApp Cloud API" src="https://img.shields.io/badge/WhatsApp-Cloud_API-16302b?style=flat-square" />
  <img alt="PWA" src="https://img.shields.io/badge/Offline-PWA-16302b?style=flat-square" />
</p>

<p>
  <a href="#how-it-works">How It Works</a> &nbsp;·&nbsp;
  <a href="#workspaces">Workspaces</a> &nbsp;·&nbsp;
  <a href="#security--reliability">Security</a> &nbsp;·&nbsp;
  <a href="#quick-start">Quick Start</a> &nbsp;·&nbsp;
  <a href="#documentation">Docs</a> &nbsp;·&nbsp;
  <a href="https://github.com/satya99-c/vt-buildos/issues">Issues</a>
</p>

</div>

---

## One Platform. Zero Friction.

Most construction ERPs fail on real job sites because they force busy workers, storekeepers, and homeowners through dense English forms. **VT BuildOS** separates the experience cleanly by role — **without splitting the data**:

- **Speak once, update everything:** Built-in EN / తెలుగు / हिन्दी voice roll parser (*"All came except Raju half day"*, *"10 cement bags came"*, *"Wire danger 2nd floor"*).
- **WhatsApp as the front door:** Crews can send voice notes, photos, location pins, or tap 3 quick-reply buttons without ever opening a browser.
- **Proof by default:** Every camera capture is compressed and burned with **Site Name + Timestamp + GPS Coordinates** before it reaches Approvals.
- **Atelier visual restraint:** Paper & Pine light mode (`#f8f5ef / #16302b`) and Obsidian dark mode (`#050505 / #f5f3ef`) with Fraunces serif display typography, tabular monospace numerals, and `≥ 48px` outdoor touch targets.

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
  WA["WhatsApp Bot\n(Voice · Photo · Pin · Buttons)"] --> HUB[("Shared Site Ledger\n(fieldOpsStore + Supabase RLS)")]
  QR["Site Gate QR\n(Zero-Login Link)"] --> FS["Field Studio\n(Crew · Stock · Safety · Tasks)"]
  FS --> HUB
  HUB --> CMD["Owner Command Brief\n(7 AM Brief · Approvals · Audit)"]
  HUB --> HOME["Homeowner Portal\n(Milestones · Proof · Escrow)"]
  CMD -->|"4-Lock Payment Guard"| PAY["Verified Payouts\n(PO · Proof · Unique UTR)"]
```

---

## Workspaces

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>01 · Field Studio</h3>
      <p>Built for <strong>Supervisors, Storekeepers &amp; Suppliers</strong> operating outdoors on budget phones.</p>
      <ul>
        <li>Precision acoustic <strong>Voice Aperture</strong> with spoken confirmation</li>
        <li><strong>Same as Yesterday</strong> 1-tap attendance roll call</li>
        <li>Textured material steppers (Cement, Steel, Sand, Bricks)</li>
        <li><strong>3-Tap Safety Hazard Modal</strong> &amp; <strong>Delivery Check-In</strong></li>
        <li><strong>My Work Today</strong> checklist synced live to client view</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>02 · Owner Command Brief</h3>
      <p>Built for <strong>Owners, Admins &amp; Project Managers</strong> running multiple active sites.</p>
      <ul>
        <li><strong>7:00 AM Money &amp; Risk Brief</strong> (payroll, flags, stock radar)</li>
        <li>Unified <strong>Approvals Inbox</strong> with zoomable stamped photo proof</li>
        <li><strong>Money &amp; Claims Board</strong> enforcing 4-lock payout checks</li>
        <li><strong>Access Matrix</strong> (role, site, language &amp; Easy Mode per user)</li>
        <li>Printable <strong>Site Gate Link</strong> generator &amp; append-only Audit Trail</li>
      </ul>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>03 · Homeowner Portal</h3>
      <p>Built for <strong>Clients</strong> who want calm, verified transparency instead of phone tag.</p>
      <ul>
        <li><strong>Foundation → Handover</strong> visual milestone rail</li>
        <li>Live completion % updated automatically from field tasks</li>
        <li>Contract, Paid &amp; Proof-Locked Remaining summary</li>
        <li>GPS-stamped site photo journal + 1-tap Call / WhatsApp</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>04 · WhatsApp Bridge</h3>
      <p>Built for <strong>everyone who prefers not to open another app</strong>.</p>
      <ul>
        <li>Meta Cloud API interactive reply buttons &amp; list menu</li>
        <li>Voice notes, proof photos &amp; live location pin routing</li>
        <li>Interactive slide-over <strong>WhatsApp Bridge</strong> inside the app</li>
        <li>Hardened webhook: HMAC-SHA256 + <code>wamid</code> deduplication</li>
      </ul>
    </td>
  </tr>
</table>

<details>
<summary><strong>Full 15-Module Enterprise ERP (accessible from Command Brief)</strong></summary>

<br />

| Module | Scope |
| :--- | :--- |
| Executive Dashboard | WBS Level 1–5 divergence, cost distribution & S-Curve |
| Projects & Portfolio | Multi-site tracking, CPI / SPI indicators & drilldowns |
| Workforce & Wages | Daily muster roll, trade categories & payout totals |
| Inventory & Materials | Permanent stock ledger (`Opening + Purchased − Issued`) |
| Procurement & Orders | 8-stage PO workflow & vendor rate comparison |
| Finance & Audited Ledger | Double-entry journal, P&L & balance sheet |
| BOQ & Cost Estimator | Parametric estimator with jsPDF export |
| Site Operations & AI Voice | Daily reports & browser speech-to-report capture |
| Quality & Safety (HSE) | Cube tests (IS 456), safety counter & punch lists |
| Scheduling & Timeline | Critical path timeline & delay risk tracking |
| CRM & Client Pipeline | Leads, site surveys & proposal tracking |
| Customer Portal | Legacy milestone & escrow view |
| Mobile App Simulator | Interactive iPhone field simulator |
| Data Import Center | CSV / Excel ingestion & validation logs |
| WhatsApp Autonomous Sync | Live API tester, simulator & webhook reference |

</details>

---

## Security & Reliability

| Layer | Implementation |
| :--- | :--- |
| **4-Lock Payment Guard** | 3-way match (PO + GPS-stamped proof + `≤ 2%` variance), Maker ≠ Checker, unique `utr_number` & `idempotency_key` (`src/lib/paymentGuard.ts`) |
| **Webhook Security** | Env-only secrets, `X-Hub-Signature-256` HMAC (`crypto.timingSafeEqual`), `wamid` deduplication, explicit CORS allowlist (`api/whatsapp.ts`) |
| **Database RBAC & RLS** | Private `SECURITY DEFINER` helpers, `SET search_path = ''`, explicit `WITH CHECK`, append-only `audit_events` trigger (`supabase_rls_hardening.sql`) |
| **Edge Security Headers** | `X-Content-Type-Options`, `X-Frame-Options: DENY`, `HSTS`, `Referrer-Policy`, scoped `Permissions-Policy` (`vercel.json`) |
| **Crash & Offline Resilience** | Atelier `ErrorBoundary`, installable PWA (`manifest.webmanifest` + `sw.js`), `BroadcastChannel` outbox queue (`src/lib/offlineQueue.ts`) |

---

## Quick Start

```bash
git clone https://github.com/satya99-c/vt-buildos.git
cd vt-buildos
npm ci
cp .env.example .env.local
npm run dev
```

Open **`http://localhost:3000`** — or jump straight into a **zero-login Site Gate view**:

```text
http://localhost:3000/?mode=user&role=Supervisor&site=Skyline%20Block%20B&lang=te
```

<details>
<summary><strong>Project Structure &amp; Database Setup Order</strong></summary>

<br />

```text
vt-buildos/
├── api/whatsapp.ts                       # Hardened multi-modal Meta Cloud API webhook
├── docs/                                 # Flows, security guide, pilot runbook, CI YAML
├── public/                               # manifest.webmanifest, icon.svg, sw.js
├── src/
│   ├── App.tsx                           # Role & QR deep-link router
│   ├── index.css                         # Semantic --vt-* tokens, textures & animations
│   ├── main.tsx                          # ErrorBoundary + PWA lifecycle bootstrap
│   ├── lib/                              # fieldOpsStore, voiceRollParser, proofStamper,
│   │                                     # paymentGuard, offlineQueue, supabase
│   └── components/                       # SimpleLoginView, UserShell, AdminCommandView,
│                                         # HomeownerPortalAtelier, SafetyReportModal,
│                                         # MyWorkTodayView, DeliveryCheckInPanel,
│                                         # SimpleMoneyBoard, WhatsAppFlexibleDrawer, + ERP
├── supabase_schema.sql                   # 1. Core tables (canonical)
├── supabase_rls_hardening.sql            # 2. Multi-tenant RBAC, RLS & immutable audit log
└── supabase_payments_and_whatsapp.sql    # 3. whatsapp_messages & verified_payments
```

**Production build:** `npm run build` → `dist/` &nbsp;·&nbsp; **CI template:** move `docs/ci-workflow.yml` to `.github/workflows/ci.yml`.

</details>

---

## Documentation

| Guide | Purpose |
| :--- | :--- |
| **[`USER_STORIES.md`](./USER_STORIES.md)** | 4 personas, Tier 1 (Basics ≤ 3 taps) & Tier 2 (Aim Big) stories, 8-screen UI roadmap |
| **[`BEST_PRACTICES.md`](./BEST_PRACTICES.md)** | Low-literacy UX, Android Chrome Telugu/Hindi speech, WCAG 2.2, PWA & RLS playbook |
| **[`docs/WHATSAPP_FLOWS.md`](./docs/WHATSAPP_FLOWS.md)** | Multi-modal bot sequence diagram, persona flows, Meta limits & Site Gate QR setup |
| **[`docs/SECURITY_AND_PAYMENTS.md`](./docs/SECURITY_AND_PAYMENTS.md)** | 4-Lock Payment Chain, threat model, Meta token rotation & SQL setup order |
| **[`docs/PILOT_RUNBOOK.md`](./docs/PILOT_RUNBOOK.md)** | 7-day real construction site pilot schedule, metrics & outdoor test checklist |

---

<div align="center">
  <p><sub>Built by <strong>VT Developers</strong> &nbsp;·&nbsp; Pick an open task on <a href="https://github.com/satya99-c/vt-buildos/issues">GitHub Issues</a>, comment <em>"Claiming this"</em>, and PR into <code>dev</code>.</sub></p>
</div>
