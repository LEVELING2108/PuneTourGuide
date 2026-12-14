# Pune Explorer · Admin console spec

A separate web app for the three of us (and anyone we invite) to see how Pune Explorer is used and whether the servers are
healthy, **without** being able to watch any one person. Light glass over Pune photos, same family as Kaach.

- Look: `reference/screens/*.jpg` (27 screens at 1440 px) and `reference/prototype.html` (click through everything,
  works offline in a browser).
- Exact styles: `design/admin.css` (tokens + components) and `design/admin-motion.css` (motion and states).
- Starter code: `backend/` (Prisma models, permissions, middleware, `/health`, job wrapper, Sentry, Uptime Kuma compose).
  It type-checks under `strict`; it is a starting point, not tested against the real repo.

---

## 1. Where it lives

| Piece | Where |
|---|---|
| Admin web app | `apps/admin` (React 19 + Vite + TS + React Router 7, same toolchain as `apps/web`), deployed on Vercel as **admin.puneexplorer.dev** |
| Admin API | the existing Express API, new router mounted at **`/admin`** |
| Status page | Uptime Kuma, **status.puneexplorer.dev** (public) |
| Errors | Sentry (one project for the API, one for the web app) |

The admin app has **no public sign-up**. Admins are invited by the Owner; first sign-in sets a password and 2-step (TOTP)
code. The admin JWT uses its own secret (`ADMIN_JWT_SECRET`), lasts 30 minutes, and is never accepted by user routes (and
user tokens are never accepted by `/admin`).

## 2. Privacy rules (built into the API, not settings)

1. **Never** expose live locations, location history, emergency contacts or medical details to any admin role. No admin
   route selects those columns. There is no permission for them, so it can't be granted.
2. Contact details are **masked** everywhere (`r***@gmail.com`, `98••• ••412`). Revealing one email or phone needs the
   `users.reveal` permission and a written reason, shows the value for **60 seconds**, and writes an audit row naming the
   field (never the value).
3. **Every** profile view and every action writes an audit row. The audit table is append-only (DB role has no UPDATE or
   DELETE on it).
4. Suspending an account blocks sign-in only. **SOS on the phone keeps working** (calling 112, SMS to contacts), because it
   doesn't depend on an app session. Never change that.
5. Exports never include contact details; they need a reason and are audited.
6. Safety pages show **events and counts**, not people's positions: an SOS event shows time, area (ward level), how it
   ended and delivery status of the SMS, with the user masked.
7. Follow the spirit of India's DPDP Act 2023: collect the minimum, log access, honour deletion requests. (Not legal advice.)

## 3. Roles

| Permission | Owner | Admin | Support | Viewer |
|---|:-:|:-:|:-:|:-:|
| See dashboards and system status | ✓ | ✓ | ✓ | ✓ |
| Search users and open profiles (masked) | ✓ | ✓ | ✓ | |
| Reveal email or phone (reason required) | ✓ | ✓ | ✓ | |
| Suspend or restore an account | ✓ | ✓ | | |
| Export users as CSV (no contact details) | ✓ | ✓ | | |
| Edit places and fix reports | ✓ | ✓ | ✓ | |
| Add or hide places | ✓ | ✓ | | |
| Run jobs again | ✓ | ✓ | | |
| Delete an account | ✓ | | | |
| Manage admins and roles | ✓ | | | |
| See live locations or medical details | | | | |

Code: `backend/src/admin/permissions.ts` (`DEFAULT_GRANTS`, `can()`, `NEEDS_REASON`). The role editor (screen 26) lets the
Owner toggle the middle rows per role; Owner-only and Never rows are locked.

## 4. Screens → routes

All routes are inside `apps/admin`. Overlays (drawers, dialogs, panels) are routes too, so a link or Back works.

| # | Screen | Route | Needs |
|---|---|---|---|
| 01 | Overview | `/` | `dashboards.view` |
| 02 | Users | `/users` | `users.view` |
| 03 | User detail | `/users/:id` | `users.view` (audited) |
| 04 | Safety & SOS | `/safety` | `dashboards.view` |
| 05 | System | `/system` | `dashboards.view` |
| 06 | Places & data | `/places` | `places.edit` |
| 07 | Audit & roles | `/audit` | `dashboards.view` (roles block: `admins.manage`) |
| 08 | Filters panel (drawer) | `/users?filters=1` | `users.view` |
| 09 | Export CSV (dialog) | `/users/export` | `users.export` |
| 10 | Row menu (menu) | on `/users` | per item |
| 11 | Invite admin (dialog) | `/audit/invite` | `admins.manage` |
| 12 | Reveal contact (dialog) | `/users/:id/reveal` | `users.reveal` |
| 13 | Password reset (dialog) | `/users/:id/reset` | `users.suspend` |
| 14 | Suspend (dialog) | `/users/:id/suspend` | `users.suspend` |
| 15 | Delete account (dialog) | `/users/:id/delete` | `users.delete` |
| 16 | Sign out sessions (dialog) | `/users/:id/sessions` | `users.suspend` |
| 17 | SOS event detail (drawer) | `/safety/sos/:id` | `dashboards.view` |
| 18 | Live track detail (drawer) | `/safety/track/:id` | `dashboards.view` (no positions) |
| 19 | Incident detail (drawer) | `/system/incidents/:id` | `dashboards.view` |
| 20 | Job run detail (drawer) | `/system/jobs/:id` | `dashboards.view`; "Run again": `jobs.run` |
| 21 | Notifications (panel) | bell, any page | — |
| 22 | Global search (⌘K or /) | any page | results filtered by permission |
| 23 | Add place (drawer) | `/places/new` | `places.manage` |
| 24 | Edit place (drawer) | `/places/:id` | `places.edit` |
| 25 | Fix a report (dialog) | `/places/reports/:id` | `places.edit` |
| 26 | Role editor | `/audit/roles/:role` | `admins.manage` |
| 27 | Audit entry (drawer) | `/audit/:id` | `dashboards.view` |

