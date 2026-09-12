# Winkget Express — Project Portfolio Summary

**Avanish Upadhyay** · Founding Engineering Intern, Winkget Express Limited Technologies
**Timeline:** October 2025 → July 2026 (foundation) + an intensive 2-month production campaign (May–July 2026) · 44 commits · ~370 files authored

---

## 1. What Winkget Express Is

Winkget Express is a **logistics and mobility platform** — an Uber/Rapido-style product for six on-demand services, built as a real production system with two native mobile apps, a real-time dispatch backend, and live deployment:

| Service | What it does |
|---|---|
| 🛵 Local Parcel | Same-city package pickup & delivery |
| 🚛 Truck Booking | Intra-city goods transport (E Loader → Tata Ace → Boleno Pickup) |
| 🇮🇳 All-India Parcel | Inter-city consignment delivery |
| 🚕 Cab Booking | Mini / Sedan / SUV / Premium rides |
| 🏍️ Bike Ride | Point-to-point bike taxis |
| 📦 Packers & Movers | Full house-shifting jobs with item-level pricing |

A **customer** books a service from a live map; the platform geospatially matches and dispatches the nearest available **captain** (driver-partner) of the right vehicle type; both sides track the trip in real time on the map, chat in-app, and verify handoffs with **pickup and drop OTPs**. Captains earn 70% of every fare with a live earnings dashboard.

The system is deployed at `https://winkgetexpress-lk56.onrender.com`, with the captain app shipped through EAS builds under the Android package `com.winkgetexpress.agent`.

---

## 2. My Role

I joined as an intern and **built the Captain (driver-partner) platform from zero** — I created the first Agent data model in October 2025, built the entire captain mobile app, the captain side of the backend, and the real-time dispatch layer. In the final two months I led the platform-wide **maps, real-time location, and production-hardening campaign** across both apps and the backend.

**What I own end-to-end (single author):**
- **Captain mobile app** (`frontend/WinkgetExpress/my-app`) — ~25,600 LOC of TypeScript/React Native, 26 of 39 commits. 10 production screens.
- **Captain backend domain + real-time layer** (`backend/WinkgetExpress` sockets, captain controllers/routes/models) — top contributor to the Express backend; 100% of the Socket.IO layer.
- **Platform maps & location infrastructure** — a 9-phase engineering campaign (documented phase-by-phase in `MAPS_IMPLEMENTATION_STATE.md`) covering map rendering, road routing, adaptive tracking, the real-time location pipeline, Redis GEO dispatch, turn-by-turn navigation, and ride-lifecycle hardening across **both** mobile apps.

**Shared team product with major contributions from me:**
- **Customer app** (`frontend/WinkgetExpress/App`, ~20,600 LOC) — a team build from the intern cohort where I am a top-2 contributor (16 commits): the live captain-tracking pipeline, map components, places autocomplete service, service booking flow, and the July 2026 maps/routing overhaul.

This document covers the whole Express system; my personal ownership is as flagged above.

---

## 3. System Architecture

```
┌──────────────────────┐        ┌──────────────────────┐
│   CUSTOMER APP       │        │   CAPTAIN APP        │
│  React Native (JS)   │        │  React Native (TS)   │
│  Expo 54 · RN 0.81   │        │  Expo 54 · RN 0.81   │
│  Mapbox / Leaflet    │        │  Mapbox / Leaflet    │
│  ~20.6k LOC          │        │  ~25.6k LOC          │
└─────────┬────────────┘        └─────────┬────────────┘
          │ REST (axios)                  │ REST (axios)
          │ Socket.IO /  (root ns)        │ Socket.IO /captain (own ns)
          ▼                               ▼
┌─────────────────────────────────────────────────────────┐
│                    NODE.JS / EXPRESS                      │
│                                                           │
│  REST API (~90 endpoints, 13 routers)                     │
│  ├─ /api/auth            user JWT auth                    │
│  ├─ /api/v1/captain/*    captain auth, trips, wallet,     │
│  │                       docs, stats (my domain)          │
│  ├─ /api/transport       rides                            │
│  ├─ /api/parcels         parcel + all-india               │
│  ├─ /api/packers         packers & movers                 │
│  ├─ /api/captain-matching instant dispatch                │
│  └─ /api/chat            ride-scoped messaging            │
│                                                           │
│  REAL-TIME: Socket.IO, 2 namespaces, ~20 event types,     │
│  server-assigned rooms w/ ownership verification          │
│                                                           │
│  DISPATCH: Redis GEO (GEOADD/GEOSEARCH) + Mongo $nearSphere│
│  fallback · Expo Push fan-out · OSRM/ORS/Mapbox routing   │
└──────────────┬──────────────────────┬─────────────────────┘
               ▼                      ▼
        MongoDB (Atlas)          Redis (optional cache/GEO,
        11 Mongoose models,      graceful degradation)
        2dsphere indexes
```

