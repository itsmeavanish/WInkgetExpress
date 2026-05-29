
## Captain Driver App — Build Plan

A mobile-first (390px), premium blue-themed driver app with 16 fully designed screens, mock authentication, and demo data. No real backend — everything runs frontend with localStorage.

---

### 1. Design System (src/styles.css)

Replace the default tokens with the requested palette in `oklch`:
- `--primary` Royal Blue `#2563EB`, `--primary-deep` `#1D4ED8`, `--navy` `#0F172A`
- `--accent` Cyan `#38BDF8`, `--soft-blue` `#DBEAFE`
- `--background` `#F8FAFC`, `--foreground` `#111827`, `--muted-foreground` `#6B7280`
- `--success` `#22C55E`, `--warning` `#F59E0B`
- Gradients: `--gradient-primary` (navy→royal), `--gradient-hero` (blue→deep)
- Shadows: `--shadow-card`, `--shadow-float`, `--shadow-glow`
- Radius bumped to `1.25rem` (20px+)
- Custom keyframes: `radar-pulse`, `online-glow`, `slide-up`, `counter-rise`, `shimmer`

Add a dark map-style class for map containers.

### 2. Layout Shell

- `src/components/layout/MobileShell.tsx` — centers content at 390px max-width, simulates phone frame on desktop, full-bleed on mobile.
- `src/components/layout/BottomNav.tsx` — floating glassmorphism navbar (Home, Earnings, Trips, Support, Profile) with active-pill animation.
- `src/components/layout/TopBar.tsx` — reusable header with back button + title + optional action.

### 3. Reusable Components

- `StatCard`, `EarningsCard`, `RideRequestCard`, `MapCanvas` (SVG fake map with route paths, driver marker, glow), `RadarPulse`, `OnlineToggle`, `BarChart`/`LineChart` (lightweight SVG, no recharts needed for mock), `DocumentStatusCard`, `NotificationItem`, `TransactionRow`, `BadgeChip`, `SectionHeader`.

### 4. Routes (TanStack file-based, under `src/routes/`)

Public:
- `index.tsx` — Splash (auto-redirects after 2s based on auth)
- `login.tsx` — Login/Register tabs + phone+password + Google + biometric mock
- `otp.tsx` — 6-digit OTP, auto-advance, resend timer

`_authenticated.tsx` layout (checks localStorage session, else redirect to `/login`) wrapping:
- `_authenticated.home.tsx` — Dashboard + online state
- `_authenticated.earnings.tsx` — Tabs + charts
- `_authenticated.trips.tsx` — Delivery log
- `_authenticated.analytics.tsx`
- `_authenticated.support.tsx`
- `_authenticated.notifications.tsx`
- `_authenticated.profile.tsx`
- `_authenticated.vehicle.tsx`
- `_authenticated.ratings.tsx`
- `_authenticated.wallet.tsx`
- `_authenticated.settings.tsx`

Ride Request: modal overlay on Home triggered by "simulate ride" or when Online (slide-up sheet with countdown ring, accept/decline).

### 5. Mock Backend

- `src/lib/mockAuth.ts` — `login(phone, password)`, `register`, `verifyOtp(code)` (accepts `123456`), session in `localStorage` under `captain_session`.
- `src/lib/mockData.ts` — captain profile (Avanish, gold, 4.92★), earnings series, trip history, notifications, documents, wallet txns, ride requests.
- `src/hooks/useAuth.ts` — small context for session.

No Lovable Cloud needed.

### 6. Screen-by-Screen Highlights

1. **Splash** — Navy→royal gradient, animated SVG map lines, logo pulse, tagline.
2. **Login/Register** — Tabs, floating labels, country code selector, Google + Face ID buttons.
3. **OTP** — 6 segmented inputs, resend countdown, success bounce.
4. **Home** — Greeting, wallet chip, hero earnings card, GO ONLINE primary CTA (full-width gradient with glow). Mini map widget, hotspots, fuel/weather/peak chips, incentive banner, quick stats.
5. **Online State** — Map background + radar pulse + "Finding trips nearby…" + cancel button.
6. **Ride Request Modal** — Slide-up sheet: customer avatar, rating, pickup/drop with vertical timeline, distance/ETA/fare, surge badge, countdown ring, Accept (green) / Decline.
7. **Earnings** — Total + growth %, period tabs, SVG bar chart, day comparison, bonus/fuel/net cards.
8. **Trips** — Search/filter chips, expandable cards with route mini-map.
9. **Analytics** — KPIs (acceptance, cancellation, rating), line chart, area heatmap grid, weekly target ring.
10. **Support** — Banner, search, FAQ accordion, chat/call/SOS tiles, AI chatbot CTA, safety center.
11. **Notifications** — Grouped Today/Earlier, category icons, unread dot.
12. **Profile** — Header with photo + gold badge + verified, completion ring, sections list, achievement medals, referral.
13. **Vehicle & Documents** — Vehicle image card, document tiles with Approved/Pending/Expired pills + expiry dates.
14. **Ratings & Rewards** — Average rating, stars distribution bars, recent reviews, reward tiers progress.
15. **Wallet & Payout** — Balance gradient card, Instant Cashout CTA, breakdown, transaction list, bank section.
16. **Settings** — Grouped list with toggles (dark mode, notifications), language selector, logout.

### 7. Map Visualization

Pure SVG dark-blue map with curved route paths, animated dashed route, glowing destination dot, traffic colored segments, heat zone blobs. No external map SDK.

### 8. Micro-Interactions

Tailwind transitions + custom keyframes for: GO ONLINE pulse, radar, counter rise on earnings, skeleton shimmer, sheet slide-up, button press scale, chart bar grow on mount.

### 9. SEO / Head

Each route gets its own `head()` with title + description (e.g., "Captain Earnings — DriveSmart").

---

### Out of scope (per user)

No real DB, no sockets, no payments backend, no admin, no Lovable Cloud. All data static/mocked in TS files.

### Deliverable

A polished, investor-ready demo where you can: open app → splash → login (any phone + `123456` OTP) → land on dashboard → toggle online → trigger a ride request → navigate all 16 screens via bottom nav and profile links.
