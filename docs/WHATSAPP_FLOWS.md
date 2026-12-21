# VT BuildOS — WhatsApp Multi-Modal Flows & Specification

WhatsApp is the **zero-app front door** for 90% of daily site activity. Every input lands inside the exact same live ledger as Field Studio and Owner Command Brief.

---

## 1. End-to-End Message & Voice Pipeline

```mermaid
sequenceDiagram
  actor Worker as Site Worker (WhatsApp)
  participant Meta as Meta Cloud API
  participant API as /api/whatsapp
  participant Store as Supabase + Storage
  actor Owner as Owner (Command / WA)

  Worker->>Meta: Voice note / Photo / Button tap / Location pin
  Meta->>API: POST webhook + X-Hub-Signature-256
  API->>API: Verify HMAC (timingSafeEqual) + dedupe wamid
  API-->>Meta: HTTP 200 OK (fast ack)
  API->>Store: Save message (whatsapp_messages) & media (< 5 min TTL)
  API->>Meta: Reply with <= 3 interactive buttons (<= 20 chars)
  Store-->>Owner: Appears live in Approvals Inbox / 7 AM Brief
```

---

## 2. Persona-by-Persona Flows (Zero App Opening)

### A. Site Supervisor — Morning Crew Roll (≤ 15 seconds)
1. **Option 1 (Tap):** Opens WhatsApp → taps **`Crew Attendance`** → taps **`Same as Yesterday`**.
2. **Option 2 (Voice):** Sends a 10-second Telugu/Hindi/English voice note:
   - *"All came except Raju half day"* / *"అందరూ వచ్చారు రాజు సగం రోజు"*
3. **Bot replies with 3 buttons:** `[Save Attendance]` `[Save Material]` `[Flag Safety]`.
4. **Result:** Updates live roster, recalculates ₹ payout, writes to `audit_events`, and queues in Owner Approvals Inbox.

### B. Storekeeper / Supplier — Delivery Check-In
1. Snaps a **truck + challan photo** with optional caption (`"50 cement bags"`).
2. **Bot replies with 3 buttons:** `[Delivery / Bill]` `[Site Progress]` `[Safety Hazard]`.
3. Matches against approved PO reference; flags any quantity shortfall (`> 2%`) for Owner review.

### C. Safety Hazard Escalation
1. Worker taps **`Report Hazard`** or sends a photo captioned `"wire danger"`.
2. **Bot replies immediately:** Priority alert routed to Owner Command Inbox + safety prompt.
3. Owner sees red-bordered card inside **Approvals Inbox** with location pin and photo.

### D. Homeowner — Weekly Trust Update (Template Message)
- Sent outside the 24-hour window using a **pre-approved Meta Template**:
  - Verified weekly progress photo + stage name (`Foundation → Roof Slab → Handover`)
  - Exact completion % + link to signed Razorpay/Cashfree milestone payment (never screenshot-verified).

### E. Owner — 7:00 AM Brief (Template Message)
- Single 3-line morning digest:
  1. **Live payroll burning today** (e.g., `₹4,525 · 6/6 crew`)
  2. **Urgent safety / low-stock flags**
  3. **1-tap link** straight into `/?mode=command` (or reply buttons for fast sign-off).

---

## 3. Meta Cloud API Hard Limits & Rules

| Rule | Limit | How VT BuildOS Handles It |
| :--- | :--- | :--- |
| **Quick-reply buttons** | Max **3 buttons** per message | Enforced via `.slice(0, 3)` in `api/whatsapp.ts` |
| **Button label length** | Max **20 characters** | Enforced via `.slice(0, 20)` in `api/whatsapp.ts` |
| **List menus** | Max **10 rows** across sections | Used when user types `"hi"`, `"menu"`, or unknown text |
| **24-hour session window** | Free replies only within 24h of user's last msg | Scheduled 7 AM Briefs & reminders must use approved Templates |
| **Audio/image download URL** | Expires in **~5 minutes** | Fetch binary immediately into Supabase Storage before transcribing |
| **Webhook retries** | At-least-once delivery | Deduplicated via `wamid` (`UNIQUE` in `whatsapp_messages`) |

---

## 4. Site Gate QR Setup (Zero-Install Onboarding)

1. Open **Command → Site Gate Link**.
2. Pick default **Role** (`Supervisor` / `Storekeeper` / `Supplier`) and **Language** (`తెలుగు` / `हिन्दी` / `English`).
3. Copy the generated URL (e.g. `/?mode=user&role=Supervisor&site=Block%20B&lang=te`).
4. Paste into any QR generator, print & laminate A4, and mount at the site gate beside a `wa.me` WhatsApp QR.
