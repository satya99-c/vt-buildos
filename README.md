# VT BuildOS — Atelier Construction Operations Platform

> **Voice-first, zero-jargon Field Studio** for site crews & homeowners paired with an **Executive Command Suite & 15-module Construction ERP** for owners, finance, and project managers. Built for **VT Developers** and engineered for multi-tenant **SaaS** scalability.

---

## Highlights & Design Philosophy

VT BuildOS splits the platform into **calm, role-specific workspaces** wrapped in an architectural **Atelier Luxury** design system (**Paper & Pine** light mode `#f8f5ef / #16302b` and **Obsidian Monochrome** dark mode `#050505 / #f5f3ef`):

- **Zero emojis, custom hairline SVG icons** — unmistakable even for low-literacy field teams.
- **Fraunces display serif + Plus Jakarta Sans + JetBrains Mono** tabular numerals.
- **Semantic `--vt-*` CSS design tokens** (`src/index.css`) with `≥ 48px` touch targets and outdoor sunlight contrast.
- **Multi-language ready:** **English (`EN`)**, **తెలుగు (`TE`)**, and **हिन्दी (`HI`)** with Android-safe Web Speech synthesis (`🔊`) and recognition.

---

## Core Workspaces (Live & Synced)

| Workspace | Entry / Role | Key Capabilities |
| :--- | :--- | :--- |
| **Role Picker (`SimpleLoginView`)** | Default landing | 1-tap role cards (*Site Supervisor*, *Storekeeper*, *Homeowner*, *Supplier*), language gate, read-aloud, and quiet *Command Suite* entry. |
| **Field Studio (`UserShell`)** | Supervisor / Storekeeper / Supplier | **Precision Acoustic Voice Aperture**, 1-sentence **EN/Tenglish/Hinglish voice roll parser** (*"All came except Raju half day"*), **↺ Same as Yesterday** roll call, textured material steppers (`− Used / + In`), **3-Tap Safety Hazard Modal**, **My Work Today** checklist, **Proof-by-Default GPS + Timestamp Photo Stamper**, and live Online/Offline indicator. |
| **Homeowner Portal (`HomeownerPortalAtelier`)** | Customer | Calm **Foundation → Structure → Roof Slab → Finishing → Handover** milestone rail, live task-synced completion %, ₹ Contract / Paid / Proof-Locked Remaining summary, stamped photo journal, and 1-tap Call / WhatsApp. |
| **Owner Command Brief (`AdminCommandView`)** | Owner / Admin | **7:00 AM Money & Risk Brief**, live **Approvals Inbox** (`pending` / `urgent` / `all`, decision notes, zoomable stamped proof lightbox), **People & Access Matrix**, **Immutable Audit Trail**, and printable **Site Gate Link** QR URL generator. |
| **Full ERP (15 Modules)** | Owner / PM / Finance | WBS Executive Dashboard, Projects Portfolio, Workforce & Wages, Inventory Ledger, Procurement POs, Double-Entry Finance, BOQ Estimator (jsPDF export), Site Ops & Voice AI, Quality & HSE, Scheduling, CRM, Customer Portal, Mobile Simulator, Data Import Center, and WhatsApp Sync. |

---

## Architecture & Key Files

```text
src/
├── App.tsx                             # Workspace router + Site Gate QR query-param support
├── index.css                           # Atelier --vt-* semantic tokens, material textures, aperture animations
├── main.tsx                            # Production Service Worker & persistent storage bootstrap
├── lib/
│   ├── fieldOpsStore.ts                # Shared useSyncExternalStore + localStorage cross-tab ops engine
│   ├── voiceRollParser.ts              # EN / Tenglish / Hinglish 1-sentence voice-to-ledger parser
│   ├── proofStamper.ts                 # Canvas photo compression + GPS/timestamp watermark stamper
│   ├── offlineQueue.ts                 # Idempotent outbox queue + BroadcastChannel multi-tab lock
│   └── supabase.ts                     # Live Supabase client & CRUD helpers
└── components/
    ├── SimpleLoginView.tsx             # Role landing & language gate
    ├── UserShell.tsx                   # Field Studio shell
    ├── VoiceAperture.tsx               # Acoustic voice dial + safe SpeechSynthesis helper
    ├── SafetyReportModal.tsx           # 3-tap hazard report with stamped proof
    ├── MyWorkTodayView.tsx             # Today / Coming Up / Done field checklist
    ├── HomeownerPortalAtelier.tsx      # Client progress rail & photo journal
    ├── AdminCommandView.tsx            # 7 AM Brief, Approvals Inbox, Site Gate Link & Audit Trail
    ├── AdminAccessPanel.tsx            # Role, site, language & Easy Mode directory
    └── ...                             # Full 15-module ERP views
```

