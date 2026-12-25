# MAPS IMPLEMENTATION STATE

> Cross-phase implementation state for the Winkget Express maps/location work.
> This file is written and maintained per `MAPS_IMPLEMENTATION_RULES.md` (PHASE EXECUTION RULE).
> Phase 0 was AUDIT ONLY. No application functionality was modified.

---

## 0. PHASE STATUS

| Phase | Title | Status | Feature verification |
| --- | --- | --- | --- |
| 0 | Forensic Architecture Audit | COMPLETE | N/A (audit only) |
| 1 | User Location + Google Places (User App) | COMPLETE | IMPLEMENTED — CREDENTIAL REQUIRED |
| 2 | Mapbox Map Infrastructure (User + Captain) | COMPLETE | IMPLEMENTED — DEVICE & CREDENTIAL VERIFICATION REQUIRED |
| 3 | Road Routing, Distance & ETA (Mapbox Directions) | COMPLETE | IMPLEMENTED — CREDENTIAL REQUIRED |
| 4 | Captain Adaptive Location Tracking | COMPLETE | IMPLEMENTED — DEVICE VERIFICATION REQUIRED |
| 5 | Real-Time Captain Location Pipeline | COMPLETE | IMPLEMENTED — DEVICE VERIFICATION REQUIRED |
| 6 | Redis GEO Nearby Captain Discovery | COMPLETE | IMPLEMENTED — REDIS + DEVICE VERIFICATION REQUIRED |
| 7 | Native Captain Turn-by-Turn Navigation | COMPLETE | IMPLEMENTED — NATIVE BUILD + CREDENTIAL VERIFICATION REQUIRED |
| 8 | Ride Lifecycle & Cancellation Hardening | COMPLETE | IMPLEMENTED — DEVICE VERIFICATION REQUIRED |
| 9 | Adversarial Production Audit & Build Verification | COMPLETE | IMPLEMENTED — DEVICE VERIFICATION REQUIRED |
| 10 | Captain Navigation Map (Mapbox GL JS in WebView) + Captain Chat Completion | COMPLETE | IMPLEMENTED — BROWSER-VERIFIED; DEVICE VERIFICATION RECOMMENDED |

Last updated by: Phase 10 — Captain Navigation Map (Mapbox GL JS in WebView) + Captain Chat Completion.

> Phase 2 feature verification = **IMPLEMENTED — DEVICE & CREDENTIAL VERIFICATION REQUIRED**:
> all Mapbox map-rendering infrastructure is built and passes lint (0 new
> warnings), expo-doctor (18/18 both apps), and config-resolution validation;
> heading math is unit-checked (correct 359°→0° shortest-path). However native
> Mapbox rendering itself could NOT be runtime-verified in this environment — it
> needs the user's Mapbox secret download token (`MAPBOX_DOWNLOADS_TOKEN`) in EAS
> to build the proprietary SDK, plus a dev-client/standalone build to run (it
> cannot run in Expo Go). The app is protected by a runtime dispatcher that falls
> back to the proven WebView renderer whenever Mapbox native + token are absent,
> so nothing breaks until verified on a device.

---

## 1. REPOSITORY ARCHITECTURE DISCOVERED

### 1.1 Path discrepancy vs. MAPS_IMPLEMENTATION_RULES.md (rule "Verify documented assumptions against repository reality")

The rules document the apps as `Frontend/my-app`, `Frontend/App`, `Backend/WinkgetExpress`.
The **actual** on-disk paths are nested one level deeper and use lowercase roots:

| Rule identity | Documented path | ACTUAL path |
| --- | --- | --- |
| Captain App | `Frontend/my-app` | `frontend/WinkgetExpress/my-app` |
| User App | `Frontend/App` | `frontend/WinkgetExpress/App` |
| Shared backend | `Backend/WinkgetExpress` | `backend/WinkgetExpress` (composed under top-level `backend/server.js`) |

Any future rule text saying `Frontend/...` or `Backend/...` MUST be mapped to the real paths above.

### 1.2 Top-level layout

- `frontend/WinkgetExpress/`
  - `my-app/` — **Captain App** (slug `captain-platform`, package `com.winkgetexpress.agent`). Has native `android/` prebuild + `expo-dev-client`. Uses dev/APK builds.
  - `App/` — **User App** (slug `App`, package `com.akash_gupta05.App`). No native prebuild dir. Expo Go-compatible surface + EAS APK builds.
  - `Website/` — admin/business web (React; uses browser `navigator.geolocation`). Out of scope for ride flow.
- `frontend/WinkgetBusiness/` — **separate** Business/merchant app + backend. NOT part of the Captain/User ride flow. Must not be touched by maps phases unless explicitly scoped.
- `backend/`
  - `server.js` — **the single Express bootstrap** (entrypoint, `node server.js`).
  - `WinkgetExpress/` — the ride/captain/user domain (config, controllers, middleware, models, routes, sockets, utils).
  - `WinkgetBusiness/` — merchant domain mounted under `/api/business/*`.
- Stray artifacts at repo root: `fix12.js`…`fix19.js`, many `*_FINAL.md`/`*_STATUS.md` files, `commit_final*.sh`, JVM `hs_err_pid*.log` files inside `my-app/`. These signal a noisy change history; they are not part of the app runtime but indicate prior instability.

### 1.3 Platform / SDK versions

| Item | Captain App (`my-app`) | User App (`App`) | Backend |
| --- | --- | --- | --- |
| Expo SDK | `^54.0.13` | `~54.0.35` | n/a |
| React Native | `0.81.5` | `0.81.5` | n/a |
| React | `19.1.0` | `19.1.0` | n/a |
| New Architecture | enabled (`newArchEnabled: true`) | enabled | n/a |
| Router | `expo-router` ~6 | `expo-router` ~6 | n/a |
| Realtime | `socket.io-client` ^4.8.1 | `socket.io-client` ^4.8.1 | `socket.io` ^4.8.1 |
| Runtime | Node (CommonJS, `nodemon`) | — | — |
| DB | — | — | **MongoDB** via mongoose 8 (`dbName: 'winkget'`) |
| Cache | — | — | Redis via `ioredis` ^5.11.0 (optional, graceful degradation) |
| Maps lib | `react-native-maps` 1.20.1 | `react-native-maps` 1.20.1 | — |
| Location | `expo-location` ~19.0.8 | `expo-location` ~19.0.8 | — |
| Background tasks | `expo-task-manager` ~14.0.9 (DEAD — see §6) | not installed | — |
| Dev client | `expo-dev-client` ~6.0.16 | not installed | — |
| Auth | JWT (captain) | JWT (user) + `@supabase/supabase-js` present | `jsonwebtoken` |

> Note: `@supabase/supabase-js` is present in BOTH apps' package.json. No Supabase server config was found in `backend/`. Treat as dormant/legacy unless a later phase proves otherwise.

---

## 2. EXISTING MAPS ARCHITECTURE (source of truth — per rule #1)

The preferred stack in `MAPS_IMPLEMENTATION_RULES.md` §12 is **aspirational**. What is actually implemented today is:

