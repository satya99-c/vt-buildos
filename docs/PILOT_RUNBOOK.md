# VT BuildOS — 7-Day Real Construction Site Pilot Runbook

Stop guessing in meetings. Run **1 active site** for **7 real days** and fix every friction point you see in the dust.

---

## Day 0 — Prep (30 Minutes)
- [ ] Pick **1 active site** with 1 cooperative supervisor (`Raju`), 1 storekeeper (`Lakshmi`), and 1 homeowner (`Ananya`).
- [ ] Complete the **Meta token rotation** and **Supabase SQL setup** (see [`SECURITY_AND_PAYMENTS.md`](./SECURITY_AND_PAYMENTS.md)).
- [ ] Run `docs/ci-workflow.yml` by moving it to `.github/workflows/ci.yml`.
- [ ] Print & laminate **1 A4 Site Gate QR** pointing to `/?mode=user&role=Supervisor&site=<SITE>&lang=te`.
- [ ] Pre-load the real crew list (names + daily wages) and core material reserves (`Cement`, `Steel 16mm`, `River Sand`, `Red Bricks`).

---

## Daily Pilot Rhythm

| Time | Who | Action | Target Time |
| :--- | :--- | :--- | :--- |
| **7:00 AM** | Owner | Reads the **Money & Risk Brief** (yesterday's payroll, anomalies, pending approvals) | **< 30 sec** |
| **9:00 AM** | Supervisor | Scans Gate QR (or uses WhatsApp) → taps **`Same as Yesterday`** + 1 voice adjustment + **1 group selfie** | **< 20 sec** |
| **Anytime** | Storekeeper | Uses **Delivery Check-In** (`− / +` + **stamped challan photo**) or sends truck photo on WhatsApp | **< 25 sec** |
| **Anytime** | Anyone | Taps **`Alert`** → picks hazard icon → snaps photo → **Dispatch Alert** | **< 10 sec** |
| **6:00 PM** | Supervisor | Marks today's tasks **Done** in **My Work Today** (updates Homeowner timeline automatically) | **< 30 sec** |
| **7:00 PM** | Owner | Clears **Approvals Inbox** (Approve / Return with note) | **< 60 sec** |

---

## Success Metrics (Pass / Fix Thresholds)

| Metric | Pilot Target | If Missed → Immediate Fix |
| :--- | :--- | :--- |
| **Morning roll completion without calling the office** | **≥ 6 / 7 days** | Simplify buttons or switch supervisor purely to WhatsApp voice notes |
| **Deliveries with GPS-stamped challan photo** | **≥ 90%** | Block `Confirm` without photo or shorten camera load time |
| **Average Owner approval turnaround** | **< 4 hours** | Move critical approvals directly into WhatsApp template buttons |
| **Zero duplicate payouts / UTR mismatches** | **100%** | Keep `paymentGuard.ts` + DB `UNIQUE(utr_number)` locked |
| **Homeowner "What's happening?" phone calls** | **↓ 50%+** | Send auto-scheduled Friday verified photo digest |

---

## Field Observation Notes to Capture
Bring a budget Android phone outdoors at **12:00 PM** in direct sun and log:
1. Where does a worker hesitate for **more than 3 seconds**?
2. Which icon is **misunderstood** without reading the label?
3. Does Telugu speech recognition catch their actual phrasing (`Tenglish` mix)?
4. Does the app reopen cleanly after switching to **Airplane Mode** for 2 minutes?
