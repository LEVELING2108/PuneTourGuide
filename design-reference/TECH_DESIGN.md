# Pune Explorer — End-to-End Technical Design

Oct 10, 2026 · @Sourav suman

## 1. Overview

Pune Explorer is one mobile-first app that combines **PuneTourGuide** (discover places, plan days, earn XP) with **RoadSoS** (emergency help, live location, nearby hospitals). The idea in one line: *a travel guide for Pune where help is always one tap or one shake away, even offline.*

This document is the build blueprint for a **solo developer**. It covers the full stack, how every feature works end to end, and the order to build it in. The approved UI lives in `design-reference/` (Classic and Deccan themes); the per-button behaviour lives in `design-reference/FEATURES.md`.

### What ships in the MVP

| Area | Features |
| --- | --- |
| Discover | Home, Explore with search, categories, filters, curated routes; Place detail with save, nearest hospital |
| Plan | Day plans, add/remove stops, tick visited, Optimise order, XP and stamps |
| Map | Places layer, My route layer, Help nearby layer, turn-by-turn directions |
| Safety | SOS (button + shake, 5-second countdown, call 112), alerts to emergency contacts, live trip sharing, offline packs |
| Account | Email, mobile OTP and Google sign-in; forgot password; emergency contacts; medical info; language; theme |
| First launch | Splash, intro slides, safety permissions, first emergency contact |
| Look | Two themes (Classic, Deccan), shared components, motion with reduced-motion support |

### Ground rules

- **SOS never depends on the server.** The phone dials 112 itself; everything else is best-effort on top.
- **One codebase, two themes.** Themes change colours and fonts only, never behaviour.
- **Reuse before rewrite.** Keep PuneTourGuide's Express API and RoadSoS's FastAPI service; extend them.
- **Free tiers first.** Every hosted service below has a free or student tier good enough for the MVP and a demo.

### Out of scope for now

Payments, reviews and ratings, social features, admin dashboard UI (use Prisma Studio), native iOS build.

## 2. Tech stack

Everything below is chosen so one person can build, run and demo it on free tiers. This is what the project uses today (December 2026).

### Frontend (the app)

| Layer | Choice | Why |
| --- | --- | --- |
| Framework | React 19 + Vite | Fast dev server |
| Language | TypeScript (strict) | One language across the app and the Tour API |
| Styling | Tailwind CSS + CSS variables for themes | Theme switch = swap variables |
| Routing | React Router 7 | Real URLs for screens, back button, deep links |
| Server data | TanStack Query (React Query) | Caching, retries, loading states, offline-friendly |
| UI state | Zustand | Tiny store for theme, auth, SOS state, permissions |
| Forms | Plain React state + Zod | Same Zod rules as the backend; forms are small |
| i18n | i18next + react-i18next | 18 languages in `src/i18n/locales/`; extra languages and their fonts (Fontsource) load only when picked |
| Maps | Leaflet + react-leaflet | See section 3 |
| PWA | vite-plugin-pwa + Workbox (own service worker `src/sw.ts`) | Offline packs, cached SOS data |
| Android | Capacitor 8 (same web build) + small Java plugins | APK from GitHub Releases with in-app updates; native Google sign-in (Credential Manager), contact picker, clipboard, background live location service; refresh token in the Android Keystore (secure storage). See §9.15 |
| Errors | Sentry (`@sentry/browser`) | Optional, set by `VITE_SENTRY_DSN` |
| Motion | CSS keyframes from the designs; Framer Motion only where needed | Lightweight |

### Backend — Tour API

| Layer | Choice | Why |
| --- | --- | --- |
| Runtime | Node.js 22 + Express 5 + TypeScript | Existing code |
| ORM | Prisma + tagged raw SQL for PostGIS | Type-safe models, migrations |
| Validation | Zod | One schema per endpoint, shared with frontend |
| Auth | jsonwebtoken + bcryptjs, google-auth-library | Access + refresh tokens, Google sign-in |
| Jobs | BullMQ on Redis | SOS SMS retries, OTP sending off the request path |
| Security | helmet, cors, express-rate-limit with a Redis-backed shared store | Shared limits across instances |
| Logs | pino + pino-http | Structured, fast; tokens, codes and medical data never logged |
| Images | sharp | Avatars re-encoded to 256 px WebP with no metadata |
| HTTP clients | axios | Google Maps Platform, OSRM, Open-Meteo, SMS providers |
| Errors | Sentry (`@sentry/node`) | Optional |

### Backend — Safety service

| Layer | Choice | Why |
| --- | --- | --- |
| Runtime | Python 3.12 + FastAPI + Uvicorn (Gunicorn in production) | RoadSoS code: emergency services, tracking |
| Realtime | WebSockets + Redis pub/sub | Live location streams |
| Data | Overpass API with mirror failover (httpx) | Hospitals, police, pharmacies |
| Limits | SlowAPI | Abuse protection without login |
| Errors | Sentry (`sentry-sdk[fastapi]`) | Optional |

### Data and infrastructure

| Need | Choice | Notes |
| --- | --- | --- |
| Database | PostgreSQL 16 + PostGIS | In Docker on the server (`COMPOSE_PROFILES=db`); a managed PostGIS works too |
| Cache, queues, pub/sub | Redis | In Docker on the server |
| Hosting | Google Cloud VM (Mumbai, e2-medium) + Docker Compose | Caddy (HTTPS) serves the web app and API from one domain; `deploy/` |
| Local dev | Docker Compose | Postgres+PostGIS (port 5440) and Redis (6390); `npm run setup` |
| CI/CD | GitHub Actions + GitHub Container Registry | `ci.yml` lint, type-check, tests; `release.yml` builds images and deploys on every merge into `research` or `main`; `android.yml` (run by hand on `main`) builds and signs the APK and publishes it to GitHub Releases |
| Backups | Nightly `pg_dump` to Cloud Storage | 30-day lifecycle, restore drill (`deploy/`) |
| Errors | Sentry (free tier) | Frontend + both backends |

### Third-party services

| Purpose | Choice | Fallback |
| --- | --- | --- |
| SMS (OTP, SOS alerts) | MSG91 or Twilio | Firebase Phone Auth for OTP only |
| Google sign-in | Google Identity Services (web); Android Credential Manager (app) | Email or mobile sign-in |
| Email (password reset) | Resend | Nodemailer + Gmail SMTP for dev |
| Avatars | Stored in PostgreSQL as a small WebP (sharp), served at `/api/v1/avatars/<random key>.webp` | — |
| Weather | Open-Meteo (free, no key) | Cached |
| Places data, photos, ratings | Google Maps Platform (Places API (New)) | Daily request caps; curated places work without it |
| Map tiles | MapTiler | The OSM public tile server, development only |
| Android downloads | GitHub Releases (`android` release + `android-v1.0.N`) | — |

Check each provider's current pricing before you rely on it; SMS is the only part likely to cost money, so keep a dev mode that logs OTPs to the console instead of sending them.

### Tooling

ESLint (with an i18n rule: no raw English in views), Vitest + Testing Library (app), Vitest + Supertest (API, against a real PostGIS test database), pytest (safety service), Playwright + axe (end-to-end and accessibility), `scripts/load-test.mjs` with autocannon (load), Prisma Studio (admin).

## 3. Map stack

The map is the heart of both apps, so it gets its own section. The rule: **free open data (OpenStreetMap) everywhere, but never hammer the public demo servers in production.**

| Job | Tool | How it is used | Production note |
| --- | --- | --- | --- |
| Draw the map | Leaflet + react-leaflet | One `<MapView>` component; layers are child components | Lightweight, works offline with cached tiles |
| Map tiles (the images) | OSM-based raster tiles from a provider (MapTiler, Stadia Maps or Carto) | Tile URL + API key in env; theme-tinted style per app theme | The public `tile.openstreetmap.org` server has a usage policy that forbids heavy app use and bulk downloading; use a provider key |
| Routing (Plan, Directions) | OSRM | `table` service for the distance matrix (Optimise), `route` service with `steps=true` for turn-by-turn | The public OSRM demo server is for testing only; for production use OpenRouteService / GraphHopper free tiers or self-host OSRM with the western-India extract |
| Places and hospitals data | Overpass API **(both repos use it)** | Seed script imports tourist places; safety service queries hospitals/police/pharmacies live with mirror failover | Cache results (24 h) in Redis; respect rate limits |
| Search an address | Nominatim (or provider geocoding) | Explore search fallback when a query is not a known place | 1 request/second policy on the public server; debounce + cache |
| Distance queries | PostGIS | `ST_DWithin` for “within X km”, `<->` for nearest-first, GIST index | Precompute nearest hospital per place nightly |
| Live location | Browser Geolocation `watchPosition` | High accuracy only during Directions and SOS; low accuracy elsewhere to save battery | On Android via Capacitor for better background behaviour |