---

## 4. The Captain App — my flagship deliverable (~25.6k LOC, TypeScript)

A complete driver-partner product: onboarding → earning, everything in one app.

### 4.1 Screens
| Screen | What it does |
|---|---|
| **Auth + Onboarding** (1,094 ln) | Password or phone-OTP login; captain signup with vehicle type (bike/truck/cab), vehicle subtype (Tata Ace, Bolero Pickup, SUV, Premium…), and services-offered selection — validated against a vehicle→services matrix on both client and server |
| **Home / Cockpit** (4,456 ln) | On-Duty toggle, live map, nearby-trips board sorted by distance, alarmed trip-offer drawer, full active-trip control sheet, stat chips (earnings/rating/trips), demand hotspots with surge multipliers, in-app chat |
| **Earnings** (1,422 ln) | Today/week/month/year/total filters, custom SVG bar charts, wallet balance, 70%-share breakdown, transaction history |
| **Trip Detail** (760 ln) | Full trip execution state machine, pickup/drop OTP modals, turn-by-turn navigation, auto-arrival geofence (100 m), background location task |
| **Trips** (549 ln) | Paginated history across all 3 trip verticals with normalization |
| **Profile** (1,290 ln) | Document vault (license, RC, insurance, photos → Cloudinary), vehicle info, theme toggle |
| **Chat** (266 ln) | Ride-scoped captain↔customer chat, optimistic send with rollback |
| **Help** (1,149 ln) | Categorised searchable FAQ accordion + support tickets |

### 4.2 Engineering I'm proudest of

**a) Custom in-app turn-by-turn navigation (built from scratch).**
The standalone Mapbox Navigation SDK conflicted with `@rnmapbox/maps` versions (I first built a Kotlin native module bridging it — `MapboxNavigationModule.kt` — then made the call to replace it with a pure-TypeScript engine). The result (`lib/navigation.ts`, `lib/mapMatching.ts`, `hooks/useNavigation.ts`, `NavigationOverlay.tsx`):
- Consumes real Mapbox Directions maneuvers; advances steps at a 30 m threshold.
- **Off-route detection** (>90 m for 3 consecutive fixes) with **automatic rerouting**.
- **Two-stage voice guidance** via `expo-speech` — "In 500 meters, turn left…" then a close prompt at 90 m.
- **Road-snapping engine**: orthogonal projection of GPS fixes onto polyline segments with heading-aware disambiguation (a >90° bearing penalty for double-back roads) and an O(1)-amortized spatial cursor for 5,000-point routes.
- Seamless pickup→drop destination handoff mid-trip without restarting the session.

**b) Battery-aware adaptive location tracking** (`lib/captainLocation.ts`, 440 ln).
A 4-state machine (`OFFLINE / AVAILABLE / ACTIVE / BACKGROUND`), each with its own GPS policy (15 s/50 m idle vs 3 s/5 m on-trip) **and** its own server emit-throttle (30 s/100 m idle vs 5 s/10 m active). Handoff to background via `expo-task-manager` with an Android foreground-service notification; serialized idempotent state transitions; stale/invalid fix rejection.

**c) 60 fps map rendering without React re-renders.**
`MapMapbox.tsx` (875 ln) updates vehicle puck, camera, and route layers **imperatively through rAF-driven ShapeSource updates**; the animated-marker engine (`useAnimatedLocation.ts`) runs a rAF state machine with GPS noise filtering (<2 m), velocity estimation, adaptive easing, heading smoothing along the shortest angular path, and **dead-reckoning prediction for up to 2 s after GPS loss**.

**d) An alarm system captains can't miss.**
New trip offers trigger a looping ringtone (`expo-av`, iOS silent-mode override), haptics, a MAX-importance Android notification channel with vibration patterns, an animated spring offer drawer with drag-to-dismiss — and dismissed offers are **queued** (FIFO + job board) so nothing is lost. While on a trip, everything is suppressed server-side (409 on double-accept) and client-side.

**e) Reliability layering.**
Socket events + a `captain:sync` reconnect handshake + 15 s trip-status polling (catches cancellations whose socket event was missed) + 20 s nearby-trips polling + AppState-resume re-sync. API layer with request deduplication, TTL caching with targeted invalidation, 401→refresh-token→retry→logout interception, and SecureStore token storage. Hardware back is blocked during active trips.

---

## 5. The Real-Time Dispatch Backend (my domain)

Node.js + Express + Socket.IO + MongoDB + Redis, ~7,400 LOC in the Express domain, **~90 REST endpoints**, 11 Mongoose models, 2 socket namespaces, ~20 event types.

