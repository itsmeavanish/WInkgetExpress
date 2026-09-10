# Winkget Express — Rapido Parity Analysis

**Date:** 2026-09-09
**Scope:** `frontend/WinkgetExpress/App` (User app), `frontend/WinkgetExpress/my-app` (Captain app), `backend/` (API + Socket server)
**Reference product:** Rapido (bike-taxi, India) — user app and captain app flows, screen-by-screen, for the **bike-taxi core loop only** (Rapido's parcel/Lite/Shop/Job verticals map to this project's other services and are out of scope for parity).

The goal of this document: describe how Rapido's user & captain apps behave for a bike ride end-to-end, compare each stage with Winkget Express, and state what matches, what differs, and what was fixed today vs. what remains (tickets in `TICKETS.md`).

---

## 1. Rapido USER app — canonical flow

### 1.1 Launch → Home
| Stage | Rapido behavior |
|---|---|
| Cold start | Location permission asked in-context; home renders a full-bleed map centered on the user with a bottom "search" sheet. |
| Home sheet | "Where are you going?" search bar; saved places (Home/Work) chips; recent destinations; service selector (Bike/Auto/Cab…). |
| Location | GPS dot + accuracy ring; if GPS is off, a prompt to enable it; pickup defaults to current location, tappable to edit. |

### 1.2 Destination search & confirm
- Search bar opens a full-screen search: recent + saved + Google-scale autocomplete; each keystroke debounced (~300 ms), stale responses discarded.
- Selecting a destination returns to the map with a route preview (polyline), pickup/drop markers, ETA/distance, and a fare card: **fare, ETA to pickup, trip duration**.
- Multiple vehicle classes are offered with per-class fare; the cheapest preselected.

### 1.3 Booking → matching
- "Book ride" (single tap, double-tap protected) → **searching screen**: animated radar, "Finding your captain nearby", live count of nearby captains.
- Cancel available at all times during search with a reason sheet (fee warning after free window).
- Typical match time communicated (~1–2 min); auto-retry to widening radius.

### 1.4 Captain assigned
- Bottom card: captain photo, name, rating, vehicle number, "OTP: start" 4-digit code, ETA countdown, call (masked) + chat buttons.
- Live captain marker drives along the route to pickup; map auto-fits pickup+captain.
- Chat: free text + quick replies ("I'm here", "Coming in 2 min") with push/in-app delivery.

### 1.5 Trip
- OTP shown to captain at pickup → trip starts → map follows the trip polyline, ETA to destination updates live.
- Share-trip button (live link), SOS/safety kit, support access.
- Fare is fixed at booking (except toll/waiting surcharges itemized at the end).

### 1.6 Payment & completion
- Cash or prepaid (UPI/wallet) chosen **before** booking; cash trips show the amount to pay.
- On completion: itemized receipt (base fare, distance fare, time, discounts, tax), rating screen (stars + captain compliments), tip option, then back to home.

### 1.7 Reliability contract (the "feel")
- Every screen works on flaky networks: requests time out and retry, sockets reconnect and re-sync, nothing hangs forever.
- App restart mid-booking/trip restores state (active trip banner).
- The user can cancel at any stage until trip start; after start, cancel triggers a fee flow.

---

## 2. Rapido CAPTAIN app — canonical flow

### 2.1 Launch → login
- Phone + OTP login (SMS delivered in seconds), documents onboarding, approval gating before first duty.

### 2.2 Duty home
- Single big toggle: **Online/Offline**. Offline = no pings. Online = "You're online, waiting for requests" with earnings summary + map of hotspots.
- Persistent background location while online; foreground-service notification on Android.

### 2.3 Ride offer
- Incoming offer: loud distinct sound, full-screen-ish bottom sheet with **pickup distance, drop distance, fare, earning, user rating** and a countdown to auto-decline.
- Accept → atomically assigned (two captains cannot both win) → duty switches to "on trip".
- Decline → next captain in queue; repeated declines may lower priority.

### 2.4 To pickup
- Map with turn-by-turn option, follow-cam by default; auto "Arrived" suggestion near pickup; **user's OTP is required to start the trip** (captain does NOT know the OTP in advance — it's shown by the rider).
- Call/chat the user from the accepted-trip card.

