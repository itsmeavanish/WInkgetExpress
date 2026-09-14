# Winkget Express — Production Readiness Scale & Status

**Purpose:** a written, evidence-based definition of "production ready" and an honest scorecard for both apps + backend, so "ready for customers" is a verdict with criteria — not a feeling.
**Companion docs:** `TICKETS.md` (work breakdown), `MAPS_IMPLEMENTATION_STATE.md` (map/nav state).

---

## 1. The scale (per dimension: 1–5)

| Level | Meaning |
|---|---|
| 1 — Broken | Feature fails its main path; crashes or no-ops |
| 2 — Fragile | Main path works in happy case; breaks on common conditions (reconnect, offline, slow GPS) |
| 3 — Pilot-grade | Works end-to-end with known failure modes that have safe fallbacks; safe for supervised testing with real users |
| 4 — Production-grade | Failure modes handled (retry/fallback/resync), no known crash loops, safe defaults, participant-scoped data access |
| 5 — Best-in-class | 4 + observability (crash/error telemetry), load-tested, tunable, defense-in-depth security |

**Dimensions:**

| # | Dimension | What 4 ("production") requires |
|---|---|---|
| D1 | Crash resistance & recovery | No known crash loop; any hung dependency (GPS/network) is time-boxed; a crash never wedges the app on next launch; map has renderer-crash fallback |
| D2 | Core ride lifecycle | Book → search → accept → reach pickup → OTP start → transit → complete/cancel: atomic on backend, consistent on both apps, survives app restart (active-trip restore) |
| D3 | Realtime reliability | Socket drops reconnect AND re-subscribe (rooms re-joined, ride state re-synced); REST polling backfills anything missed |
| D4 | Chat reliability | Both sides can send free text AND quick replies, receive realtime or on reopen, history survives restarts, only trip participants can read/write |
| D5 | Maps & navigation | Route drawn on real roads with live traffic, position tracks smoothly at driving speed, camera follow without re-framing storms, offline/broken-map fallback |
| D6 | Performance | Main screens open < ~3 s on a mid-range phone; no continuous re-render storms; inputs responsive while tracking |
| D7 | Security | Participant-scoped data access (no IDOR), auth on every route, secrets out of the client, OTP attempts limited |
| D8 | Error & offline UX | Every failing call has a timeout + visible recovery (retry/fallback); offline states are explicit; user never stuck on a spinner |
| D9 | Observability & support | Crash reporting (Sentry-class), server logs without PII/secrets, a way to look up a trip's timeline for support |
| D10 | Release engineering | Repeatable signed builds, version discipline, deploy + rollback procedure documented |

---

## 2. Scorecard — after the 2026-09-14 stability & chat pass

Evidence in parentheses. "device-QA" = verified in code/emulator-grade tests but awaiting one scripted on-device run (checklist in §4).

| # | Dimension | User app | Captain app | Notes |
|---|---|---|---|---|
| D1 | Crash resistance | 4 | 4 (pending device-QA) | Captain: home loading time-boxed (GPS 12 s + 20 s safety net), render storm eliminated (30 m/20 s state throttle), map camera capped ~12 fps + bounded tile cache + WebView renderer-crash remount→fallback (mapboxHtml.ts, MapboxWebMap.tsx, home.tsx) |
| D2 | Core lifecycle | 4 | 4 | Atomic accept/status transitions (backend), active-trip restore, OTP flows; exercised across prior device tests |
| D3 | Realtime reliability | 3.5 | 3.5 | Reconnect re-subscribes ride rooms (tracking screens + ChatDrawer); socket init race fixed (memoized single flight); captain sync on resume. Gap: no backfill of missed chat messages while offline beyond history reload |
| D4 | Chat reliability | 4 (pending device-QA + backend redeploy) | 4 (same) | **LIVE E2E VERIFIED: 18/18** — real accounts, real ride accept, realtime delivery user→captain AND captain→user over actual sockets, history both sides, stranger blocked (IDOR), invalid-id 400, empty-text 400. Reproducible: `backend/scripts/e2e-chat.js` (run against local backend+Mongo, instructions in the file). Root-cause fixes: user drawer had NO send button (multiline submit never fires on Android) + socket-attach race + self-echo duplicates; Packers tracking now has chat too |
| D5 | Maps & navigation | 3.5 (Leaflet route view) | 4 (pending device-QA) | Mapbox GL JS renderer browser-verified (vector tiles, traffic route, 3D follow camera, gesture/recenter/overview, idle-when-stationary perf contract); auto-fallback to Leaflet |
| D6 | Performance | 3.5 | 4 (pending device-QA) | Location-driven re-renders rate-limited; chat drawer memoized; heavy sections static |
| D7 | Security | 3 | 3 | Chat IDOR closed this pass. Open: SEC-1…SEC-9 in TICKETS.md (secret rotation, OTP hashing, fare recompute, legacy route lockdown) — **must land before public launch** |
| D8 | Error & offline UX | 3.5 | 3.5 | Timeouts everywhere (20 s user / 30 s captain), explicit offline map placeholder, nav-failure alert with Google-Maps fallback |
| D9 | Observability | 2 | 2 | **Biggest gap.** No crash reporting (Sentry) in either app; server logs are console-only. Support lookup of a trip timeline is manual (DB) |
| D10 | Release engineering | 3.5 | 3.5 | Signed release builds reproducible; Windows long-path build procedure documented (TICKETS.md); versionCode discipline manual |

