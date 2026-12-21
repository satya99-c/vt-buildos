# VT BuildOS — User Stories & UI Mock Roadmap
*Start with the rock-solid basics. Aim for a category-defining construction OS.*

---

## 1. The 4 Core People We're Building For

| Persona | Role | Language & Device | Core Need | Biggest Pain Today |
| :--- | :--- | :--- | :--- | :--- |
| **Raju** | Site Supervisor | తెలుగు / basic English · Budget Android · Bright sun | Mark crew & log site work in under 30 seconds | Typing forms, tiny buttons, English jargon (`WBS`, `P/A/H`, `HSE`) |
| **Lakshmi** | Storekeeper | తెలుగు · Shared Android · Dusty hands | Track cement, steel, sand & bricks without miscounting | Spreadsheets, lost paper slips, slow number typing |
| **Ananya** | Homeowner / Client | EN / తెలుగు · iPhone/Android | Know her home is safe, on time & where every ₹ went | Calling the builder for updates, confusing invoices |
| **Suresh** | Owner / Admin | EN · Laptop + Phone | Spot delays, approve money/stock & stop leakage fast | Scattered WhatsApp messages, fake attendance, late reports |

---

## 2. End-to-End Platform Flow (Start Simple → Sync Everything)

```mermaid
flowchart LR
  Entry["Role Picker (Atelier Landing)"] --> Raju["Field Studio: Supervisor"]
  Entry --> Lakshmi["Field Studio: Storekeeper"]
  Entry --> Ananya["Client View: Homeowner"]
  Entry --> Suresh["Command Suite: Owner / Admin"]

  Raju -->|"Voice + 1-Tap Crew + Photo"| Hub[("Site Ledger & Sync Queue")]
  Lakshmi -->|"Stock Steppers + Bill Snap"| Hub
  Hub -->|"Pending Approvals & Alerts"| Suresh
  Suresh -->|"1-Tap Approve / Return"| Hub
  Hub -->|"Plain Progress + Milestones"| Ananya
```

---

## 3. Tier 1 — The Basics (Nail These 8 Stories First)
*Rule: Every Field Studio story must finish in **≤ 3 taps** or **1 spoken sentence**, with zero typing required.*

| ID | Story ("As a… I want to… so that…") | Tap / Voice Target | Key UI Mock Screen | GitHub Issue |
| :--- | :--- | :--- | :--- | :--- |
| **S1** | As **Raju**, I want to **tap my role card once in Telugu/Hindi/English** so I never deal with menus or passwords on site. | 1 tap | Role Landing (`SimpleLoginView`) | `#13` *(Done — PR `#19`)* |
| **S2** | As **Raju**, I want to **hear any heading or total read aloud** so I can trust what I'm tapping without reading closely. | 1 tap (🔊) | Reusable `SpeakButton` + i18n | `#2` |
| **S3** | As **Raju**, I want to **mark each worker Full / Half / Off using big icon buttons** and see today's ₹ payout live. | 1 tap / worker | Crew Roster Cards | `#4`, `#13` |
| **S4** | As **Raju**, I want to **tap the Voice Dial and say "10 cement bags came"** and confirm Yes/No so I never type. | 1 voice + 1 tap | `VoiceAperture` Confirmation Sheet | `#3`, `#13` |
| **S5** | As **Lakshmi**, I want to **step Cement, Steel, Sand & Bricks with `− Used / + In`** and snap the delivery bill photo. | 2 taps + photo | Textured Material Tiles + Delivery Card | `#4`, `#15` |
| **S6** | As **Raju**, I want to **press Alert → pick Hazard icon → snap photo → Send** when something is unsafe. | 3 taps | Safety Alert Sheet | `#8` |
| **S7** | As **Ananya**, I want to **see my home's stage (Foundation → Walls → Roof → Finishing → Keys)**, latest photos & Paid vs Left bar. | Scroll only | Homeowner Progress Story | `#10` |
| **S8** | As **Suresh**, I want **one Approvals Inbox** where every stock request, photo, safety alert & daily payout waits for 1-click Approve/Return. | 1 click | Command Approvals Inbox | `#16` |