### 2.5 In trip
- Follow-cam navigation, live ETA, route re-anchoring; end-trip only at destination.
- OTP or geo-fence confirmation at drop (configurable), then fare summary with **captain earning (70% share)**, instant wallet credit, today's totals update live.

### 2.6 Earnings/wallet
- Today/week dashboards, wallet with withdrawal flow, trip history with per-trip payout detail.

### 2.7 Reliability contract
- Ride state survives app kill/restart (active trip restored).
- A network blip must NEVER drop an active trip.
- GPS tracking continues in background during trips; battery-conscious when idle.

---

## 3. Winkget Express — current state vs. Rapido, stage by stage

### 3.1 User app (`App/`)

| Stage | Rapido | Winkget today | Verdict |
|---|---|---|---|
| Launch/gate | Instant, location-permission in context | `index.jsx` gate → login/signup; **fixed today**: was pushing 6 non-existent routes (crash) | ✅ after fix |
| Home | Map + search sheet | `explore` tab: pickup/destination inputs + debounced autocomplete (Google → MapTiler → Nominatim, race-safe), service cards | ✅ parity in shape |
| Destination → fare | Route preview + per-class fare | `ServiceFlowDrawer` (5.6k-line component): fare via backend `/estimate` with client fallbacks for truck/cab; **fixed today**: `.toFixed` crash on malformed fare | ⚠️ works; needs decomposition |
| Book → search | Radar + nearby count | "Finding your captain" overlay: socket + 3 s poll fallback; **fixed today**: socket connect race + reconnect re-subscribe + 20 s request timeouts | ✅ after fixes |
| Assigned card | Captain card + OTP + call/chat | Tracking screens: captain card, OTP display, chat, cancel-with-reason | ⚠️ **fixed today**: `setCaptain is not defined` crash fired exactly when a captain accepted |
| Map/tracking | Live captain marker on route | `RouteMap` WebView+Leaflet renderer (the path the app has actually run on — the native `@rnmapbox/maps` path never built locally: it requires a secret `MAPBOX_DOWNLOADS_TOKEN`, and the library has removed its MapLibre implementation); native port to `@maplibre/maplibre-react-native` is ticketed (PAR-0) | ⚠️ works; native upgrade ticketed |
| Payment | Cash/UPI pre-trip | Cash/COD only: OTP → `confirm-payment` on parcels; no gateway; no rating screen; no tip | ❌ gap (ticketed) |
| Restart restore | Active trip restored | Active-trip banner polls 3 history APIs on mount | ⚠️ works, fragile shape-probing (ticketed) |
| Cancel | Any stage, with reason | Cancel-with-reason modal on all tracking screens + backend guard; **fixed today**: cancel-vs-accept race is now atomic server-side | ✅ after fix |

### 3.2 Captain app (`my-app/`)

| Stage | Rapido | Winkget today | Verdict |
|---|---|---|---|
| Login | Phone+OTP (SMS) | Phone+password or OTP; OTP is 4-digit but **never delivered** (no SMS provider — logged server-side only) | ⚠️ OTP login is dev-only until SMS is wired |
| Duty home | Online toggle + hotspots | On/Off toggle, wallet/earnings header, available-trips board, map; **fixed today**: fake "3 captains online"/hotspots/simulate-button now real-or-dev-only | ✅ after fix |
| Offer | Sound + card + countdown | Swipe drawer + ringtone; **fixed today**: ringtone is bundled locally (was streamed from cold-startable server, effectively silent) | ✅ after fix |
| Accept | Atomic | Backend `findOneAndUpdate` double-guard (captain lock + trip status) with rollback — genuinely atomic | ✅ |
| To pickup | OTP from rider | 4-digit OTP required; **fixed today**: OTPs no longer handed to the captain in the accept response (security hole), resend OTP actually works now (was writing to a field verify never read); legacy trip screen's 6-digit check aligned to 4 | ✅ after fixes |
| Navigation | Follow-cam, TBT | Adaptive follow-cam, dead-reckoning marker animation, Mapbox Directions→ORS→OSRM routing, voice TTS; map renders via the WebView renderer today (native renderer port = PAR-0) | ⚠️ parity after PAR-0 |
| Trip lifecycle | Survives restart | **Fixed today**: active trip is restored via `/trips/active-trip` on startup (was dead code → captain locked at activeTrips=1 with no UI) | ✅ after fix |
| Network blips | Never drops trip | **Fixed today**: poll errors only cancel on definitive 404 (was: any timeout canceled the ride) | ✅ after fix |
| Session teardown | Clean | **Fixed today**: logout now destroys the GPS tracker and the socket (was: background location + reconnect-loop with dead JWT forever) | ✅ after fix |
| Earnings | 70% share, live | Live via `stats:updated` socket; **fixed today**: ₹0 wallet no longer displays total-earnings as balance | ✅ after fix |
| Background GPS | During trips | Adaptive tracker (OFFLINE/AVAILABLE/ACTIVE/BACKGROUND) with expo-task-manager; **fixed today**: duplicate background GPS pipeline on trip-detail screen removed | ✅ after fix |