### Map layers in the app

- **Places:** markers from `GET /places?near=lat,lng&radiusKm=`; tap a marker → preview card → Place screen.
- **My route:** today's stops in order, polyline from OSRM `route` (decoded geometry), leg durations as labels, weak-signal legs drawn amber-dashed (flag comes from `Place.weakSignal`).
- **Help nearby:** markers from the safety service `GET /api/emergency-services`; sorted trauma care first.

### Turn-by-turn directions

1. Request OSRM `route` with `steps=true&overview=full&geometries=polyline6` for `foot` or `car`.
2. Show the current step (`maneuver.type`, `modifier`, `name`, `distance`).
3. On each `watchPosition` update, find the closest point on the route; advance the step when within \~20 m of the next manoeuvre; re-route if more than \~50 m off the line for 10 seconds.
4. ETA = remaining step durations.

### Offline maps

An offline pack = a bounding box + zoom range (for example 12–16) + JSON bundle (places, hospitals, emergency numbers). The service worker pre-fetches the tiles into a named cache and stores the bundle in IndexedDB. Keep packs small (city area or one fort trail) and only cache tiles from a provider whose terms allow offline caching.

## 4. High-level architecture

Two backends, one database, one Redis. The **Tour API** owns accounts and everything about places and plans. The **Safety service** owns emergencies and works without login, so SOS keeps working even if the Tour API is down.

```
                 ┌────────────── Clients ────────────────┐
                 │ React PWA (web)  ·  Android (Capacitor)       │
                 └──────┬──────────────────────┬──────────┘
                        │ HTTPS REST (JWT)       │ HTTPS + WSS (no login)
          ┌─────────────▼─────────┐   ┌────────▼───────────────┐
          │ Tour API (Express)     │   │ Safety service (FastAPI) │
          │ auth, users, places,   │──▶│ emergency services,      │
          │ itinerary, contacts,   │   │ tracking sessions, SOS   │
          │ medical, stamps, packs │   │ live location            │
          └───┬──────────┬─────────┘   └───────┬─────────────────┘
              │          │                     │
     ┌────────▼───┐  ┌───▼─────────────────────▼─────┐
     │ PostgreSQL │  │ Redis: cache, rate limits,    │
     │ + PostGIS  │  │ BullMQ jobs, pub/sub          │
     └────────────┘  └─────────────────────────────┘
  External: map tiles · OSRM · Overpass · Nominatim · SMS · Google OAuth · Email · Cloudinary · Weather
```

### Who owns what

| Component | Owns | Talks to |
| --- | --- | --- |
| PWA / Android app | All screens, theme, offline cache, device APIs (location, motion, camera, contacts, haptics), dialling 112 | Tour API, Safety service, tile provider, OSRM |
| Tour API | Users and auth, places, itinerary, routes, contacts, medical, stamps/XP, offline pack bundles, SOS alert fan-out | Postgres, Redis, SMS, email, Google, Cloudinary, OSRM, Safety service |
| Safety service | Nearby emergency services, tracking sessions, live-location WebSocket | Redis, Overpass |
| PostgreSQL + PostGIS | All durable data | — |
| Redis | Cache (`tour:*`), SOS sessions (`sos:*`), rate limits, BullMQ queues, pub/sub | — |

### Three flows to know by heart

1. **Explore:** app → `GET /places?near…` → Redis cache hit? return : PostGIS query → cache 10 min → app.
2. **Plan → Optimise:** app → `POST /itinerary/optimize` → OSRM `table` (time matrix) → nearest-neighbour + 2-opt ordering → save new `order` values in one transaction → return new order and minutes saved.
3. **SOS:** countdown ends → **phone dials 112 locally** → in parallel: Safety service `create-session` (live location starts streaming) and Tour API `POST /sos/alert` (queues SMS to contacts with the tracking link) → if offline, the app opens a pre-filled `sms:` message instead.

## 5. Repository and folder structure

Keep **one repo** (your PuneTourGuide repo) and turn it into a small monorepo with npm workspaces. Copy RoadSoS's `backend/` in as the safety service and its useful frontend pieces (SOS logic, i18n locales, utils) into the web app.

```
pune-explorer/
├─ apps/
│  └─ web/                      # React PWA (today's src/ moves here)
│     ├─ src/
│     │  ├─ app/                 # router, providers (Query, Theme, Auth, i18n)
│     │  ├─ screens/
│     │  │  ├─ home/ explore/ map/ plan/ place/ sos/
│     │  │  ├─ settings/          # profile, contacts, medical, offline, language, theme
│     │  │  └─ onboarding/        # splash, intro, permissions, auth screens
│     │  ├─ components/          # Button, Card, Sheet, Toggle, Chip, BottomNav, MapView
│     │  │  └─ deccan/            # ZariBorder, FortSkyline, MarathiKicker, Postmark, TicketCard
│     │  ├─ features/            # hooks + logic per feature: useSos, useShake, useNavigation, useOfflinePack
│     │  ├─ api/                 # typed fetch client + React Query hooks per module
│     │  ├─ stores/              # Zustand: auth, theme, sos, permissions
│     │  ├─ i18n/locales/        # en, mr, hi, gu + RoadSoS locales
│     │  ├─ styles/              # themes.css, animations.css, tailwind base
│     │  └─ sw/                  # service worker extras (offline packs)
│     └─ capacitor.config.ts
├─ services/
│  ├─ tour-api/                 # Express + Prisma (today's backend/ moves here)
│  │  ├─ prisma/schema.prisma, migrations/, seed.ts
│  │  └─ src/
│  │     ├─ routes/ middleware/ controllers/ services/
│  │     ├─ repositories/        # Prisma + raw PostGIS queries
│  │     ├─ clients/             # osrm, safety, sms, email, google, cloudinary
│  │     ├─ jobs/                # BullMQ workers: sos-alerts, otp-sms
│  │     ├─ config/env.ts        # Zod-validated env
│  │     └─ app.ts, server.ts
│  └─ safety/                   # RoadSoS FastAPI (main.py, dsa_engine.py)
├─ packages/
│  └─ shared/                   # Zod schemas + TS types used by web and tour-api
├─ design-reference/            # the .dc.html mockups, README, FEATURES.md
├─ docker-compose.yml           # postgis, redis, tour-api, safety
└─ .github/workflows/ci.yml
```

### Layering rule inside the Tour API

`route → rateLimit → auth → validate(zod) → controller → service → repository / client → response`, with one `errorHandler` at the end. Controllers only translate HTTP; services hold all business rules; repositories are the only place that touches Prisma.

## 6. Data model

One PostgreSQL database with PostGIS. Prisma manages tables and migrations; geometry columns are declared as `Unsupported` and queried with raw SQL.

```prisma
model User {
  id             Int       @id @default(autoincrement())
  name           String
  email          String?   @unique
  password       String?             // null for phone / Google users
  phone          String?   @unique   // E.164, e.g. +9198XXXXXXXX
  phoneVerified  Boolean   @default(false)
  googleId       String?   @unique
  avatarUrl      String?
  language       String    @default("en")
  theme          String    @default("classic")   // classic | deccan
  interests      String[]
  shakeToSos     Boolean   @default(true)
  smsWhenOffline Boolean   @default(true)
  tripReminders  Boolean   @default(false)
  xp             Int       @default(0)
  createdAt      DateTime  @default(now())
  contacts       EmergencyContact[]
  medical        MedicalProfile?
  stamps         Stamp[]
  savedPlaces    UserSavedPlace[]
  itineraryDays  ItineraryDay[]
  refreshTokens  RefreshToken[]
}

model Place {
  id                  Int      @id @default(autoincrement())
  osmId               String?  @unique
  name                String
  nameMr              String?
  category            String   // fort | temple | heritage | food | museum | nature
  description         String
  descriptionMr       String?
  area                String
  openHours           String?
  entryFee            String?
  visitMinutes        Int?
  accessible          Boolean  @default(false)
  free                Boolean  @default(false)
  weakSignal          Boolean  @default(false)
  xp                  Int      @default(30)
  nearestHospitalName String?
  nearestHospitalKm   Float?
  latitude            Float
  longitude           Float
  location            Unsupported("geometry(Point, 4326)")?
  @@index([category])
}

model Route        { id Int @id @default(autoincrement()); title String; mode String; stops RouteStop[] }
model RouteStop    { id Int @id @default(autoincrement()); routeId Int; placeId Int; order Int }
model ItineraryDay { id Int @id @default(autoincrement()); userId Int; date DateTime; label String; stops ItineraryStop[] }
model ItineraryStop{ id Int @id @default(autoincrement()); dayId Int; placeId Int; time String?; order Int; done Boolean @default(false)
                     @@index([dayId, order]) }
model UserSavedPlace { userId Int; placeId Int; createdAt DateTime @default(now()); @@id([userId, placeId]) }
model Stamp        { id Int @id @default(autoincrement()); userId Int; placeId Int; collectedAt DateTime @default(now())
                     @@unique([userId, placeId]) }
model EmergencyContact { id Int @id @default(autoincrement()); userId Int; name String; relation String; phone String; isPrimary Boolean @default(false) }
model MedicalProfile { userId Int @id; bloodGroup String?; bloodGroupEnc String?; allergiesEnc String?; medicinesEnc String?; notesEnc String?; showOnLockScreen Boolean @default(true) }
model RefreshToken { id String @id; userId Int; tokenHash String @unique; expiresAt DateTime; revokedAt DateTime? }
model OtpCode      { id Int @id @default(autoincrement()); phone String; codeHash String; expiresAt DateTime; attempts Int @default(0); @@index([phone]) }
model PasswordReset{ id Int @id @default(autoincrement()); userId Int; tokenHash String @unique; expiresAt DateTime; usedAt DateTime? }
model SosEvent     { id Int @id @default(autoincrement()); userId Int?; sessionId String; lat Float; lng Float; startedAt DateTime @default(now()); cancelledAt DateTime? }
```

