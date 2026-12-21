# VT BuildOS — Implementation Best Practices Playbook

Research-backed engineering and UX guidelines tailored for your **team of 3** building **User UI** (low-literacy / field workers & homeowners) and **Admin UI** (owners, managers, finance) across Issues [#1–#18](https://github.com/satya99-c/vt-buildos/issues).

---

## 1. Low-Literacy Field Worker UX (India / "Bharat")
*Grounded in field research from Microsoft Research India & IIIT-Delhi (`SARAL` framework).*

- **Concrete visuals over abstract icons:** Avoid abstract symbols like a gear (Settings), wavy lines (Audio), or cart (Procurement). Use unmistakable real-world metaphors or photos — e.g., **cement bag photo**, **brick stack**, **hard hat**, **₹ currency note**, **mic + person speaking**.
- **Flat, linear wizard flows:** Never nest deep menus (`Home > Category > Sub-category > Form`). Show **one question or action per screen** with unmistakable **Back** / **Next** controls.
- **Tap-to-Talk, never wake-words:** Construction sites are loud. Avoid continuous listening or wake-words; use a large **Tap-to-Start / Tap-to-Stop** (or press-and-hold) mic button.
- **Multi-modal feedback on every action:** Never show a blank silent listening state. Pair every action with:
  1. **Visual cue** (pulsing ripple, expanding green checkmark)
  2. **Audio chime / spoken confirmation** (e.g., *"Saved — 10 cement bags"*)
  3. **Simple confirmation choices** (big **✅ Yes** / **❌ Try Again**)
- **Design for shared, budget Android phones:** Workers frequently share devices, have cracked screens, and operate in bright glare. Provide simple visual avatar/role switching and one-tap logout.
- **Test in-situ ("Wizard of Oz"):** Before over-polishing code, test screen mockups outdoors on a budget Android phone with a real supervisor or worker.

> **Applies to:** Issues `#1`, `#4`, `#5`, `#7`, `#8`, `#9`, `#13`, `#14`, `#15`

---

## 2. Telugu (`te-IN`) & Hindi (`hi-IN`) Voice & Read-Aloud on Android Chrome
*Covers `SpeechRecognition` and `SpeechSynthesis` quirks on mobile Chrome.*

- **Explicitly set BCP-47 `lang` tags:** Always set `recognition.lang` and `utterance.lang` (`'te-IN'`, `'hi-IN'`, `'en-IN'`) so devices don't fall back to English phonetics.
- **Prefer `continuous = false` on mobile Chrome:** Android Chrome handles continuous sessions unpredictably and kills the mic when tabs switch or screens lock. Always reset mic UI inside `recognition.onend`.
- **Plan for network drops:** Android Chrome routes Indic speech recognition through Google cloud servers — catch `network`, `not-allowed`, and `service-not-allowed` errors in `onerror` and show a friendly icon/voice fallback instead of a crash or raw error code.
- **Handle `getVoices()` asynchronously:** On mobile, `speechSynthesis.getVoices()` starts empty. Always listen to `window.speechSynthesis.onvoiceschanged`, and check whether a native `te-IN` / `hi-IN` voice exists before calling `speak()` (otherwise Chrome reads Telugu/Hindi using an English accent!).
- **Trigger `speak()` inside a tap gesture & clear stuck queues:** Mobile browsers block autoplay speech. Call `window.speechSynthesis.cancel()` before queuing a new utterance inside a click handler.
- **Require HTTPS:** Web Speech API fails silently or throws security errors on plain HTTP (except `localhost`).
- **Production upgrade path for "Tenglish" / "Hinglish":** Native browser speech recognition struggles with code-mixing (e.g., *"10 cement bags vachayi"*). Keep voice logic behind a clean wrapper so you can later swap in **Bhashini** or **Sarvam AI** STT/TTS without rewriting UI components.

> **Applies to:** Issues `#2`, `#3`, `#8`, `#10`

---

## 3. Touch Targets & Outdoor Sunlight Accessibility (WCAG 2.2)

| Rule | Standard Floor | VT BuildOS Field Target |
| :--- | :--- | :--- |
| **Touch Target Size** (WCAG 2.5.8) | 24 × 24 CSS px | **≥ 48 × 48 px** (primary field buttons **56 px+**) |
| **Text Contrast** (WCAG 1.4.3 AA) | 4.5:1 (normal), 3:1 (large) | **≥ 7:1** in outdoor light mode |
| **UI Border / Icon Contrast** (WCAG 1.4.11) | 3:1 against adjacent surface | Strong solid borders + filled backgrounds (avoid faint hairlines) |
| **Status Indicators** | Never color alone | Always **Icon + Color + Short Word** (e.g., ✅ *Full Day*, 🌗 *Half Day*, ❌ *Absent*) |

- Leave generous spacing between adjacent buttons to prevent accidental taps from dusty/calloused fingers or one-handed use.
- Test **light mode** outdoors at high screen brightness — glare quickly washes out muted greys and pastel badges.

> **Applies to:** Issues `#1`, `#4`, `#5`, `#6`, `#7`, `#13`, `#14`

---

## 4. Offline-First PWA Architecture (Low-Signal Construction Sites)

- **Local-first storage:** Use **IndexedDB** (recommended wrapper: **Dexie.js** or `idb`) as the immediate read/write source of truth for attendance, materials, and daily logs — cache the app shell with **Workbox** / Service Worker for instant offline launch.
- **Outbox queue + Idempotency keys:** Write every field mutation locally with a client-generated UUID (`idempotencyKey`) and push to a `syncQueue` table. If signal drops mid-request and retries, the backend deduplicates safely instead of doubling cement deliveries or attendance rows.
- **iOS/Safari fallback:** Chromium/Android supports `Background Sync` (`SyncManager`), but **iOS Safari does not**. Always run a guarded foreground replay loop when the app opens or reconnects.
- **Prevent multi-tab duplicate syncs:** Use `BroadcastChannel` so only one open tab flushes the sync queue at a time.
- **Compress site photos before saving:** Resize/compress camera images client-side (e.g., via Canvas/Web Worker) so IndexedDB and mobile 4G uploads don't choke. Store lightweight metadata in the main table and blobs separately.
- **Request persistent storage:** Call `navigator.storage.persist()` during onboarding and monitor `navigator.storage.estimate()` to reduce browser eviction risk.
- **Conflict safety:** Never silently overwrite safety notes or stock counts with blind last-write-wins. On `409 Conflict`, surface a simple diff card (*"Keep mine / Keep server"*).

> **Applies to:** Issues `#5`, `#11`, `#12`

---

## 5. WhatsApp Cloud API (Interactive Menus, Voice Notes & Security)

- **Use interactive messages instead of typed commands:**
  - **Reply Buttons:** Max **3 buttons** per message, button titles capped at **20 characters** (great for *Attendance / Material / Photo*).
  - **List Messages:** Max **10 options** grouped in sections behind a single menu button.
  - **24-hour session window:** Free interactive replies work only within 24 hours of a user's last message; outside that window, use pre-approved **Template Messages**.
- **Voice notes pipeline:** Incoming audio webhooks carry `type: "audio"` and `audio.id`. Fetch the temporary media URL via Graph API and **download immediately** (URLs expire in ~5 minutes) using your server-side token before sending to transcription.
- **Webhook reliability:**
  - Return **`200 OK` immediately** and process database/AI work asynchronously to avoid Meta retries.
  - Deduplicate using message IDs (`wamid`) — Meta delivers *at least once*.
  - Loop through batched arrays (`entry`, `changes`, `value`, `messages`).
- **Security must-haves:**
  - Move `WEBHOOK_VERIFY_TOKEN` and Meta IDs out of client code (`src/components/WhatsAppSyncView.tsx` lines 59–63) into server environment variables.
  - Verify **`X-Hub-Signature-256`** on every `POST` using HMAC-SHA256 of the raw body + Meta App Secret with `crypto.timingSafeEqual`.
  - Enforce HTTPS exclusively.

> **Applies to:** Issue `#6`

---

## 6. Supabase Multi-Tenant RBAC & Database Security (User UI vs Admin UI)
*Never rely on hiding buttons in React alone — enforce access in Postgres RLS.*

- **Organization-scoped multi-tenancy:** Every tenant table carries an **indexed** `organization_id` (or `tenant_id`) foreign key + an `organization_members (organization_id, user_id, role)` mapping table.
- **`SECURITY DEFINER` helper functions in a `private` schema:** Keep role-lookup helpers (`private.get_user_orgs`, `private.get_user_org_role`) out of `public` with `SET search_path = ''` to avoid infinite RLS recursion and client tampering.
- **Enforce `WITH CHECK` on writes:** Ensure users cannot update a row's `organization_id` to move data into another company.
- **Role separation:**
  - **Admin roles** (`Owner`, `Administrator`, `Finance Manager`, `Project Manager`): full scoped CRUD, approvals, member/role management (`DELETE` restricted to `Owner`).
  - **User roles** (`Site Engineer`, `Supervisor`, `Storekeeper`, `Customer`, `Supplier`): scoped read + operational inserts/updates only on assigned sites.
- **Scale tip:** For fast row checks as data grows, inject `organization_id` and `role` into JWT custom claims via a Supabase Auth Hook (`custom_access_token_hook`).
- **Reconcile duplicate SQL files first:** Merge `schema.sql` and `supabase_schema.sql` into one canonical migration file and verify RLS policies via `supabase test db` (`pgTAP`).

> **Applies to:** Issues `#12`, `#13`, `#16`, `#17`, `#18`

---

## 7. Quick Issue-to-Guideline Map for the Team of 3

| Track | Issues | Key Reference Sections |
| :--- | :--- | :--- |
| **Track 1** | `#1`, `#2`, `#7`, `#11`, `#13`, `#16` | Sections 1, 2, 3, 4, 6 |
| **Track 2** | `#3`, `#4`, `#8`, `#9`, `#14`, `#17` | Sections 1, 2, 3, 6 |
| **Track 3** | `#5`, `#6`, `#10`, `#12`, `#15`, `#18` | Sections 1, 4, 5, 6 |

### Suggested Definition of Done for Every PR
- [ ] Works cleanly on a **360px-wide mobile viewport** (Android Chrome portrait)
- [ ] Primary tap targets **≥ 48px** with **icon + short label** (no color-only status)
- [ ] No unexplained acronyms in **User UI / Easy Mode**
- [ ] No secrets or tokens hardcoded in `src/`
- [ ] `npm run build` passes cleanly