---

## 3. Declaration (honest)

**Current verdict: PILOT-READY (Level 3+ everywhere, 4 in the core flow) — NOT yet a public "customer-ready" declaration.**

Both apps, after this pass, are suitable for a **supervised pilot** (your own devices, real trips, you watching) once the three conditions below are met. A public production declaration ("yes, ready to be used by customers in the real world") additionally requires the blockers listed after.

**Pilot conditions (all actionable now):**
1. Redeploy the backend (chat hardening must be live: participant-only history + 400s).
   Deploy to a **long-running host** (Render/Railway/Fly/VPS) — NOT Vercel serverless: this
   backend's Socket.IO layer (chat, live tracking, ride events) cannot run on serverless
   functions, and the mobile apps already disable realtime on `*.vercel.app` URLs. The boot
   path is now resilient everywhere (missing optional env degrades safely with warnings;
   missing required env fails fast with actionable messages — proven by boot-matrix tests
   A/B/C on 2026-09-15, including an 18/18 E2E run against the production-mode boot).
2. Rebuild + install fresh APKs of both apps (user app too — chat fixes live there).
3. Run the §4 device-QA checklist once end-to-end on a real phone + network. Any ✗ goes back to tickets.

**Public-launch blockers (tracked, engineering work):**
- D9: crash reporting wired in both apps (Sentry or equivalent) + server error telemetry — without it we are flying blind on real customers.
- D7: SEC-1 (rotate secrets on Render), SEC-6 (purge/rotate committed API keys), SEC-8 (server-side fare validation), SEC-9 (lock legacy agent routes) from `TICKETS.md` EPIC 1.
- One load sanity test of the socket layer (50 simulated captains × 10 users) before scaling marketing.

---

## 4. Device-QA checklist (the pilot gate — run once, mark each)

**Setup:** two phones (or phone + emulator), user APK + captain APK, same backend, real GPS. All on `✓` ⇒ pilot declaration stands; any `✗` ⇒ file a ticket.

**A. Captain — cold start & stability**
- [ ] App opens to home < 3 s with location ON; < 20 s worst-case with location services OFF (spinner must clear by itself — never stuck)
- [ ] Go Online; home stays smooth (no continuous flicker/re-render while stationary)
- [ ] Leave screen on, stationary, 5 min: no crash, battery not draining visibly (camera idle)

**B. Ride flow (both apps, same trip)**
- [ ] User books a bike/cab ride; captain receives offer within ~20 s; Accept works
- [ ] Captain map shows route to pickup automatically; tap **To Pickup** → 3D navigation + first instruction + voice (if enabled) appear immediately
- [ ] Captain drives: puck follows on-road, route re-anchors, no repeated zoom-reframing
- [ ] ARRIVED AT PICKUP → user OTP screen shows code → captain enters code → START TRIP
- [ ] Map switches to destination automatically; drive; COMPLETE TRIP → both apps show completion; captain becomes available again
- [ ] Kill the captain app mid-ride, reopen: active trip restored, not stuck loading

**C. Chat (the fix under test)**
- [ ] User tracking screen → chat: type free text → **send button** sends (bubble appears)
- [ ] Captain drawer receives it realtime (or on open); captain replies by typing
- [ ] User receives captain's reply realtime; own message shows ONCE (no duplicate)
- [ ] Quick-chat buttons work both sides; message history survives closing/reopening
- [ ] Packers booking: chat button present on tracking screen and works
- [ ] Keyboard opens over chat input on BOTH apps: input stays visible above keyboard

**D. Map controls**
- [ ] 🎯 button shows the target icon (not a code) and re-centers on captain
- [ ] 🗺️ button shows the map icon and fits the whole route; 🎯 resumes following
- [ ] If navigation can't route (airplane mode), alert offers Google Maps

**E. User app inputs (SafeKeyboard)**
- [ ] Chat, login, signup, edit-profile, cancel-ride reason: every input rises above the keyboard

**F. Failure drill**
- [ ] Airplane mode ON: booking fails gracefully with retry; tracking shows offline state; nothing hangs
- [ ] Airplane mode OFF: everything recovers without app restart