(Relations and `onDelete: Cascade` are omitted on the one-line models for space; add them in the real schema.)

### Indexes and constraints that matter

- `CREATE INDEX place_location_gist ON "Place" USING GIST (location);` in a manual migration.
- Unique: `User.email`, `User.phone`, `User.googleId`, `Stamp(userId, placeId)`, `UserSavedPlace(userId, placeId)`.
- `ItineraryStop(dayId, order)` for ordered reads.
- Max 5 emergency contacts per user, enforced in the service, exactly one `isPrimary`.

### Sensitive data

- Every medical detail, blood group included, is encrypted with **AES-256-GCM** before saving (`*Enc` columns); key in `MEDICAL_ENC_KEY`. The server decrypts the blood group when it writes an SOS alert. `bloodGroup` is the old plain column: the API encrypts what is left in it when it starts and never writes to it again.
- OTP codes, refresh tokens and reset tokens are stored only as **SHA-256 hashes**.
- Phone numbers are masked in logs and API responses to other users.

### Typical PostGIS query (places near me)

```sql
SELECT id, name, category,
       ST_Distance(location::geography, ST_MakePoint($lng, $lat)::geography) / 1000 AS km
FROM "Place"
WHERE ST_DWithin(location::geography, ST_MakePoint($lng, $lat)::geography, $radiusKm * 1000)
  AND ($category IS NULL OR category = $category)
ORDER BY location <-> ST_SetSRID(ST_MakePoint($lng, $lat), 4326)
LIMIT $limit;
```

Run it through Prisma's tagged `$queryRaw` so parameters are escaped.

## 7. API reference

All Tour API routes live under `/api/v1`. Success responses are `{ "data": …, "meta": … }`; errors are `{ "error": { "code": "OTP_EXPIRED", "message": … } }` with the right HTTP status (400, 401, 403, 404, 409, 429). **Auth** column: *public* = no token, *user* = valid access token, *optional* = works either way.

### Auth

| Method & path | Auth | Purpose |
| --- | --- | --- |
| POST `/auth/register` | public | Email sign-up |
| POST `/auth/login` | public | Email log-in → access token + refresh cookie |
| POST `/auth/google` | public | Exchange Google ID token → tokens, `isNewUser` |
| POST `/auth/otp/send` | public | Send 6-digit code (`channel`: sms or voice) |
| POST `/auth/otp/verify` | public | Verify code → tokens, `isNewUser` |
| POST `/auth/refresh` | cookie | Rotate refresh token, new access token |
| POST `/auth/logout` | user | Revoke refresh token |
| POST `/auth/password/forgot` | public | Email a reset link (always 200) |
| POST `/auth/password/reset` | public | Set new password with reset token |

### Users and settings

| Method & path | Auth | Purpose |
| --- | --- | --- |
| GET `/users/me` | user | Profile, settings, XP, level |
| PATCH `/users/me` | user | Name, email, interests, language, theme, toggles |
| POST `/users/me/avatar` | user | Upload avatar (image only, 5 MB) |
| GET `/users/me/stats` | user | XP, level, places visited, stamps count |
| GET `/stamps` | user | Collected stamps for the passport |
| GET/POST `/contacts`, PATCH/DELETE `/contacts/:id` | user | Emergency contacts (max 5, one primary) |
| POST `/contacts/test-alert` | user | Send a TEST SMS to all contacts (rate-limited) |
| GET/PUT `/medical` | user | Encrypted medical profile |

### Places, routes, plans

| Method & path | Auth | Purpose |
| --- | --- | --- |
| GET `/places` | optional | `q, category, near, radiusKm, openNow, free, accessible, helpWithinKm, cursor, limit` |
| GET `/places/count` | optional | Same filters, returns a number (Filters sheet) |
| GET `/places/:id` | optional | Detail incl. nearest hospital, `isSaved` if logged in |
| GET `/places/:id/nearby` | optional | “Also nearby” + “Food nearby” for a place: ≤6 each, within 3 km (10 km if fewer than 3), nearest first, closed-now last; km from that place; cached per place |
| POST `/places/:id/visit` | user | “Mark as visited”: stamp + place XP once per place, ticks it in the plan; rate-limited per account |
| POST `/places/:id/reports` | user | "Report a problem": `{kind: hours\|fee\|closed\|location\|other, note?}` (`other` needs a note); 10 a day per account; a repeat of your own open report keeps the first. `GET /places/:id` returns your latest as `myReport` |
| GET `/google/places/:id`, `/google/places/:id/nearby` | optional | Live Google rating/open now/photo, side quests + food (§9.13) |
| GET `/google/spots/:googleId`, POST `/google/spots/:googleId/visit` | optional / user | Side quest page; +10 XP once |
| GET `/google/photo?name&w` | optional | Redirect to a Google photo |
| PUT/DELETE `/places/:id/save` | user | Save / unsave |
| GET `/routes` | public | Curated routes (peth walk, fort trip…) |
| GET `/itinerary?date=` | user | Days with ordered stops |
| POST `/itinerary/stops` | user | Add a place to a day |
| PATCH `/itinerary/stops/:id` | user | Mark done (→ XP + stamp), change time, or move to another day (`dayId`) |
| DELETE `/itinerary/stops/:id` | user | Remove a stop |
| POST `/itinerary/optimize` | user | Reorder a day, returns `minutesSaved` |
| POST `/itinerary/from-route/:routeId` | user | Copy a curated route into a day |
| GET `/directions?from=&to=&mode=` | optional | Proxy to OSRM with caching (hides the routing provider key) |

### Safety and offline

| Method & path | Auth | Purpose |
| --- | --- | --- |
| POST `/sos/alert` | optional | Start alert fan-out; needs `Idempotency-Key`; guest mode sends nothing but logs the event |
| POST `/sos/cancel` | optional | Cancel and send “I'm safe” |
| POST `/share-trip` | user | Create a tracking session and text the link to contacts |
| GET `/offline-packs` | public | Available packs with size |
| GET `/offline-packs/:id` | public | JSON bundle (places, hospitals, numbers, tile bbox) |
| GET `/weather`, GET `/events` | public | Home header data (existing) |
| GET `/app-config` | public | Android update check: latest version, minimum version, download link (§9.15) |

### Safety service (FastAPI, existing, no login)

| Method & path | Purpose |
| --- | --- |
| GET `/api/emergency-services?lat&lng` | Nearby hospitals, police, pharmacies, trauma-first |
| POST `/api/create-session` | New tracking session id |
| WS `/ws/track/{sessionId}` | Publish / watch live location |
| GET `/health` | Health check |

Generate an OpenAPI spec from the Zod schemas and serve Swagger UI at `/api/docs` in development.

## 8. Authentication and security

### Tokens

- **Access token:** JWT, 15 minutes, signed with `JWT_SECRET`, payload `{ sub: userId }`. Sent as `Authorization: Bearer …`, kept **in memory** only.
- **Refresh token:** 32 random bytes, 30 days, stored **hashed** in `RefreshToken`. Web: `httpOnly; Secure; SameSite=Lax` cookie on `/api/v1/auth`. Android (Capacitor): secure storage plugin.
- **Rotation:** every `/auth/refresh` revokes the old token and issues a new one. If a revoked token is reused, revoke all of that user's tokens (stolen-token detection).
- Today the app keeps a JWT in `localStorage`; migrate away from it, because any injected script can read it.