### 5.1 Real-time architecture
- **`/captain` namespace** with its own JWT auth middleware that loads the full captain document — **rooms are assigned server-side only** (`captain_{id}`, `vehicle_{type}`, `vehicle_subtype_{subtype}`, `available_captains` only when approved and idle). A client-supplied `captain:join` was deliberately removed so rooms can never be spoofed from client input.
- **Root namespace** rooms (`ride:{id}`, `user:{id}`) verify **ride ownership against the database** before joining.
- **Location streaming pipeline**: validates every fix (coordinate ranges, stale/out-of-order timestamps clamped against future spoofing +60 s), throttles DB writes to once per 30 s or 50 m of movement, fans out `captain:live-location` to the ride room, and maintains the captain's Redis GEO position.
- **Graceful disconnect**: 30 s grace timer before marking a captain offline (reconnect cancels it), never while they hold an active trip.

### 5.2 Geospatial dispatch
- **Redis GEO** (`GEOADD`/`GEOSEARCH`) as the hot path for nearby-captain discovery, with per-captain metadata keys and freshness TTLs (2-min window), plus a second-pass DB verification that evicts ghost entries (stale/offline/busy captains).
- **Full MongoDB `$nearSphere` fallback** whenever Redis is unavailable (with cache-disable after repeated failures) — the dispatch system degrades, it never dies.
- Expo **push fan-out** to nearby captains: chunked, geo-filtered (`$nearSphere` 15 km) by vehicle type/subtype and availability.

### 5.3 Trip lifecycle & correctness
- Full lifecycle across three verticals (Transport / Parcel / Packers & Movers) + a normalized `Trip` model: `pending → accepted → reached_pickup → in_progress/in_transit → completed/delivered/cancelled`.
- **Atomic trip claims** — `findOneAndUpdate({status:'pending', captainRef:null})` prevents double-accept race conditions; a paired **atomic `activeTrips` 0→1 captain lock** (HTTP 409 when busy) with rollback and negative-clamping.
- **Dual OTP verification**: pickup and drop codes generated server-side, stored as **SHA-256 hashes**, compared with `crypto.timingSafeEqual`, with expiry and attempt counters. A test bypass exists only under `NODE_ENV=test`.
- **Road distance**: OSRM → OpenRouteService → Haversine×1.4 fallback chain drives server-side fare estimation with per-service distance caps (bike 30 km, cab 100 km, truck/all-india unlimited).
- **Earnings engine**: 70% captain share credited atomically on completion (`$inc`), aggregate stats via Mongo `$group` across all trip collections, Redis-cached with targeted invalidation.

### 5.4 Production hardening (documented "Issue #1–12" security pass)
- Rate limiting: auth 20/15 min, OTP 5/5 min (dual-layer).
- Helmet, strict CORS allowlists, and **fail-closed Socket.IO CORS** — the server refuses to boot in production without `SOCKET_CORS_ORIGIN`.
- Captain identity always taken **from the JWT, never the request body** (anti-spoofing on trip accept).
- Users restricted to cancel-only status transitions; `captainRef` assignment stripped from all user input; owner checks on every resource fetch; soft-delete cancellations preserve audit trails.
- OTP fields projected out of every history/tracking response; refresh-token flow with a 30-day max token age; bootstrap-secret-guarded superadmin creation.

---

## 6. Customer App Contributions (~20.6k LOC, team build)

Within the intern cohort's customer app, I personally drove the **maps, routing, and tracking layer**:
- **Live captain tracking pipeline**: `useCaptainTracking` subscribes to `captain:live-location` on ownership-verified `ride:{id}` rooms, drops out-of-order GPS fixes by timestamp, and re-subscribes automatically on socket reconnect — raw 1 Hz server positions feed a 60 fps interpolated, heading-aware map puck (`RouteMapMapbox.jsx`).
- **Places autocomplete** (`services/places.js`, 489 ln): Google Places (New) with **session tokens** (autocomplete + details billed as one session), MapTiler → Nominatim fallback chain, AbortSignal timeouts, normalized place model.
- **Booking funnel** (`ServiceFlowDrawer.jsx`): animated multi-step drawer — service select → per-vertical detail flows (package size/category/receiver; vehicle selection; house-size item slider) → fare review → booking — with per-service validation and distance caps.
- **Three tracking screens** (parcel / transport / packers, ~3,200 ln combined): live status timelines, captain marker, OTP share UX, REST polling fallback, chat entry.
- **Map abstraction**: a dispatcher pattern renders native Mapbox when available and a WebView+Leaflet renderer otherwise, under an identical props contract — the map never blanks, in Expo Go or production.

---

## 7. The Two-Month Production Campaign (May–July 2026)

26 commits in the final window, executed as a **9-phase engineering program** (documented per-phase in `MAPS_IMPLEMENTATION_STATE.md`, ~140 KB of engineering state):