---

## Site Gate QR Deep-Link

Open any site directly in **zero-login Field Studio** with query parameters (also generated inside **Command → Site Gate Link**):

```text
/?mode=user&role=Supervisor&site=Skyline%20Block%20B&lang=te
```

Supported params: `mode` (`user` | `command` | `admin`), `role` (`Supervisor` | `Storekeeper` | `Supplier` | `Customer`), `site`, and `lang` (`en` | `te` | `hi`).

---

## Technology Stack, Database & Offline PWA

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide Icons, Three.js, jsPDF (+ `canvg`).
- **Database (Canonical Schema):** Use **`supabase_schema.sql`** for Supabase setup — it matches all table names queried in `src/lib/supabase.ts` (`organizations`, `projects`, `workers`, `daily_attendance`, `materials`, `stock_movements`, `purchase_orders`, `journal_entries`, `crm_leads`). `schema.sql` is retained solely as an earlier multi-branch draft reference.
- **Offline-First PWA:** `public/manifest.webmanifest`, `public/icon.svg`, `public/sw.js` (network-first navigation, cache-first shell), and `src/lib/offlineQueue.ts`.
- **CI Template:** `docs/ci-workflow.yml` — copy into `.github/workflows/ci.yml` (requires the `workflow` OAuth scope) to run `npm ci && npm run build` on PRs and pushes to `dev` and `prod`.
- **Deployment:** Configured for **Vercel** (`vercel.json` → `npm run build` → `dist`, serverless WhatsApp webhook at `api/whatsapp.ts`).

---

## Team Documentation

- **[`USER_STORIES.md`](./USER_STORIES.md)** — 4 personas, Tier 1 (Basics ≤ 3 taps) & Tier 2 (Aim Big) stories, and the 8-screen UI mock roadmap.
- **[`BEST_PRACTICES.md`](./BEST_PRACTICES.md)** — Research-backed playbook covering low-literacy UX, Android Chrome Telugu/Hindi Web Speech quirks, WCAG 2.2 outdoor accessibility, offline-first PWA sync, WhatsApp Cloud API security, and Supabase multi-tenant RLS.
- **[`docs/WHATSAPP_FLOWS.md`](./docs/WHATSAPP_FLOWS.md)** — Complete WhatsApp multi-modal conversation flows, sequence diagram, Meta Cloud API limits, and Site Gate QR setup.
- **[`docs/SECURITY_AND_PAYMENTS.md`](./docs/SECURITY_AND_PAYMENTS.md)** — 4-Lock Payment Proof Chain, threat model, Meta token rotation checklist, and canonical Supabase SQL setup order.
- **[`docs/PILOT_RUNBOOK.md`](./docs/PILOT_RUNBOOK.md)** — 7-day real construction site pilot plan, daily rhythm, success metrics, and outdoor testing checklist.
- **Open Tasks & Tracking:** [GitHub Issues](https://github.com/satya99-c/vt-buildos/issues) — pick any unassigned issue, comment *"Claiming this"*, branch off `dev`, and open a PR back into `dev`.

---

## Getting Started

```bash
# 1. Install dependencies
npm ci

# 2. Start local dev server (also exposed on LAN for phone testing)
npm run dev

# 3. Build for production
npm run build

# 4. Preview production build
npm run preview
```

Open `http://localhost:3000`.