### Sign-in methods

| Method | Steps | Protections |
| --- | --- | --- |
| Email + password | bcrypt (cost 12) compare → tokens | Rate limit 5/min per IP + email; same error for wrong email or password |
| Mobile OTP | `otp/send`: random 6 digits → store hash, expires 5 min → SMS job. `otp/verify`: latest unexpired code, `attempts++`, compare hash → upsert user → tokens | 30-s resend cooldown, max 5 sends/hour per phone, max 5 attempts per code, dev mode logs code instead of sending |
| Google | Frontend gets an ID token → server verifies with `google-auth-library` (signature, `aud` = your client ID, `email_verified`) → link by `googleId`, else by verified email → tokens | Never trust profile data sent by the client |
| Forgot password | Random token → hash stored, 30 min, single use → email link → `password/reset` sets new bcrypt hash and revokes all refresh tokens | Always reply 200 so attackers can't discover emails |

### Authorisation

- Every query for user-owned data filters by `userId` taken from the token, never from the request body or URL.
- Guest mode: places, map, emergency services and SOS work without a token. Saving, planning and contacts require login; the app shows a log-in prompt instead of an error.

### Admin console (admin.puneexplorer.dev)

Spec: `design-kit/kaach/admin/docs/ADMIN.md`. Code: `services/tour-api/src/v1/admin/`, mounted at `/api/v1/admin`.

- **Separate accounts and tokens.** `AdminUser`, not `User`. Access token: 30 minutes, signed with `ADMIN_JWT_SECRET` (must differ from `JWT_SECRET`, checked at startup), audience `pune-explorer-admin`, `typ: admin`. Refresh token: hashed in `AdminSession`, `httpOnly; SameSite=Strict` cookie on `/api/v1/admin/auth`, rotated on use, at most 12 hours from sign-in; a reused one ends every session of that admin. App tokens are refused on admin routes and admin tokens on app routes.
- **Sign-in:** password (bcrypt, 12+ characters) returns a 5-minute ticket; the ticket plus a 6-digit TOTP code (RFC 6238, secret AES-256-GCM encrypted, each 30-second step usable once) returns the session. First sign-in and lost phones go through a one-time setup link (24 hours, token in the URL fragment), made by `npm run admin:owner` on the server; later admins are invited by the Owner.
- **Roles:** Owner, Admin, Support, Viewer (`permissions.ts`); the role is re-read from the database on every request. `users.delete` and `admins.manage` are Owner-only. There is no permission for locations, emergency contacts or medical details.
- **Audit log:** every sign-in, profile view and action (`AuditLog`). A database trigger refuses `UPDATE`, `DELETE` and `TRUNCATE` on it, whichever role asks. Admins are disabled, never deleted.
- **Private-field guard:** every admin response is scanned; a key like `lat`, `lng`, `contacts`, `medical`, `bloodGroup` or an unmasked phone number turns it into a 500 that names only the field paths.
- **Pages (read-only, A2):** `GET /admin/overview?range=24h|7d|30d&days=7|30|90`, `/admin/users?q=&method=&language=&status=suspended&cursor=` (email and phone masked; a lookup by email or phone is audited as `user.search`, field only), `/admin/users/:id` (counts only, audited `user.view`), `/admin/safety?days=`, `/admin/safety/sos/:id` and `/admin/safety/shares/:id` (time, outcome, number of contacts texted and text delivery; short names like "Riya K."; never positions; audited), `/admin/system`, `/admin/jobs/:id`, `/admin/traffic?range=`, `/admin/audit?adminId=&action=&from=&to=&cursor=`, `/admin/audit/:id`.
- **Charts:** `DailyStat`, one row per Pune day with counts only (sign-ups, active users = people with a session issued that day, trips, check-ins, SOS alerts, shares, texts), filled at 00:30 Pune time by a BullMQ job scheduler in the API process (`adminJobs.queue.ts`); today is counted live.
- **Nightly job runs:** `withJobRun()` writes one `JobRun` per run of `daily-stats`, `cleanup` and `help-refresh` (status, rows, last 200 log lines, no personal data; kept 90 days). The database backup runs on the host and is not recorded there.
- **Traffic:** `trafficCounter` (before the API router) counts requests, 4xx/5xx and response-time buckets per route pattern Express matched (`GET /api/v1/places/:id`, never the URL), per hour in Redis for 32 days, plus web vs Android (`X-Client`). Unique visitors per Pune day are a HyperLogLog of a hash of IP + user agent with a salt that changes daily, so no address is stored and visitors can't be followed across days. Health checks and admin calls are not counted.
- **System page:** database, Redis and safety-service checks with response times, SMS and email provider, text delivery in the last 24 hours, Google daily budget use, process memory and uptime, and UptimeRobot monitors when `UPTIMEROBOT_API_KEY` (read-only key) is set, cached 60 s.
- **Rate limits:** password 10 per 15 min per IP + email, codes 10 per 15 min per IP, setup links 20 per hour per IP, reveals 10 per hour per admin, everything else 300 per minute per admin.
- **User actions (A4):** `userActions.routes.ts`, all `POST /admin/users/:id/…` with a required `reason` (4 to 500 characters): `reveal` (one email or phone, Owner/Admin/Support, audited before it is returned), `password-reset` (the normal 30-minute link to the user, optional `signOutAll`; the admin never sees the link), `sign-out`, `suspend` (`24h`, `7d`, `until_restored`, optional emailed `message`), `restore` (Owner/Admin), `delete` (Owner only, `confirmId` must match; the same erasure as in the app). `POST /admin/users/export` returns the filtered list as CSV, at most 50,000 rows; its query never selects contact details, and cells that a spreadsheet would run as a formula are quoted. Suspend, restore, sign-out and delete write their audit entry in the same transaction as the change.
- **Suspension:** `User.suspendedAt`, `suspendedUntil` (null = until restored) and `suspendReason` (admins only). `authService.issueSession`, where every sign-in method and every renewal ends, refuses a suspended account with 403 `ACCOUNT_SUSPENDED` ("Your account is paused", in all 18 languages). A past `suspendedUntil` counts as restored, so no job is needed. Suspending ends all sessions; an access token already issued works until it expires (15 minutes at most). SOS is untouched: the phone dials 112 and can text its saved contacts itself; only the server's automatic texts need a signed-in user.
- **Website (A3):** `apps/admin`, React 19 + Vite + React Router 7, styles ported from the kit (`admin.css`, `admin-motion.css`) with `styles/app.css` turning the 1440 px frames into a real page. Built into the same image; the API serves `apps/admin/dist` only on `ADMIN_HOST` (`lib/adminSite.ts`: page never cached, hashed assets a year, `X-Robots-Tag: noindex`), so the console and `/api/v1/admin` share one origin and the `SameSite=Strict` cookie works. Never in the Android app.
- **Website sessions:** the access token lives only in memory; on load the page asks `/auth/refresh`. Refreshes run one at a time, across tabs too (Web Locks), because a refresh token used twice ends every session. An expired access token is renewed once and the request repeated. The setup page reads its token from the URL fragment once, removes it from the address bar and draws the QR code in the browser (no QR service sees the secret).
- **Places (A5a):** `adminPlaces.routes.ts`. `GET /admin/places` (filters `curated`, `drafts`, `hidden`, `missing-marathi`, `side-quests`; totals; check-ins in the last 7 days per place) and `GET /admin/places/:id` (fields, usage counts, history from the audit log) need `places.edit`, as does `PATCH /admin/places/:id`, which takes only the changed fields plus `expectedUpdatedAt` (409 `PLACE_CHANGED` if someone saved in between) and writes the old and new values to the audit entry in the same transaction. `POST /admin/places` (a new draft), `/:id/publish`, `/:id/hide`, `/:id/show` and `/:id/discard` (drafts only) need `places.manage`. `Place.status` is `DRAFT`, `PUBLISHED` or `HIDDEN`: the app's lists, search, counts, nearby, ready-made routes and offline packs show only published places; a hidden place still opens and stays on saved lists and in plans already made, but can't be newly saved or planned; a draft is never shown. Every change clears the place, route and offline-pack caches, so the app shows it at once. A map pin is sent as `pin: [lat, lng]` (public catalogue data). The seed matches curated places by `catalogueName` and skips any place with `adminEditedAt`, so re-running it never undoes an admin's edit or rename, and never changes a status.
- **User reports (A5b):** table `PlaceReport` (OPEN, FIXED, DISMISSED; cascades with the place and the account; closed rows deleted after 180 days by the nightly cleanup). `GET /admin/places/reports` groups open reports by place and problem; `POST /admin/places/:id/reports/:kind/fix` (`{thank}` gives +5 XP once per person) and `/dismiss` (`{note?}`) close the whole group and write the audit row in one transaction. All need `places.edit` (Owner, Admin, Support). Reporters are user ids only.
- **Admins and roles (A6a):** `adminTeam.routes.ts`, all `admins.manage` (Owner only). `GET/POST /admin/admins` lists and invites, `POST /admin/admins/:id/setup-link` sends an unused invite again (7 days) or resets a set-up admin's password, 2-step code and sessions (24 hours), `PATCH /admin/admins/:id` changes the role, `/:id/disable` and `/:id/enable`. The setup link is in the reply only when the email could not go out, and never in the audit log. Owner accounts are refused (409 `OWNER_LOCKED`): they change only on the server with `admin:owner`. `GET /admin/roles` and `PATCH /admin/roles/:role` read and save a role's permissions in `AdminRoleGrant`, read on every request so a change applies at once. Owner-only permissions live in code; a permission that needs another one (reveal needs profiles) is refused alone (400 `PERMISSION_NEEDS_ANOTHER`). A permission added later is off for saved roles unless its migration adds it.
- **Bell and search (A6b):** `inbox.routes.ts`, any signed-in admin; what comes back is cut to the role. `GET /admin/notifications` builds the bell on the fly from existing rows (no copy is stored): SOS alerts started or marked safe, failed texts per kind, `FAILED`/`PARTIAL` job runs and open reports per place and problem from the last 7 days, plus ongoing problems (SOS service or Redis down, a Google budget at 90%) that stay unread until fixed. Safety and System need `dashboards.view`, reports and Marathi names `places.edit`. Names are shortened ("Riya K."); never a position, contact or note. `POST /admin/notifications/seen` stores `AdminUser.notificationsSeenAt` (migration `20261222120000_admin_notifications_seen`). The service checks are cached 30 s. `GET /admin/search?q=&actions=` (2 characters, or one digit; 90 a minute per admin) returns up to 5 users by name or number (masked; `users.view`), places by English or Marathi name or number (`places.edit`) and audit entries by admin name, action, target or reason (`dashboards.view`); the site sends the actions whose words match. An email or phone is never looked up there, so typing doesn't write a contact search to the audit log on each key: the site offers the Users page, which does it once.
- **Website pages:** Overview, Users (search by name, id, or exact email or phone; filters for sign-in method and language, kept in the address), User profile, Safety & SOS (with SOS and live-share drawers), System (with the traffic card and job-run drawer), Audit & roles (with the entry drawer). Each user action is a dialog with its own address (`/users/:id/suspend`), opened from the row menu or the profile; a revealed value stays in page memory for 60 seconds. Menu items a role can't use are hidden; opening one directly says so. Places & data (A5a): the catalogue list, an editor for adding and editing a place, and dialogs for publish, hide, show and delete draft; user reports on the list and beside the editor (A5b). Audit & roles has the admins, the permission table, the invite and admin dialogs (`/audit/invite`, `/audit/admins/:id/…`) and the role editor (`/audit/roles/:role`) for the Owner (A6a). Every page header has the search box (`/`, Ctrl+K or ⌘K opens it) and the bell; the bell asks once a minute while the tab is visible, and the menu shows the new counts (A6b). Esc closes only the top window. Local: `npm run dev:admin` on port 5070 (Chrome refuses 5060, the SIP port).