| Layer | Preferred (rule #12) | ACTUALLY IMPLEMENTED | Location |
| --- | --- | --- | --- |
| Map rendering | Mapbox | **`react-native-maps`** + **MapTiler** raster tiles (`api.maptiler.com/maps/streets/512/{z}/{x}/{y}.png`) | User: `App/app/(tabs)/explore.jsx`, `App/components/ServiceFlowDrawer.jsx`; Captain: via `react-native-maps` |
| User location search | Google Places API | **MapTiler Geocoding API** with **Nominatim (OSM) fallback** | `App/services/parcelService.js`, `my-app/services/parcelService.js` |
| Place details | Google Places API | MapTiler/Nominatim geocode result only | same |
| Geocoding / reverse geocoding | Google Maps Platform | Client: `expo-location` `reverseGeocodeAsync`; Geocoding via MapTiler/Nominatim | Captain: `my-app/app/(tabs)/home.tsx`; services above |
| Road routing | Mapbox routing APIs | **OpenRouteService (ORS)** primary + **OSRM public** fallback (client-side) | `App/utils/routing.js`, `my-app/lib/routing.ts` |
| Captain turn-by-turn navigation | Mapbox Navigation SDK | **NOT IMPLEMENTED** (no navigation SDK at all) | — |
| Device location | Expo/native | `expo-location` | both apps |
| Realtime | existing Socket.IO | **Socket.IO** (confirmed — single existing infra, with duplicates, see §7) | both apps + backend |
| Nearby captain discovery | Redis GEO | **MongoDB `$nearSphere` on `2dsphere` index** | `backend/WinkgetExpress/utils/notificationService.js`, `controllers/captain.trip.controller.js` |
| Persistent spatial data | PostgreSQL/PostGIS | **MongoDB** (GeoJSON Point on `Captain.location`) | `models/Captain.model.js` |

Decision anchor (rule #13): ORS, MapTiler, react-native-maps, and MongoDB geospatial are the **existing production-grade equivalents**. A maps phase must not force-rewrite them without explicit approval. Replacing them is a large architectural change, not a phase task.

### 2.1 Routing detail (client-side)

Both `App/utils/routing.js` and `my-app/lib/routing.ts` are functionally identical:
- POST `https://api.openrouteservice.org/v2/directions/driving-car` with `Authorization: <ORS key>` and `coordinates: [[lng,lat],[lng,lat]]`.
- Parse `data.routes[0]` → `{ coordinates: [{lat,lng}...], distanceKm: summary.distance/1000, durationMin: summary.duration/60 }`.
- On any ORS failure or missing key → fall back to **OSRM public demo server** `https://router.project-osrm.org/route/v1/driving/...` (shared free instance — NOT production-grade; risk).
- Returns `null` if both fail (no Haversine fallback inside the routing module).

### 2.2 Distance/fare discrepancy (rule #20 — important)

- **Client route distance/ETA:** from a real road routing provider (ORS/OSRM). ✅
- **Server fare/distance:** `backend/WinkgetExpress/controllers/transportController.js` computes `distanceKm = calculateDistance(pickup, destination) * 1.4` — i.e. **Haversine × 1.4 "road multiplier"** in `utils/geo.js`. ❌ Not from a routing provider.
- Net effect: the polyline the user sees (ORS) and the km the backend charges (Haversine×1.4) **diverge**. Rule #20 says actual trip distance/ETA must come from a road routing provider; the backend currently violates this for fare computation.

### 2.3 Dead / vestigial dependencies

- `react-native-google-places-autocomplete` ^2.5.1 is installed in **Captain App** but **never imported/used** anywhere (grep confirmed zero usages). Real place search uses MapTiler/Nominatim.
- `expo-task-manager` is installed and `lib/backgroundLocation.ts` defines a task, but the module is imported by nothing → background location is dead code (see §6).

---

## 3. USER LOCATION FLOW (User App)

Authoritative entrypoint: `App/components/ServiceFlowDrawer.jsx` (the single orchestrator for pickup/drop/estimate/create), assisted by `App/app/(tabs)/explore.jsx`.

1. **Current location:** one-shot only.
   - `App/app/(tabs)/explore.jsx:116` → `Location.requestForegroundPermissionsAsync()` then `Location.getCurrentPositionAsync({})`. No continuous watcher in the User App.
2. **Pickup / drop selection:** text search via MapTiler geocoding (with Nominatim fallback) in `App/services/parcelService.js` (~line 90). Pickup defaults to current location. No Google Places.
3. **Route calculation:** `App/utils/routing.js` `fetchRoute(from,to)` (ORS→OSRM) returns polyline + `distanceKm` + `durationMin`. Used only for map display, not for fare.
4. **Fare estimate:** client calls backend `/api/{transport|parcels|packers}/estimate`. Backend estimate uses Haversine×1.4 (`transportController.estimate`). Client also has local `estimateFareKm`/`haversineKm` in `App/utils/fareCalculator.js` as an offline fallback.
5. **Ride creation:** `App/services/{transport,parcel,packers}Service.js` → POST `/api/{type}/create` (auth cookie/JWT). Server creates doc with `status:'pending'`, then `notifyCaptainsNew{Transport,Parcel,Packers}` broadcasts to captains (see §5/§7).
6. **User subscribes to ride room:** after create, `ServiceFlowDrawer.jsx:1604` emits `user:subscribe-ride { rideId }` (joins `ride:${rideId}`) and listens for `ride:search-update`, `ride-accepted`, `ride-updated` (also re-subscribed on tracking screens).
7. **GAP — user captain tracking:** the User App has **no listener for `captain:location:update`** and never joins `track:${captainId}` (grep returned zero). Realtime captain movement is therefore NOT shown to the user via socket (the captain tracking stage is effectively broken/unimplemented on the user side).
8. **GAP — cancellation:** the User App has **no listener for `ride-cancelled`** (grep returned zero). The user is not notified over socket when a ride is cancelled.

---

## 4. CAPTAIN LOCATION FLOW (Captain App)

Authoritative entrypoint: `my-app/app/(tabs)/home.tsx`. Socket module: `my-app/lib/socket.ts` (the GOOD one).

1. **Auth + connect:** on OTP verify (`app/(auth)/verify-otp.tsx`) and login (`app/(auth)/index.tsx`) → `connectSocket()` from `lib/socket.ts` opens `${API_BASE}/captain` namespace, `transports: ['websocket']`, `auth: { token }`. Vercel is short-circuited (socket disabled there).
2. **Rooms joined automatically by server** (captain ns): `captain_${captainId}`, `vehicle_${vehicleType}`, `vehicle_subtype_${vehicleSubType}`, and `available_captains` only if `isApproved && activeTrips===0`.
3. **Foreground location watch (the real path):** `home.tsx:462` → `Location.watchPositionAsync({ accuracy: High, timeInterval: 5000, distanceInterval: 10 })`, gated by `isOnline`. Each fix:
   - validates coords (`validateCoordinate`),
   - updates local `currentLocation`,
   - reverse-geocodes for city (throttled: >60s OR >500m) via `Location.reverseGeocodeAsync`,
   - emits `updateLocation { lat, lng }` via `emitLocationUpdate` when online.
4. **One-shot reads:** `components/TripModal.tsx:74` and `app/trip/[id].tsx:92` do `getCurrentPositionAsync` (High) for trip-specific actions.
5. **Server handling of `updateLocation`** (`sockets/captain.socket.js`):
   - Throttled DB write (≥30s OR ≥50m Haversine) → `Captain.location = { type:'Point', coordinates:[lng,lat] }`.
   - **Always** broadcasts `captain:location:update { lat, lng }` to room `track:${captainId}` (no DB write for the realtime fan-out).
   - ACKs captain with `locationUpdated { success }`.
6. **Duplicate listener (rule drift):** captain ns also handles `captain:location` with identical logic to `updateLocation`. Background task emits `captain:location`; foreground emits `updateLocation`.
7. **Trip acceptance/completion:** captain uses **HTTP** (authoritative): `captainTripApi.accept/reachedPickup/verifyOtp/reachedDestination/verifyDropOtp`. `app/trip/[id].tsx` additionally emits socket `tripAccepted`/`tripCompleted` (non-authoritative echoes — they do NOT write DB; see §5).

### 4.1 Adaptive tracking assessment (rule #23)

Current behavior is NOT adaptive:
- OFFLINE: no tracking (watcher gated by `isOnline`). ✅ roughly matches rule.
- AVAILABLE: `watchPositionAsync` with **`Accuracy.High`**, 5s/10m — this is navigation-grade, not "moderate". ⚠️
- ACTIVE RIDE: same High-accuracy watcher; no further escalation and no guaranteed persistence when navigating away from `home.tsx`. ⚠️
- BACKGROUND ACTIVE RIDE: `lib/backgroundLocation.ts` exists but is **dead code (imported nowhere)**; Android `ACCESS_BACKGROUND_LOCATION` permission is NOT declared in `app.json`; the `expo-location` plugin is not given `locationAlwaysPermission`. ❌ effectively unimplemented.

---

## 5. RIDE LIFECYCLE (authoritative — rule #3/#8: do not duplicate)

### 5.1 Three trip models, one logical lifecycle

Backend persists three Mongoose models under DB `winkget`:
- `models/Transport.js` (bike/cab/truck "transport" = bike_ride / cab_booking / intra_truck)
- `models/Parcel.js` (local_parcel / all_india_parcel)
- `models/PackersMove.js` (packers_movers)

All three share the same status graph and the same socket room conventions. A ride is identified by its Mongo `_id`; the `type` discriminator (`transport|parcel|packers`) is required by the captain endpoints.

### 5.2 Authoritative state machine (HTTP, captain-auth via `protectCaptain`)

Implemented in `backend/WinkgetExpress/controllers/captain.trip.controller.js`:

```
pending
  ──(POST /api/v1/captain/trips/:type/:id/accept  → acceptTrip)──▶ accepted
                                                                    │ emits ride-accepted + ride-updated to ride:${id}
accepted
  ──(POST .../reached-pickup   → reachedPickup)──▶ reached_pickup
                                                    │ emits ride-updated
reached_pickup
  ──(POST .../verify-otp       → verifyTripOtp)──▶ in_progress (transport) | in_transit (parcel/packers)
                                                   │ emits ride-updated ; OTP '0000' = test bypass
in_progress / in_transit
  ──(POST .../reached-destination → reachedDestination)──▶ completed (transport) | reached_destination (parcel/packers)
                                                            │ transport: settles earnings (70% captain / 30% platform),
                                                            │   $inc activeTrips-1 todayTrips+1 todayEarnings, emits stats:updated
                                                            │ parcel/packers: still needs drop OTP
reached_destination (parcel/packers)
  ──(POST .../verify-drop-otp → verifyDropOtp)──▶ delivered
                                                   │ settles earnings, emits ride-updated + stats:updated
skip/reject
  ──(POST .../skip → skipTrip)──▶ pushes {captainRef, reason, at} to trip.rejectedBy,
                                  emits ride:search-update { tripId, nearbyCaptains, totalNotified, rejections }
```

Notes:
- `acceptTrip` is **atomic** (`findOneAndUpdate` with `{ _id, status:'pending', captainRef:null }`) → safe against double-accept. ✅
- Captain identity comes from `req.captain` (authenticated `protectCaptain`), not from client body. ✅ (rule #25)
- `transportController.updateStatus` (user-facing, `PUT /api/transport/:id/status`) lets the **user** set status/captainRef — odd and security-relevant, but existing.

### 5.3 Socket-only echoes (non-authoritative — drift risk)

`sockets/captain.socket.js` also handles `tripAccepted(tripId)` and `tripCompleted(tripId)` directly from the captain socket. These emit `ride-accepted`/`ride-updated` to `ride:${tripId}` AND `trip:cancelled { reason:'accepted_by_other' }` to `available_captains`, **without writing to the DB**. The authoritative path is the HTTP controller above. If a captain ever uses the socket event instead of HTTP, the DB will not advance. Risk for rule #3 (second lifecycle).

### 5.4 Cancellation

`{transport|parcel|packers}Controller.cancelRide` (DELETE `/api/{type}/:id`, user-auth):
- decrements assigned captain's `activeTrips` (clamped at 0), clears cache,
- **hard-deletes** the trip document,
- emits to **user**: `ride-cancelled { rideId }` to `ride:${id}`,
- emits to **captains**: `trip:cancelled { tripId, reason:'cancelled_by_user' }` to `captain_${captainId}` AND `trip:cancelled { tripId, reason:'cancelled' }` to `available_captains` (via `emitTripCancellation`).

> Rule #10 example (`ride-cancelled` vs `trip:cancelled`) is **real in this repo**, but the two names are intentionally scoped to different audiences (user vs captain). They are not the same channel. The drift risk is the inconsistent prefix scheme (`ride-*` / `ride:*` for users vs `trip:*` for captains) — see §7.

### 5.5 Parallel / vestigial matching endpoint (rule #3 risk)

`backend/WinkgetExpress/routes/captainMatching.js` exposes:
- `POST /api/captain-matching/request` → `findAndAssignNearbyCaptains` (MongoDB `$nearSphere` 10km, returns nearest captain but **does not persist assignment** to any trip doc; only emits `new-trip` + push).
- `POST /api/captain-matching/accept` → `handleCaptainAcceptance` (trusts `captainId` + `tripData` from request body — **violates rule #24**; `auth` middleware authenticates the user, not the captain).
- `GET /api/captain-matching/status/:requestId` → returns a **hardcoded placeholder** `'searching'`.

The User App's `ServiceFlowDrawer.jsx` does **not** call these endpoints (it uses the per-type `/create` routes). So `captainMatching.js` is a parallel, partially-built matching subsystem. Risk of becoming a "second ride lifecycle" (rule #3).

---

## 6. GPS WATCHERS & BACKGROUND TASKS

| Mechanism | App | File | Status |
| --- | --- | --- | --- |
| Foreground `watchPositionAsync` (High, 5s/10m) | Captain | `app/(tabs)/home.tsx:472` | Active; emits `updateLocation` when `isOnline` |
| `getCurrentPositionAsync` one-shot (High) | Captain | `components/TripModal.tsx:74` | Active (trip actions) |
| `getCurrentPositionAsync` one-shot | Captain | `app/trip/[id].tsx:92` | Active |
| Background task `captain-background-location` (`expo-task-manager` + `Location.startLocationUpdatesAsync`, Balanced, 10s/50m, foreground service) | Captain | `lib/backgroundLocation.ts` | **DEAD CODE** — module imported by nothing; `app.json` lacks `ACCESS_BACKGROUND_LOCATION` and the `locationAlwaysPermission` plugin string |
| `getCurrentPositionAsync` one-shot | User | `app/(tabs)/explore.jsx:116` | Active |
| Continuous foreground watcher | User | — | **None** |

Server-side write throttling (captain ns): `LOCATION_WRITE_INTERVAL = 30s`, `LOCATION_DISTANCE_THRESHOLD = 0.05km` (Haversine). Realtime broadcast to `track:${captainId}` happens on every fix regardless of throttle.

Expo/native limitation notes (rules #14–#19):
- Captain App has `expo-dev-client` and a real `android/` prebuild → it is intended for **dev/APK builds**, not plain Expo Go, for any native capability.
- User App has no `android/` dir and no `expo-dev-client`; native features requiring a custom dev client would need a prebuild first.
- `react-native-maps` + MapTiler tiles work in Expo Go. ORS/OSRM HTTP calls work in Expo Go. `expo-task-manager` background location **does not** work in Expo Go and requires a dev build + correct Android permissions (currently missing).
- No Expo config plugin for Mapbox/Navigation exists. Introducing Mapbox Navigation SDK would require Prebuild + a config plugin (rule #18/#19).

---

## 7. SOCKET CONTRACT MATRIX

Single Socket.IO server (`backend/server.js`). Two namespaces:

- **Root namespace `/`** — **NO auth middleware.** Used by User App and by legacy/parallel code. Rooms join via client-emitted events.
- **Captain namespace `/captain`** — **JWT auth middleware** (`socket.handshake.auth.token`, verifies with `JWT_SECRET`, loads `Captain`). Identity is trusted here.

### 7.1 Root namespace (`/`)

Server-side handlers in `backend/server.js` (`io.on('connection')`):

| Client emits | Server does | Room |
| --- | --- | --- |
| `user:subscribe-ride { rideId }` | join + send initial `ride:search-update` if pending | joins `ride:${rideId}` |
| `join-ride { rideId }` | join | joins `ride:${rideId}` |
| `subscribe-ride { rideId }` | join | joins `ride:${rideId}` |
| `captain:join { captainId, vehicleType, isAvailable }` | join | joins `captain:${captainId}`, `vehicle:${vehicleType}`, optionally `available-captains` |
| `test { data }` | echo | emits `test-response` |

> ⚠️ THREE client events (`user:subscribe-ride`, `join-ride`, `subscribe-ride`) do the **same thing** (join `ride:${rideId}`). Canonical = `user:subscribe-ride` (used by both apps). `join-ride`/`subscribe-ride` are redundant. (rule #11 drift)
>
> ⚠️ The root-namespace `captain:join` creates rooms with **colon/hyphen** names (`captain:${id}`, `vehicle:${type}`, `available-captains`) that are **never used** by the captain namespace (which uses **underscore** names). This root `captain:join` path appears unused by both apps' current socket clients.

Server → client emits on root namespace:

| Event | Room | Emitted from | Payload |
| --- | --- | --- | --- |
| `ride-created { ride }` | `user:${userId}` | `transportController.create` | the trip doc |
| `ride-updated { ride }` | `ride:${id}` | transport/parcel/packers controllers + captain.trip.controller | trip doc |
| `ride-accepted { ride }` | `ride:${id}` | `captain.trip.controller.acceptTrip`, `transportController.updateStatus`, captain ns `tripAccepted` | `{ ride: { ...trip, captainRef } }` |
| `ride-cancelled { rideId }` | `ride:${id}` | `{transport,parcel,packers}Controller.cancelRide` | `{ rideId }` |
| `ride:search-update` | `ride:${tripId}` | `notificationService`, `captain.trip.controller.skipTrip`, `server.js` subscribe handler | `{ tripId, nearbyCaptains, totalNotified, rejections }` |
| `new-trip` (also on `/captain`) | `available-captains` and/or `vehicle:*` | `notificationService.notifyCaptainsNew*` | trip data (`{ id, _id, type, pickup, vehicleType, vehicleSubType, fareEstimate, ... }`) |
| `test-response` | socket | server.js test | `{ message, timestamp }` |

### 7.2 Captain namespace (`/captain`, JWT-auth)

Connection side-effects (`sockets/captain.socket.js`):
- Cancels any pending 30s disconnect grace timer.
- `socket.captainId = captainId`.
- Joins: `captain_${captainId}`, `vehicle_${captainType}`, `vehicle_subtype_${vehicleSubType}`, and `available_captains` only if `isApproved && activeTrips===0`.
- `Captain.findByIdAndUpdate(.., { socketId, isActive:true })`.

Client → server (captain ns):

| Client emits | Payload | Server does |
| --- | --- | --- |
| `updateLocation` | `{ lat, lng }` | throttle+write `Captain.location`; broadcast `captain:location:update` to `track:${captainId}`; ACK `locationUpdated` |
| `captain:location` | `{ lat, lng }` | **duplicate** of `updateLocation` (identical logic) — used by background task |
| `tripAccepted` | `tripId` | emit `ride-accepted`+`ride-updated` to `ride:${tripId}`; emit `trip:cancelled { reason:'accepted_by_other' }` to `available_captains`. **No DB write.** |
| `tripCompleted` | `tripId` | emit `ride-updated { ride:{_id, status:'delivered'} }` to `ride:${tripId}`. **No DB write.** |
| `captain:sync` | — | looks up active trip across Transport/Parcel/PackersMove; emits `captain:sync:response { isActive, activeTrip }` |
| `reconnect` | — | log |
| disconnect | — | 30s grace timer; if `activeTrips===0` set `isActive=false, socketId=null`; cleanup throttle map |

Server → client (captain ns):

| Event | Target | Emitted from | Payload |
| --- | --- | --- | --- |
| `captain:location:update` | room `track:${captainId}` | `updateLocation`/`captain:location` handlers | `{ lat, lng }` |
| `locationUpdated` | captain socket | updateLocation ACK | `{ success }` |
| `new-trip` | `captain_${id}` / `vehicle_*` / `vehicle_subtype_*` / `available_captains` | `notificationService` + `emitTripToCaptain` | trip data |
| `trip:assigned` | `captain_${captainId}` | `emitTripToCaptain(io, captainId, trip)` | normalized trip (`{ ...trip, id, _id }`) |
| `trip:cancelled` | `available_captains` and/or `captain_${id}` | `emitTripCancellation`, `tripAccepted` handler, `handleCaptainAcceptance`, `cancelRide` | `{ tripId, reason }` reason ∈ `accepted_by_other` \| `cancelled` \| `cancelled_by_user` |
| `captain:sync:response` | captain socket | `captain:sync` | `{ isActive, activeTrip }` |
| `stats:updated` | captain socket (found via `captainNs.sockets` scan) | `emitStatsUpdate` | `{ todayTrips, todayEarnings, rating }` |

### 7.3 Duplicate socket infrastructure on Captain App (rule #5)

| Module | Connects to | Auth | Hardcoded fallback URL | Used by |
| --- | --- | --- | --- | --- |
| `my-app/lib/socket.ts` (canonical) | `${API_BASE}/captain` | JWT via `auth.token` | none (uses `config/api.ts`) | `(auth)/*`, `(tabs)/home.tsx`, `(tabs)/trips.tsx`, `(tabs)/earnings.tsx`, `app/trip/[id].tsx` |
| `my-app/services/socket.js` (legacy/duplicate) | `${API_BASE}` (root) | **none** | `https://winkgetexpress-lk56.onrender.com` | only `components/TransportTracking.jsx` |

`services/socket.js` is an unauthenticated root-namespace client used by a single component. It overlaps with the canonical captain socket and risks joining/emitting on the wrong namespace. Candidate for consolidation (do NOT simply delete — `TransportTracking.jsx` must be migrated first).

User App has a single socket module `App/services/socket.js` (root namespace, no JWT auth — consistent with the root namespace having no auth). It hardcodes the same prod URL fallback.

### 7.4 Room-naming inconsistency (rule #9/#10/#11)

| Concept | Captain ns (`/captain`) | Root ns (`/`) |
| --- | --- | --- |
| captain room | `captain_${id}` (underscore) | `captain:${id}` (colon) — unused |
| vehicle room | `vehicle_${type}` / `vehicle_subtype_${sub}` (underscore) | `vehicle:${type}` (colon) — unused |
| available pool | `available_captains` (underscore) | `available-captains` (hyphen) — used by `notificationService` for `new-trip` |
| ride room | — (uses root via `io.to`) | `ride:${id}` (colon) |
| tracking room | `track:${captainId}` (colon) | — |

The `new-trip` event is emitted by `notificationService` to BOTH `available-captains` (root, hyphen) and `available_captains` (captain ns, underscore) for parcel/packers, but ONLY to captain-ns rooms for transport. Inconsistent. Any phase touching matching/rooms must treat this matrix as the canonical baseline.

---

## 8. EXISTING MATCHING / NEARBY-CAPTAIN ARCHITECTURE

- **Discovery store:** MongoDB. `Captain.location` is a GeoJSON Point with a `2dsphere` index (`models/Captain.model.js`). No Redis GEO commands anywhere in the codebase (`GEOADD`/`GEORADIUS`/`GEOSEARCH` = 0 matches).
- **Redis role:** cache only (`utils/redis.js`) — `captain:profile:*`, `captain:stats:*`, `captain:wallet:*` with TTLs. Optional (graceful degradation when `REDIS_HOST`/`REDIS_URL` unset).
- **Radii in use:**
  - 5 km — `getNearbyCaptainCount` ("nearby" count for user UI).
  - 10 km — `findAndAssignNearbyCaptains` (the parallel `/api/captain-matching/request` path).
  - 15 km — `getNotifiedCaptainCount` + `sendPushToCaptains` (push notification radius).
  - Captain-side nearby trips query defaults to 10 km radius, overridden to ≥50 km for truck drivers (`captain.trip.controller.listNearbyTrips`).
- **Push:** Expo Push (`https://exp.host/--/api/v2/push/send`), tokens in `Captain.expoPushToken`, geo-filtered by the 15 km MongoDB query.
- **Broadcast fan-out for a new trip** (`notificationService.notifyCaptainsNew*`): emits `new-trip` to captain-ns vehicle/subtype rooms (and to root `available-captains` for parcel/packers), then emits `ride:search-update` to the user's `ride:${id}` room, then sends push.

---

## 9. CONFIG / ENV / SECRETS

### 9.1 Backend (`backend/.env.example`)
`PORT`, `SERVER_IP`, `MONGO_URI` (required), `JWT_SECRET` (required), `CORS_ORIGIN`, `CLOUDINARY_*`, optional `REDIS_HOST`/`REDIS_PORT`/`REDIS_URL`, `SOCKET_CORS_ORIGIN`.

### 9.2 User App
- `.env.example`: `EXPO_PUBLIC_API_BASE`, `EXPO_PUBLIC_MAPTILER_KEY`.
- `app.json` exposes `EXPO_PUBLIC_ORS_API_KEY` in **plaintext** under `expo.extra` (rule #28 concern — existing condition).
- `eas.json` embeds placeholders for API keys; real values are supplied via gitignored `.env` files locally and EAS environment variables in cloud builds (secrets removed from the repo for security).

### 9.3 Captain App
- `.env.example`: `EXPO_PUBLIC_API_BASE`, `EXPO_PUBLIC_CAPTAIN_WEB_URL`.
- `app.json` exposes the **same** `EXPO_PUBLIC_ORS_API_KEY` plaintext.
- `eas.json`: dev/preview build APK, production builds app-bundle; all profiles hardcode `EXPO_PUBLIC_API_BASE` to the Render URL.

> Shared ORS key value is identical across both apps' `app.json`. Flagged as a leaked/route-shared credential. A maps phase must not introduce more `EXPO_PUBLIC_*` secrets (rule #28).

### 9.4 Android permissions actually declared
- Captain App `app.json`: `ACCESS_FINE_LOCATION`, `ACCESS_COARSE_LOCATION` only. **No `ACCESS_BACKGROUND_LOCATION`.** `expo-location` plugin only sets `locationAlwaysAndWhenInUsePermission` text, not the required background permission. → Background location cannot work as configured.
- User App `app.json`: `ACCESS_FINE_LOCATION`, `ACCESS_COARSE_LOCATION`, `RECORD_AUDIO`. No background location (correct for a user app).

---

## 10. KNOWN RISKS

| # | Risk | Rules implicated |
| --- | --- | --- |
| R1 | Backend fare/distance uses Haversine×1.4, not a routing provider; diverges from client ORS distance shown to the user. | #20 |
| R2 | User App never listens for `captain:location:update` and never joins `track:${captainId}` → realtime captain tracking is unimplemented on the user side. | (functional gap) |
| R3 | User App never listens for `ride-cancelled` → user is not socket-notified of cancellation. | (functional gap) |
| R4 | Captain ns `tripAccepted`/`tripCompleted` socket handlers emit user events without DB writes → potential second ride lifecycle if ever used instead of HTTP. | #3, #8 |
| R5 | `captainMatching.js` is a parallel, partial matching subsystem; `/accept` trusts client-supplied `captainId`/`tripData`; `/status` is a hardcoded placeholder. | #3, #24, #25 |
| R6 | Root namespace has **no auth middleware**; `captain:join`/`join-ride`/`subscribe-ride` room joins trust client-supplied ids. Anyone can join any `ride:${id}`/`track:${captainId}` room. | #24, #26, #27 |
| R7 | Captain location broadcast room `track:${captainId}` is joinable by any unauthenticated root-ns socket (R6) → captain location could be read beyond authorized ride participants. | #26, #27 |
| R8 | Duplicate captain-socket modules (`lib/socket.ts` JWT+`/captain` vs `services/socket.js` unauth+root). | #5 |
| R9 | Three subscribe events (`user:subscribe-ride`/`join-ride`/`subscribe-ride`) do the same thing; room-naming separator drift (`_` vs `:` vs `-`). | #9, #10, #11 |
| R10 | Captain tracking is non-adaptive (always `Accuracy.High`) and background location is dead code + missing Android permission. | #23 |
| R11 | ORS key + MapTiler key committed in `app.json`/`eas.json` as `EXPO_PUBLIC_*` / plaintext. | #28 |
| R12 | OSRM public demo server used as routing fallback — rate-limited, not production-grade. | #13, #20 |
| R13 | `react-native-google-places-autocomplete` installed but unused in Captain App; `expo-task-manager` installed but its task is never wired; two auth services in User App (`auth.js` + `authService.js`). | (housekeeping / dead code) |
| R14 | OTP `0000` is a hardcoded bypass for both pickup and drop OTP verification. | (security) |
| R15 | `updateStatus` (user-auth) lets the user mutate trip status and `captainRef`. | #8 |
| R16 | No Mapbox / Mapbox Navigation SDK / Google Places / PostGIS / Redis GEO present; the "preferred" stack in rules §12 is entirely greenfield relative to current code. | #12, #13 |
| R17 | **(Phase 1)** Google Places path is implemented but NOT yet runtime-verified — needs a valid Google Places (New) + Geocoding API key in `EXPO_PUBLIC_GOOGLE_PLACES_API_KEY` (both APIs must be enabled on the key). If only Places (New) is enabled, reverse geocode silently falls back to MapTiler/Nominatim (still correct, just not Google-consistent). End-to-end Google behavior is unverified until the credential is supplied. | #28, (verification) |
| R18 | **(Phase 1)** The dead MapTiler `getPlaceSuggestions` in `parcelService.js` is now fully superseded by `services/places.js` but was intentionally left in place (out of phase scope). Should be removed in a later cleanup phase to avoid confusion. | (housekeeping) |
| R19 | **(Phase 2 — CORRECTION of Phase 0 §2/R16):** the real existing map renderer in BOTH apps is **WebView + Leaflet + OSM/CartoDB raster tiles** (`App/components/RouteMap.jsx`, `my-app/components/Map.tsx`). `react-native-maps` is installed in both apps but **never imported** (dead dependency). Phase 0's claim of "react-native-maps + MapTiler tiles" was wrong; corrected here. | #1, #3 |
| R20 | **(Phase 2)** Native Mapbox rendering is **not yet runtime-verified** — needs the user's `MAPBOX_DOWNLOADS_TOKEN` secret in EAS + a dev/standalone build. The dispatcher falls back to the WebView legacy renderer when Mapbox native/token is absent, so the app is safe, but the Mapbox path itself is unverified on a real device. The `@rnmapbox/maps` API usage (MapView/Camera/MarkerView/ShapeSource/LineLayer) is standard but device-untested. | #16, (verification) |
| R21 | **(Phase 2)** Captain App already has a stale prebuilt `android/` directory from before the `@rnmapbox/maps` plugin was added. It must be regenerated with `expo prebuild --clean` on the EAS build server (or locally with the download token) for the plugin to apply. Do NOT hand-edit the generated native files (rule #19). | #19 |
| R22 | **(Phase 2)** `react-native-maps` is now a confirmed dead dependency in both apps (superseded by `@rnmapbox/maps`). Left in place; candidate for removal in a cleanup phase (removing it also drops transitive Mapbox-internal npm deps pulled by react-native-maps). | #13 |

---

## 11. BLOCKERS

None hard-blocking Phase 0 (audit only). The following must be resolved before later phases that depend on them:

- B1: Background location for Captain App requires (a) `ACCESS_BACKGROUND_LOCATION` Android permission, (b) correct `expo-location` plugin `locationAlwaysPermission`, (c) a dev/APK build (not Expo Go), and (d) `lib/backgroundLocation.ts` actually imported at app entry. All four are currently missing/disconnected.
- B2: Any phase that changes socket events/rooms must reconcile the duplicate socket modules (R8) and the room-separator drift (R9) first, or risk emitting onto rooms no client ever joined.
- B3: Replacing the maps provider (MapTiler/react-native-maps → Mapbox) or adding Mapbox Navigation SDK requires Expo Prebuild + config plugin + dev builds for the Captain App; User App would also need a dev-client/prebuild. This is a repo-wide native change.

---

## 12. ENVIRONMENT VARIABLES REQUIRED (for the existing system to run)

| Var | Where | Purpose |
| --- | --- | --- |
| `MONGO_URI` | backend | MongoDB connection (DB `winkget`) |
| `JWT_SECRET` | backend | captain + user JWT signing/verification |
| `PORT` | backend | Express port (default 5000) |
| `CORS_ORIGIN` | backend | comma-separated allowed HTTP origins |
| `SOCKET_CORS_ORIGIN` | backend | Socket.IO allowed origin (default `*`) |
| `CLOUDINARY_*` | backend | image uploads |
| `REDIS_HOST`/`REDIS_PORT` or `REDIS_URL` | backend | optional cache |
| `EXPO_PUBLIC_API_BASE` | both apps | backend base URL |
| `EXPO_PUBLIC_ORS_API_KEY` | both apps (currently in `app.json` extra) | OpenRouteService routing |
| `EXPO_PUBLIC_MAPTILER_KEY` | User App (in `eas.json`/`app.json` extra) | map tiles + geocoding |
| `EXPO_PUBLIC_GOOGLE_PLACES_API_KEY` | User App (`app.json` extra + `.env`) — **Phase 1** | Google Places (New) Autocomplete + Place Details + Google Geocoding (reverse). Currently empty placeholder; code falls back to MapTiler/Nominatim when unset. |
| `EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN` | both apps (`app.json` extra + `.env`) — **Phase 2** | Mapbox runtime public access token (client credential). Empty placeholder; when unset the map dispatcher falls back to the WebView renderer. |
| `MAPBOX_DOWNLOADS_TOKEN` | both apps — **Phase 2 build-time secret (EAS env only, NEVER committed)** | Mapbox secret token used by the `@rnmapbox/maps` config plugin / Gradle to download the proprietary Mapbox native SDK at build time. Required for a successful native build. |
| `EXPO_PUBLIC_CAPTAIN_WEB_URL` | Captain App | captain web URL |

---

## 13. FILES CHANGED BY PHASE

- **Phase 0:** created `MAPS_IMPLEMENTATION_RULES.md` + `MAPS_IMPLEMENTATION_STATE.md`. Audit only.
- **Phase 1 (User App only — `frontend/WinkgetExpress/App`):**
  - **Created**
    - `utils/location.js` — provider-agnostic `NormalizedPlace` model `{ placeId, latitude, longitude, formattedAddress, primaryText, secondaryText, provider }`, coordinate validation (rule #22), and legacy-point bridge `normalizedPlaceToLegacyPoint` / `legacyPointToNormalized` so the existing `{lat,lng,address}` interchange contract (state, `ServiceFlowDrawer` props, `RouteMap`, backend) stays intact.
    - `services/places.js` — provider layer. Google Places (New) Autocomplete + Place Details + Google Geocoding reverse-geocode, with MapTiler → Nominatim fallback (search) and MapTiler → Nominatim fallback (reverse). `AbortSignal` + timeout on every call; stable error `code`s (`timeout|aborted|network|http|parse|config`). Google session-token helper. **No external response shape ever leaves this file.**
    - `hooks/usePlacesSearch.js` — debounced (350 ms), cancellation-safe autocomplete. Stale-response protection via monotonic search-id AND selection-id counters; session token rotated after a selection; user-location bias; `idle|loading|success|empty|error` states; `search` / `searchImmediate` / `selectPlace` / `clear`.
    - `hooks/useCurrentLocation.js` — foreground permission + position + reverse geocode with explicit states `idle|requesting_permission|locating|reverse_geocoding|success|permission_denied|location_unavailable|error`. Reverse-geocode failure degrades gracefully to a raw-coordinate `NormalizedPlace` (provider `device`).
    - `components/PlaceSuggestions.jsx` — shared presentational dropdown (loading / error+retry / empty / success rows), `scrollable` mode for the drawer.
  - **Modified**
    - `app/(tabs)/explore.jsx` — replaced the local Nominatim `searchPlaces`/`getAddressFromCoords` and the ad-hoc debounce/search/select machinery with `usePlacesSearch` (×2: pickup/drop) + `useCurrentLocation`; dropdowns now render via `PlaceSuggestions` with full states + retry. Removed dead map scaffolding (`mapRef`/`region`/`tileUrl`/`mapTilerKey`/`onMapPress`). Pickup/delivery state still flows as the legacy `{lat,lng,address}` point (now enriched with `placeId/primaryText/secondaryText/formattedAddress`).
    - `components/ServiceFlowDrawer.jsx` — replaced the duplicate local `searchPlaces` and the un-debounced `handleEditSearch` with one `usePlacesSearch` instance; the edit-address dropdown now renders via `PlaceSuggestions` (scrollable) with states; selection resolves coordinates via `selectPlace` → `normalizedPlaceToLegacyPoint` and still calls the existing `onAddressEdit(type, point)` prop. Removed the redundant `editResults`/`showEditResults` state.
    - `app.json` — added `"EXPO_PUBLIC_GOOGLE_PLACES_API_KEY": ""` (empty placeholder → MapTiler/Nominatim fallback until filled).
    - `.env.example` — added `EXPO_PUBLIC_GOOGLE_PLACES_API_KEY`.
  - **Intentionally NOT touched (scope discipline):** backend, Captain App, ride lifecycle, socket contracts, routing (`utils/routing.js`), `RouteMap`, and the dead `getPlaceSuggestions` in `parcelService.js` (left as documented dead code; superseded by `services/places.js`).
- **Phase 2 (User App `App` + Captain App `my-app`) — MAP RENDERING ONLY:**
  - **Created (User App)**
    - `utils/heading.js` — pure heading/bearing math: `normalizeHeading`, `shortestAngleDiff` ((-180,180]), `interpolateHeading` (shortest path, 359°→0° correct), `bearingBetween` (forward azimuth), `lerp`, `easeInOutCubic`. **Unit-checked.**
    - `hooks/useAnimatedLocation.js` — rAF easing of a marker toward incoming target coord/heading; isolated (only the puck re-renders at ~60fps).
    - `config/mapbox.js` — `getMapboxAccessToken`, `isMapboxAvailable` (true only in dev/standalone build + token; false in Expo Go), `initMapbox` (idempotent `setAccessToken`).
    - `components/RouteMapMapbox.jsx` — Mapbox renderer: pickup/drop markers (`MarkerView`), camera positioning + `fitBounds` (camera ref), route-polyline-ready (`ShapeSource`+`LineLayer`; still calls existing `fetchRoute` to preserve UX — no new routing), heading-aware animated assigned-captain puck (isolated `React.memo`).
  - **Created (Captain App)** — `utils/heading.ts`, `hooks/useAnimatedLocation.ts`, `config/mapbox.ts`, `components/MapMapbox.tsx` (Mapbox renderer: captain puck heading-aware + animated, pickup/destination markers, imperative camera-follow, polyline-ready, theme-aware styleURL).
  - **Renamed (preserved verbatim as fallback renderers):** `App/components/RouteMap.jsx` → `App/components/RouteMapLegacy.jsx`; `my-app/components/Map.tsx` → `my-app/components/MapLegacy.tsx`. (`my-app/components/Map.web.tsx` unchanged — still handles web.)
  - **Modified (dispatchers):** `App/components/RouteMap.jsx` and `my-app/components/Map.tsx` are now thin dispatchers that use Mapbox when `isMapboxAvailable()`, else the legacy WebView renderer. Public props are unchanged, so `ServiceFlowDrawer` and all map callers are untouched.
  - **Modified (config):** `app.json` (both apps) — added `["@rnmapbox/maps", { "RNMapboxMapsImpl": "mapbox" }]` plugin and `"EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN": ""` extra; `App/app.json` plugins now also include `expo-dev-client`. `.env.example` (both apps) — added `EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN`. `package.json`/lockfiles — `@rnmapbox/maps` ^10.3.2 added to both apps; `expo-dev-client` added to User App.
  - **Intentionally NOT touched (scope discipline):** routing (`utils/routing.js`), ride lifecycle, socket contracts, backend, no turn-by-turn navigation, no removal of dead `react-native-maps`.
- **Phase 3 (User App `App` + Captain App `my-app`) — ROAD ROUTING, DISTANCE & ETA:**
  - **Rewritten:** `App/utils/routing.js` — Mapbox Directions primary + ORS/OSRM fallback; normalized route model; timeout/abort/cache/validation.
  - **Rewritten:** `my-app/lib/routing.ts` — same architecture, full TypeScript types.
  - **Created:** `App/hooks/useRoute.js` — race-safe route lifecycle hook.
  - **Created:** `my-app/hooks/useRoute.ts` — race-safe route lifecycle hook (TS).
  - **Modified:** `App/components/ServiceFlowDrawer.jsx` — `useRoute` integration; route geometry + distance/ETA display.
  - **Modified:** `App/components/RouteMapMapbox.jsx` — adapted to new `fetchRoute` API + race guard.
  - **Modified:** `App/components/RouteMapLegacy.jsx` — adapted to new `fetchRoute` API.
  - **Modified:** `my-app/app/(tabs)/home.tsx` — `useRoute` integration; ETA from road routing.
  - **Intentionally NOT touched (scope discipline):** backend, ride lifecycle, socket contracts, turn-by-turn navigation, no new env vars.
- **Phase 4 (Captain App `my-app`) — CAPTAIN ADAPTIVE LOCATION TRACKING:**
  - **Created:** `lib/captainLocation.ts` — consolidated adaptive tracking module (singleton `captainTracker`). Handles all GPS watching, background task, AppState transitions, emit throttling, coordinate validation.
  - **Deleted:** `lib/backgroundLocation.ts` — dead code, fully superseded by `captainLocation.ts`.
  - **Modified:** `app/(tabs)/home.tsx` — replaced inline `watchPositionAsync` watcher + socket emit + reverse geocode with `captainTracker` callback; replaced `requestLocationPermission` with tracker's `getCurrentLocation()`; added adaptive state transition `useEffect`; removed duplicate `emitLocationUpdate` per-location-change `useEffect`.
  - **Modified:** `app.json` — added `ACCESS_BACKGROUND_LOCATION`, `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_LOCATION` permissions; updated `expo-location` plugin with `isAndroidBackgroundLocationEnabled: true`, `isAndroidForegroundServiceEnabled: true`, and proper permission strings.
  - **Intentionally NOT touched:** backend socket handlers, ride lifecycle, User App, socket event names/payload.
- **Phase 5 (Backend + Captain App + User App) — REAL-TIME CAPTAIN LOCATION PIPELINE:**
  - **Backend (`backend/WinkgetExpress`)**
    - **Modified:** `sockets/captain.socket.js` — added ride-scoped fanout (`captain:live-location` to `ride:${tripId}` on root namespace); coordinate validation; timestamp monotonicity guard; in-memory active trip cache per captain; cache invalidation on trip accept/complete/cancel/disconnect; exported `invalidateCaptainTripCache`.
    - **Modified:** `controllers/captain.trip.controller.js` — imports and calls `invalidateCaptainTripCache` on accept, reached-destination, and verify-drop-otp.
    - **Modified:** `controllers/transportController.js` — imports and calls `invalidateCaptainTripCache` on cancel.
    - **Modified:** `controllers/parcelController.js` — imports and calls `invalidateCaptainTripCache` on cancel.
    - **Modified:** `controllers/packersMoveController.js` — imports and calls `invalidateCaptainTripCache` on cancel.
  - **Captain App (`frontend/WinkgetExpress/my-app`)**
    - **Modified:** `lib/socket.ts` — expanded `emitLocationUpdate` type to accept `heading`, `speed`, `timestamp`.
    - **Modified:** `app/(tabs)/home.tsx` — updated tracker callback to pass `{ lat, lng, heading, speed, timestamp }` to `emitLocationUpdate`.
  - **User App (`frontend/WinkgetExpress/App`)**
    - **Created:** `hooks/useCaptainTracking.js` — subscribes to `captain:live-location` on root socket; validates coordinates + rejects stale/out-of-order; smooth interpolation via `useAnimatedLocation`; reconnect re-subscribes to ride room.
    - **Modified:** `app/transport-tracking.jsx` — integrated `useCaptainTracking`; passes `captainLocation` to `<RouteMap>`.
    - **Modified:** `app/parcel-tracking.jsx` — integrated `useCaptainTracking`; passes `captainLocation` to `<RouteMap>`.
    - **Modified:** `app/packers-tracking.jsx` — integrated `useCaptainTracking`; passes `captainLocation` to `<RouteMap>`.
  - **Intentionally NOT touched:** ride lifecycle state machine, existing socket event names for ride updates, map rendering (reuses Phase 2 captain puck), routing (reuses Phase 3), no new npm dependencies.
- **Phase 6 (Backend `backend/WinkgetExpress`) — REDIS GEO NEARBY CAPTAIN DISCOVERY:**
  - **Created:** `utils/captainGeo.js`
  - **Modified:** `sockets/captain.socket.js`, `controllers/captain.trip.controller.js`, `utils/notificationService.js`
- **Phase 7 (Captain App `frontend/WinkgetExpress/my-app`) — NATIVE CAPTAIN TURN-BY-TURN NAVIGATION:**
  - **Created:** `plugins/withMapboxNavigation.js`, `modules/mapbox-navigation/android/src/main/java/com/winkgetexpress/agent/navigation/MapboxNavigationModule.kt`, `modules/mapbox-navigation/android/src/main/java/com/winkgetexpress/agent/navigation/MapboxNavigationPackage.kt`, `lib/navigation.ts`, `hooks/useNavigation.ts`, `components/NavigationOverlay.tsx`
  - **Modified:** `app/trip/[id].tsx`, `app.json`

---

## 14. DEPENDENCIES ADDED

- **Phase 0:** none.
- **Phase 1:** **none.** No npm installs. The implementation uses only APIs already available in the User App's stack: `expo-location` (already a dep), global `fetch`/`AbortController`/`URLSearchParams` (RN 0.81 / Hermes), and existing `expo-constants`. Per rule #29, no `--force`/`--legacy-peer-deps`/lockfile deletion/cache clears were used.
- **Phase 2:** **`@rnmapbox/maps` ^10.3.2** added to BOTH apps (via `npx expo install @rnmapbox/maps`, which auto-added the config plugin and picked the SDK-54-compatible version; peer deps RN ≥0.79, react ≥17, Expo ≥47 — all satisfied). **`expo-dev-client`** added to the User App (Captain App already had it) so native Mapbox can run outside Expo Go. Installed via the Expo-aware installer; no `--force`/`--legacy-peer-deps`/lockfile deletion/cache clears (rule #29). npm reported pre-existing/transitive vulnerabilities — NOT auto-fixed (rule #29).
- **Phase 3:** **none.** No npm installs. Mapbox Directions API is a REST endpoint accessed via global `fetch` using the same `EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN` already provisioned by Phase 2. No dependency changes (rule #29).
- **Phase 4:** **none.** No npm installs. `expo-location` and `expo-task-manager` were already installed dependencies. Only the `app.json` plugin configuration and Android permissions were updated (rule #29 honored).
- **Phase 5:** **none.** No npm installs. The entire pipeline uses the existing `socket.io` / `socket.io-client` infrastructure already present in all three codebases. No new packages, no lockfile changes (rule #29 honored).
- **Phase 6:** **none.** No npm installs. The existing `ioredis ^5.11.0` dependency supports all Redis GEO commands. No new packages (rule #29 honored).
- **Phase 7:** **none at npm level.** Mapbox Navigation SDK (`com.mapbox.navigation:android:2.21.0`) is injected at Gradle level by the config plugin — downloaded at native build time. No `package.json`/lockfile changes (rule #29 honored).

---

## 15. PHASE 1 — ACTUAL ARCHITECTURE / DECISIONS

- **Provider choice (rule #12 vs #13):** Google Places is the PREFERRED search/ details/reverse-geocode provider, but the existing MapTiler/Nominatim stack is kept as automatic fallback when the Google key is absent or a Google request fails. This honors the explicit phase instruction ("Google Places Autocomplete") while preserving the existing production-grade equivalents (rule #13) instead of ripping them out. Fallback previews already include coordinates; only Google needs the two-step Autocomplete→Place Details flow.
- **Key handling (rule #28):** per explicit user decision, `EXPO_PUBLIC_GOOGLE_PLACES_API_KEY` is a client-side, app-restricted Google Places credential exposed via `expo-constants` `expoConfig.extra` (consistent with the existing ORS/MapTiler client-key pattern). It is NOT a server secret; no backend proxy was added (keeps the phase strictly within User-App scope). R11 still applies repo-wide.
- **No parallel selection flow (rule against duplicates):** the two duplicate Nominatim `searchPlaces` functions (one in `explore.jsx`, one in `ServiceFlowDrawer.jsx`) and the dead MapTiler `getPlaceSuggestions` were COLLAPSED into the single `services/places.js` + `usePlacesSearch` pipeline. Both screens now consume one shared, production-grade implementation.
- **External response containment:** Google/MapTiler/Nominatim raw shapes are confined to `services/places.js`; everything downstream is `NormalizedPlace`.
- **Stale-response guarantees:** (a) search — monotonic `reqIdRef`, only the latest search commits; `AbortController` cancels the previous request. (b) selection — monotonic `selectIdRef`; an older Place Details response returns `null` and is ignored; `selectPlace` also invalidates any in-flight autocomplete so a late search cannot repopulate the dropdown or overwrite the selection. Pickup/delivery state is only ever set from the returned `NormalizedPlace`.
- **Reverse-geocoding cadence (rule):** no map-movement reverse geocoding exists in the User App's UX (maps only render routes via `RouteMap`); current-location reverse geocoding happens exactly once per user action/mount, never per frame.
- **Map-pin selection:** deliberately NOT added — neither screen has an interactive selection map today (the `explore.jsx` map refs/tile URL were dead code). Adding a map-pin UX would be a new paradigm, not "compatible with the existing UX", so it is deferred (documented as a Phase 2 candidate).

### Phase 1 Expo compatibility
- 100 % Expo Go–compatible surface: no native module added, no Prebuild/config-plugin change, no new permission. `expo-location` foreground permission was already declared. Works in Expo Go for ordinary testing (rule #14).
- `react-native-maps`/MapTiler tiles and the HTTP Google Places calls all run in Expo Go.

### Phase 1 lint / validation result
- `npm run lint` (`expo lint`) run on the User App. The 5 new files produce **0 errors / 0 warnings**. All 4 lint errors and all warnings present in the output are pre-existing in untouched files (`login.tsx`, `WaitingDrawer.jsx`, and pre-existing unused vars in `explore.jsx`/`ServiceFlowDrawer.jsx`). **No new lint errors or warnings were introduced.** `app.json` verified as valid JSON.

---

## 16. NEXT PHASE CONTRACT (Phase 2)

Phase 2 scope is TBD until the user defines it. Per the phase execution rule, Phase 1 stops here. Phase 2 must:

1. Re-read `MAPS_IMPLEMENTATION_RULES.md` then this file.
2. Treat the Phase 1 places pipeline (`utils/location.js`, `services/places.js`, `hooks/usePlacesSearch.js`, `hooks/useCurrentLocation.js`, `components/PlaceSuggestions.jsx`) as the canonical User-App location/search layer — do not create a parallel one.
3. Treat the authoritative ride lifecycle (§5.2), existing maps stack (§2), and socket contracts (§7) as immutable unless the phase's explicit goal is to change them.
4. If touching sockets, fill in every cell of the §7 matrix (emitter, listener, namespace, room, payload, auth context) before changing any event.
5. Not introduce a second ride lifecycle, parallel trip state, duplicate socket, duplicate GPS watcher, or second navigation session (rules #3–#7).
6. Update §0 (phase status), §13 (files changed), §14 (deps added), §10/§11 (risks/blockers) before stopping.

Candidate Phase 2 scopes (for the user to choose — NOT started):
- A. Close R2: wire User App to join `track:${captainId}` and render `captain:location:update` on the map (realtime captain tracking). Pure client-side, low risk. Pairs naturally with the Phase 1 location work.
- B. Close R3: wire User App to listen for `ride-cancelled`.
- C. Reuse the Phase 1 places layer for the Captain App (`my-app`) — port `services/places.js` + hooks so captain pickup/drop editing also uses Google Places (currently Captain App search is MapTiler/Nominatim only). Note: `react-native-google-places-autocomplete` is already installed-but-unused there and should be removed in favor of this layer.
- D. Add an interactive map-pin selection screen in the User App that emits a `NormalizedPlace` (now possible because the normalized model exists).
- E. Make Captain App location tracking adaptive per rule #23 (touches R10/B1; native build required).
- F. Move backend fare/distance to ORS so client and server agree (closes R1/R12; backend-only).

---

## 17. PHASE 2 — ACTUAL ARCHITECTURE / DECISIONS (MAP RENDERING ONLY)

- **Provider (rule #12 vs #13):** migrated to the **Mapbox (Mapbox impl)** renderer via `@rnmapbox/maps@10.3.2` per the accepted Phase 0 decision and the future Mapbox routing/navigation roadmap. Per explicit user decision, the Mapbox **`mapbox`** impl is used (NOT MapLibre) — this requires a runtime public access token + a secret build-time download token (see §12). The existing WebView+Leaflet renderer is RETAINED as an automatic fallback (rule #13) so the app never goes blank.
- **Graceful dispatcher (preserves UX + ride lifecycle):** `RouteMap.jsx` / `Map.tsx` are now dispatchers. `isMapboxAvailable()` returns true only in a dev/standalone build (not Expo Go) AND with a token; otherwise they render the verbatim legacy `RouteMapLegacy` / `MapLegacy`. Public props are identical, so no caller (`ServiceFlowDrawer`, captain screens) changed — no second map flow, no ride-lifecycle impact (rules #3–#8).
- **Expo config / prebuild architecture (rules #18/#19):** Mapbox wired via the official `@rnmapbox/maps` config plugin (`RNMapboxMapsImpl: "mapbox"`) in `app.json`, NOT by hand-editing native files. `expo-dev-client` present in both apps. Token applied with `MapboxGL.setAccessToken` at module load (before any MapView mounts). Build-time `MAPBOX_DOWNLOADS_TOKEN` is an EAS env secret, never committed (rule #28).
- **Expo Go:** native Mapbox does NOT work in Expo Go; the dispatcher handles that (rule #16 honoured — no false Expo Go claim). Expo Go runs fall back to the legacy WebView map.
- **No-full-screen-rerender guarantee:** the captain puck is an isolated `React.memo` component owning its own `useAnimatedLocation` animation state (~60fps local `setState`) — only the puck re-renders, never the MapView/screen. Camera follow/fit uses imperative `cameraRef.setCamera`/`fitBounds` (no React re-render). `@rnmapbox/maps` coordinate arrays use `[longitude, latitude]` (GeoJSON) — handled via `toLngLat` adapters.
- **Heading interpolation:** `utils/heading.js`/`.ts` `interpolateHeading` takes the shortest angular path across the 359°→0° boundary (verified: 350→10 = +20°, 10→350 = −20°, mid-interpolation = 0°). When a target omits heading, one is derived from the movement bearing (`bearingBetween`).
- **Scope discipline:** MAP RENDERING only — no routing logic added (`RouteMapMapbox` reuses the existing `fetchRoute` call as-is), no turn-by-turn navigation, no socket/ride-lifecycle changes.

### Phase 2 compatibility / build requirements
- Expo SDK 54 / RN 0.81.5 / react 19.1.0 — `@rnmapbox/maps` 10.3.2 peer deps satisfied (RN ≥0.79, Expo ≥47).
- **NOT Expo Go–compatible** for the Mapbox path (requires a dev/standalone build). Falls back to legacy in Expo Go.
- Native build requires `MAPBOX_DOWNLOADS_TOKEN` secret in EAS env. Captain App's existing `android/` is stale vs the new plugin → needs `expo prebuild --clean` on EAS (rule #19: no manual native edits).

### Phase 2 validation results
- **Lint (`expo lint`):** all 10 new files across both apps produce **0 errors / 0 warnings** (after documented `eslint-disable-next-line` on deliberate field-level dependency arrays and the intentional lazy `require()` of `@rnmapbox/maps`). The only remaining lint items are pre-existing (`login.tsx`, `WaitingDrawer.jsx` smart-quote parse error, pre-existing unused vars) and the faithfully-preserved legacy files. No new lint errors/warnings introduced.
- **expo-doctor:** 18/18 checks pass on BOTH apps.
- **Config resolution (`expo config --type prebuild`):** confirms `@rnmapbox/maps` plugin with `RNMapboxMapsImpl: 'mapbox'`, `EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN` slot, and `expo-dev-client` are all resolved correctly.
- **Heading math:** unit-checked (see §17 heading note).
- **NOT done (honest):** native Mapbox rendering not runtime-verified (no download token / dev build in this environment) → see R20. Full `expo prebuild` not run (rule #19 + needs the download token); safe prebuild validation (doctor + config resolution) done instead.

---

## 18. PHASE 3 — ACTUAL ARCHITECTURE / DECISIONS (ROAD ROUTING, DISTANCE & ETA)

### Provider architecture

Per rules §12 ("Road routing: Mapbox routing APIs") and §13 ("preserve existing production-grade equivalents"):

| Priority | Provider | Condition | Endpoint |
| --- | --- | --- | --- |
| 1 (primary) | **Mapbox Directions** | `EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN` is set | `GET /directions/v5/mapbox/driving/{coords}` |
| 2 (fallback) | **OpenRouteService** | `EXPO_PUBLIC_ORS_API_KEY` is set | `POST /v2/directions/driving-car` |
| 3 (last-resort) | **OSRM public** (demo server) | always available | `GET /route/v1/driving/{coords}` |

If Mapbox returns 401/403 (bad token) it is treated as unavailable and the next provider is tried. All other HTTP errors throw (caught by timeout/abort logic). Each provider's response is normalized into the canonical route model before leaving the routing service.

### Normalized route model

```
{
  routeId: string | null,      // e.g. "mapbox_1721088000000"
  geometry: LatLng[],          // { lat, lng }[] — road-snapped polyline
  distanceMeters: number,      // road-network distance
  durationSeconds: number,     // ETA in seconds (provider-estimated)
  legs: RouteLeg[],            // per-leg breakdown (Mapbox only)
  steps: RouteStep[],          // maneuver instructions (Mapbox only)
  provider: string | null      // 'mapbox' | 'ors' | 'osrm'
}
```

This model logically supports all required fields: `routeId`, `geometry`, `distanceMeters`, `durationSeconds`, `legs`, `steps`, `provider`. Legs/steps are populated from Mapbox only (ORS/OSRM fallbacks return empty arrays since their responses don't include maneuver data at the same fidelity).

### Race protection (Route A / Route B problem)

Both apps use the `useRoute` hook which implements:
1. **Monotonically incrementing request ID** (`reqIdRef`): each `calculate()` call captures the current ID. Only the response matching the latest ID commits to state.
2. **AbortController**: each new request aborts the previous in-flight request, preventing wasted network and eliminating the risk of a late response overwriting a newer one.
3. **State machine** (`idle | loading | success | error`): callers can react to transitions.

### Route caching

- Cache key: coordinates rounded to 4 decimal places (~11m at equator) — avoids false-miss from GPS jitter while preventing excessive cache memory.
- TTL: 60 seconds (routes change due to traffic/incidents; indefinite caching violates real-time ETA).
- Max entries: 20 (bounded memory; LRU eviction).
- Skip-cache option available for force-refresh.

### Error handling

Error codes: `invalid_origin`, `invalid_destination`, `timeout`, `aborted`, `no_route`, `network`.
- Coordinate validation uses `isValidLatitude`/`isValidLongitude` (from Phase 1 `utils/location.js` in User App; inline in Captain App) — rule #22.
- Timeout default: 10 seconds (configurable per call).
- Abort on unmount/destination-change: cleanup returns `{ route: null, error: 'aborted' }`.

### Haversine: NOT used for trip distance or ETA (rule #20)

The routing service NEVER falls back to Haversine for distance/ETA. If all three providers fail, it returns `{ route: null, error: 'no_route' }` — the UI can then show "Route unavailable" rather than a misleading straight-line distance. Haversine remains in `fareCalculator.js` only as an offline fare fallback for the `estimateFareKm` function (not displayed as trip distance).

### User App flow (implemented)

1. User selects pickup + drop in `ServiceFlowDrawer.jsx`
2. `calculateRoute(pickup, delivery)` calls `routeHook.calculate(from, to)`
3. `useRoute` → `fetchRoute()` (Mapbox → ORS → OSRM) with race protection
4. On success: `routeHook.route` populates with the normalized route
5. `RouteMap` receives `routeCoordinates={routeHook.geometry}` → renders polyline
6. Fare section displays `routeHook.route.distanceMeters/1000` km and `routeHook.route.durationSeconds/60` min (road distance + ETA)
7. Review screen shows Route box (road distance + ETA) above fare estimate

### Captain App flow (implemented)

1. Captain accepts trip → `routeHook.calculate(currentLocation, pickup)` (route to pickup)
2. Trip status changes to `in_transit`/`in_progress` → `routeHook.calculate(currentLocation, delivery)` (route to drop)
3. Trip completed/cleared → `routeHook.clear()`
4. `<Map routeCoordinates={routeHook.geometry} />` renders the polyline
5. ETA display uses `routeHook.durationSeconds` (road-network ETA, not Haversine×2)

### What was NOT changed (scope discipline)

- Backend fare computation (still Haversine×1.4) — R1 remains; resolving it requires a backend-only phase.
- Socket contracts — untouched.
- Ride lifecycle — untouched.
- Turn-by-turn navigation — not implemented (Phase 3 is routing data, not navigation UI).
- No new npm dependencies — `fetchRoute` uses the global `fetch` API; the Mapbox Directions API is a REST endpoint accessed with the same `EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN` already provisioned for map rendering in Phase 2.

### Phase 3 compatibility

- **Expo Go:** fully compatible. All routing calls are HTTP (`fetch`) — no native module required. Works in Expo Go regardless of whether Mapbox native map rendering is available.
- **No new env vars:** reuses `EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN` (Phase 2) and `EXPO_PUBLIC_ORS_API_KEY` (existing). If Mapbox token is empty, falls through to ORS/OSRM (existing behavior preserved).
- **Backwards-compatible:** `routeToLegacy()` utility converts the new route model to the old `{ coordinates, distanceKm, durationMin }` shape for any caller that needs it.

### Phase 3 validation results

- **Lint (`expo lint`):** both apps: **0 new errors / 0 new warnings** introduced. All errors and warnings in output are pre-existing in untouched files (WaitingDrawer parse error, unescaped entities in pre-existing ServiceFlowDrawer lines 3304/3349, pre-existing Captain App issues).
- **expo-doctor:** 18/18 checks pass on BOTH apps.
- **NOT done (honest):** routing is not runtime-verified against a live Mapbox Directions API call — needs a valid `EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN` configured. With an empty token, the app correctly falls through to ORS/OSRM (existing production behavior preserved).

---

## 19. PHASE 3 FILES CHANGED

- **User App (`frontend/WinkgetExpress/App`)**
  - **Rewritten:** `utils/routing.js` — complete rewrite from ORS-primary to Mapbox-primary with normalized route model, timeout/abort, caching, coordinate validation, provider fallback chain.
  - **Created:** `hooks/useRoute.js` — race-safe route lifecycle hook (monotonic request ID + AbortController).
  - **Modified:** `components/ServiceFlowDrawer.jsx` — replaced `fetchRealRoute`/`setRouteCoordinates` with `useRoute` hook; passes `routeHook.geometry` to `RouteMap`; added route distance/ETA display in details step and review screen.
  - **Modified:** `components/RouteMapMapbox.jsx` — updated internal route-fetch effect to use new `fetchRoute` API (returns `{ route, error }` instead of raw result); added module-level race guard `ROUTE_REQ_ID`.
  - **Modified:** `components/RouteMapLegacy.jsx` — updated to consume new `fetchRoute` API (destructures `{ route }`, uses `route.geometry`/`distanceMeters`/`durationSeconds`).

- **Captain App (`frontend/WinkgetExpress/my-app`)**
  - **Rewritten:** `lib/routing.ts` — TypeScript rewrite from ORS-primary to Mapbox-primary; full type exports (`Route`, `RouteResult`, `RouteLeg`, `RouteStep`, `LatLng`, `FetchRouteOptions`, `LegacyRouteResult`); same provider fallback + caching + validation architecture.
  - **Created:** `hooks/useRoute.ts` — race-safe route lifecycle hook (TypeScript).
  - **Modified:** `app/(tabs)/home.tsx` — replaced `fetchRoutingRoute`/`setRouteCoordinates`/`setRouteInfo` with `useRoute` hook; passes `routeHook.geometry` to `<Map>`; ETA display uses `routeHook.durationSeconds`.

---

## 20. DEPENDENCIES ADDED (Phase 3)

**None.** No npm installs. The Mapbox Directions API is accessed via the global `fetch` API using the same `EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN` already provisioned by Phase 2. No `--force`/`--legacy-peer-deps`/lockfile changes (rule #29).

---

## 21. RISKS UPDATED

| # | Risk | Status |
| --- | --- | --- |
| R1 | Backend fare/distance uses Haversine×1.4 — diverges from client road distance. | **STILL OPEN** — Phase 3 scope is client-side routing only; backend fare fix is a separate scope. |
| R12 | OSRM public demo server used as routing fallback — rate-limited, not production-grade. | **MITIGATED** — OSRM is now last-resort (priority 3) behind Mapbox and ORS; only reached if both fail. With a valid Mapbox token it will never be hit in normal operation. |
| R23 | **(Phase 3)** Routing correctness depends on `EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN` being configured — with an empty token, routing falls to ORS/OSRM (existing behavior, not a regression). Full Mapbox routing is unverified until a credential is supplied. | #28, (verification) |
| R24 | **(Phase 3)** 60-second route cache means a user who changes destination and then reverts within 60s will see a cached (stale-but-recent) route for the original pair. Acceptable for UX; not a correctness issue since any route < 60s old is still valid. | (design tradeoff) |

---

## 22. PHASE 4 — ACTUAL ARCHITECTURE / DECISIONS (CAPTAIN ADAPTIVE LOCATION TRACKING)

### Tracking policy (rule #23)

| State | Trigger | Accuracy | Time interval | Distance interval | Emit throttle |
| --- | --- | --- | --- | --- | --- |
| **OFFLINE** | `isOnline = false` | — (no watcher) | — | — | — |
| **AVAILABLE** | `isOnline = true`, no active trip | Balanced | 15s | 50m | 30s / 100m |
| **ACTIVE** | active trip + app foreground | High | 3s | 5m | 5s / 10m |
| **BACKGROUND** | active trip + app background | Balanced | 10s | 30m | 15s / 50m |

State transitions are driven by `captainTracker.update({ isOnline, hasActiveTrip, isAppActive })` — called from a React `useEffect` on `[isOnline, currentTrip]` changes. The tracker also listens to `AppState.addEventListener('change')` during active trips to auto-transition between ACTIVE and BACKGROUND.

### Emit throttle (prevents flooding the backend)

The tracker applies a movement + time policy BEFORE calling the location callback. A location fix is suppressed unless:
- Enough time has elapsed (`minIntervalMs`) since the last emitted fix, OR
- The captain has moved more than `minDistanceMeters` since the last emitted fix.

This ensures the backend's existing 30s/50m DB-write throttle (in `captain.socket.js`) is rarely hit — the client pre-filters, saving bandwidth and battery.

### Normalized CaptainLocation output

Every callback receives:
```ts
{
  latitude: number,       // validated WGS-84
  longitude: number,      // validated WGS-84
  heading: number | null, // 0-360 degrees, null if unavailable/negative
  speed: number | null,   // m/s, null if unavailable/negative
  accuracy: number | null,// meters, null if unavailable
  timestamp: number       // epoch ms
}
```

### Validation applied to every fix

1. **Coordinates:** `latitude` ∈ [-90, 90], `longitude` ∈ [-180, 180] — rejects NaN/Infinity/out-of-range.
2. **Accuracy:** fixes with accuracy > 500m are discarded (poor GPS quality).
3. **Timestamp freshness:** fixes older than 30s or more than 5s in the future are discarded.
4. **Heading/speed:** negative values (which `expo-location` uses to mean "unavailable") are normalized to null.

### Foreground watcher guarantees

- **No duplicates:** `_startForeground` always removes the previous subscription before creating a new one.
- **Idempotent stop:** `_stopForeground` is safe to call when no subscription exists.
- **Permission-gated:** watcher is not started if foreground permission is denied.

### Background task guarantees

- **No duplicates:** `_startBackground` checks `TaskManager.isTaskRegisteredAsync` before registering.
- **Idempotent stop:** `_stopBackground` checks registration before stopping.
- **Permission-gated:** background location requires separate `requestBackgroundPermissionsAsync` grant.
- **Task restoration:** `TaskManager.defineTask` is called at module top-level (as required by Expo); if the OS restores the app for a background location event, the task handler is already registered.
- **Foreground service notification:** Android shows a persistent notification during background tracking ("Tracking your location for active trip").

### AppState transition handling

During an active trip:
- App goes to background → tracker transitions to BACKGROUND (starts background task, stops foreground watcher)
- App returns to foreground → tracker transitions to ACTIVE (starts foreground watcher, stops background task)

When no active trip: AppState listener is detached (not needed for AVAILABLE/OFFLINE).

### Socket pipeline compatibility

The tracker callback in `home.tsx` calls the existing `emitLocationUpdate(socket, { lat, lng })` — the socket event name (`updateLocation`) and payload shape are unchanged. The backend's `captain.socket.js` handler sees no difference. **No socket contract changes.**

### Permissions (app.json changes)

| Permission | Purpose | Previously |
| --- | --- | --- |
| `ACCESS_BACKGROUND_LOCATION` | Background location during active trips | **MISSING** (blocker B1) |
| `FOREGROUND_SERVICE` | Android foreground service for background tracking | **MISSING** |
| `FOREGROUND_SERVICE_LOCATION` | Location-type foreground service (Android 14+) | **MISSING** |
| `isAndroidBackgroundLocationEnabled: true` | Expo plugin: include background location native code | was `false` (default) |
| `isAndroidForegroundServiceEnabled: true` | Expo plugin: include foreground service native code | was `false` (default) |

### What was removed

- `lib/backgroundLocation.ts` — dead code (imported by nothing); fully superseded by `lib/captainLocation.ts`.
- Inline `watchPositionAsync` in `home.tsx` (was always High accuracy regardless of state; emitted every GPS fix to socket).
- Duplicate `emitLocationUpdate` useEffect that fired on every `currentLocation` change.

### Expo / native limitations

- **Requires a dev/APK build.** Background location + foreground service do NOT work in Expo Go (rule #14/#16). The Captain App already uses `expo-dev-client` and has an `android/` prebuild dir — this is the intended build path.
- **Prebuild regeneration required.** The stale `android/` directory (noted in R21) must be regenerated with `expo prebuild --clean` on the EAS build server to apply the new permissions and plugin config. Do NOT hand-edit native files (rule #19).
- **Android 10+ background location prompt.** Android will show a separate "Allow all the time" permission dialog for background location. This only fires once (and only when the tracker tries `requestBackgroundPermissionsAsync` during a trip going to background).
- **Foreground-only degradation.** If background permission is denied, the tracker stays in ACTIVE mode when the app goes to background (the foreground watcher continues as long as the OS keeps the activity alive — typically 30-60s on modern Android). Location delivery is not guaranteed after the activity is destroyed without background permission.

### Phase 4 validation results

- **Lint (`expo lint`):** **0 new errors / 0 new warnings.** Warning count dropped by 3 (removed dead code). All 10 errors are pre-existing in untouched files.
- **expo-doctor:** 18/18 checks pass.
- **Config resolution (`expo config --type prebuild`):** confirms `ACCESS_BACKGROUND_LOCATION`, `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_LOCATION` permissions; `isAndroidBackgroundLocationEnabled: true`; `isAndroidForegroundServiceEnabled: true`.
- **NOT done (honest):** background location tracking is NOT runtime-verified — requires a dev/APK build with the regenerated native directory. Foreground tracking is structurally identical to the prior `watchPositionAsync` (same `expo-location` API) but with different policy parameters. Full device verification needed (see R25 below).

---

## 23. RISKS UPDATED (Phase 4)

| # | Risk | Status |
| --- | --- | --- |
| R10 | Captain tracking is non-adaptive / background location is dead code + missing permission. | **RESOLVED** — adaptive tracking implemented with 4-state policy; background permission + plugin configured; dead code removed. |
| B1 | Background location blocker (permission + plugin + import all missing). | **RESOLVED** — all four prerequisites now met: (a) `ACCESS_BACKGROUND_LOCATION` in app.json, (b) `isAndroidBackgroundLocationEnabled: true` in expo-location plugin, (c) foreground service permission, (d) `lib/captainLocation.ts` registered and imported in home.tsx. |
| R25 | **(Phase 4)** Adaptive tracking and background task are NOT runtime-verified on a device. The tracker uses standard `expo-location` / `expo-task-manager` APIs, and the config resolves correctly, but actual GPS accuracy / battery / background persistence needs a dev build + real driving test. | (verification) |
| R26 | **(Phase 4)** Captain App `android/` prebuild is stale (already noted as R21) — must be regenerated before the new permissions and foreground service take effect. `expo prebuild --clean` on EAS (or locally). | #19 |

---

## 24. NEXT PHASE CONTRACT (Phase 5)

Phase 5 scope is TBD until the user defines it. Per the phase execution rule, Phase 4 stops here. Phase 5 must:

1. Re-read `MAPS_IMPLEMENTATION_RULES.md` then this file.
2. Treat `lib/captainLocation.ts` as the canonical captain location system — do not create a parallel GPS watcher or background task (rules #6, #23).
3. Treat the Phase 3 routing pipeline, Phase 2 map rendering, Phase 1 places, authoritative ride lifecycle (§5.2), and socket contracts (§7) as immutable unless the phase's explicit goal is to change them.
4. If touching sockets, fill in every cell of the §7 matrix first.
5. Not introduce a second ride lifecycle / parallel trip state / duplicate socket / duplicate GPS watcher / second navigation session (rules #3–#7).
6. Update §0, §13, §14, §10/§11 before stopping.

Candidate Phase 5 scopes (for the user to choose — NOT started):
- A. Close R2: realtime captain tracking on the User App map (join `track:${captainId}`, render `captain:location:update` via the Phase 2 captain puck + Phase 3 live ETA). The Phase 4 adaptive tracker ensures the captain is emitting at the correct cadence.
- B. Close R3: User App `ride-cancelled` listener.
- C. Close R1: move backend fare/distance computation to Mapbox Directions (server-side) so client and server agree.
- D. Device-verify Phases 2–4 (requires Mapbox tokens + dev build + driving test). Closes R20/R23/R25/R26.
- E. Captain turn-by-turn navigation via Mapbox Navigation SDK (rules §12) — largest scope; native SDK + config plugin.

---

## 25. PHASE 5 — ACTUAL ARCHITECTURE / DECISIONS (REAL-TIME CAPTAIN LOCATION PIPELINE)

### Overview

Phase 5 closes R2 (user never sees realtime captain movement). The full pipeline:

```
Captain GPS (Phase 4 adaptive tracker)
  → captainTracker callback
  → emitLocationUpdate(socket, { lat, lng, heading, speed, timestamp })
  → Captain namespace `/captain` (JWT-auth)
  → Backend `updateLocation` handler
  → Coordinate validation + timestamp monotonicity
  → DB write throttle (existing 30s/50m)
  → Broadcast to `track:${captainId}` (legacy, captain namespace)
  → Active trip lookup (in-memory cache)
  → Emit `captain:live-location` to `ride:${tripId}` (root namespace)
  → User socket (already in `ride:${rideId}` room)
  → useCaptainTracking hook
  → Validate + reject stale
  → useAnimatedLocation (smooth interpolation)
  → RouteMap → CaptainPuckMapbox (heading-aware, animated)
```

### New socket event: `captain:live-location`

| Field | Namespace | Direction | Room | Payload |
| --- | --- | --- | --- | --- |
| `captain:live-location` | Root (`/`) | Server → Client | `ride:${tripId}` | `{ lat, lng, heading, speed, timestamp, captainId }` |

This is the ONLY new socket event introduced. It lives on the root namespace because User App sockets connect there (no JWT auth on user sockets — existing architecture).

### Authorization model (rules #24, #25, #26, #27)

1. **Captain identity:** derived from `socket.data.captainId` set by the JWT auth middleware on the `/captain` namespace. Never from the payload.
2. **Active trip validation:** the backend looks up the captain's active trip from authoritative DB state (Transport/Parcel/PackersMove collections). Only if an active trip exists does the fanout fire.
3. **Ride-scoped delivery:** the location is emitted to `ride:${tripId}`, not broadcast globally. Only sockets that have joined this room receive it.
4. **Room join authorization:** users join `ride:${rideId}` via `user:subscribe-ride` on the root namespace. R6 (root namespace has no auth) remains a pre-existing risk — this phase does not worsen it but does not fix it either. Fixing R6 requires adding user auth to the root namespace (out of scope).
5. **No captainId/tripId from client payload used for fanout:** the captain only sends `{ lat, lng, heading, speed, timestamp }`. The backend derives `captainId` from auth context and `tripId` from DB lookup.

### Active trip cache

To avoid a DB query on every location update (~5s cadence during ACTIVE state):
- In-memory `Map<captainId, { tripId } | null>` per process.
- Populated lazily on first location update for a given captain.
- Invalidated immediately when:
  - Captain accepts a trip (HTTP `acceptTrip`)
  - Captain completes/delivers a trip (HTTP `reachedDestination`, `verifyDropOtp`)
  - User cancels a trip (HTTP `cancelRide` across all three controllers)
  - Captain emits `tripAccepted`/`tripCompleted` (socket events)
  - Captain disconnects (30s grace timer expiry)
- After invalidation, next location update re-fetches from DB.

### Coordinate validation (server-side, rule #22)

- `lat` must be a finite number in [-90, 90]
- `lng` must be a finite number in [-180, 180]
- Invalid coordinates → `locationUpdated { success: false, error: 'Invalid coordinates' }`, no broadcast.

### Timestamp monotonicity (reject stale/out-of-order)

- In-memory `Map<captainId, lastTimestamp>`.
- If incoming `timestamp < lastTimestamp`, the update is silently accepted (ACKed) but NOT broadcast. This prevents out-of-order delivery from background task batches or network reordering from causing the user's captain marker to jump backwards.

### User-side validation + stale rejection

- `useCaptainTracking` validates coordinates (range check) and rejects out-of-order timestamps client-side as well (double-guard).

### Smooth marker interpolation (prevents GPS jitter)

- Raw `captain:live-location` fixes are NOT rendered directly.
- `useAnimatedLocation` (Phase 2) eases the marker position/heading over 1000ms using `requestAnimationFrame` + cubic easing.
- The `CaptainPuckMapbox` component (Phase 2) is `React.memo` isolated — only the puck re-renders at ~60fps, never the surrounding MapView.
- When the Mapbox native renderer is unavailable (Expo Go), the WebView legacy renderer degrades gracefully (no captain marker, but no crash).

### Reconnect behavior

**Captain side (Phase 4):**
- Socket.IO client has `reconnection: true` with exponential backoff (1s → 10s, 50 attempts).
- On reconnect, the server cancels the 30s disconnect timer and re-joins the captain to its rooms.
- The `captainTracker` continues emitting locations regardless of socket state (they queue until reconnected).

**User side:**
- `useCaptainTracking` listens for the `reconnect` event on the User App socket.
- On reconnect, it re-emits `user:subscribe-ride { rideId }` to re-join the ride room (server loses room memberships on disconnect).
- No duplicate listeners: the hook removes old listeners before attaching new ones.
- If the ride ends during a disconnect, the hook's `enabled` prop (driven by trip status) goes false, detaching all listeners cleanly.

### What was NOT changed (scope discipline)

- **Ride lifecycle:** untouched. No new DB writes.
- **Existing socket events:** `ride-accepted`, `ride-updated`, `ride-cancelled`, `captain:location:update`, `updateLocation` — all preserved.
- **Captain namespace auth:** unchanged.
- **Root namespace auth:** unchanged (R6 remains).
- **No new dependencies:** no npm installs.
- **Map rendering:** reuses Phase 2 `CaptainPuckMapbox` and `useAnimatedLocation`.
- **Routing:** untouched.
- **No global broadcast:** captain location is emitted to a specific ride room, never globally (rules #26, #27).

### Phase 5 validation results

- **User App lint (`expo lint`):** 4 errors (all pre-existing: 2× unescaped entities in `ServiceFlowDrawer.jsx`, 1× parse error in `WaitingDrawer.jsx`), 75 warnings (all pre-existing). **0 new errors/warnings.**
- **Captain App lint (`expo lint`):** 10 errors (all pre-existing), 182 warnings (all pre-existing). **0 new errors/warnings.**
- **Backend syntax (`node -c`):** all 5 modified files pass syntax validation.
- **expo-doctor:** 18/18 checks pass (User App).
- **NOT done (honest):** the full pipeline is NOT runtime-verified — requires the Captain App emitting location (dev build + GPS) + User App receiving on a real socket connection. The implementation uses standard Socket.IO rooms and events; the architectural correctness is validated by audit but end-to-end requires two devices + backend.

---

## 26. RISKS UPDATED (Phase 5)

| # | Risk | Status |
| --- | --- | --- |
| R2 | User App never listens for captain location → realtime captain tracking unimplemented on user side. | **RESOLVED** — `useCaptainTracking` subscribes to `captain:live-location` on the ride room; captain puck renders via Phase 2 infrastructure. |
| R6 | Root namespace has no auth middleware — anyone can join `ride:${rideId}`. | **STILL OPEN** — Phase 5 uses the existing root namespace room mechanism (users are already on root). Fixing this requires adding user JWT auth to the root namespace (large scope, out of phase). The new `captain:live-location` event is at least ride-scoped (not globally broadcast). |
| R27 | **(Phase 5)** The active trip cache is per-process in-memory. In a multi-process deployment (PM2 cluster, horizontal scale), cache invalidation from one HTTP request won't reach another process's socket handler. Mitigation: the cache TTL is effectively "until next trip state change" — on the SAME process that holds the captain's socket. Since Socket.IO with WebSocket transport is sticky (the same process holds the connection), this is safe for single-node and sticky-session cluster deployments. For stateless horizontal scale, Redis pub/sub for invalidation would be needed. |
| R28 | **(Phase 5)** End-to-end pipeline is NOT runtime-verified. Requires: Captain App dev build with GPS, User App on a real socket, and an active trip between them. Structural correctness audited; functional verification pending. |

---

## 27. NEXT PHASE CONTRACT (Phase 6)

Phase 6 scope is TBD until the user defines it. Per the phase execution rule, Phase 5 stops here. Phase 6 must:

1. Re-read `MAPS_IMPLEMENTATION_RULES.md` then this file.
2. Treat the Phase 5 location pipeline (`captain:live-location` event, `useCaptainTracking` hook, backend fanout in `captain.socket.js`) as the canonical realtime captain tracking path — do not create a parallel tracking socket or duplicate listener.
3. Treat `lib/captainLocation.ts` (Phase 4) as the canonical GPS tracking system.
4. Treat the Phase 3 routing pipeline, Phase 2 map rendering, Phase 1 places, authoritative ride lifecycle (§5.2), and socket contracts (§7 + §25 additions) as immutable unless the phase's explicit goal is to change them.
5. If touching sockets, fill in every cell of the §7 matrix first.
6. Not introduce a second ride lifecycle / parallel trip state / duplicate socket / duplicate GPS watcher / second navigation session (rules #3–#7).
7. Update §0, §13, §14, §10/§11 before stopping.

Candidate Phase 6 scopes (for the user to choose — NOT started):
- A. Close R3: User App `ride-cancelled` socket listener (notify user of cancellation in real-time).
- B. Close R1: move backend fare/distance computation to Mapbox Directions (server-side) so client and server agree.
- C. Device-verify Phases 2–5 (requires Mapbox tokens + dev build + two-device test). Closes R20/R23/R25/R26/R28.
- D. Captain turn-by-turn navigation via Mapbox Navigation SDK (rules §12) — largest scope; native SDK + config plugin.
- E. Add user JWT auth to the root namespace to close R6 (security hardening).
- F. Live ETA: combine Phase 5 captain location + Phase 3 routing to show the user a continuously updating ETA from captain to pickup/drop.

---

## 28. PHASE 6 — ACTUAL ARCHITECTURE / DECISIONS (REDIS GEO NEARBY CAPTAIN DISCOVERY)

### Overview

Phase 6 implements Redis GEO-based nearby captain discovery as specified in MAPS_IMPLEMENTATION_RULES §12 ("Nearby captain discovery: Redis GEO where compatible with existing backend"). It EXTENDS the current matching flow — no second matching engine was created. The existing MongoDB `$nearSphere` path is preserved as an automatic fallback when Redis is unavailable.

### Redis Keys

| Key | Type | Purpose | TTL |
| --- | --- | --- | --- |
| `captains:geo:available` | ZSET (GEO) | Geospatial index of available captains (lng, lat, captainId) | None (members removed by lifecycle events) |
| `captain:geo:meta:<captainId>` | STRING (JSON) | Metadata per captain: `{ ts, vehicleType, vehicleSubType }` for freshness + filtering | 4 minutes (2× freshness threshold) |

### Discovery Flow

```
User creates trip
  → notifyCaptainsNew{Transport|Parcel|Packers}
  → getNearbyCaptainCount(pickup, vehicleType, vehicleSubType)
    → [Redis available?]
      YES → GEOSEARCH captains:geo:available FROMLONLAT lng lat BYRADIUS 5 km ASC COUNT 50
           → Filter by metadata (freshness < 2min, vehicleType match)
           → verifyCandidates: MongoDB query { _id in candidates, isActive, isApproved, activeTrips:0, vehicleType }
           → Return count of verified captains
      NO  → Fallback: MongoDB $nearSphere (existing behavior)
```

For `findAndAssignNearbyCaptains` (used by `captainMatching.js`):
```
GEOSEARCH ... BYRADIUS 10 km ASC COUNT 20
  → Filter by metadata
  → verifyCandidates (MongoDB authoritative check)
  → Emit new-trip to each verified captain's room
  → Send push notifications
  → Return nearest captain
```

### Freshness Policy

| Parameter | Value | Rationale |
| --- | --- | --- |
| `locationFreshnessMs` | 120,000 ms (2 min) | Captain App emits every 3-15s depending on state; 2 min handles brief connectivity gaps without serving stale locations |
| Meta key TTL | 240s (4 min) | 2× freshness threshold — Redis auto-evicts truly abandoned entries |
| Stale cleanup | On-read | `findNearbyCaptains` removes members whose metadata is expired or missing |

### Captain Geospatial Lifecycle

| Event | GEO Action | Trigger |
| --- | --- | --- |
| Location update (no active trip) | `GEOADD` + update meta | `captain.socket.js` `updateLocation`/`captain:location` handler |
| Location update (active trip detected) | `ZREM` | Same handlers — if `resolveCaptainActiveTrip` returns a trip |
| Trip accepted (HTTP) | `ZREM` | `captain.trip.controller.acceptTrip` |
| Trip accepted (socket) | `ZREM` | `captain.socket.js` `tripAccepted` handler |
| Disconnect (30s grace expires) | `ZREM` | `captain.socket.js` disconnect timer |
| Reconnect within grace period | No action | Timer cancelled; next location update re-adds if available |
| Trip completed / delivered | Not explicitly re-added | Next location update (no active trip) will `GEOADD` |

**Invariant**: A captain is in `captains:geo:available` if and only if:
1. They have a live socket connection (or within 30s grace), AND
2. Their last location update was within `locationFreshnessMs`, AND
3. They have no active trip (`resolveCaptainActiveTrip` returns null).

Redis GEO membership alone is NEVER proof of availability — `verifyCandidates` always checks authoritative MongoDB state before any assignment or count.

### Candidate Filtering (Two-Pass)

**Pass 1 — Redis (fast, approximate):**
- Geo radius filter (GEOSEARCH)
- Metadata freshness (ts within 2 min)
- Vehicle type / subtype filter (from metadata)

**Pass 2 — MongoDB (authoritative, mandatory):**
- `isActive: true`
- `isApproved: true`
- `activeTrips: 0`
- `vehicleType` match
- `vehicleSubType` match (if specified)

Captains that pass Redis but fail MongoDB verification are proactively removed from the GEO set (self-healing).

### Concurrency / Atomicity (strengthened in Phase 6)

**Problem**: Two users could race to assign the same captain. The existing `acceptTrip` was atomic per-trip (only one captain gets a given trip) but NOT per-captain (a captain could potentially accept two trips nearly simultaneously).

**Solution — two-level atomic lock:**

1. **Captain-level lock** (NEW in Phase 6):
   ```js
   Captain.findOneAndUpdate(
     { _id: captainId, activeTrips: 0 },
     { $inc: { activeTrips: 1 } }
   )
   ```
   Only one concurrent request per captain can succeed (MongoDB atomicity).

2. **Trip-level lock** (existing, preserved):
   ```js
   Model.findOneAndUpdate(
     { _id: tripId, status: 'pending', captainRef: null },
     { status: 'accepted', captainRef: captainId }
   )
   ```
   Only one captain can claim a given trip.

3. **Rollback**: If the trip lock fails (already taken), the captain lock is rolled back (`$inc: { activeTrips: -1 }`).

4. **Redis GEO removal**: Happens immediately on successful accept, so subsequent discovery queries from other users will not find this captain.

**Net effect**: It is now impossible for the same captain to be assigned to two trips simultaneously, regardless of request timing.

### Configurable Parameters

All in `utils/captainGeo.js`, modifiable via `updateConfig()`:

| Parameter | Default | Purpose |
| --- | --- | --- |
| `searchRadiusKm` | 10 | Default discovery radius |
| `locationFreshnessMs` | 120000 (2 min) | Max age of location to consider fresh |
| `candidateLimit` | 20 | Max candidates returned per search |

Each caller (e.g. `getNearbyCaptainCount` uses 5km, `findAndAssignNearbyCaptains` uses 10km) can override `radiusKm` per call.

### Graceful Degradation

- When `REDIS_HOST`/`REDIS_URL` is not configured: GEO module logs once and stays disabled. All discovery falls through to MongoDB `$nearSphere` (existing behavior).
- When Redis is configured but connection fails: same fallback.
- When Redis loses connection mid-session: `isGeoAvailable()` returns false; calls transparently fall to MongoDB.
- No data loss on Redis restart: the GEO set is populated lazily from location updates. Active captains will re-populate within seconds of their next emit cycle.

### Files Changed (Phase 6)

- **Created:** `backend/WinkgetExpress/utils/captainGeo.js` — Redis GEO captain discovery module. Handles `GEOADD`, `ZREM`, `GEOSEARCH`, metadata management, candidate verification, MongoDB fallback, configurable thresholds.
- **Modified:** `backend/WinkgetExpress/sockets/captain.socket.js` — Added `initGeoRedis()` call; `addCaptainLocation` on available captain location update; `removeCaptainLocation` on active trip detection, trip accept (socket), and disconnect timer expiry.
- **Modified:** `backend/WinkgetExpress/controllers/captain.trip.controller.js` — Added captain-level atomic lock (`activeTrips: 0` guard) before trip accept; rollback on trip lock failure; `removeCaptainLocation` on successful accept.
- **Modified:** `backend/WinkgetExpress/utils/notificationService.js` — `getNearbyCaptainCount` now uses Redis GEO primary + MongoDB fallback; `findAndAssignNearbyCaptains` uses Redis GEO discovery with `verifyCandidates` + MongoDB fallback.

### Dependencies Added (Phase 6)

**None.** The existing `ioredis ^5.11.0` dependency already supports all Redis GEO commands (`GEOADD`, `GEOSEARCH`, `ZREM`). No new packages installed. The GEO module creates its own Redis connection instance (separate from the cache client in `redis.js`) for isolation.

### Phase 6 Validation Results

- **Syntax check (`node -c`):** all 4 modified/created files pass.
- **Module require:** all modules load without errors and export expected APIs.
- **Server boot:** `server.js` loads all routes and initializes without crash; GEO module gracefully disables when no Redis configured.
- **Graceful degradation confirmed:** with no `REDIS_HOST`/`REDIS_URL`, the log message appears once and all discovery falls through to existing MongoDB path.
- **NOT done (honest):** Redis GEO discovery is NOT runtime-verified against a live Redis instance. Requires: Redis ≥6.2 running, `REDIS_HOST`/`REDIS_URL` configured, captain emitting locations, and a trip creation to trigger discovery. The implementation uses standard ioredis GEO API calls and the GEOSEARCH command (Redis 6.2+).

---

## 29. RISKS UPDATED (Phase 6)

| # | Risk | Status |
| --- | --- | --- |
| R5 | `captainMatching.js` is a parallel, partial matching subsystem. | **MITIGATED** — `findAndAssignNearbyCaptains` now uses Redis GEO + verification, same as the main flow. The parallel `/api/captain-matching/` routes still exist and still trust client `captainId` (R5 partially open for the `/accept` endpoint). |
| R27 | Active trip cache is per-process in-memory. | **STILL OPEN** — same as Phase 5. Redis GEO is shared across processes, but the in-memory trip cache invalidation is still process-local. For multi-process deployments, Redis pub/sub for cache invalidation would be needed. |
| R29 | **(Phase 6)** Redis GEO requires Redis ≥6.2 for `GEOSEARCH` command. Older Redis versions will fail on this command. The `ioredis` client will emit an error and `isGeoAvailable()` will go false, triggering MongoDB fallback. No data corruption risk but GEO discovery silently becomes unavailable. Verify Redis version in production. |
| R30 | **(Phase 6)** The captain-level atomic lock in `acceptTrip` adds one extra MongoDB round-trip per accept request. In the normal case (captain available, trip pending), this is negligible. In the rollback case (trip already taken), it adds a second write to restore `activeTrips`. Acceptable for correctness. |
| R31 | **(Phase 6)** Redis GEO is populated lazily (only from location updates). A captain who goes online but hasn't moved (no location emit yet) won't appear in Redis GEO until their first location update arrives (typically within 3-15s). During this brief window, only MongoDB discovery will find them. |

---

## 30. NEXT PHASE CONTRACT (Phase 7)

Phase 7 scope is TBD until the user defines it. Per the phase execution rule, Phase 6 stops here. Phase 7 must:

1. Re-read `MAPS_IMPLEMENTATION_RULES.md` then this file.
2. Treat `utils/captainGeo.js` as the canonical Redis GEO discovery module — do not create a parallel geospatial index or discovery system.
3. Treat the Phase 6 captain lifecycle (GEO add on available location update, remove on accept/disconnect/active trip) as the authoritative availability signal — do not duplicate.
4. Treat the Phase 6 atomic captain lock (captain-level + trip-level) as the concurrency model — do not weaken.
5. Treat the Phase 5 location pipeline, Phase 4 adaptive tracker, Phase 3 routing, Phase 2 map rendering, Phase 1 places, authoritative ride lifecycle (§5.2), and socket contracts (§7 + §25) as immutable unless the phase's explicit goal is to change them.
6. If touching sockets, fill in every cell of the §7 matrix first.
7. Not introduce a second ride lifecycle / parallel trip state / duplicate socket / duplicate GPS watcher / second navigation session / second matching engine (rules #3–#7).
8. Update §0, §13, §14, §10/§11 before stopping.

Candidate Phase 7 scopes (for the user to choose — NOT started):
- A. Close R3: User App `ride-cancelled` socket listener.
- B. Close R1: Move backend fare/distance to Mapbox Directions (server-side) so client and server agree.
- C. Device-verify Phases 2–6 (requires Mapbox tokens + dev build + Redis + two-device test).
- D. Captain turn-by-turn navigation via Mapbox Navigation SDK.
- E. Add user JWT auth to the root namespace to close R6 (security hardening).
- F. Live ETA: combine Phase 5 captain location + Phase 3 routing for continuously updating ETA.
- G. Redis pub/sub for cross-process trip cache invalidation (closes R27 for horizontal scale).

---

## 31. PHASE 7 — ACTUAL ARCHITECTURE / DECISIONS (NATIVE CAPTAIN TURN-BY-TURN NAVIGATION)

### Overview

Phase 7 implements real native captain turn-by-turn navigation per rule #17 ("Never fake native navigation in JavaScript") and rule #12 ("Turn-by-turn: Mapbox Navigation SDK"). The implementation is a custom Expo config plugin + native Kotlin module bridging Mapbox Navigation SDK v2 directly to React Native, bypassing abandoned community wrappers.

### Why a custom native module (not a community package)

Available community packages were evaluated:
- `react-native-mapbox-navigation` (0.1.1) — peer dep `react-native <1.0.x`, untested with RN 0.81/New Arch
- `@homee/react-native-mapbox-navigation` (1.1.0) — same issue
- `@roberto497/react-native-mapbox-navigation` (0.2.2) — same issue
- `@rnmapbox/maps` 10.x — maps only, does NOT include NavigationView

None are compatible with Expo SDK 54 / RN 0.81.5 / New Architecture (Fabric). A custom native module:
- Targets exact SDK versions in use
- Follows rule #18 (config plugins, not manual native edits)
- Avoids dependency on abandoned packages (rule #29)
- Gives full control over Navigation SDK v2 lifecycle

### Architecture Diagram

```
┌─────────────────────────────────────────────────────────┐
│  React Native (TypeScript)                              │
│                                                         │
│  useNavigation hook ←→ NavigationSession (singleton)    │
│       ↕                      ↕                          │
│  Trip status          NativeModules.MapboxNavigation    │
│  (authoritative)      NativeEventEmitter                │
│       ↕                      ↕                          │
│  NavigationOverlay    Events: onRouteProgress,          │
│  (UI maneuver card)         onOffRoute, onArrival,      │
│                             onReroute, onLocationMatched│
└─────────────────────────────────────────────────────────┘
         ↕ (React Native bridge)
┌─────────────────────────────────────────────────────────┐
│  Android Native (Kotlin)                                │
│                                                         │
│  MapboxNavigationModule.kt                              │
│  - Singleton MapboxNavigation instance                  │
│  - RouteProgressObserver                                │
│  - OffRouteObserver                                     │
│  - LocationObserver (map-matched location)              │
│  - ArrivalObserver                                      │
│  - RerouteController                                    │
│  - Cleanup on CatalystInstance destroy                  │
└─────────────────────────────────────────────────────────┘
         ↕ (Mapbox Navigation SDK v2)
┌─────────────────────────────────────────────────────────┐
│  Mapbox Navigation SDK v2.21.0                          │
│  - Route computation                                    │
│  - Voice/banner instructions                            │
│  - Map matching                                         │
│  - Off-route detection + automatic rerouting            │
│  - Arrival detection                                    │
└─────────────────────────────────────────────────────────┘
```

### Navigation Destination from Authoritative Ride State

| Trip Status | Navigation Destination | Action |
| --- | --- | --- |
| `accepted`, `payment_confirmed`, `enroute_pickup` | Pickup coordinates | Start/continue navigating to pickup |
| `reached_pickup`, `at_pickup` | — | Stop navigation (waiting at pickup) |
| `in_progress`, `in_transit`, `enroute_drop` | Drop coordinates | Start/update navigating to drop |
| `reached_destination`, `at_destination` | — | Stop navigation (arrived) |
| `completed`, `delivered` | — | Stop navigation immediately |
| `cancelled`, `rejected` | — | Stop navigation immediately |

The `useNavigation` hook derives destination purely from the authoritative trip status — never from user input or stale state.

### Single Navigation Session Guarantee

`NavigationSession` (singleton in `lib/navigation.ts`) enforces:
1. **Only one active session**: `start()` calls `stop()` on any existing session first
2. **No duplicate observers**: event listeners are registered once per session and cleaned on stop
3. **Stop is idempotent**: calling `stop()` when idle is a no-op
4. **Terminal ride state cannot retain navigation**: `useNavigation` effect immediately stops on terminal status
5. **Unmount cleanup**: React effect cleanup calls `navigationSession.stop()`

### Native Module Methods

| Method | Signature | Purpose |
| --- | --- | --- |
| `startNavigation` | `(routeJson: string) → Promise<void>` | Parse Mapbox Directions JSON route, set it on NavigationSession, begin monitoring |
| `stopNavigation` | `() → Promise<void>` | Unregister observers, destroy trip session |
| `isActive` | `() → Promise<boolean>` | Check if a navigation session is running |
| `updateRoute` | `(routeJson: string) → Promise<void>` | Replace active route (destination change without full restart) |

### Native Events Emitted

| Event | Payload | Trigger |
| --- | --- | --- |
| `onRouteProgress` | `{ distanceRemaining, durationRemaining, distanceToNextManeuver, currentStepInstruction, fractionTraveled }` | Every progress tick (~1s) |
| `onOffRoute` | `{}` | Navigator detects captain is off the route |
| `onArrival` | `{}` | Captain reaches navigation destination |
| `onReroute` | `{ distanceRemaining, durationRemaining }` | Reroute completed after off-route |
| `onLocationMatched` | `{ latitude, longitude, bearing }` | Map-matched location (snapped to road) |
| `onNavigationError` | `{ error: string }` | Navigation SDK error |

### Expo Config Plugin (`plugins/withMapboxNavigation.js`)

The plugin hooks into three Gradle configuration points:

1. **`withProjectBuildGradle`** — adds Mapbox Maven repository with token auth:
   ```groovy
   maven {
     url 'https://api.mapbox.com/downloads/v2/releases/maven'
     authentication { basic(BasicAuthentication) }
     credentials {
       username = "mapbox"
       password = project.properties['MAPBOX_DOWNLOADS_TOKEN'] ?: ""
     }
   }
   ```

2. **`withAppBuildGradle`** — adds Navigation SDK dependency:
   ```groovy
   implementation 'com.mapbox.navigation:android:2.21.0'
   ```

3. **`withGradleProperties`** — injects `MAPBOX_DOWNLOADS_TOKEN` from environment:
   ```properties
   MAPBOX_DOWNLOADS_TOKEN=<from env>
   ```

### Route Fetching for Navigation

`NavigationSession.start()` fetches a route from Mapbox Directions with navigation-specific parameters:
- `voice_instructions=true` — SDK can emit voice guidance
- `banner_instructions=true` — SDK provides visual maneuver instructions
- `geometries=geojson` — full geometry for SDK consumption
- `overview=full` — complete route geometry
- `steps=true` — turn-by-turn step data

The full JSON response is passed to the native module (Mapbox Navigation SDK parses it natively into `NavigationRoute` objects).

### Integration with Trip Screen (`app/trip/[id].tsx`)

- `useNavigation` hook invoked with trip state bindings (status, pickup coords, drop coords, current location)
- `NavigationOverlay` rendered above the Map component (z-index 100)
- Map's `currentLocation` preferentially uses the map-matched location from navigation (road-snapped, smoother) when available

### NavigationOverlay UI

A minimal, non-intrusive overlay showing:
- **Off-route indicator**: red banner "Rerouting..." when detected
- **Instruction card**: distance to next maneuver + instruction text
- **ETA bar**: remaining distance + remaining time

The overlay only renders when `navigationState === 'navigating'` AND progress data exists. It does NOT block map interaction.

### What was NOT changed (scope discipline)

- **Ride lifecycle:** untouched. Navigation is read-only relative to trip state.
- **Socket contracts:** untouched. Navigation is client-only.
- **Backend:** untouched. No backend changes in Phase 7.
- **Phase 4 tracker / Phase 5 pipeline / Phase 6 Redis GEO:** all untouched.
- **Map rendering:** untouched (Phase 2). Navigation overlay sits above the existing map.
- **Routing service:** untouched (Phase 3). Navigation fetches its own route from Mapbox Directions (the native SDK needs the full JSON response, not just geometry).
- **User App:** untouched. Navigation is captain-only.

---

## 32. PHASE 7 FILES CHANGED

- **Captain App (`frontend/WinkgetExpress/my-app`)**
  - **Created:** `plugins/withMapboxNavigation.js` — Expo config plugin injecting Mapbox Navigation SDK Maven repo + dependency + download token into Android build.
  - **Created:** `modules/mapbox-navigation/android/src/main/java/com/winkgetexpress/agent/navigation/MapboxNavigationModule.kt` — Native Kotlin module bridging Mapbox Navigation SDK v2 to React Native (singleton session, observers, events).
  - **Created:** `modules/mapbox-navigation/android/src/main/java/com/winkgetexpress/agent/navigation/MapboxNavigationPackage.kt` — ReactPackage registration.
  - **Created:** `lib/navigation.ts` — TypeScript navigation session abstraction (singleton, route fetching, event management, state machine).
  - **Created:** `hooks/useNavigation.ts` — React hook binding navigation session to authoritative trip status.
  - **Created:** `components/NavigationOverlay.tsx` — UI overlay for turn-by-turn instructions.
  - **Modified:** `app/trip/[id].tsx` — Integrated `useNavigation` hook + `NavigationOverlay` component; map-matched location preference.
  - **Modified:** `app.json` — Added `"./plugins/withMapboxNavigation"` to plugins array.

---

## 33. DEPENDENCIES ADDED (Phase 7)

**None at npm level.** The Mapbox Navigation SDK (`com.mapbox.navigation:android:2.21.0`) is added at the Gradle level by the config plugin — it is downloaded at native build time (not an npm dependency). No `package.json` / lockfile changes. No `--force` / `--legacy-peer-deps` (rule #29).

**Build-time requirement:** `MAPBOX_DOWNLOADS_TOKEN` must be set in the build environment (EAS secret or local `gradle.properties`) for Maven to download the Navigation SDK artifact.

---

## 34. RISKS UPDATED (Phase 7)

| # | Risk | Status |
| --- | --- | --- |
| R20 | Native Mapbox rendering not runtime-verified. | **STILL OPEN** — Phase 7 adds navigation on top of rendering; both need device verification. |
| R21/R26 | Captain App `android/` prebuild is stale. | **STILL OPEN** — now even more critical. Phase 7's config plugin + native module require `expo prebuild --clean`. |
| R32 | **(Phase 7)** Mapbox Navigation SDK v2.21.0 compatibility with `@rnmapbox/maps` 10.3.2 is architecturally sound (both use Mapbox GL Native) but NOT runtime-verified on a device. The Navigation SDK uses its own route computation; the maps SDK renders. No API conflicts expected, but version-specific issues can only surface in a real build. |
| R33 | **(Phase 7)** The native Kotlin module (`MapboxNavigationModule.kt`) is not compiled in this environment — TypeScript compilation and config plugin resolution pass, but actual Kotlin compilation requires the Android build toolchain (Gradle + Android SDK + Mapbox Maven artifacts). Any compile-time errors will surface on first `expo prebuild` or EAS build. |
| R34 | **(Phase 7)** Navigation route fetching uses `EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN` for Directions API calls. The same token is used for map rendering (Phase 2) and road routing (Phase 3). If the token lacks the Navigation scope (some Mapbox tokens are scope-restricted), navigation will get 401s. The `nav:directions` scope must be enabled on the token. |
| R35 | **(Phase 7)** iOS is not implemented. The native module is Android-only (`MapboxNavigationModule.kt`). iOS would require a separate Swift/ObjC module with the Mapbox Navigation SDK for iOS. Currently the Captain App targets Android only (per `eas.json` build profiles). |

---

## 35. PHASE 7 VALIDATION RESULTS

- **TypeScript (`npx tsc --noEmit`):** 0 new errors from Phase 7 files. 3 pre-existing errors (Phase 2 MapboxGL types, Phase 4 TaskManager executor type).
- **Lint (`expo lint`):** 0 new errors / 0 new warnings from Phase 7 files. 10 pre-existing errors, 181 pre-existing warnings.
- **expo-doctor:** 17/18 checks pass. 1 pre-existing failure (unmaintained packages: `expo-av`, `react-native-dotenv`).
- **Config plugin resolution (`expo config --type prebuild`):** `./plugins/withMapboxNavigation` resolves correctly alongside `@rnmapbox/maps` plugin.
- **NOT done (honest):**
  - Native Kotlin module is NOT compiled (requires Android build toolchain + Mapbox Maven artifacts)
  - Navigation is NOT runtime-verified (requires dev/APK build + `MAPBOX_DOWNLOADS_TOKEN` + device with GPS)
  - The full navigation flow (trip accept → navigate to pickup → ride start → navigate to drop → arrival) requires a live trip + real driving
  - Voice guidance not tested (requires device speakers/BT)

### Device Verification Requirements (Phase 7)

To fully verify Phase 7, the following are needed:

1. **EAS secrets configured:**
   - `MAPBOX_DOWNLOADS_TOKEN` — Mapbox secret token with Maven download scope
   - `EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN` — public token with Navigation/Directions/Maps scopes

2. **Build:**
   - `expo prebuild --clean` (regenerate `android/` with navigation plugin + native module)
   - `eas build --profile development --platform android` OR local `npx expo run:android`

3. **Device test scenario:**
   - Captain goes online → receives trip → accepts
   - Navigation auto-starts to pickup (verify: overlay shows, instructions render, off-route detection works)
   - Captain drives to pickup → arrival detected → navigation stops
   - Captain starts ride → navigation restarts to drop
   - Captain drives to drop → arrival detected → navigation stops
   - Cancel mid-ride → navigation immediately stops

4. **Edge cases to verify:**
   - App backgrounded during navigation (navigation continues natively)
   - Poor GPS / tunnel (off-route + reroute behavior)
   - Rapid status changes (no duplicate sessions)
   - Network loss mid-navigation (cached route continues)

---

## 36. PHASE 8 — ACTUAL ARCHITECTURE / DECISIONS (RIDE LIFECYCLE & CANCELLATION HARDENING)

### Overview

Phase 8 hardens the ride lifecycle end-to-end: ensures every cancellation and completion event cleans up maps/routing/location/navigation state on both apps, prevents stale socket events from reviving terminal rides, and closes R3 (User App never listens for `ride-cancelled`).

### Canonical Ride Lifecycle (audited and confirmed)

```
REQUESTED (user creates trip)
  → status: 'pending'
  → Backend emits: ride:search-update, new-trip

CAPTAIN NOTIFIED (notificationService broadcasts)
  → captain receives: new-trip / trip:assigned
  → No status change (still 'pending')

ACCEPTED (HTTP POST /captain/trips/:type/:id/accept)
  → status: 'accepted'
  → Backend emits: ride-accepted, ride-updated to ride:${id}
  → Backend emits: trip:cancelled { reason:'accepted_by_other' } to available_captains
  → Redis GEO: captain removed from available set

NAVIGATING TO PICKUP (client-side only — Phase 7 navigation auto-starts)
  → No DB status change
  → Captain navigation: navigating to pickup coords

ARRIVED AT PICKUP (HTTP POST .../reached-pickup)
  → status: 'reached_pickup'
  → Backend emits: ride-updated
  → Captain navigation: stops

RIDE STARTED (HTTP POST .../verify-otp)
  → status: 'in_progress' (transport) | 'in_transit' (parcel/packers)
  → Backend emits: ride-updated
  → Captain navigation: navigating to drop coords

NAVIGATING TO DROP (client-side only)
  → No DB status change

ARRIVED AT DESTINATION (HTTP POST .../reached-destination)
  → Transport: status → 'completed' (terminal, earnings settled)
  → Parcel/Packers: status → 'reached_destination' (intermediate, needs drop OTP)
  → Backend emits: ride-updated

DELIVERY CONFIRMED (HTTP POST .../verify-drop-otp, parcel/packers only)
  → status: 'delivered' (terminal, earnings settled)
  → Backend emits: ride-updated, stats:updated

CANCELLED (HTTP DELETE /api/{type}/:id, user-auth)
  → Transport: document DELETED
  → Parcel/Packers: status → 'cancelled'
  → Backend emits: ride-cancelled { rideId } to ride:${id} (root ns)
  → Backend emits: trip:cancelled { tripId, reason:'cancelled_by_user' } to captain_${captainId} (/captain ns)
  → Backend emits: trip:cancelled { tripId, reason:'cancelled' } to available_captains (/captain ns)
  → Captain activeTrips decremented, caches invalidated, GEO membership revoked
```

### Canonical Event Contract (from repository evidence)

| Event | Namespace | Direction | Room | Payload | Audience |
| --- | --- | --- | --- | --- | --- |
| `ride-cancelled` | Root `/` | Server → User | `ride:${id}` | `{ rideId }` | User App |
| `trip:cancelled` | Captain `/captain` | Server → Captain | `captain_${captainId}`, `available_captains` | `{ tripId, reason }` | Captain App |
| `ride-accepted` | Root `/` | Server → User | `ride:${id}` | `{ ride: { _id, status, captainRef } }` | User App |
| `ride-updated` | Root `/` | Server → User | `ride:${id}` | `{ ride }` | User App |
| `ride:search-update` | Root `/` | Server → User | `ride:${id}` | `{ tripId, nearbyCaptains, totalNotified, rejections }` | User App |
| `captain:live-location` | Root `/` | Server → User | `ride:${tripId}` | `{ lat, lng, heading, speed, timestamp, captainId }` | User App |
| `new-trip` | Captain `/captain` | Server → Captain | vehicle/subtype/available rooms | trip data | Captain App |
| `trip:assigned` | Captain `/captain` | Server → Captain | `captain_${captainId}` | trip data | Captain App |
| `stats:updated` | Captain `/captain` | Server → Captain | captain's socket | `{ todayTrips, todayEarnings, rating }` | Captain App |
| `captain:sync:response` | Captain `/captain` | Server → Captain | captain's socket | `{ isActive, activeTrip }` | Captain App |

**Naming convention (confirmed):**
- `ride-*` (hyphen): user-facing events on root namespace
- `ride:*` (colon): room names, search updates (root ns)
- `trip:*` (colon): captain-facing events on `/captain` namespace
- `captain:*` (colon): captain location/sync events

No namespace mismatch was found. The dual-audience pattern (`ride-cancelled` to users + `trip:cancelled` to captains) is intentional, not a bug.

### Changes Implemented

#### 1. Backend — Stale Socket Event Protection (captain.socket.js)

**`tripAccepted` handler:** Now verifies authoritative DB state before emitting. Queries Transport/Parcel/PackersMove for the tripId; if the trip is deleted or in a terminal state (`cancelled`, `completed`, `delivered`), the handler logs and returns without emitting. This prevents a late-arriving `tripAccepted` socket event from sending `ride-accepted` to users after a ride is already cancelled.

**`tripCompleted` handler:** Same protection. Queries DB and returns early if the trip is already terminal or deleted.

Both handlers remain async (were sync before) but already ran inside an async connection handler.

#### 2. User App — `ride-cancelled` Listener (closes R3)

Added `ride-cancelled` listeners to:
- `app/transport-tracking.jsx` — Sets trip status to 'cancelled', shows toast
- `app/parcel-tracking.jsx` — Sets parcel status to 'cancelled', shows toast
- `app/packers-tracking.jsx` — Sets booking status to 'cancelled', shows toast
- `components/ServiceFlowDrawer.jsx` — In the waiting-for-captain flow: cleans up socket listeners, stops polling, closes drawer, shows warning toast

All listeners match the backend payload `{ rideId }` and use proper cleanup in the useEffect return.

**Side effects on cancellation (automatic via existing architecture):**
- `useCaptainTracking` hook: `enabled` prop becomes `false` (since `isActiveRide` checks status is in `['accepted', 'reached_pickup', 'in_progress', 'in_transit']`), which clears `rawLocation`, stops listening for `captain:live-location`, and resets timestamp refs.
- Route rendering: `RouteMap` receives no active ride data → renders static or empty.
- Polling intervals: tracking screens already poll `fetchData()` every 10s which confirms the terminal state from the server.

#### 3. Captain App — Cancellation Reaches Trip Screen (trip/[id].tsx)

Added `trip:cancelled` listener in `trip/[id].tsx` with a terminal-state guard:
- Listens on the captain namespace socket (`getSocket()`)
- Matches by `data.tripId === id`
- Guards: if trip is already `completed`, `delivered`, or `cancelled`, ignores the event
- Sets trip status to `cancelled` → triggers `useNavigation` to stop navigation (Phase 7 already handles terminal status)
- Shows Alert to captain

**Side effects on cancellation (automatic via existing architecture):**
- `useNavigation` hook: detects terminal status → calls `navigationSession.stop()` → native navigation ceases
- `home.tsx` `onTripCancelled`: already sets `currentTrip = null` → triggers route hook `clear()` (Phase 3 useEffect), triggers `captainTracker.update({ hasActiveTrip: false })` (Phase 4 transitions from ACTIVE to AVAILABLE)
- Redis GEO: `invalidateCaptainTripCache` already called by cancel controller → next location update re-adds captain to available set

#### 4. Terminal Ride Completion — Equivalent Cleanup

On ride completion (status → `completed`/`delivered`):
- **Backend:** `invalidateCaptainTripCache` already called in `reachedDestination` and `verifyDropOtp` → location fanout stops for the completed ride
- **Captain App:** `emitTripCompleted` socket event → backend (now hardened) verifies DB before emitting `ride-updated`; captain's `currentTrip` goes null on navigation back from trip screen → route clears, tracker transitions to AVAILABLE
- **User App:** receives `ride-updated { ride: { status: 'completed'/'delivered' } }` → `fetchData()` confirms terminal state; `useCaptainTracking` auto-disables since status is no longer active

No explicit "on-complete cleanup" was needed — the existing architecture already handles it via the status-driven hooks.

### Idempotency / Duplicate Event Protection Summary

| Layer | Protection |
| --- | --- |
| HTTP `acceptTrip` | `findOneAndUpdate({ status: 'pending', captainRef: null })` — atomic |
| HTTP `reachedPickup` | `findOneAndUpdate({ status: 'accepted' })` — only succeeds once |
| HTTP `verifyTripOtp` | Status check in query — only one OTP verify succeeds |
| HTTP `reachedDestination` | `findOneAndUpdate({ status: activeStatus })` — atomic |
| HTTP `verifyDropOtp` | `findOne({ status: 'reached_destination' })` — idempotent |
| HTTP `cancelRide/Parcel/Packers` | Terminal guard (`delivered`/`cancelled` returns 400) |
| Socket `tripAccepted` | **Phase 8: DB verification** — returns early if terminal/deleted |
| Socket `tripCompleted` | **Phase 8: DB verification** — returns early if terminal/deleted |
| User App `ride-cancelled` | Sets status locally; subsequent `fetchData()` confirms from server |
| Captain App `trip:cancelled` (trip screen) | Terminal-state guard: ignores if already completed/delivered/cancelled |
| Captain App `trip:cancelled` (home) | Existing: clears `currentTrip`, removes from list |
| Captain App polling (home) | Detects 404/deleted/cancelled trip → clears `currentTrip` |
| Captain App AppState sync | `captain:sync` on resume → detects missing trip → clears |

### Parcel & Packers/Movers Audit

All three flows (transport, parcel, packers) are fully covered:
- **Cancel:** All three controllers emit both `ride-cancelled` (user) and `trip:cancelled` (captain). All three User App tracking screens now listen. The Captain App handler is generic (matches any tripId).
- **Complete:** Transport completes at `reachedDestination`. Parcel/Packers complete at `verifyDropOtp`. Both paths call `invalidateCaptainTripCache`, emit `ride-updated`, and settle earnings.
- **No silent breakage:** No parcel or packers flow was modified beyond adding the `ride-cancelled` listener (which was missing for all three).

---

## 37. PHASE 8 FILES CHANGED

- **Backend (`backend/WinkgetExpress`)**
  - **Modified:** `sockets/captain.socket.js` — `tripAccepted` and `tripCompleted` handlers now verify authoritative DB state before emitting; prevents stale socket events from reviving cancelled/completed rides.

- **User App (`frontend/WinkgetExpress/App`)**
  - **Modified:** `app/transport-tracking.jsx` — Added `ride-cancelled` socket listener with cleanup.
  - **Modified:** `app/parcel-tracking.jsx` — Added `ride-cancelled` socket listener with cleanup.
  - **Modified:** `app/packers-tracking.jsx` — Added `ride-cancelled` socket listener with cleanup.
  - **Modified:** `components/ServiceFlowDrawer.jsx` — Added `cancelledListenerRef`, extended `cleanupSocketListener` to remove `ride-cancelled` handler, added `handleCancelledRealTime` listener in waiting-for-captain flow.

- **Captain App (`frontend/WinkgetExpress/my-app`)**
  - **Modified:** `app/trip/[id].tsx` — Added `trip:cancelled` socket listener with terminal-state guard.

---

## 38. DEPENDENCIES ADDED (Phase 8)

**None.** No npm installs. All changes use existing Socket.IO infrastructure (`socket.io` / `socket.io-client` ^4.8.1) and existing MongoDB models. No new packages, no lockfile changes (rule #29 honored).

---

## 39. RISKS UPDATED (Phase 8)

| # | Risk | Status |
| --- | --- | --- |
| R3 | User App never listens for `ride-cancelled` → user is not socket-notified of cancellation. | **RESOLVED** — all three tracking screens + ServiceFlowDrawer now listen for `ride-cancelled`. |
| R4 | Captain ns `tripAccepted`/`tripCompleted` socket handlers emit user events without DB writes → potential second ride lifecycle if ever used instead of HTTP. | **MITIGATED** — handlers now verify authoritative DB state before emitting; stale/out-of-order events are silently dropped. The non-authoritative emit pattern still exists (socket echoes DO NOT write to DB), but they can no longer emit for terminal rides. |
| R36 | **(Phase 8)** The `tripAccepted`/`tripCompleted` socket handlers now perform DB queries (3× `findById().lean()`) on every invocation. In practice these events fire once per trip lifecycle (not on a hot path), so the performance impact is negligible. If ever used at high frequency, a cache layer would be warranted. |
| R37 | **(Phase 8)** Transport `cancelRide` deletes the document (unlike parcel/packers which set `status='cancelled'`). The DB verification in `tripAccepted`/`tripCompleted` handles this correctly (trip=null → early return). User App `fetchData()` on transport-tracking will get a 404 after deletion — the screen already handles missing trips gracefully (shows "Trip Not Found"). |

---

## 40. PHASE 8 VALIDATION RESULTS

- **Backend syntax (`node -c`):** all modified files pass. Module loads and exports correctly.
- **User App lint (`expo lint`):** 4 errors (all pre-existing: 1× WaitingDrawer parse error, 2× unescaped entities in ServiceFlowDrawer), 75 warnings (all pre-existing). **0 new errors/warnings introduced.**
- **Captain App TypeScript (`npx tsc --noEmit`):** 3 pre-existing errors (Phase 2 MapboxGL types, Phase 4 TaskManager executor type). **0 new errors from Phase 8.**
- **expo-doctor:** User App 18/18 pass. Captain App 17/18 (1 pre-existing unmaintained package warning).
- **NOT done (honest):** End-to-end lifecycle verification requires two devices (captain + user), a live backend with MongoDB, and a real trip created/accepted/cancelled. The socket event wiring is structurally correct (event names/payload shapes match exactly), but the full chain is not runtime-verified.

---

## 41. NEXT PHASE CONTRACT (Phase 9)

Phase 9 scope is TBD until the user defines it. Per the phase execution rule, Phase 8 stops here. Phase 9 must:

1. Re-read `MAPS_IMPLEMENTATION_RULES.md` then this file.
2. Treat the Phase 8 lifecycle hardening (stale-event guards, cancellation listeners, terminal-state protections) as the canonical safety layer — do not bypass or weaken.
3. Treat the canonical event contract (§36 table) as the authoritative socket matrix.
4. Treat Phases 1–7 infrastructure (places, map rendering, routing, adaptive tracking, location pipeline, Redis GEO, navigation) as immutable unless the phase's explicit goal is to change them.
5. If touching sockets, verify against the §36 contract table before changing any event.
6. Not introduce a second ride lifecycle / parallel trip state / duplicate socket / duplicate GPS watcher / second navigation session / second matching engine (rules #3–#7).
7. Update §0, §13, §14, §10/§11 before stopping.

Candidate Phase 9 scopes (for the user to choose — NOT started):
- A. Close R1: Move backend fare/distance to Mapbox Directions (server-side) so client and server agree.
- B. Device-verify Phases 2–8 (requires Mapbox tokens + dev build + Redis + two-device test + driving). Closes R20/R25/R26/R28/R32/R33.
- C. Add user JWT auth to the root namespace to close R6 (security hardening).
- D. Live ETA: combine Phase 5 captain location + Phase 3 routing for continuously updating ETA from captain to user.
- E. Redis pub/sub for cross-process trip cache invalidation (closes R27 for horizontal scale).
- F. iOS navigation module (closes R35 — requires Swift/ObjC + CocoaPods integration).
- G. Navigation camera integration: tie Mapbox MapView camera to navigation progress.
- H. Remove legacy/dead code: `captainMatching.js` parallel routes, `services/socket.js` duplicate in Captain App, unused `react-native-maps` / `react-native-google-places-autocomplete` dependencies.

---

## 42. PHASE 9 — ADVERSARIAL PRODUCTION AUDIT & BUILD VERIFICATION

### Overview

Phase 9 performed a full adversarial audit of all code produced in Phases 1–8 using 4 independent review agents (Backend, User App, Captain App, Security/Cross-cutting). Every valid implementation defect discovered was fixed and re-verified.

### Defects Found and Fixed

| # | Severity | Issue | File(s) | Fix |
| --- | --- | --- | --- | --- |
| D1 | **CRITICAL** | `navigation.ts` broken `require` destructuring made native navigation entirely non-functional | `my-app/lib/navigation.ts:298` | Changed `{ Constants } = require(...)` to `Constants = require(...).default` |
| D2 | **CRITICAL** | Future timestamp DoS — captain sends `Number.MAX_SAFE_INTEGER` timestamp, all future updates permanently rejected | `backend/.../sockets/captain.socket.js:146` | Clamp incoming timestamp to `Math.min(rawTs, Date.now() + 60000)` |
| D3 | **HIGH** | Foreground/background GPS watcher race — rapid AppState transitions leave both watchers active | `my-app/lib/captainLocation.ts:176` | Added `_transitionLock` promise serialization to `transition()` |
| D4 | **HIGH** | Module-level `ROUTE_REQ_ID` shared across RouteMapMapbox instances — one map invalidates another's in-flight request | `App/components/RouteMapMapbox.jsx:26` | Moved to per-component `useRef` |
| D5 | **HIGH** | RouteMapLegacy had no route race protection or abort-on-unmount | `App/components/RouteMapLegacy.jsx:97` | Added request counter + AbortController + cleanup |
| D6 | **HIGH** | `useCaptainTracking` timestamp not reset on reconnect — permanently blocks updates after network recovery | `App/hooks/useCaptainTracking.js:48` | Reset `lastTimestampRef.current = 0` in reconnect handler |
| D7 | **HIGH** | Captain not re-added to Redis GEO after trip completion — stays invisible until next location update | `backend/.../captain.trip.controller.js` | Added `addCaptainLocation` call in `reachedDestination` and `verifyDropOtp` |
| D8 | **HIGH** | `tripAccepted` socket handler removes captain from GEO BEFORE DB verification — premature removal on stale events | `backend/.../sockets/captain.socket.js:260` | Moved `removeCaptainLocation` after DB verification |
| D9 | **HIGH** | `trip/[id].tsx` one-shot location — captain marker is static for entire trip, auto-arrival never fires | `my-app/app/trip/[id].tsx:118` | Added continuous `watchPositionAsync` subscription + cleanup |
| D10 | **HIGH** | `connectSocket` creates zombie socket on reconnect without disconnecting old | `my-app/lib/socket.ts:19` | Disconnect + removeAllListeners on stale socket before creating new |
| D11 | **MEDIUM** | `useRoute` hook has no unmount cleanup — in-flight requests continue after unmount | `App/hooks/useRoute.js`, `my-app/hooks/useRoute.ts` | Added `useEffect` cleanup that aborts + increments reqId |
| D12 | **MEDIUM** | `routing.js` / `routing.ts` leak abort event listener on external signal | Both apps' routing modules | Named handler + `removeEventListener` in `finally` block |

### Defects Documented But NOT Fixed (Pre-existing, Out of Scope)

These are pre-existing architectural issues NOT introduced by Phases 1–8:

| # | Severity | Issue | Rationale for deferring |
| --- | --- | --- | --- |
| P1 | CRITICAL | Root namespace has no auth — anyone can join `ride:${anyId}` | Architectural change requiring user JWT auth on root ns (large scope) |
| P2 | CRITICAL | Hardcoded OTP bypass '0000' in production | Security feature change beyond maps scope |
| P3 | HIGH | Server startup auto-approves all banned captains | Admin/ops concern, not maps-related |
| P4 | HIGH | `updateStatus` endpoint lets users set arbitrary captainRef/status | Pre-existing API design issue |
| P5 | HIGH | `captain:join` on root ns leaks trip data | Subset of P1 |
| P6 | HIGH | `notifyCaptainsNewParcel/Packers` emits to unauthenticated room | Subset of P1 |
| P7 | MEDIUM | ORS API key hardcoded in app.json | Pre-existing (Phase 0 documented as R11) |
| P8 | MEDIUM | Socket CORS defaults to `*` | Configuration concern, not code defect |
| P9 | MEDIUM | Auth middleware logs full JWT tokens | Pre-existing security hygiene issue |

### Phase 9 Files Changed

- **Backend (`backend/WinkgetExpress`)**
  - `sockets/captain.socket.js` — Future timestamp clamp; `tripAccepted` GEO removal moved after DB verification
  - `controllers/captain.trip.controller.js` — `addCaptainLocation` on completion/delivery

- **User App (`frontend/WinkgetExpress/App`)**
  - `components/RouteMapMapbox.jsx` — Per-instance route request ID (useRef)
  - `components/RouteMapLegacy.jsx` — Race protection + abort cleanup
  - `hooks/useCaptainTracking.js` — Reconnect timestamp reset
  - `hooks/useRoute.js` — Unmount cleanup
  - `utils/routing.js` — Abort listener leak fix

- **Captain App (`frontend/WinkgetExpress/my-app`)**
  - `lib/navigation.ts` — Fixed broken `require('expo-constants')` destructuring
  - `lib/captainLocation.ts` — Transition lock for foreground/background race
  - `lib/socket.ts` — Zombie socket cleanup on reconnect
  - `lib/routing.ts` — Abort listener leak fix
  - `hooks/useRoute.ts` — Unmount cleanup
  - `app/trip/[id].tsx` — Continuous location tracking with cleanup

### Phase 9 Validation Results

| Check | Result |
| --- | --- |
| Backend syntax (`node -c` all modified files) | **PASS** |
| Backend module load (all exports verified) | **PASS** |
| User App `expo-doctor` | **18/18 PASS** |
| User App lint | **0 new errors** (4 pre-existing) |
| Captain App `expo-doctor` | **17/18 PASS** (1 pre-existing unmaintained pkg) |
| Captain App TypeScript (`tsc --noEmit`) | **0 new errors** (3 pre-existing) |
| Captain App lint | **0 new errors** (10 pre-existing) |
| Expo config resolution (both apps) | **PASS** — plugins resolve correctly |
| Repository identity: Captain App slug/package | **CORRECT** (`captain-platform` / `com.winkgetexpress.agent`) |
| Repository identity: User App slug/package | **CORRECT** (`App` / `com.akash_gupta05.App`) |
| No parallel Socket.IO servers | **CONFIRMED** (1 server in `backend/server.js`) |
| No duplicate GPS watchers in Captain home | **CONFIRMED** (0 — delegated to `captainLocation.ts`) |
| No duplicate background tasks | **CONFIRMED** (1 in `captainLocation.ts`) |
| No duplicate socket modules introduced | **CONFIRMED** |

---

## 43. RISKS UPDATED (Phase 9)

| # | Risk | Status |
| --- | --- | --- |
| R38 | Navigation.ts was entirely non-functional due to broken require. | **RESOLVED** — fixed destructuring. |
| R39 | Future timestamp DoS on captain location handler. | **RESOLVED** — timestamps clamped to +60s max. |
| R40 | Foreground/background GPS watcher race. | **RESOLVED** — transition serialized via promise lock. |
| R41 | Route race in RouteMapMapbox (shared module-level ID) and RouteMapLegacy (no protection). | **RESOLVED** — per-instance refs + abort. |
| R42 | Captain invisible after completion (not re-added to GEO). | **RESOLVED** — explicit re-add on completion/delivery. |
| R43 | useCaptainTracking permanently blocks after reconnect. | **RESOLVED** — timestamp reset on reconnect. |
| R44 | trip/[id].tsx static captain marker (one-shot location). | **RESOLVED** — continuous watcher added with cleanup. |
| R45 | Zombie socket on Captain reconnect. | **RESOLVED** — old socket disconnected before new creation. |
| R20 | Native Mapbox rendering not runtime-verified. | **STILL OPEN** — needs device + token. |
| R25 | Adaptive tracking not runtime-verified on device. | **STILL OPEN** — needs dev build + driving. |
| R32 | Navigation SDK + Maps SDK compatibility unverified. | **STILL OPEN** — needs native build. |
| R33 | Native Kotlin module not compiled. | **STILL OPEN** — needs Android toolchain. |

---

## 44. DEPENDENCIES ADDED (Phase 9)

**None.** Phase 9 is an audit and fix phase. No npm installs, no new packages, no lockfile changes.

---

End of Phase 9 state.

## 18. PHASE 10 — ACTUAL ARCHITECTURE / DECISIONS (CAPTAIN NAVIGATION MAP + CHAT)

**Scope:** make the captain app's map work at its full potential — a Google-Maps-style
navigation experience from the captain's current location to pickup, then pickup → drop —
using the **mapbox-gl-js** web runtime (github.com/mapbox/mapbox-gl-js, pinned v3.30.0 via
jsDelivr CDN) inside the app's existing `react-native-webview` surface; and make captain↔user
chat fully reachable and aware. Captain app only (`frontend/WinkgetExpress/my-app`) + docs.
No backend, user app, socket-contract, or ride-lifecycle changes (rules #3–#8, #10 honored).

### 18.1 Why mapbox-gl-js in the WebView (decision record)

- The user-provided reference repo is the **web** SDK; the captain map is already a WebView.
  Embedding GL JS there delivers the real Mapbox vector runtime **without** the proprietary
  native SDK that blocked Phases 2/7 (no `MAPBOX_DOWNLOADS_TOKEN`, no config plugin, no
  prebuild, no EAS secret — closes the practical gap behind R20 for the captain app).
- Zero npm dependency (rule #29): the library is loaded from CDN exactly like Leaflet was
  in `MapLegacy.tsx`; the runtime public token already used by `lib/routing.ts`
  (`EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN`, `app.json` extra) drives styles + tiles + congestion.
- **Graceful degradation (rule #13):** `components/Map.tsx` dispatches to the new
  `MapboxWebMap`; on CDN failure, missing WebGL context, style/token error, or a 20 s
  ready-watchdog timeout the WebView posts `map:failed` and the dispatcher swaps in the
  proven `MapLegacy` Leaflet renderer. No-token builds go straight to MapLegacy.

### 18.2 Renderer capabilities (all inside the WebView HTML/JS, `components/map/mapboxHtml.ts`)

- Vector styles: `mapbox://styles/mapbox/streets-v12` / `dark-v11` (theme swap via
  `setStyle` + layer re-install on `style.load`).
- Route: GeoJSON layers — casing, **traffic-congestion coloring** (per-segment runs from
  Mapbox Directions `annotations=congestion`: low=blue, moderate=amber, heavy=red,
  severe=dark red), **traveled dimming** (remaining split re-computed on each GPS fix,
  skipped when unchanged), and **directional arrows** (runtime canvas-drawn icon in a
  line-placed symbol layer).
- Pins: labeled pickup/drop HTML markers (labels from `pickupLabel`/`dropLabel`, escaped
  and truncated in-page).
- Vehicle puck: dead-reckoning smoothing + heading rotation (Mapbox `Marker.setRotation`
  with `rotationAlignment: 'map'`), vehicle emoji by `vehicleType`, pulse ring.
- **3D navigation camera** (`navigationMode`): pitch 58°, bearing follows heading,
  speed-based zoom (14.5–16.5), approach-turn zoom bump, puck held in the lower third via
  project/unproject forward offset. Idle/overview: north-up, pitch 0.
- Camera performance contract (found and fixed via browser instrumentation — see 18.4):
  large displacements (first fix, overview→nav, >1.2 zoom or >15° pitch gap, >300 m jump)
  go through a **single 700 ms `map.easeTo`**; per-frame `map.jumpTo` is used only for
  fine tracking and is **skipped entirely once the eased camera converges** (stationary
  captain → zero camera calls). Gesture handling: user gestures (`originalEvent` present
  on `dragstart`/`wheel`/`rotatestart`/`pitchstart`) break follow; programmatic camera
  events never do. `recenter()` re-enables follow; `overview()` fits route/markers/puck.

### 18.3 Navigation pipeline + chat (React Native side)

- `lib/navigation.ts`: `mapMatching.ts` (previously dead code) is wired in — GPS fixes
  snap to the route; `locationMatched` emits `{latitude, longitude, bearing, speed}`
  (snapped position + segment bearing + derived speed); traveled distance is measured
  exactly along the polyline (`distanceAlongPolyline`); off-route detection reuses the
  snap distance (removed the duplicate vertex-scan helper). `useNavigation` passes
  `currentLocation.heading` through. Screens already render the snapped puck.
- `app/(tabs)/home.tsx`: voice-guidance FAB (voice on/off, AsyncStorage-persisted,
  drives `navigationSession.setVoiceEnabled` → expo-speech; engine existed since Phase 7
  but had no UI and defaulted off). Chat entry no longer hidden behind
  `userName && userPhone` hydration (CHAT-1); unread badge via a global `chat:message`
  listener while the drawer is closed (CHAT-2); badge reset on open/trip change.
- `app/trip/[id].tsx`: pre-existing `styles.map` missing (undefined style) fixed.
- Chat contract unchanged: `GET/POST /api/v1/captain/trips/chat/:id` + `chat:message`
  on the captain namespace (rooms auto-joined by the server). No backend change.

### 18.4 Verification (honest, evidence-based)

- `tsc --noEmit` captain app: **clean**. `expo lint`: **0 new errors/warnings vs. the
  pre-change baseline** (10 pre-existing errors remain, all in untouched files; the new
  component carries a documented file-level `react-hooks/exhaustive-deps` disable for
  deliberate field-level injection deps, per the Phase 2 convention).
- `node --check` on the generated WebView JS (extracted from `buildMapboxHtml()`).
- **Live browser render test** of the generated HTML with the production public token
  (Chromium ≈ Android WebView engine family): vector tiles/styles load, traffic-colored
  route + arrows + labeled pins + bike puck confirmed visually and via DOM probes.
- Camera verified numerically with instrumented diagnostic builds:
  `map.getPitch()/getBearing()/getZoom()` read 58°/175°/16 in nav mode; projection
  asymmetry proves the pitched render (440 m behind camera = 270 px, ahead = 161 px);
  diag counters prove the perf contract (stationary: 1 easeTo + ~9 jumps then idle;
  movement: bounded follow; all gesture events programmatic → follow never broken).
  Two real defects were found and fixed this way: (1) per-frame `jumpTo` on a converged
  camera saturated the renderer → convergence skip; (2) `easeTo` release re-triggered
  itself endlessly by re-seeding `cLat = null` → release now seeds from the map's actual
  post-ease transform. A third finding: still-frame visual analysis of a pitched vector
  map without building extrusions can read as "flat" — trust numeric camera state over
  eyeballing.
- **Post-review hardening (camera authority):** while the follow camera is active (live GPS
  fix), route updates and 250 m re-anchors no longer auto-fitBounds — previously each
  re-anchor fought the follow camera and the map kept re-framing while the captain drove
  (reported as "keeps re-rendering location"). Auto-framing (route/pins) now happens only
  when there is no live GPS fix; the overview button fits on demand, recenter resumes
  following. Browser-verified: with a fix the camera stays locked on the captain across
  route arrival + re-anchor (zoom/center unchanged); without a fix the route auto-frames
  (centered mid-route at fitting zoom).
- **Not verified:** on-device Android/iOS WebView behavior (GPU variance, real GPS feed,
  TTS output). Dispatcher fallback covers WebGL-less devices.

### 18.5 Files changed by Phase 10

- **Created:** `my-app/components/map/mapboxHtml.ts`, `my-app/components/map/MapboxWebMap.tsx`.
- **Modified:** `my-app/components/Map.tsx` (dispatcher), `my-app/lib/navigation.ts`,
  `my-app/hooks/useNavigation.ts`, `my-app/app/(tabs)/home.tsx`, `my-app/app/trip/[id].tsx`,
  `TICKETS.md`, `MAPS_IMPLEMENTATION_STATE.md`.
- **Intentionally NOT touched:** backend, user app, socket contracts, ride lifecycle,
  `MapLegacy.tsx`/`Map.web.tsx`, `config/mapbox.ts` (still vestigial), no new env vars.

### 18.6 Dependencies added by Phase 10

**None.** mapbox-gl-js is loaded at runtime from CDN inside the WebView (same pattern as
Leaflet before it); no npm/lockfile changes (rule #29).

---

End of Phase 10 state.

### 18.7 Post-release hardening (2026-09-14, device-feedback pass)

Device testing of the Phase 10 APK surfaced: crashes during active trips, home
stuck on its loading spinner after a crash, chat unusable from the user side,
and literal HTML entities on the map FABs (fixed same day, commit 3b9ddd1).
Second-pass fixes (see TICKETS.md §R):

- Home loading never blocks on a hung GPS read again (12 s time-box + 20 s
  unconditional safety net) — this was the "stuck loading after crash" path.
- Location-driven React state updates rate-limited to 30 m / 20 s (driving
  speed previously re-rendered the whole screen every 1–3 s → ANR/jank).
- Map follow camera rate-capped at ~12 fps, pitch 58→50, tile cache bounded,
  and the WebView now recovers from Android renderer death (one remount, then
  Leaflet fallback) — the memory-pressure crash path during active trips.
- Chat chain: user-side root cause was a missing send button (multiline
  onSubmitEditing never fires on Android) — fixed along with the socket
  single-flight init race, own-echo duplicates, and Android keyboard-avoiding
  modals. Backend history is now participant-only (IDOR closed). Full
  breakdown in TICKETS.md §R and PRODUCTION_READINESS.md.

End of Phase 10 hardening addendum.