---

## 4. Tier 2 — Aim Big (The "No One Else Has This" Layer)
*Once Tier 1 mocks feel effortless, these turn VT BuildOS into a flagship SaaS platform.*

| ID | Big Vision Story | Why It's a Game-Changer | Issue / Phase |
| :--- | :--- | :--- | :--- |
| **B1** | **Works inside basements with zero signal** — queues attendance, stock & compressed photos locally, syncs automatically when signal returns. | 90% of Indian construction sites have dead zones. | `#11` |
| **B2** | **WhatsApp Voice-Note Bot** — workers who never open an app just send a Telugu voice note or tap 1 of 3 WhatsApp buttons; ERP updates itself. | Zero onboarding friction for daily-wage teams. | `#6` |
| **B3** | **"Tenglish" / "Hinglish" AI Understanding** — Bhashini / Sarvam AI parses code-mixed speech (*"Block B lo 15 bags cement use ayindi"*) into structured ledger entries. | Feels like magic to real site supervisors. | Phase 2 |
| **B4** | **Snap-a-Bill Auto Entry (OCR)** — take a photo of a handwritten supplier challan; AI extracts quantity, rate & GST into Procurement for Admin approval. | Eliminates fake bills & hours of data entry. | Phase 2 |
| **B5** | **Silent Theft & Variance Radar** — alerts Owner when cement used doesn't match slab sq.ft built, or when worker headcount spikes without matching output. | Pays for the entire platform in 1 prevented leak. | Phase 2 |
| **B6** | **Live 3D Floor-by-Floor Twin for Homeowners** — connects the existing 3D house viewer (`ConstructionTimeLapse3D.tsx`) to real completed milestones! | Pure Atelier luxury wow-factor for sales & referrals. | Phase 2 |
| **B7** | **Multi-Tenant White-Label SaaS** — any builder in India signs up, uploads their logo, gets RLS-isolated data & custom brand colors. | Scales VT BuildOS from 1 builder to 1,000 builders. | `#12`, `#17`, `#18` |

---

## 5. Atelier Luxury UI Mock Storyboard (Next Screens to Mock)

Every mock follows the exact **Paper & Pine / Obsidian Monochrome** system already shipped in PR `#19` (zero emojis, Fraunces display serif, JetBrains Mono tabular numerals, `≥ 48px` tap targets, hairline architectural SVG icons):

1. **Mock 01 — Role Picker & Language Gate** *(Shipped in `#13`)*
2. **Mock 02 — Field Studio Home + Voice Aperture** *(Shipped in `#13`)*
3. **Mock 03 — Safety Alert 3-Step Flow** *(Icon pick → Photo/Voice → Sent confirmation — Issue `#8`)*
4. **Mock 04 — Supplier Delivery Check-In** *(Material → `+/−` → Bill Photo → Delivered — Issue `#15`)*
5. **Mock 05 — My Work Today Checklist** *(Today / Coming Up / Done with proof photos — Issue `#14`)*
6. **Mock 06 — Homeowner Journey Timeline** *(Foundation → Keys visual rail + Paid/Left bar + photo journal — Issue `#10`)*
7. **Mock 07 — Admin Command Suite & Approvals Inbox** *(Executive KPI strip, live Approvals queue, anomaly flags, audit trail — Issue `#16`)*
8. **Mock 08 — Admin People & Access Matrix** *(Roles, assigned sites, default language & Easy Mode switch — Issue `#17`)*

---

## 6. Recommended Build Order (Basics First)
1. **Lock the UI mocks for `#8`, `#10`, `#14`, `#15`, `#16`** (1 interactive clickable storyboard so all 3 teammates see the exact target look before coding).
2. **Build Tier 1 screens in parallel** across your 3 tracks (merging small PRs into `dev`).
3. **Wire Supabase schema + RLS (`#12`)** and **Offline PWA (`#11`)** so real sites can pilot daily attendance & cement logs for 1 full week.
4. **Turn on Tier 2 "Wow" features** (WhatsApp bot, Tenglish AI, Bill OCR, live 3D milestone twin).