### Security checklist

- `helmet`, CORS allowlist (your domain + Capacitor origin), HTTPS only, `compression`.
- Zod validation on every body, query and param; reject unknown fields.
- Rate limits stored in Redis: login, OTP, SOS alert, test alert, password reset.
- Raw SQL only through Prisma's tagged `$queryRaw`.
- Secrets only in environment variables, validated at startup by `config/env.ts`; the server refuses to start if one is missing.
- Never log tokens, OTPs or medical data; mask phone numbers.
- Uploads: image MIME types only, 5 MB limit, uploaded to Cloudinary, never served from your API.
- Medical data: AES-256-GCM, returned only to its owner, shared with responders only through an active SOS session.
- Dependency checks: `npm audit` and GitHub Dependabot.

## 9. How each feature works, end to end

Each feature below follows the same path: **what the user does → what the app does → which API → what the server does → what is stored → edge cases.**

### 9.1 Explore, search and filters

1. App gets a location (cached last fix, or Pune centre if denied) and calls `GET /places?near=lat,lng&radiusKm=10&category=&q=&cursor=`.
2. Server builds a cache key from the filters (location rounded to \~500 m); on a Redis miss it runs the PostGIS query, adds `isSaved` and `isInPlan` for logged-in users, caches 10 minutes.
3. Search is debounced 300 ms; if no place matches, fall back to Nominatim geocoding and show “Places near \<address>”.
4. Filters sheet calls `GET /places/count` on every change to show **Show N places**.
5. **Edge cases:** no location → sort by popularity; offline → show places from the downloaded pack.

### 9.2 Place detail and save

- `GET /places/:id` returns details plus `nearestHospitalName/Km` (precomputed by a nightly job that asks the safety service for each place).
- Save toggles `PUT/DELETE /places/:id/save` with an **optimistic update** in React Query (UI changes instantly, rolls back on error) and a toast.
- Guests tapping Save get the log-in sheet.

### 9.3 Day plans, Optimise, XP and stamps

