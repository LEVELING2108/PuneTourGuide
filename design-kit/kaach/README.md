# Pune Explorer · Kaach theme kit

Hand-off kit for building the Kaach (liquid glass) theme into Pune Explorer with Claude Code, plus the Kaach landing page
and the admin console.

```
PROMPT.md                          ← app theme: paste into Claude Code
PROMPT-landing.md                  ← landing page (separate, optional job)
docs/SPEC.md                       ← rules, Marathi line, photos, screen → route map, motion, slow phones, map, data, safety
docs/LANDING.md                    ← landing sections, live wallpaper, motion graphics, production rules
design/tokens.css                  ← CSS variables, scoped to <html data-theme="kaach">
design/tailwind.kaach.cjs          ← Tailwind v3 preset (the repo uses 3.4)
src/styles/kaach.css               ← component classes, lite mode, reduced motion and transparency
src/styles/kaach-map.css           ← dark Leaflet map from the existing OSM tiles
src/styles/kaach-landing-motion.css← landing page wallpaper and motion (exact approved CSS)
src/components/kaach/              ← React 19 + TS components (strict type-checked)
assets/photos/                     ← 12 photos, WebP + JPEG, plus photos.json
reference/screens/                 ← 49 screens + design system board (JPEG, 2×)
reference/html/                    ← the same screens as static HTML
reference/inventory.json           ← file → screen → route → photos
reference/tap-through.html         ← clickable preview with the place photo transition
reference/landing/                 ← landing page: HTML, desktop and phone screenshots, motion video

admin/                             ← admin console (separate, optional job)
  PROMPT-admin.md                  ← paste into Claude Code
  docs/ADMIN.md                    ← privacy rules, roles, screens → routes, data model, API, monitoring, design rules
  design/admin.css                 ← light glass tokens and components (exact)
  design/admin-motion.css          ← motion and states from the prototype
  reference/screens/               ← 27 screens at 1440 px (7 pages + 20 drawers, dialogs and panels)
  reference/html/                  ← the same screens as static HTML (use ../../design and ../../../assets/photos)
  reference/prototype.html         ← clickable prototype of everything, open in a browser
  reference/inventory.json         ← file → screen title
  backend/                         ← starter code: Prisma models, permissions, middleware, example routes,
                                     /health, job-run wrapper, Sentry setup, Uptime Kuma compose (type-checked, untested)
```

## Quick use

```tsx
// main.tsx (before the app's Tailwind CSS)
import "./styles/tokens.css";
import "./styles/kaach.css";
import "./styles/kaach-map.css";

// a view
import { PhotoScreen, Title, SosButton, GlassPanel, Row, Facts, Button, TabBar, photoStyle, showMarathiLine } from "@/components/kaach";

<PhotoScreen photo="temple">
  <header className="absolute top-14 inset-x-5 flex justify-between items-start">
    <Title mr={showMarathiLine("screen-title", prefs) ? "शोधा" : null}>Explore</Title>
    <SosButton onClick={openSos} />
  </header>
  <GlassPanel kind="frost" className="absolute inset-x-5 top-56">
    <Row plain thumb={<div className="k-thumb" style={photoStyle(place.id, "lal")} />}
         title="Lal Mahal" sub={<Facts items={["Heritage", "200 m", "3 min"]} />} />
    <Button>Add to Day 1</Button>
  </GlassPanel>
  <TabBar />
</PhotoScreen>
```

Font: Mukta 400/600/700/800 (already in the repo as `@fontsource/mukta`; covers English and Devanagari).

## Workflow

1. Copy this folder into the repo as `design-kit/kaach/`.
2. Run `claude` in the repo root and paste `PROMPT.md` (app theme). Later, if you want the new landing page, paste
   `PROMPT-landing.md` in a fresh session. The admin console is its own job too: `admin/PROMPT-admin.md`.
3. Claude explores and shows a plan first, then builds on its own branch and checks against `reference/`. Nothing is
   committed or pushed without your go-ahead; SOS behaviour is restyled only.
