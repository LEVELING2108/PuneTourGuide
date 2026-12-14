# Prompt for Claude Code (paste into `claude` from the PuneTourGuide repo root)

Copy this whole folder into the repo as `design-kit/kaach/` first, then paste the prompt below.
(The landing page and the admin console are separate jobs: see `PROMPT-landing.md` and `admin/PROMPT-admin.md`.)

---

You are adding a third visual theme, **Kaach** (liquid glass over real photos of Pune), to Pune Explorer
(`apps/web`: React 19 + Vite + TypeScript + Tailwind 3.4 + React Router 7 + react-leaflet + i18next, Capacitor for Android).
Classic and Deccan must keep working exactly as they do now.

Everything you need is in `design-kit/kaach/`:

- `docs/SPEC.md`: the 8 rules, surfaces, **when to show the Marathi line**, photos, screen → route map, motion, the slow-phone
  fallback, the dark map, data gaps and safety. **Read it first.**
- `design/tokens.css`: CSS variables, all scoped to `:root[data-theme="kaach"]`.
- `design/tailwind.kaach.cjs`: Tailwind v3 preset (`kaach-*` colours, `k-*` sizes) pointing at those variables.
- `src/styles/kaach.css`: component classes (`k-glass`, `k-frost`, `k-smoke`, `k-main`, `k-sos`, `k-btn`, `k-row`, `k-tabs`, …),
  the slow-phone fallback, reduced motion and reduced transparency.
- `src/styles/kaach-map.css`: dark Leaflet map from the existing OSM tiles.
- `src/components/kaach/`: typed React components and helpers (`PhotoScreen`, `GlassPanel`, `Title`, `Facts`, `Row`, `Button`,
  `ButtonLink`, `SosButton`, `IconTile`, `Chip`, `Field`, `Switch`, `Segmented`, `TabBar`, `Toast`, `OfflineBanner`, `Skeleton`,
  `EmptyState`, `Icon`, `PHOTOS`, `photoForKind`, `photoStyle`, `heroStyle`, `showMarathiLine`, `useKaachLite`).
  They type-check under `strict` with React 19 and React Router 7.
- `assets/photos/`: 12 optimised photos (WebP + JPEG) and `photos.json`.
- `reference/screens/*.jpg`: the 49 target screens at 2× plus the design system board, named `row-col-Name`.
- `reference/html/*.html`: the same screens as static HTML with exact styles and copy (they load photos from `../../assets/photos`).
- `reference/inventory.json`: file → screen → route → photos.
- `reference/tap-through.html`: clickable preview, including the place photo transition.
- `reference/landing/`: the Kaach landing page. **Not part of this job: do not touch `apps/landing`.**
- `admin/`: the admin console. **Not part of this job either.**

## How to work

1. **Explore first, change nothing.** Read SPEC.md. Then read how theming works today: `stores/theme.ts` (`ThemeName`,
   `data-theme`), `components/Themed.tsx` (`<Themed classic deccan v>` and `DeccanOnly`), `views/types.ts` (`ViewValues`),
   `views/classic` and `views/deccan` (one view per screen, fed by the screen's hook), `app/screens.test.tsx` (renders every
   screen per theme), `components/map/MapCanvas.tsx`, `features/places.ts` (`MARATHI_KIND`), i18n (`en`, `mr`, `hi`, `gu`),
   and where SOS, plan, trip, check-in/XP and visits live.
   Then write a short plan: which existing screen and view maps to which reference screen (some references are states of one
   route, e.g. Arrived and Day done inside `/trip`), which screens have no Deccan view today, what data each needs, and what
   changes outside `apps/web/src`. **Stop and show me the plan before editing anything.**
2. Work on a new branch `feat/kaach-theme`. Don't commit or push until I say so.
3. Foundation:
   - copy components to `apps/web/src/components/kaach/`, styles to `apps/web/src/styles/`, photos to
     `apps/web/public/kaach/photos/`;
   - import `tokens.css`, `kaach.css` and `kaach-map.css` once in `main.tsx`, **before** the app's Tailwind CSS;
   - add the preset to `tailwind.config`;
   - add `'kaach'` to `ThemeName`, the theme-color meta (`#0A0C0F`), `Themed` (a `kaach` view prop that falls back to the
     Classic view while a Kaach view doesn't exist yet) and the Theme screen. Ask me before changing the API type or the server.
   - call `useKaachLite(theme === 'kaach', setting)` once in `RootLayout`; add the photo URLs to the service worker's runtime
     cache; extend `screens.test.tsx` to render every screen in `kaach` too.
4. Build views in `views/kaach/Kaach*.view.tsx`, consuming the same `v` values as the Deccan views, **one row at a time** in
   this order: 2 (Home, explore, map) → 3 (Plan and trip) → 5 (Profile and settings) → 6 (loading, empty, error) →
   1 (Get started) → 4 (Safety, last). After each row: run typecheck, lint and tests, open the dev server at 390×844,
   compare with `reference/screens` side by side, and tell me what differs before moving on.
5. The place photo transition: thumbnails in Explore, Map and Home link with `viewTransition` and `photoStyle(id, key)`;
   the Place hero uses `PhotoScreen placeId={id}`. Check it on Android WebView; elsewhere it must just navigate.
6. The Marathi line follows `showMarathiLine()` exactly (SPEC §3). Add the "Show Marathi names" switch to Language settings.
7. Use our real data and APIs. Where a screen needs data we don't have (Marathi place names, a photo per place), list it and ask;
   don't invent values in code.

## Must not change

- SOS logic, the 112 dialler, SMS sending, live-location sharing, the shake trigger. **Restyle only**: keep every handler and
  its order. Never trigger a real call or SMS while testing.
- Auth, itinerary optimisation, caching, the service worker's existing routes, Classic and Deccan views.
- `apps/landing`.
- Secrets: never read or print `.env` values.

## Done means

- Every reference screen matches at 390×844 (spacing within about 4 px, same copy, same colours) and passes the 8 rules in SPEC §1.
- One white button per screen; blue only on the map; SOS screens flat red with no photo.
- `prefers-reduced-motion` turns off drift, sheet, toast and the photo transition; lite mode swaps glass for solid smoke
  (check with `document.documentElement.setAttribute('data-kaach-lite','')`).
- Axe (`@axe-core/playwright`) shows no violations on Home, Explore, Place, Plan, SOS; Lighthouse accessibility at least 95.
- Classic and Deccan screens are unchanged (their tests still pass).
- A short summary of what changed and the data gaps.