Hide buttons the admin can't use (don't just disable them); the API checks again either way.

## 5. Data model

`backend/prisma/admin.prisma`: `AdminUser`, `AdminRole`, `AuditLog`, `JobRun`. Suggested (ask first) on the existing `User`:
`suspendedUntil`, `suspendReason`, `deletionRequestedAt`. Incidents come from Uptime Kuma, not our DB.

Charts on Overview and Safety are **daily aggregates** (sign-ups, active users, trips, check-ins, SOS count by outcome),
computed by a nightly `xp-rollup`-style job into a small `daily_stats` table, not live queries over user rows.

## 6. API (`/admin`)

Every route: `requireAdmin` → `requirePermission(perm)` → handler → `audit()` on success.
Pattern in `backend/src/admin/routes.example.ts`.

```
GET    /admin/overview                 dashboards.view   aggregates only
GET    /admin/users?q=&filters         users.view        masked
GET    /admin/users/:id                users.view        masked, audited view
POST   /admin/users/:id/reveal         users.reveal      {field, reason} → value, 60 s
POST   /admin/users/:id/suspend        users.suspend     {days|null, reason}
POST   /admin/users/:id/restore        users.suspend     {reason}
POST   /admin/users/:id/reset          users.suspend     sends the user a reset link; never sets a password
POST   /admin/users/:id/sessions/end   users.suspend
DELETE /admin/users/:id                users.delete      {reason, confirmName}; schedules deletion
POST   /admin/users/export             users.export      {filters, reason} → CSV without contact details
GET    /admin/safety                   dashboards.view   counts, SMS delivery, ward-level areas
GET    /admin/safety/sos/:id           dashboards.view   no positions, user masked
GET    /admin/system                   dashboards.view   Uptime Kuma + Sentry + job_runs, cached 60 s
POST   /admin/jobs/:job/run            jobs.run
GET    /admin/places, PATCH /admin/places/:id, POST /admin/places, POST /admin/places/reports/:id/fix
GET    /admin/audit?admin=&action=&from=
POST   /admin/admins/invite, PATCH /admin/roles/:role      admins.manage
```

Rate-limit `/admin` (Redis), and `reveal` harder (e.g. 10 per admin per hour).

## 7. Monitoring (the System page)

Don't build server charts by hand. Wire three things and read them:

1. **`/health`** (`backend/src/health.ts`): Postgres, Redis, OSRM with timings; 200 or 503. Public, no personal data.
2. **Uptime Kuma** (`backend/ops/docker-compose.monitoring.yml`): `louislam/uptime-kuma:1`, port 3001 on localhost behind
   the reverse proxy. Monitors: API `/health` every 60 s, web app, landing. Public status page at status.puneexplorer.dev.
   The System page reads monitor status and response times from Kuma's status page JSON.
3. **Sentry** (`backend/src/instrument.ts`): `@sentry/node` v8+, imported before everything, `sendDefaultPii: false`,
   `beforeSend` strips location/contact/medical fields; `Sentry.setupExpressErrorHandler(app)` after the routes.
   `@sentry/react` in `apps/web` and `apps/admin`. The System page reads open issues via Sentry's API with a read-only token.
4. **`job_runs`** (`backend/src/jobs/withJobRun.ts`): wrap every cron job so each run is one row.

Grafana is a later option if you ever need custom dashboards. DSNs and tokens go in the server `.env` only.

## 8. Design rules

- Tokens: `design/admin.css` `:root`. Text `#10151C`, background `#F3F4F6`, glass `rgba(255,255,255,.74)`, blue `#2F6BEA`,
  SOS red `#C3282C`. Each page has a faded Pune photo band at the top (`--p-wada`, `--p-lal`, … map to
  `assets/photos/*.jpg`).
- Type: Mukta. 28 page title / 23 dialog / 19 card title / 16 body and row titles / 13 meta. Weights 400, 600, 700.
- Radii 10 px for controls, 16 px for cards and overlays. Card padding 20, overlay padding 24. 4 px grid.
- Controls: buttons 40 (small 32), chips 32, inputs 40, segmented 30.
- Status is said in words (pill text), never by colour or dot alone.
- Motion (`design/admin-motion.css`): page content rises in with a short stagger, KPI numbers count up, line charts draw
  in, dialogs scale in, drawers slide from the right, a sliding pill marks the current nav item, button ripple, row flash
  after an action, toast with a tick. Close animations ~190 ms. **All motion off with `prefers-reduced-motion`.**
- Keyboard: Esc closes the top overlay, `/` opens search, every control reachable by Tab.