### 3.3 Backend (`backend/`)

| Contract | Rapido-grade requirement | State today |
|---|---|---|
| Auth | Per-role secrets, short tokens, refresh rotation | One shared JWT secret (rotated today to a strong value locally; **must be rotated on Render too**); refresh accepts ≤30-day-old tokens (ticketed) |
| Ride assignment | Atomic | ✅ atomic double-guard |
| Cancel-vs-accept | Atomic | ✅ fixed today (status-guarded `findOneAndUpdate` in transport/parcel/packers) |
| OTP trust | Rider shows OTP; hashed at rest | ✅ fixed today: plaintext OTPs no longer logged/returned; **remaining**: hash-at-rest for trips, rate-limit verify |
| Sockets | Authenticated, room-isolated | ✅ JWT handshake + server-side room assignment + ride-ownership re-check |
| Ghost captains | Self-healing availability | ✅ fixed today: stale `isActive/socketId` cleared on server boot |
| Errors | Never HTML stack traces, never crash process | ✅ fixed today: global Express error handler + unhandledRejection hooks |
| Secrets in logs | Never | ✅ fixed today: JWT secret log, email/password logs, OTP logs removed |
| Business orders | Authenticated | ✅ fixed today: `next()` no-op auth replaced with real `verifyToken`/`requireRole` |
| Superadmin bootstrap | Fail closed | ✅ fixed today: unset `BOOTSTRAP_SECRET` no longer leaves the endpoint open |
| Payments | Gateway, idempotent | ❌ mock/COD only (ticketed) |

---

## 4. Remaining parity gaps (ranked)

1. **No SMS/OTP delivery** — captain OTP login and any phone-based auth cannot work in production until an SMS provider (MSG91/Twilio) is wired.
2. **No online payments / receipts / rating / tip** — the post-trip experience ends at completion; Rapido's payment + rating loop is absent.
3. **Captain vetting** — signup auto-approves (`isApproved: true`); Rapido gates first duty on document verification.
4. **Matching** — offers broadcast to all nearby captains (first-accept-wins). Rapido-style ranked/sequential assignment with auto-decline countdown is ticketed.
5. **Surge/pricing** — single base+perKm table duplicated across endpoints (transport uses road distance, parcel/packers Haversine → same trip can price differently by endpoint).
6. **Ops surface** — no admin console for disputes/refunds/approvals; superadmin API exists only as endpoints.
7. **Type debt** — user app auth context is `any`-typed (dual-shape `user.id/_id` hacks everywhere); 53 pre-existing style-typing errors in login/signup screens.
8. **Free-tier backend** — Render cold starts (30–60 s) undermine "instant" feel; clients now time out at 20 s and retry, but a paid tier or keep-alive is the real fix.

---

## 5. What "same efficiency and fluency" required today (and was done)

- Every user-app network call now has a 20 s timeout — no infinite spinners on cold-started backend.
- The exact moment a captain accepts no longer crashes the user app.
- The captain app can no longer lose a trip to a network blip, and restores an active trip after app kill.
- Maps render on the WebView renderer that the team has actually been testing (the native `@rnmapbox/maps` path never built without a secret token — removed from the build; the native upgrade path via `@maplibre/maplibre-react-native` is ticketed).
- The ride ringtone plays instantly from a bundled asset.
- Logout is clean; no ghost GPS, sockets, or fabricated data in production UIs.