| Phase | Delivered |
|---|---|
| 0 | Forensic architecture audit of the entire repo |
| 1 | User location + Google Places integration (customer app) |
| 2 | Mapbox map infrastructure, both apps, with graceful fallback |
| 3 | Road routing / distance / ETA via Mapbox Directions → ORS → OSRM |
| 4 | Captain adaptive (battery-aware) location tracking |
| 5 | Real-time captain location pipeline (throttled, validated, fanned out) |
| 6 | Redis GEO nearby-captain discovery with Mongo fallback |
| 7 | Turn-by-turn navigation (native Kotlin module first, then pure-JS engine) |
| 8 | Ride lifecycle & cancellation hardening |
| 9 | Adversarial production audit + build verification |

Highlights of the hardening work in this window: fixed captain-vehicle mismatched dispatch (SUV captains receiving truck requests), rewrote earnings endpoints with real aggregations, solved a JWT token-format mismatch, added backend rate limiting, eliminated captain-trip-blocking bugs, rebuilt the alarm + map UI, and shipped the Mapbox build-auth fix for EAS.

Every phase shipped behind feature dispatchers so nothing regressed: native Mapbox → WebView/Leaflet; Mapbox routing → ORS → OSRM; sockets → polling. Lint-clean (0 new warnings), `expo-doctor` 18/18 on both apps.

---

## 8. Tech Stack

| Layer | Technologies |
|---|---|
| Mobile | React Native 0.81, Expo SDK 54, TypeScript, expo-router v6, React Compiler, Reanimated, Gesture Handler, Bottom Sheets |
| Maps & Navigation | @rnmapbox/maps, Mapbox Directions, OpenRouteService, OSRM, Leaflet (fallback), expo-location, expo-task-manager, foreground services, expo-speech (voice guidance) |
| Real-time | Socket.IO 4 (namespaces, server-assigned rooms, reconnect sync) |
| Backend | Node.js, Express, JWT auth (access + refresh), bcrypt, Helmet, express-rate-limit |
| Data | MongoDB (Mongoose 8, 2dsphere geo-indexes, compound indexes, aggregations), Redis (ioredis — GEO + TTL caching, graceful degradation) |
| Infra & Services | Render deployment, MongoDB Atlas, Cloudinary (document/avatar uploads), Expo EAS builds (APK/AAB, signed keystore), Expo Push Notifications |
| Engineering practice | Race-safety (AbortControllers, atomic DB claims), polling fallbacks for sockets, phased delivery with runtime dispatchers, adversarial self-audit |

---

## 9. Numbers

- **~46,000 LOC** of mobile app code across two production apps (≈25.6k captain + ≈20.6k customer)
- **~90 REST endpoints** · **11 data models** · **2 socket namespaces · ~20 real-time event types**
- **10 screens** built solo in the captain app; 3 tracking screens + booking funnel + places service driven in the customer app
- 6 live service verticals on one dispatch engine; 3 map renderers; 3 routing providers — all behind automatic fallbacks
- Complete OTP-verified trip lifecycle, from `new-trip` ringtone to 70% earnings credit

---

## 10. Interview Talking Points (the hard problems)

1. **"How do you prevent two captains accepting the same trip?"** — Atomic `findOneAndUpdate` claims + an atomic activeTrips counter lock with 409s, rollback, and clamping; plus UI-level offer suppression during active trips.
2. **"Why did you build navigation yourself instead of using Mapbox's Navigation SDK?"** — SDK version conflict with `@rnmapbox/maps`; I first bridged a native Kotlin module, then replaced it with a TS engine (step advancement, off-route rerouting, two-stage voice prompts, road-snapping) — a more controllable, smaller-APK result.
3. **"How do you keep a driver's GPS live without killing the battery?"** — A 4-state tracking machine with per-state GPS and emit-throttle policies, foreground service only during active trips, and server-side write throttling (30 s / 50 m).
4. **"How do you keep the map at 60 fps with 1 Hz GPS input?"** — Imperative rAF-driven native-map updates (zero React re-renders), interpolation with dead reckoning for gaps, and noise/heading filters.
5. **"What happens when Redis, the socket, or Mapbox dies?"** — Everything has a fallback path: Mongo `$nearSphere` for GEO, polling for sockets, Leaflet WebView for maps, ORS/OSRM for routing. The product degrades; it doesn't fail.
6. **"How did you harden it for production?"** — A documented 12-issue adversarial pass: rate limits, fail-closed socket CORS, JWT-only captain identity, hashed timing-safe OTPs, room-join ownership checks, cancel-only user transitions, OTP projection from responses.

---

*Generated from a full repository audit: git authorship analysis (44 commits, Oct 2025 → Jul 2026), line-level review of the backend (`backend/WinkgetExpress`), the captain app (`frontend/WinkgetExpress/my-app`), and the customer app (`frontend/WinkgetExpress/App`), plus the phase-by-phase engineering log in `MAPS_IMPLEMENTATION_STATE.md`.*
