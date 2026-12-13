# Prompt for Claude Code: admin console (paste into `claude` from the PuneTourGuide repo root)

Separate job from the app theme and the landing page. Copy the whole kit into the repo as `design-kit/kaach/` first.

---

You are building an **admin console** for Pune Explorer: a new app `apps/admin` (React 19 + Vite + TypeScript + React Router 7,
same toolchain as `apps/web`) and a new `/admin` router in the existing Express API (Postgres + PostGIS, Prisma, Redis).

Everything you need is in `design-kit/kaach/admin/`:

- `docs/ADMIN.md`: privacy rules, roles, screens → routes, data model, API, monitoring, design rules. **Read it first.**
- `reference/screens/*.jpg`: the 27 target screens at 1440 px. `reference/prototype.html`: clickable version of all of them
  with the exact motion. `reference/html/*.html`: each screen as static HTML with the exact markup and copy.
- `design/admin.css` and `design/admin-motion.css`: the exact styles. Port them as-is (CSS modules or a plain stylesheet);
  don't re-invent spacing, sizes or colours.
- `backend/`: starter code (Prisma models, `permissions.ts`, `middleware.ts`, `routes.example.ts`, `health.ts`,
  `withJobRun.ts`, `instrument.ts`, Uptime Kuma compose). It type-checks but has not run against this repo: adapt names to
  the real models.
- Photos: `design-kit/kaach/assets/photos/`.

## Hard rules

1. **No admin route may read live locations, location history, emergency contacts or medical details.** Not behind a
   permission, not for the Owner. If a screen seems to need them, stop and ask.
2. Contact details are masked in every response; the only way to see one is `POST /admin/users/:id/reveal` with a reason,
   60 seconds, audited.
3. Every profile view and action writes an `audit_log` row. The table is append-only.
4. Suspension must **never** affect SOS on the phone. Don't touch SOS code at all in this job.
5. Never read, print or edit `.env`. New secrets (`ADMIN_JWT_SECRET`, `SENTRY_DSN`, Sentry read token) are listed for me to
   add myself.
6. Never send real SMS or call 112 while testing; use the existing mocks or stubs.

## How to work

1. **Explore first, change nothing.** Read ADMIN.md, then the API: how auth and JWT work today, the Prisma schema (User,
   trips, check-ins, visits, SOS events, places, reports), cron jobs, Redis use, the Docker setup and how the web app is
   deployed. Write a short plan: which tables feed which screen, what's missing (e.g. `daily_stats`, `suspendedUntil`),
   which existing columns are sensitive and must stay out, and any place where the spec doesn't fit the code.
2. **Show me the plan and wait.** Ask before any schema migration, any change to existing user auth, and any new
   infrastructure (Uptime Kuma container, Sentry projects, DNS for admin. and status.).
3. Work on a new branch **`feat/admin-console`**. Build in this order: models and migration → permissions and middleware
   with tests (every role × every permission, reveal needs a reason, Viewer can't open profiles, no route returns a
   location/contact/medical field) → `/health` and the job wrapper → `/admin` routes → `apps/admin` shell (sign-in with
   2-step, nav, photo band) → the 7 pages → the 20 overlays → monitoring wiring.
4. Check each screen against `reference/screens/` side by side at 1440 px, and the motion against `prototype.html`.
   Respect `prefers-reduced-motion`.
5. Run the API tests, type-check and lint for both apps. Tell me what you checked and what you couldn't.
6. **Do not commit or push.** When it's ready, show me the diff summary and wait for my go-ahead.