- Add to plan: `POST /itinerary/stops {placeId, dayId?}` appends to the chosen day with the next `order` (no `dayId` → today's day, else Day 1). The app asks which day in a bottom sheet (Explore “+”, Place “Add to plan”, route tickets) and starts on the Plan tab last viewed or added to.
- Move a stop: `PATCH /itinerary/stops/:id {dayId}` appends it to the end of that day, re-timed after the last stop (409 `ALREADY_IN_PLAN` if the place is already on that day).
- Tick visited: `PATCH /itinerary/stops/:id {done:true}` runs **one transaction**: set `done`, add the place's XP to the user, create a `Stamp` (unique per user+place, so re-ticking never double-awards). Response includes new XP and whether a stamp was collected, so the app can play the stamp animation.
- Optimise: server fetches an OSRM `table` (travel times between all stops of the day), keeps the first stop fixed, runs nearest-neighbour then **2-opt** improvement (fast for under 15 stops), saves the new `order` values in one transaction, returns `minutesSaved`. If already optimal, `minutesSaved = 0` and the app shows “Already the best order”.
- Curated route tickets: `POST /itinerary/from-route/:id {dayId?}` copies the route's stops into the chosen day.

### 9.4 Map layers and directions

- Places layer = the Explore query for the current map bounds; Help layer = safety service `emergency-services` for the map centre; My route = today's stops + OSRM geometry from `GET /directions` (server caches per stop pair for 24 h).
- Directions: see section 3. The SOS button stays on screen; End returns to Plan.

### 9.5 SOS (most important flow)

1. **Trigger:** SOS button, or shake when `shakeToSos` is on (accelerometer magnitude above the RoadSoS threshold, debounced 1 s; iOS needs `DeviceMotionEvent.requestPermission()` from a tap, which the Permissions screen does).
2. **Countdown:** 5 seconds with haptics; “I'm safe, cancel” stops it and nothing is sent.
3. **At zero, in this order:**
   - `window.location.href = 'tel:112'` — dialled by the phone itself, works offline.
   - Safety service `POST /api/create-session` → start publishing location every 3 s over `WS /ws/track/{id}`.
   - Tour API `POST /sos/alert {sessionId, lat, lng}` with an `Idempotency-Key`. Server records an `SosEvent`, then queues one BullMQ job per contact: SMS with name, tracking link, nearest hospital, and medical summary if the user allowed it. Jobs retry 3 times with backoff.
   - **Text from the phone (setting “Text contacts from my phone”, stored as `smsWhenOffline`, on by default):** when the person comes back from the 112 call, the app opens `sms:` with **every** contact and the same alert pre-filled (live link if a session started, a Google Maps pin from GPS, nearest hospital, medical summary under the same rule as the server). The person taps Send: it goes from their own SIM, reaches any number, needs signal but no data, and needs no SMS provider or DLT registration. It opens by itself once per SOS; a “Text my contacts” button opens it again. Several recipients: `sms:a,b?&body=` (Android), `sms://open?addresses=a,b&body=` (iOS). Server texts stay as a backup.
4. **Cancel after sending:** `POST /sos/cancel` sends “I'm safe” to the same contacts and closes the session.
5. **Guest users:** 112 call and live session work; the server texts nobody, but the phone text goes to the contacts saved on this device.

**Server SMS switch (`VITE_SERVER_SMS`, build time, default false):** server texts reach every Indian number only with a paid, DLT-registered sender. Until then phone-number login (OTP) is hidden, trip shares and the test alert go from the phone, and SOS server texts are a backup only. The OTP and SMS endpoints stay in place for when it's turned on.

### 9.6 Live trip sharing

Toggle on in Plan → `POST /share-trip {sessionId, text}` records the share for a safety-service session → the link goes out → app publishes location while the toggle is on (and only while the app is open on the web; Capacitor can keep it going longer) → toggle off closes the session. With `VITE_SERVER_SMS` off the app sends `text: false` (no server texts, no contacts needed) and opens the phone's share menu (WhatsApp, SMS…; clipboard as fallback); with it on, the server texts the contacts and Trip mode shows each text's delivery status.

### 9.7 Emergency contacts and test alert

CRUD on `/contacts` with max 5 and exactly one primary (setting a new primary clears the old one in the same transaction). “Pick from phone contacts” uses the Contact Picker API on Android Chrome or, in the Android app, Android's own picker (§9.15), then fills the form. Test alert queues SMS marked “TEST — no action needed”, limited to 3 per day; with `VITE_SERVER_SMS` off it opens the phone's messaging app with the test text to every contact instead.

### 9.8 Medical info

`PUT /medical` encrypts every field (the blood group too) before saving; `GET /medical` decrypts for the owner. During SOS the server attaches blood group and (if `showOnLockScreen`) a short summary to the alert. Nothing medical is cached in plain text on the server.

### 9.9 Offline packs

`GET /offline-packs` lists packs with sizes. Download: app fetches the JSON bundle, stores it in IndexedDB, then the service worker fetches the tile list for the pack's bounding box and zoom range into a cache named `pack-<id>`, reporting progress. Delete removes both; Undo re-adds within 5 seconds (soft delete in the client). Auto-download fetches packs for places in upcoming plans on Wi-Fi only (`navigator.connection` where available).

### 9.10 Language and themes

- i18next with `en`, `mr`, `hi`, `gu` loaded first and the other RoadSoS locales lazy-loaded. “Match the state I'm in” suggests a language from the state detected by reverse geocoding.
- Theme: Zustand store → sets `<html data-theme>` and saves to `localStorage` + `PATCH /users/me {theme}`. On log-in the server value wins.
- Themes are `classic`, `deccan` and `kaach` (`THEMES` in `users.schemas.ts`). `User.theme` is a string, so an older app that gets `kaach` falls back to Classic.
- Kaach-only settings live on the phone (`pe_kaach` store): `lighterGlass` (`auto` | `on` | `off`; `useKaachLite` sets `<html data-kaach-lite>` on weak phones or when on) and `marathiNames` (the Marathi line under place names; rules in `components/kaach/marathi.ts`).

### 9.11 First launch and permissions

Splash → Intro (shown once: `localStorage.pe_onboarded`) → Turn on safety (Location + Motion permission prompts) → Sign up / Log in / Skip. Home shows the amber “Safety not set up” card while either permission is missing.

### 9.12 Account flows

- Email sign-up → first emergency contact → Home. Mobile: Send code → Enter code → (new) Almost there → first contact → Home; (existing) → Home. Google: popup → `POST /auth/google` → new users → first contact.
- Forgot password → email link opens `/reset?token=` in the app → new password → log in.
- Sign out clears tokens but keeps contacts and offline packs on the device so SOS still works. Medical info is not kept on the device: it is read from the account, so an SOS after signing out goes without it.

### 9.13 Google Maps: photos, ratings and side quests

Since 2026-10-21 everything except SOS moves to Google Maps Platform (this step: Places; the map and directions follow). SOS, nearby help and offline help stay on OpenStreetMap so they work offline and logged out.
- Our catalogue keeps XP, stamps, Marathi names and plans; each place stores only its Google `googlePlaceId` (filled by `npm run google:link`, Text Search IDs only, no charge).
- Place screen: `GET /google/places/:id` (Place Details, Enterprise fields: rating, open now, hours, photo) and `GET /google/places/:id/nearby` (two Nearby Searches: side quests = attractions, trails, parks, viewpoints, landmarks; food = restaurants, cafés, tea, bakeries with food as the main type). 1.5 km in the city, 5 km beyond 10 km from the centre; our own catalogue places are filtered out. Google's food row replaces ours when available.
- Side quest page `/spot/:googleId`: `GET /google/spots/:googleId` (details + 3 photos); "Been here?" `POST /google/spots/:googleId/visit` gives +10 XP once (`SpotVisit`, only the Google id is stored; only spots the server has shown can be claimed).
- Photos: `GET /google/photo?name&w` redirects to Google's short-lived image URL (the key stays on the server; photo authors are credited).
- Rules from Google's terms: no Google content is stored or cached (responses are `no-store`; `/api/v1/google` is outside the offline cache; the query cache is memory only); Google data never appears on our non-Google map; "Google Maps" attribution on every Google row.
- Cost: the server key is restricted to Places + Routes and sent in a header. Daily caps per call kind (`GOOGLE_DAILY_CAPS`, Redis, Pune day) are the hard limit because the console quotas can't be lowered. Photos are split: `photo` for the big photo at the top of a page and `thumb` for row thumbnails (≤ 480 px), so scrolling side quests can't use up the main photos; row cards fetch their photo only once on screen (IntersectionObserver), since Google photos can't be stored or cached; when reached, or when Google fails, endpoints return `{ available: false, reason }` and the app shows its own data. Plus a ₹1,000/month budget alert.

### 9.14 Trip mode: Start Day N

After planning, the Plan tab's **Start Day N** button (Continue Day N while it runs) opens `/trip`, which walks the traveller through the day.
- **Run:** `DayRun` (user, day, `startedAt` / `endedAt`, `endReason`, `skipped` stop ids, frozen summary). One running per user (partial unique index), so two taps or two devices share one run; starting another day ends the old one (`replaced`).
- **Endpoints (auth):** `POST /itinerary/days/:id/start` (start or carry on; 400 `DAY_EMPTY`), `GET /itinerary/run`, `POST /itinerary/runs/:id/skip {stopId, skipped}`, `POST /itinerary/runs/:id/end {reason}`. Visiting reuses the tick (`PATCH /itinerary/stops/:id`), which now also stores `doneAt` and the `xpAwarded` it earned, so the summary counts only what this run did (places, XP, km between visited places, time).
- **Next stop:** the first stop in the *current* plan order that is neither done nor skipped, so reordering, Optimise, moving or deleting stops mid-trip is safe.
- **Arrival:** while trip mode or its directions are on screen (paused in the background), the phone's GPS is watched. "You've arrived?" is asked only for the next stop, only with readings better than 50 m, after 30 s nearby, not above ~15 km/h, within 100 m (400 m for forts, hills, lakes, gardens), and once per stop. It never ticks by itself; "I'm here · mark visited" always works.
- **No signal:** the run, a copy of the day's stops and a queue of ticks / skips / end live on the phone (`pe_trip`); actions apply at once and are sent in order when back online (repeats are harmless; refused ones are dropped). Ending offline shows a phone-side summary.
- **Forgotten trips:** a run ends itself (`auto`) after 14 hours or once the trip day rolls over at 4 AM Pune time; the live share that Start Day turned on ends with the day.
- **Live share, honestly:** starting the day offers to share the live trip with the emergency contacts. `GET /share-trip/:sessionId/delivery` reports each text as sent / failed / sending (`TripShare.smsLogIds`), and **Send the link yourself** opens the phone's share sheet with the follow link, so nobody is told "shared" when a text did not go.
- **Google Maps hand-off:** per stop, and "Open the whole day" (remaining stops in order; Google's link takes 10, so a longer day opens the next 10).
- **Trip history:** when a run ends, the places visited during it are frozen into `DayRun.visits` (JSON: place id, name, Marathi name, category, area, time ticked, XP), so editing or deleting the plan later never rewrites the past. Migration `20261209120000_trip_history` filled this in for trips that had already ended, from the stops still in the plan. `GET /itinerary/runs?cursor=` lists ended runs that visited at least one place, newest first, 20 per page (keyset cursor `<startedAt ms>.<id>`, so removing a trip never breaks the next page; a forgotten run is ended first so it shows up). `GET /itinerary/runs/:id` returns one trip (404 for a running trip or someone else's). `DELETE /itinerary/runs/:id` removes an ended trip from history only (409 `RUN_RUNNING` while it runs); the plan, XP and stamps stay. Screens: Profile → **Trip history** (`/profile/trips`, grouped by month) → one trip (`/profile/trips/:id`: summary, places in order with the time each was visited, Remove from history). The day summary links to it. Kept until the user removes it or deletes the account.

### 9.15 Android app: background live location, download and updates

- **Live location with the screen off:** inside the app, SOS and live trip publish through a native foreground service (type `location`, `LiveLocationService` + Capacitor plugin `LiveLocation`). It reads GPS and network every 3 s and sends to the same safety WebSocket (auth first), keeps a "Live location shared" notification with **Stop**, reconnects with backoff, and ends after 14 h. SOS starts it before the dialer opens (Android 14 refuses to start it from the background). No "Allow all the time" permission; if the service is refused, the in-app publisher runs as on the web.
- **Download:** `.github/workflows/android.yml` (run by hand on `main`) builds a signed APK and publishes it to GitHub Releases: `android-v1.0.N` for history and the fixed release `android`, which always carries the newest `pune-explorer.apk` and `android.json` (`versionCode`, `versionName`, size, SHA-256). `versionCode` = 1000 + run number, so every build is higher. `GET /android` (API, both hosts) redirects to the newest APK; the landing page shows **Download for Android** with version, size, install steps and the SHA-256 once a release exists. On Android phone browsers, Profile shows **Get the Android app**.
- **Updates:** `GET /api/v1/app-config` (public, rate limited) returns `{ android: { latest, minCode, url } }`: `latest` from the release's `android.json` (cached 1 h, a failed lookup 5 min), `minCode` from `ANDROID_MIN_VERSION_CODE` (default 0). At each start the app compares its own versionCode: newer → an **Update available** sheet (Later hides that version for a day); below `minCode` → a full **Please update** screen with an **Open SOS** button, never shown over `/sos`. Update opens the APK in the phone's browser and Android installs it over the app, keeping its data. Offline or API down: nothing is shown. The app never asks for "install unknown apps" itself.
- **What the web view lacks, done natively** (Capacitor plugins in `MainActivity`):
  - *Google sign-in* (`GoogleSignIn`): Google blocks its web sign-in inside apps, so the button opens the phone's account picker (Credential Manager, `GetSignInWithGoogleOption` for the website's client ID). The ID token goes to the same `POST /auth/google`. Google checks an Android OAuth client with the package name and signing SHA-1 exists.
  - *Pick from my contacts* (`PhoneTools.pickContact`): the web view reports the Contact Picker API but never opens it. The app uses Android's picker for one phone number, which needs no contacts permission.
  - *Copy* (`PhoneTools.copyText`): the web view refuses the browser clipboard. When copying fails anywhere, the app says so instead of "copied".
  - *Take a photo*: the app holds the camera permission, so the profile photo's camera choice opens the camera.
  - *Images from the API* (Google place photos, avatars) carry `Cross-Origin-Resource-Policy: cross-origin`, because the app's origin `https://localhost` is another site.
- **One signing key:** every APK is signed with the same key (repository secrets). Android refuses an update signed with another key, and Google Play will use this key as the app signing key so APK users can move to Play without reinstalling.

## 10. Frontend architecture

### Routing

React Router with a tab layout and stacked screens:

| Route | Screen |
| --- | --- |
| `/` | Home (tab) |
| `/explore`, `/explore/filters` | Explore + Filters sheet |
| `/map`, `/directions/:stopId` | Map, Directions |
| `/plan` | Plan (tab) |
| `/place/:id` | Place detail |
| `/sos` | SOS (also opened by shake from anywhere) |
| `/profile`, `/settings/*` | Passport / settings list and sub-screens |
| `/profile/visited`, `/profile/saved`, `/profile/trips`, `/profile/trips/:id` | Places visited, Saved places, Trip history, one past trip |
| `/welcome`, `/intro`, `/permissions` | First launch |
| `/login`, `/signup`, `/otp`, `/almost-there`, `/first-contact`, `/forgot`, `/reset` | Account |

Page transitions use the `rise` animation from the designs on mount; respect `prefers-reduced-motion`.

### State

- **Server data:** React Query hooks per module (`usePlaces`, `useItinerary`, `useContacts`…). Mutations use optimistic updates for save, add-to-plan and tick.
- **App state (Zustand):** `authStore` (access token in memory, user), `themeStore`, `sosStore` (countdown, session id, status), `permissionStore`.
- **Persisted on device:** theme, language, onboarding flag, permissions flags, offline packs (IndexedDB), and a copy of emergency contacts + blood group for offline SOS.

### API client

One `fetch` wrapper that adds the access token, retries once on 401 by calling `/auth/refresh`, and turns error responses into typed errors. Shared Zod schemas from `packages/shared` validate responses in development.

### Theming

`themes.css` defines variables for Classic and Deccan; Tailwind colours point at the variables; `<DeccanOnly>` renders the zari border, fort skyline, Marathi kicker, stamps and tickets. Fonts: Instrument Serif + Hanken Grotesk (Classic), DM Serif Display + Mukta + Yatra One (Deccan).

Kaach (design kit: `design-kit/kaach/`) adds a third set: `themes.css` gives it values for every shared variable, and `kaach-tokens.css`, `kaach.css` and `kaach-map.css` hold the kit's own tokens and classes, all scoped to `[data-theme="kaach"]`. `<Themed kaach={…}>` uses a Kaach view when a screen has one and the Classic view otherwise, so every screen works in Kaach from day one. Kaach views live in `views/kaach/`: `shell.tsx` gives each the photo, scrolling body, SOS link at the top right and the tab bar inside the app frame (`styles/kaach-app.css`), and `useMarathiLine()` gives the Marathi line under titles from `mr.json` (loaded on demand) and under place names from `nameMr`. The SOS screen (K6b) is flat `--sos` red with no photo, blur or motion; "I'm safe" and "Call 112 now" sit in a fixed footer in the same place while counting and while calling, so a late tap on the call button cannot cancel the SOS. The dark map is the same OSM tiles through `--map-tiles-filter`. Kit photos are in `public/kaach/photos/`, cached by the service worker (`kaach-photos`, CacheFirst) and fetched once when Kaach is on; they are not precached, so installs stay the same size. Kaach Map (`KaachMap.view.tsx`) keeps MapScreen's map and handlers and swaps only the pins (`kaachPlacePin`) and the route line class (`k-route`); its help sheet uses the same `tel:` links as the other themes. Kaach Place and Side quest reuse PlaceScreen and SpotScreen values. The photo transition uses React Router's `viewTransition` links: `growFrom(id)` names the tapped thumbnail `k-place-<id>` and the place photo carries the same name, so browsers with view transitions grow one into the other and others just navigate. `Sheet`, `ConfirmSheet` and `ArrivalSheet` check the theme themselves, so every sheet in the app takes the Kaach look without each screen knowing; their props and answers are the same in every theme (`icon` is drawn only in Kaach). TripScreen and SpotScreen build their Classic and Deccan markup inline, so under Kaach they hand the same values and handlers to `KaachTrip.view` / `KaachSpot.view` instead; Directions uses `Themed` with the kit's `k-route` line and `kaachPlacePin` for the destination. Kaach Profile (`KaachProfile.view`) is chosen in ProfileTabScreen, since Classic shows Settings at `/profile`; Settings uses `Themed kaach=`. Places visited, Saved, Your trips and Trip detail build their markup inline like TripScreen and hand rows to the shared `KaachList.view` (back link, title with its Marathi line, optional summary card, grouped glass rows that link with `viewTransition`, and an action button beside each row, never inside it). Edit profile, Language, Theme and Sign out pass `kaach=` to `Themed`; Delete account and Legal build their Classic markup inline, so they hand values to `KaachDeleteAccount.view` / `KaachLegal.view` when the theme is Kaach. Lighter glass and Show Marathi names are read from the `pe_kaach` store inside the Kaach views. Following SPEC §3, Sign out, Delete account and Legal have no Marathi line. States (K4) share `views/kaach/KaachState.tsx`: `KaachStateCard` (icon, title, Marathi line, text, then the state's own chips, links and one main button), `KaachStateScreen` (the card alone over a photo, used for Place not found), `KaachLoading` (the route Suspense fallback in Kaach) and `KaachSkeleton`. AppErrorScreen's Kaach branch uses only markup and CSS classes (`.k-crash`), no kit components, so it still renders if a Kaach view is what crashed. TrackScreen's Kaach card for ended or invalid links keeps the same words and the same 112 and Directions / 108 links. Get started (K5a): Splash, Intro, Permissions, Almost there and First contact pass `kaach=` to `Themed`. IntroScreen asks for one Heritage, Temple and Fort place (`limit: 1` each) only when the theme is Kaach, so Classic and Deccan make no extra requests; its language chips call `savePrefs({ language })` like Settings. Titles that Classic splits over several keys are joined, with their Marathi line from `useMarathiLine().joined(keys)` or, where `mr.json` has the kit's exact words as a Deccan decoration, `fixed('deccan.…')`. K5b gives the five sign-in screens Kaach views; Reset password, which has no Classic or Deccan view file, branches to its Kaach view inside the screen, and Forgot password passes `phoneLogin` so Kaach offers a code login only while server texts are on. K6a adds Emergency contacts, Add / Edit contact, Medical info and Offline packs; on forms the main button ends the form instead of floating over it, so its error or result is always beside it, and an `aria-disabled` Kaach button still takes taps because the screen answers with what is missing. K7 made the glass, scrims, SOS red and green darker than the kit (`kaach-tokens.css`: `--k-pane`, `--k-pane-2`, the scrims, `--k-sos-*`, `--k-ok-*`), because white text over the lighter photos fell well below 4.5:1; keep any new Kaach text on those surfaces. `e2e/a11y.spec.ts` scans every screen in all three themes with axe, but axe cannot judge text over a photo, so that contrast has to be measured from a screenshot. The photos are kept for offline by `features/kaach.ts`, one at a time, ten seconds after opening and never on data saver.

### PWA and offline

vite-plugin-pwa with Workbox:

| Content | Strategy |
| --- | --- |
| App shell (JS, CSS, fonts) | Precache |
| Map tiles | Cache-first, capped size |
| API reads (places, plan) | Network-first, fall back to cache |
| Emergency numbers, contacts copy, last nearby hospitals | Always cached (never expire) |
| Offline packs | Named caches per pack |

### Android build (Capacitor)

Same web build wrapped with Capacitor (RoadSoS already has the setup). Plugins: Geolocation, Haptics, Contacts, Preferences (secure storage), Share. Build a debug APK for demos; Play Store later.

## 11. Implementation phases (solo build)

Build in this order so something demo-able exists after every phase. Durations assume part-time work alongside college; adjust freely. Commit and deploy a preview at the end of each phase.

| # | Phase | What you build | Done when |
| --- | --- | --- | --- |
| 0 | Setup (2–3 days) | Monorepo layout, move `src/` and `backend/`, copy RoadSoS backend into `services/safety`, Docker Compose (PostGIS, Redis, both APIs), env validation, CI that lints and builds, `design-reference/` | `docker compose up` runs everything locally; CI is green |
| 1 | Foundation UI (1 week) | Theme system, fonts, animations, Router, floating nav, base components (Button, Card, Sheet, Toggle, Chip), i18next | Empty screens reachable from the nav in both themes |
| 2 | Data + auth core (1 week) | New Prisma schema + migrations + seed (places with categories, coordinates, Marathi names), refactor to routes/services/repositories, email auth with access + refresh tokens, `GET/PATCH /users/me` | Log in, refresh and log out work; tests pass |
| 3 | Discover (1–1.5 weeks) | Home, Explore (search, chips, filters, counts, route tickets), Place (save, add to plan), PostGIS queries + Redis cache | You can find, filter, save and add places |
| 4 | Plan + Map (1.5 weeks) | Plan (days, tick → XP + stamp, Optimise with OSRM), Map (3 layers), `/directions` proxy, Directions screen | A full day can be planned, optimised and navigated |
| 5 | SOS + safety (1.5 weeks) | Port countdown + shake + haptics from RoadSoS, `tel:112`, tracking session + WebSocket, contacts CRUD, `/sos/alert` with BullMQ + SMS (dev mode first), `sms:` fallback, share trip | SOS works logged-in, logged-out and in airplane mode (call + sms fallback) |
| 6 | Settings (1 week) | Edit profile + avatar, medical (encrypted), offline packs + service worker, language, theme persistence, toggles, passport | Every settings row in FEATURES.md works |
| 7 | Account + first launch (1 week) | Mobile OTP, Google sign-in, forgot/reset password, Splash, Intro, Permissions, first contact, HomeSetup state | A brand-new user can go from install to Home in both themes |
| 8 | Hardening + launch (1 week) | Rate limits, Sentry, logs, accessibility pass, Lighthouse PWA, load test, Playwright end-to-end suite, production deploy, Android APK | Production URLs live; demo script rehearsed |

### Order of risk

The riskiest pieces are SMS delivery, shake detection across phones and offline tiles. Do a 1-day spike on each at the start of its phase before building screens around it.

## 12. Testing, CI/CD, deployment and operations

### Testing

| Level | Tool | What to cover |
| --- | --- | --- |
| Unit | Vitest (web + tour-api), pytest (safety) | Optimise algorithm, XP/stamp rules, OTP expiry/attempts, encryption helpers, shake detector, countdown store |
| API integration | Supertest + a test Postgres in Docker | Every endpoint: happy path, 401/403, validation 400, rate limit 429 |
| End to end | Playwright (mobile viewport) | Sign up → first contact → plan a day → tick a stop; SOS countdown and cancel; theme switch |
| Load | k6 or RoadSoS `load_test.py` | `/places?near`, `/api/emergency-services`; note p95 latency for your report |

### CI/CD (GitHub Actions)

1. On every push: install, lint, type-check, unit tests, API tests (Postgres + Redis service containers), build.
2. On `research` and `main` (`.github/workflows/release.yml`): build the app image (web + Tour API) and the safety image, push them to GitHub Container Registry (`:research` / `:latest`), then, when `DEPLOY_ENABLED`, update the server over SSH. Migrations run when the app container starts (`prisma migrate deploy`).
3. Work goes into `research` through pull requests, so each merge can be checked on a phone at the live domain before `research` is merged into `main`.

### Environments

| Env | Frontend | APIs | Data |
| --- | --- | --- | --- |
| Local | Vite dev server | Docker Compose | Local PostGIS + Redis, seed data, SMS/email in console mode |
| Live (`research`, then `main`) | Built into the app image, served by Caddy | Docker Compose on the Google Cloud VM | Postgres + PostGIS and Redis in Docker on the same VM; daily disk snapshots |

### Environment variables

`DATABASE_URL`, `REDIS_URL`, `JWT_SECRET`, `REFRESH_TOKEN_TTL_DAYS`, `CORS_ORIGINS`, `SAFETY_SERVICE_URL`, `OSRM_URL` (or routing provider key), `MAP_TILES_URL` + `MAP_TILES_KEY`, `GOOGLE_CLIENT_ID`, `SMS_PROVIDER`, `SMS_API_KEY`, `SMS_SENDER_ID`, `EMAIL_API_KEY`, `EMAIL_FROM`, `CLOUDINARY_URL`, `MEDICAL_ENC_KEY`, `WEATHER_API_KEY`, `SENTRY_DSN`, `APP_URL`. Frontend (`VITE_*`): API URLs, tile URL/key, Google client ID, Sentry DSN.

### Operations

- **Logs:** pino JSON logs with a request id; mask phones, never log secrets.
- **Errors:** Sentry on web and both APIs, with release tags from CI.
- **Health:** `/health` on both services; Render health checks restart a stuck instance.
- **Backups:** daily snapshots of the server disk (Google Cloud snapshot schedule); the seed data lives in the repo.
- **Cold starts:** free Render instances sleep; the app should show cached data and keep SOS working (112 is always local), and a small cron can ping `/health` during your demo.

## 13. Risks, decisions and open questions

### Key decisions

| Decision | Chosen | Why |
| --- | --- | --- |
| One backend or two | Two (Tour API + Safety service) | SOS keeps working if the Tour API fails; reuses both codebases |
| Theme approach | CSS variables + `data-theme` | One component set; switching is instant |
| Session storage | Access token in memory + httpOnly refresh cookie | Safer than `localStorage` against injected scripts |
| SOS calling | Phone dials 112 directly | Works with no internet and no server |
| Map data | OpenStreetMap ecosystem | Free, already used in both repos |
| Optimise algorithm | Nearest-neighbour + 2-opt on an OSRM time matrix | Fast and near-optimal for small day plans |

### Risks and fallbacks

| Risk | Fallback |
| --- | --- |
| SMS costs or delivery delays | Dev mode logs codes; Firebase Phone Auth for OTP; `sms:` intent for SOS |
| Public OSRM / tile servers rate-limit you | Use provider free tiers with keys; cache routes 24 h; self-host OSRM later |
| Free hosting sleeps during a demo | Ping `/health` before the demo; cached data in the app |
| Shake detection false alarms | 5-second countdown + cancel; let users turn shake off |
| Offline packs too large | Cap zoom 12–16, small areas, show size before download |
| Medical data leak | Encryption, owner-only access, no logging, shared only during SOS |
| Solo bandwidth | Ship phases 0–5 first; 6–8 can slip without breaking the core |

### Open questions

- [ ] Which SMS provider and sender ID (needs DLT registration in India for production SMS)?
- [ ] Map tile provider: MapTiler, Stadia or Carto?
- [ ] Routing: OpenRouteService free tier or self-hosted OSRM?
- [ ] Should guests be able to add one emergency contact stored only on the device?
- [ ] Deadline for the semester submission, to fit the phase durations.
