# Winkget Express — Production Readiness: Implementation Plan & Tickets

**Date:** 2026-09-09
**Method:** Full deep-dive review of both apps + backend → fixes implemented in priority order → remaining work cut into tickets.
**Companion docs:** `RAPIDO_PARITY.md` (flow-level comparison), this file (work breakdown), `PRODUCTION_READINESS.md` (scale + declaration).

---

## R. Completed in the Stability & Chat pass (2026-09-14, second pass — device-feedback driven)

Audits: backend chat chain forensics (controller/routes/sockets/auth — chain structurally sound) + user-app chat & keyboard audit (every TextInput mapped). Fixes:

| # | Delivered | File(s) |
|---|---|---|
| STB-1 | **Captain home never sticks on loading**: the one-shot GPS read that gated the spinner is time-boxed (12 s) + a 20 s safety net clears loading unconditionally (a hung GPS after a crash previously froze home forever) | `my-app/app/(tabs)/home.tsx` |
| STB-2 | **Render storm eliminated at driving speed**: location state updates now ≥30 m / 20 s (was every fix), snapped navigation position ≥15 m / 10°, progress ≥30 m / 20 s. Socket fan-out to backend unchanged (full cadence) — only React re-renders are rate-limited | `home.tsx`, `hooks/useNavigation.ts` |
| STB-3 | **Map memory/CPU hardening** (crash during active trips): follow-camera `jumpTo` rate-capped ~12 fps (was per-rAF), nav pitch 58→50, tile cache bounded (`maxTileCacheSize`), WebView **renderer-crash recovery** (remount once, then Leaflet fallback) | `components/map/mapboxHtml.ts`, `components/map/MapboxWebMap.tsx` |
| STB-4 | Crash guard: `distanceKm.toFixed` on a string from the API would hard-crash the drawer — now Number()-coerced | `home.tsx` |
| CHT-1 | **User chat root cause fixed**: the drawer composer had NO send button and a multiline input's `onSubmitEditing` never fires on Android → free-typed text could not be sent at all. Added send button + event-object guard | `App/components/ChatDrawer.jsx` |
| CHT-2 | User socket: init is a single-flight memoized promise (concurrent callers used to disconnect each other's socket and orphan listeners); chat attaches even when the socket connects late; ride room re-joined on every reconnect | `App/services/socket.js`, `ChatDrawer.jsx`, `App/app/chat/[id].jsx` |
| CHT-3 | Own-message duplicate fixed: optimistic `temp_` id reconciled with the server's saved `_id`, so the socket echo dedupes | both chat UIs (user), captain unchanged (already had ids) |
| CHT-4 | Chat bubbles styled (mine = primary/white, theirs = slate) — previously both grey + two undefined style refs | `App/components/ChatDrawer.jsx` |
| CHT-5 | **Backend chat hardening**: history is now participant-only (owner or assigned captain — closes IDOR flagged in SEC-5), invalid ride ids → 400 (was CastError 500), duplicate trip lookup removed, captain-namespace emit failures logged | `backend/WinkgetExpress/controllers/chat.controller.js` |
| CHT-6 | Packers tracking now has chat (backend already supported it; only the screen lacked a chat entry) | `App/app/packers-tracking.jsx` |
| KB-1 | SafeKeyboard pass: user chat drawer + chat screen + cancel-trip modal use `KeyboardAvoidingView behavior="padding"` on Android too (RN Modals don't inherit the activity softInputMode); transport ScrollView gained `keyboardShouldPersistTaps` | `ChatDrawer.jsx`, `app/chat/[id].jsx`, `components/CancelTripModal.jsx`, `app/transport-tracking.jsx` |

Verified: `tsc --noEmit` captain clean; eslint 0 errors in all changed files (both apps); `node --check` backend; map HTML `node --check` + browser smoke (page responsive through full nav sequence; full visual verification done earlier — style CDN was flaky at final re-run, unrelated to changes per A/B probe). **Pending: backend redeploy + fresh APKs + §4 device-QA checklist in `PRODUCTION_READINESS.md`.**

---

## S. Completed in the Captain Navigation + Chat pass (2026-09-13, see `MAPS_IMPLEMENTATION_STATE.md` Phase 10)

Goal: the captain app's map works at full potential — Google-Maps-style navigation from the captain's current position to pickup, then pickup → drop — and chat with the user is fully reachable from the captain side. The map runs the real **mapbox-gl-js** runtime (github.com/mapbox/mapbox-gl-js, pinned v3.30.0) inside the app's existing WebView surface — no native SDK, no `MAPBOX_DOWNLOADS_TOKEN`, no new npm dependency.

| # | Delivered | File(s) |
|---|---|---|
| NAV-1 | **Mapbox GL JS WebView renderer**: vector maps (`streets-v12`/`dark-v11`), traffic-congestion route coloring (Mapbox Directions annotations), traveled-route dimming, route arrows (canvas-drawn symbol layer), labeled pickup/drop pins, dead-reckoning vehicle puck with heading rotation, dark mode, gesture-break + recenter + overview. Fails safe → posts `map:failed` to RN | `my-app/components/map/mapboxHtml.ts`, `my-app/components/map/MapboxWebMap.tsx` (new) |
| NAV-2 | Dispatcher: MapboxWebMap is the primary renderer; MapLegacy (Leaflet) auto-takes-over on CDN/WebGL/token failure or missing token; Map.web.tsx untouched for web | `my-app/components/Map.tsx` |
| NAV-3 | **3D navigation camera** (Google-Maps parity): pitch 58° + bearing-follow in nav mode, speed-based zoom, approach-turn zoom-in, puck in lower third; big transitions via a single `easeTo` (per-frame `jumpTo` only for fine tracking; converged camera idles at zero calls) | `mapboxHtml.ts` (Camera controller) |
| NAV-4 | Props previously dropped by MapLegacy are now consumed: `navigationMode`, `isApproachingTurn`, `congestionSegments`, `routeDistanceMeters`/`routeDurationSeconds` (on-map route chip), `pickupLabel`/`dropLabel`, `currentLocation.heading` | `MapboxWebMap.tsx` + existing callers (no caller changes needed) |
| NAV-5 | **Road snapping wired** (was dead code): GPS fixes snap to the route polyline; `locationMatched` now emits snapped lat/lng + segment bearing; traveled distance measured exactly along the polyline; off-route detection reuses the snap distance | `my-app/lib/navigation.ts`, `my-app/lib/mapMatching.ts`, `my-app/hooks/useNavigation.ts` |
| NAV-6 | **Voice guidance toggle UI** on the active-trip map (voice on/off FAB), persisted via AsyncStorage; feeds `navigationSession.setVoiceEnabled` (expo-speech TTS engine was already built, unreachable before) | `my-app/app/(tabs)/home.tsx` |
| CHAT-1 | Chat entry is **always visible during an active trip** (was hidden behind `userName && userPhone` hydration — if the accept response lacked user info, chat was unreachable) | `my-app/app/(tabs)/home.tsx` |
| CHAT-2 | **Unread badge + background awareness**: global `chat:message` listener while the drawer is closed (badge count, light haptic), reset on open/trip change | `my-app/app/(tabs)/home.tsx` |
| FIX-1 | Pre-existing `styles.map` missing in trip detail screen (undefined style on the map) — style added; the screen already passes every new map prop | `my-app/app/trip/[id].tsx` |

Verification performed: `tsc --noEmit` clean (captain app), `expo lint` introduces **0 new errors/warnings vs. the pre-change baseline** (10 pre-existing errors remain, all in untouched files), `node --check` on the generated WebView JS, and a live browser render test of the generated HTML with the production Mapbox token — vector tiles, traffic-colored route + arrows, labeled pins, and puck confirmed visually; the 3D navigation camera (pitch 58°, bearing-follow, follow-offset) and the camera loop's performance contract (single `easeTo` per transition, idle at zero `jumpTo` when stationary, programmatic camera events never break follow) verified numerically via instrumented builds. See Phase 10 in `MAPS_IMPLEMENTATION_STATE.md`.

Follow-ups (not blocking): on-device QA across a couple of Android WebViews; consider persisting last-trip chat scroll state; PAR-0 native map port remains the long-term alternative if vector-in-WebView ever limits us.

---

## A. Completed in this pass (EPIC 0 — "stop the bleeding")

### Captain app (`frontend/WinkgetExpress/my-app`)
| # | Fix | File(s) |
|---|---|---|
| C1 | Transient network error no longer cancels an active ride — only a definitive 404 does | `app/(tabs)/home.tsx` (15 s poll + resume-sync) |
| C2 | Active trip restored after app restart via `/trips/active-trip` (was dead code; captain stayed locked at `activeTrips: 1`) | `app/(tabs)/home.tsx` startup |
| C3 | Logout destroys GPS tracker + socket (was: background location and reconnect-loop with a dead JWT forever) | `app/(tabs)/profile.tsx`, `lib/socket.ts` |
| C4 | Socket re-auths with the refreshed JWT in place (listeners preserved) | `lib/socket.ts` `refreshSocketAuth`, `lib/api.ts` |
| C5 | Single-flight token refresh + fail-safe 401 logout | `lib/api.ts` |
| C6 | API base falls back to the **production** URL in release builds (was dead `||` → silent `10.0.2.2` outage) | `config/api.ts` |
| C7 | Trip-detail screen: flat-coordinate crash fixed via `normalizeCoordinates`; OTP length aligned to backend's 4 digits; duplicate background-GPS pipeline removed | `app/trip/[id].tsx` |
| C8 | Ringtone bundled locally (was streamed from cold-startable server → silent exactly when needed) | `lib/sound.ts`, `assets/ringtone.wav` |
| C9 | Production UI honesty: "Simulate Ride Assignment", fake widget grid, fake "3 captains online", fabricated hotspots removed/gated `__DEV__`/derived from real data | `app/(tabs)/home.tsx` |
| C10 | `locationUpdated` listener leak plugged; 20 s poll no longer torn down on every GPS tick (ref-based) | `app/(tabs)/home.tsx` |
| C11 | ₹0 wallet no longer displays total earnings as balance | `app/(tabs)/earnings.tsx` |
| C12 | Native map dependency removed from the build (`@rnmapbox/maps` requires a secret `MAPBOX_DOWNLOADS_TOKEN` at gradle time that this project has never had, and the library removed its MapLibre impl) — the app renders the WebView map it has always been tested on; native port tracked as PAR-0 | `components/Map.tsx`, `app.json`, removed `components/MapMapbox.tsx` |
| C13 | `versionCode` + iOS `bundleIdentifier` set; duplicate raw permission strings cleaned | `app.json` |

### User app (`frontend/WinkgetExpress/App`)
| # | Fix | File(s) |
|---|---|---|
| U1 | **`setCaptain is not defined` crash** (fired exactly when a captain accepted) removed from all 3 tracking screens | `transport-tracking.jsx`, `parcel-tracking.jsx`, `packers-tracking.jsx` |
| U2 | Splash no longer pushes 6 non-existent routes (guaranteed router crash) | `app/index.jsx` |
| U3 | Fare `.toFixed(2)` crash on malformed estimate responses — coerced to finite number | `components/ServiceFlowDrawer.jsx` |
| U4 | Socket connect race fixed (in-flight promise memoized; parallel screens no longer disconnect each other's socket) | `services/socket.js` |
| U5 | Every backend call now times out at 20 s with a retryable error (Render cold-start no longer freezes UI) | `services/fetchWithTimeout.js` + all 5 services |
| U6 | "Finding your captain" re-subscribes the ride room after socket reconnects (acceptance event no longer missed) | `components/ServiceFlowDrawer.jsx` |
| U7 | Packers tracking no longer flashes a full-screen loader every 10 s poll | `app/packers-tracking.jsx` |
| U8 | Signup now sends the validated phone number to the API (was silently dropped) | `app/signup.tsx`, `context/AuthContext.tsx`, `services/authService.js` |
| U9 | Quick-chat buttons actually send their canned text (stale-closure no-op) | `components/ChatDrawer.jsx` |
| U10 | `RECORD_AUDIO` permission removed; iOS `bundleIdentifier` + `versionCode` set; native map dependency removed (see C12/PAR-0) | `app.json`, `components/RouteMap.jsx`, removed `components/RouteMapMapbox.jsx` |

### Backend (`backend/`)
| # | Fix | File(s) |
|---|---|---|
| B1 | Business orders endpoints were protected by `next()` **no-op** auth — replaced with real `verifyToken` + admin role check | `WinkgetBusiness/routes/orders.js` |
| B2 | Superadmin creation endpoint was OPEN when `BOOTSTRAP_SECRET` unset (`undefined !== undefined`) — fails closed now; strong secret generated in `.env` | `WinkgetExpress/routes/AdminAuth.js`, `.env` |
| B3 | JWT secret logged on every business token issuance — removed | `WinkgetBusiness/controllers/authController.js` |
| B4 | User email + plaintext password logged at login — removed | `WinkgetExpress/controllers/authController.js` |
| B5 | Ride OTPs logged and **returned to the captain** in the accept response — removed (rider shows OTP; captain app never read the field) | `captain.trip.controller.js` |
| B6 | `resendOtp` wrote a hash to a field verify never read — resent OTPs can now actually verify | `captain.trip.controller.js` |
| B7 | `confirmPayment` marked parcels delivered but never freed the captain (`activeTrips` never decremented → captain permanently locked) — now completes the trip atomically + idempotently + credits earnings | `parcelController.js` |
| B8 | Cancel-vs-accept race (read-then-save could resurrect cancelled trips and double-decrement captains) — all three cancel paths are now status-guarded atomic `findOneAndUpdate` | `transport/parcel/packers` controllers |
| B9 | `addCaptainLocation` called with swapped lat/lng + dropped vehicle args — fixed (GEO vehicle filtering works again) | `captain.trip.controller.js` |
| B10 | Ghost captains after server crash — stale `isActive/socketId` cleared at boot | `server.js` |
| B11 | Global Express error handler + `unhandledRejection`/`uncaughtException` hooks (no more HTML stack traces / silent process death) | `server.js` |
| B12 | Public `/api/agents` PII dump — `/:id` now needs any authenticated user (rider app still works), full listing is superadmin-only | `WinkgetExpress/routes/agents.js` |
| B13 | `JWT_SECRET` rotated to a 96-char random hex locally; `BOOTSTRAP_SECRET` + `SOCKET_CORS_ORIGIN` set in `.env` | `.env` |

---

## B. Remaining tickets

### EPIC 1 — Security hardening (P0, before real riders)
| Ticket | Description | Suggested files |
|---|---|---|
| SEC-1 | **Rotate secrets on Render**: set the new `JWT_SECRET` + `BOOTSTRAP_SECRET` + `SOCKET_CORS_ORIGIN` in the Render dashboard (local `.env` is not used by the deployment). Rotating JWT_SECRET logs out all existing sessions. | Render dashboard |
| SEC-2 | Hash trip OTPs at rest (`utils/otp.helpers.js` exists — wire it into accept/verify like the login-OTP path) and rate-limit `/trips/:type/:id/verify-otp` + `/auth/login-otp-verify` (5/min/IP + per-ride attempt counter, currently only request is limited). | `captain.trip.controller.js`, `captain.auth.routes.js` |
| SEC-3 | Split JWT secrets per role (user/captain/admin/business) or add `audience`/`issuer` claims so one leaked token type can't be replayed across surfaces. | all `jwt.sign/verify` sites |
| SEC-4 | Refresh-token hygiene: stop accepting ≤30-day-old tokens with `ignoreExpiration`; move to short access + rotating refresh with reuse detection. | `captain.auth.controller.js` |
| SEC-5 | IDOR sweep: `GET /api/v1/captain/trips/details/:id` returns any trip incl. user phone to any captain (should be the assigned captain or pending pool only); `chat` history lacks participant checks on both variants; `GET /api/parcels` (admin parcels) lacks ownership filter. | captain.trip.routes.js, chat.controller.js, parcelController.js |
| SEC-6 | Purge committed live keys from git history (Google Places key + Mapbox public token + MapTiler key in `eas.json`, `.env.production`, `.env.example`) and rotate them; keep placeholders in tracked files and real values as EAS secrets. Repo-wide `git filter-repo` or fresh start. |
| SEC-7 | MongoDB Atlas: rotate the password sitting in plaintext on dev machines; use IP allowlist + DB-scoped credentials. |
| SEC-8 | Recompute parcel/packers fares server-side from distance (client `fareEstimate` is trusted verbatim — a ₹1 truck booking is valid today); NaN/negative guards on all fare math; unify the duplicated base+perKm tables into one module. | parcel/packers/transport controllers |
| SEC-9 | Gate legacy `/api/auth/agent/*` lifecycle endpoints behind captain auth (currently any **user** JWT can accept/complete/cancel trips via them, bypassing the atomic primary path). Dead code in both apps — safe to lock. | `WinkgetExpress/routes/agent.js` |

### EPIC 2 — Rapido-parity features (P1)
| Ticket | Description |
|---|---|
| PAR-0 | **Native map port**: migrate the map layer to `@maplibre/maplibre-react-native` (official MapLibre fork of rnmapbox; peers exactly with Expo 54/RN 0.80+; keyless from Maven Central). Port from git history: `my-app/components/MapMapbox.tsx` + `App/components/RouteMapMapbox.jsx` (API renames: `MapView`→`Map` + `styleURL`→`mapStyle`, `MarkerView`→`Marker`/`ViewAnnotation`, `ShapeSource`→`GeoJSONSource`, per-type layers→generic `Layer`, named imports — no default namespace). Styles: keyless OpenFreeMap (`https://tiles.openfreemap.org/styles/liberty` / `/styles/dark`; verified live). Re-enable the dispatcher switch in `components/Map.tsx` / `RouteMap.jsx`. Until then both apps ship the WebView+Leaflet renderer — the only path that was ever runtime-verified. |
| PAR-1 | SMS OTP delivery (MSG91/Twilio) for captain login + delivery confirmation codes; remove server-log-only OTPs. |
| PAR-2 | Rating + tip screen after trip completion (user side); rating aggregation shown on captain profile (exists in schema, never fed). |
| PAR-3 | Payments: UPI intent/cash election **before** booking; itemized receipt (base/distance/time/discount); idempotent settlement. |
| PAR-4 | Ranked sequential matching: order nearby captains, auto-decline countdown, next-in-queue escalation (today: broadcast, first-accept-wins). |
| PAR-5 | User-side continuous location (watchPosition) during active trip + share-trip link + SOS button. |
| PAR-6 | Captain approval flow: `isApproved: false` default + admin console screen to approve/reject (endpoint exists at `PATCH /api/agents/:id/approve`). |
| PAR-7 | Search timeout UX: auto-cancel + refund note after N minutes of no captain (today the "Finding your captain" overlay searches forever; closing the drawer abandons a pending ride silently). |

### EPIC 3 — Reliability & performance (P1)
| Ticket | Description |
|---|---|
| REL-1 | Move off Render free tier (cold starts 30–60 s) or add a keep-alive pinger; keep-alive is a stopgap and may violate ToS. |
| REL-2 | Polling discipline in user app: back off the 10 s tracking poll when the socket is connected; add jitter to avoid thundering herds. |
| REL-3 | 2dsphere indexes on `Transport/Parcel/PackersMove.pickup` + geo queries instead of in-memory Haversine over pending trips (O(all-pending) today). |
| REL-4 | Merge `Agent` and `Captain` models (two schemas, one `agents` collection → malformed cross-model reads). |
| REL-5 | User app: replace 3-URL captain lookup probes with one pinned contract (`/api/agents/:id`); delete `user?.id || user?._id` dual-shape hacks via typed responses. |
| REL-6 | Replace ~200 `console.log`s with a redacting logger (pino) + request IDs; wire Sentry DSNs into both apps (`ErrorBoundary` currently logs to console only). |
| REL-7 | Wallet: `getWalletBalance` reports lifetime earnings (TODO: subtract withdrawals) — wrong money display as soon as withdrawals exist. |
| REL-8 | Dead code removal both apps: mock services (`services/api.js`, `services/auth.js`), smart-quote-corrupted `WaitingDrawer.jsx`, unused deps (`@supabase/supabase-js`, `axios` in user app, `react-native-maps`, `framer-motion`, `react-native-dotenv`, `expo-web-browser`), 15+ unused components; split 4.6k-line `home.tsx` and 5.6k-line `ServiceFlowDrawer.jsx`. |

### EPIC 4 — Code quality (P2)
| Ticket | Description |
|---|---|
| CQ-1 | Fix 53 pre-existing style-typing errors in user `login.tsx`/`signup.tsx` (annotate `StyleSheet.create<...>` generics). |
| CQ-2 | Type the auth context (`user: any` today) and all API payloads in the user app; adopt `types/index.ts` in captain screens (`currentTrip: any`). |
| CQ-3 | `TextInput.defaultProps` mutation in user `app/_layout.jsx` is deprecated in RN — remove before next RN upgrade. |
| CQ-4 | `transform-remove-console` currently applies in ALL environments (captain app `babel.config.js`) — restrict to production. |
| CQ-5 | CI: GitHub Actions with `tsc --noEmit`, `expo lint`, backend `node --check` on PRs; block merges on failure. |

---

## C. Environment variables — complete reference

### User app & Captain app (identical pattern)
| Variable | Where | Notes |
|---|---|---|
| `EXPO_PUBLIC_API_BASE` | `.env` (git-ignored), `.env.production` (tracked, no secrets), `eas.json` env | `https://winkgetexpress-lk56.onrender.com`; inlined at bundle time; code-level default now also the prod URL (captain app fallback fixed). |
| `EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN` | same | Public token, used for the Directions HTTP API (routing) only. |
| `EXPO_PUBLIC_GOOGLE_PLACES_API_KEY` (user app) | same | Live key committed in `eas.json` — rotate + restrict (Android + Places API only) per SEC-6. |
| `EXPO_PUBLIC_MAPTILER_KEY` (user app) | same | Domain-restricted (403 from native apps) — currently only feeds fallback geocoding on web. |
| ~~`MAPBOX_DOWNLOADS_TOKEN`~~ | not needed | Was required by the proprietary Mapbox SDK at gradle time; that SDK is no longer part of the build (see PAR-0 for the token-free native path). |

### Backend (`backend/.env`, git-ignored; example in `.env.example`)
| Variable | Notes |
|---|---|
| `PORT` | default 5000 |
| `MONGO_URI` | Atlas; rotate password (SEC-7) |
| `JWT_SECRET` | **rotated locally today** — set the same strong value on Render (SEC-1) |
| `BOOTSTRAP_SECRET` | **new** — required for superadmin creation; set on Render |
| `SOCKET_CORS_ORIGIN` | **new** — comma list; production server refuses to boot without it |
| `CORS_ORIGIN` | HTTP CORS list |
| `CLOUDINARY_*` | document uploads |
| `REDIS_HOST/URL/PORT` | optional — captain GEO + caches degrade gracefully to Mongo |
| `OSRM_API_URL` / `ORS_API_URL` / `ORS_API_KEY` | optional road-distance providers |

---

## D. Build & distribute (what was produced today)

- **Captain APK**: `my-app/android/app/release/app-release.apk` — package `com.winkgetexpress.agent`, versionCode 1, signed with `winkget-captain-release.keystore` (alias `winkget-captain`).
- **User APK**: `App/android/app/release/app-release.apk` — package `com.akash_gupta05.App`, versionCode 1, signed with `winkget-user-release.keystore` (alias `winkget-user`).
- Both bundle `EXPO_PUBLIC_API_BASE` from `.env`/`.env.production` at build time **and** hard-default to the production URL, so they work on any device regardless of env.
- Rebuild: `cd <app> && npx expo prebuild --platform android --no-install && cd android && gradlew.bat assembleRelease -x lint`.
- **Windows long-path warning (hit on 2026-09-14):** building from the repo's full path
  (`C:/Users/.../Winkget-Express-Interns-Work/frontend/...`) fails in the CMake/Ninja stage —
  native object paths blow past `CMAKE_OBJECT_PATH_MAX` (250) and ninja dies with
  "manifest 'build.ninja' still dirty after 100 tries". `subst` drives and NTFS junctions do
  NOT help (the JDK canonicalizes both back to the real long path). Working procedure:
  stage the app to a short physical path first (`C:/Users/7CIN/stage-captain.bat` →
  robocopy to `C:/Users/7CIN/w`), then `cd C:/Users/7CIN/w/android && gradlew.bat
  assembleRelease -x lint`, and copy the APK back to `apks/`. Enabling Windows long paths
  (LongPathsEnabled=1) is the system-level alternative.
- **Bundle-verification gotcha:** Hermes stores any string literal containing non-ASCII
  characters (emoji etc.) as UTF-16LE in the string table — ASCII byte-searches falsely
  report those strings "missing" from the release bundle. Search UTF-16LE encodings before
  concluding content was dropped.

### Play-Store blockers (before submission, not before sideloading)
1. Rotate the committed API keys (SEC-6) and the local keystores.
2. Background-location justification for the captain app (Play Console declaration).
3. Captain approval gating (PAR-6) + SMS OTP (PAR-1).
