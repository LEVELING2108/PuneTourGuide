# Pune Explorer · Kaach theme · build spec

Kaach (काच, "glass") is a dark, photo-first theme. Every screen sits on a real photo of Pune; controls are single panes of
glass laid over it. It is a third theme next to Classic and Deccan, not a replacement. The app must still read as a calm,
fast tool for finding places, planning a day and getting help.

## 1. Rules (check every screen)

1. **One white button per screen.** The main action is solid white (`k-main`). The other choice is clear glass.
2. **Blue lives on the map only:** your location dot and the route line (`--k-act`). No blue buttons, links or chips.
3. **SOS is flat red.** The SOS screens have no photo and no blur: a red gradient (`k-screen--sos`), big type and a white
   "I'm safe, cancel" (`k-on-sos`). Red means help and nothing else: closed is grey, warnings are gold text.
4. **No glass inside glass.** Inside a panel use plain rows with hairlines (`k-row--plain`). Nested blur turns muddy and is slow.
5. **Text on a photo always sits on a scrim or glass**, and titles carry the text shadow. Contrast is at least 4.5:1, measured
   over the brightest part of the photo behind the text.
6. **Calm top third.** Crop photos so sky or a quiet wall sits under the status bar and title. If a title fights the photo,
   recrop or use a deeper scrim; never shrink the title.
7. **SOS sits top-right on every screen**, same size and place. Only the SOS flow hides it.
8. **Touch targets at least 44 px**, main buttons 48 px tall, body text at least 16 px, small text 13 px.

## 2. Surfaces

| Class | Use | Never |
|---|---|---|
| `k-glass` | clear glass: chips, tiles, second buttons, rows over a photo | on top of another glass |
| `k-glass k-frost` | stronger frost: sheets, tab bar, the big panel on a screen | more than one per screen |
| `k-glass k-smoke` | dark glass: inputs, panels over bright sky or busy photos | |
| `k-glass k-main` | solid white main action, ink text | more than one per screen |
| `k-glass k-sos` | red SOS button and the SOS flow | for anything that is not help |
| `k-glass k-done` | green: visited, arrived, saved offline, switch on | |
| `k-on-sos` | white button on the red SOS screen | outside SOS |

Type: Mukta for everything (Latin and Devanagari; already in the repo as `@fontsource/mukta`), seven sizes on a 1.2 scale:
13, 16, 19, 23, 28, 33, 40 px. Weights 400, 600, 700, 800. Corners: 24 px surfaces, 12 px controls. Spacing: 4 px grid.

## 3. When to show the Marathi line

The Marathi line is a second, smaller line **under** a screen title, a place name or the greeting (`Title mr=…`, class `k-mr`).
It is never a label: buttons, tabs, form labels, toasts, errors and everything in the SOS flow stay in the UI language only.

| UI language | Under screen titles | Under place names |
|---|---|---|
| English | shown | shown (Marathi name, or the Marathi kind until names exist) |
| Marathi | hidden (the title is already Marathi) | shown as the **English** name instead |
| Hindi, Gujarati | hidden | shown (Pune's signboards are in Marathi) |

It is hidden everywhere when the user turns off "Show Marathi names" (new switch in Settings → Language, default on), and
always hidden on: SOS, SOS active, Track, Track ended, App error, Login, Sign up, OTP, Forgot/Reset password, Contact edit,
Medical, Sign out, Delete account, Legal. The rule is coded in `src/components/kaach/marathi.ts` (`showMarathiLine`).

## 4. Photos

Twelve photos cover all 49 screens and the landing page (`assets/photos/`, JPEG and WebP, 583×941 portrait; misal is
480×480). Copy them to `apps/web/public/kaach/photos/`. `photos.ts` holds each photo's crop (`position`, sometimes `size`).

| Key | Subject | File | Screens |
|---|---|---|---|
| `wada` | Shaniwar Wada, Delhi Gate at dusk | `01-shaniwar-wada.webp` (49 KB) | Splash, Intro, Home, Explore, MapPlaces, Plan, Offline, Profile, Visited, Settings, Theme, Legal, Loading, NoStamps |
| `fort` | Sinhagad fort gate | `02-sinhagad.webp` (67 KB) | Intro, Home, Explore, Place, Offline, Visited, Saved, WeakSignal |
| `mist` | Sinhagad ridge in mist | `02b-sinhagad-mist.webp` (47 KB) | Spot |
| `parvati` | Parvati Hill steps and temple | `03-parvati.webp` (102 KB) | AlmostThere, Plan, ShareTrip, DayDone, Visited, NothingPlanned |
| `lal` | Lal Mahal facade | `04-lal-mahal.webp` (50 KB) | Home, Plan, Navigation, Trip, Arrived, Visited |
| `temple` | Kasba Ganpati shikhara | `05-kasba-ganpati.webp` (80 KB) | Home, Explore, MapPlaces, Plan, Language |
| `food` | Misal pav, top down | `06-misal.webp` (46 KB) | Explore, Plan, Saved |
| `night` | Laxmi Road and the peths at night | `07-peth-night.webp` (45 KB) | Login, SignUp, Otp, ForgotPassword, ResetPassword, EditProfile, SignOut, DeleteAccount |
| `garden` | Sarasbaug garden and temple | `08-sarasbaug.webp` (108 KB) | Explore, Filters, Medical, Saved, NoResults, NothingSaved |
| `lake` | Katraj lake at sunset | `09-katraj-lake.webp` (27 KB) | FirstContact, Contacts, ContactEdit, Saved |
| `monsoon` | Monsoon ghat road and waterfall | `10-monsoon-ghat.webp` (91 KB) | Permissions, Offline, AppError |
| `caves` | Pataleshwar rock-cut caves | `11-pataleshwar.webp` (83 KB) | Intro, Visited, PlaceNotFound |

- **Crop:** subject in the middle third; calm top third (see rule 6). Place hero: subject above the sheet (Sinhagad uses
  `background-size:auto 150%` and `background-position:40% 92%`).
- **Shade:** default scrim `rgba(6,9,14,.52)` at the top fading to `.18` and back to `.62` at the bottom (`k-scrim`).
  Lists and forms use the flat `.5` scrim (`k-scrim--flat`).
- **Places without a photo:** `photoForKind(kind, category)` picks a fallback by category until places carry their own
  licensed photo.
- **Offline:** add `ALL_PHOTO_URLS` to the service worker's runtime cache (CacheFirst) so screens keep their photos with no signal.

## 5. Screens → routes

49 reference screens plus the design system board. Each has a JPEG (`reference/screens/`, 2×) and static HTML with the exact
styles and copy (`reference/html/`, open in a browser at 390 px wide).

| # | Screen | Route in `app/router.tsx` | Photo |
|---|---|---|---|
| 1.1 | Splash | `/welcome` | wada |
| 1.2 | Intro | `/intro` | caves, fort, wada |
| 1.3 | Permissions | `/permissions` | monsoon |
| 1.4 | Login | `/login` | night |
| 1.5 | SignUp | `/signup` | night |
| 1.6 | Otp | `/otp` | night |
| 1.7 | AlmostThere | `/almost-there` | parvati |
| 1.8 | FirstContact | `/first-contact` | lake |
| 1.9 | ForgotPassword | `/forgot` | night |
| 1.10 | ResetPassword | `/reset` | night |
| 2.1 | Home | `/` | fort, lal, temple, wada |
| 2.2 | Explore | `/explore` | food, fort, garden, temple, wada |
| 2.3 | Filters | `/explore/filters` | garden |
| 2.4 | MapPlaces | `/map` | temple, wada |
| 2.5 | MapHelp | `/map (Help layer)` | none (solid) |
| 2.6 | Place | `/place/:id` | fort |
| 2.7 | Spot | `/spot/:googleId` | mist |
| 3.1 | Plan | `/plan` | food, lal, parvati, temple, wada |
| 3.2 | ShareTrip | `/plan (share sheet)` | parvati |
| 3.3 | Navigation | `/directions/:stopId?` | lal |
| 3.4 | Trip | `/trip` | lal |
| 3.5 | Arrived | `/trip (arrival sheet)` | lal |
| 3.6 | DayDone | `/trip (day done)` | parvati |
| 4.1 | SOS | `/sos (countdown)` | none (solid) |
| 4.2 | SOSActive | `/sos (help on the way)` | none (solid) |
| 4.3 | Track | `/track/:sessionId` | none (solid) |
| 4.4 | Contacts | `/settings/contacts` | lake |
| 4.5 | ContactEdit | `/settings/contacts/new, /settings/contacts/:id` | lake |
| 4.6 | Medical | `/settings/medical` | garden |
| 4.7 | Offline | `/settings/offline` | fort, monsoon, wada |
| 5.1 | Profile | `/profile` | wada |
| 5.2 | Visited | `/profile/visited` | caves, fort, lal, parvati, wada |
| 5.3 | Saved | `/profile/saved` | food, fort, garden, lake |
| 5.4 | Settings | `/settings` | wada |
| 5.5 | EditProfile | `/settings/profile` | night |
| 5.6 | Language | `/settings/language` | temple |
| 5.7 | Theme | `/settings/theme` | wada |
| 5.8 | SignOut | `/settings/sign-out` | night |
| 5.9 | DeleteAccount | `/settings/delete-account` | night |
| 5.10 | Legal | `/terms, /privacy` | wada |
| 6.1 | Loading | `route Suspense fallback` | wada |
| 6.2 | AppError | `AppErrorScreen` | monsoon |
| 6.3 | NoResults | `/explore (no results)` | garden |
| 6.4 | NothingPlanned | `/plan (empty)` | parvati |
| 6.5 | NothingSaved | `/profile/saved (empty)` | garden |
| 6.6 | NoStamps | `/profile/visited (empty)` | wada |
| 6.7 | TrackEnded | `/track/:sessionId (ended)` | none (solid) |
| 6.8 | WeakSignal | `offline / weak-signal state` | fort |
| 6.9 | PlaceNotFound | `/place/:id (not found)` | caves |

## 6. Motion

| What | How |
|---|---|
| Photo drift | the only ambient motion: 32 s, ease-in-out, alternate, scale 1.02 to 1.08 (`k-photo`) |
| Press | scale .97, 120 ms, `cubic-bezier(.16,1,.3,1)`; no bounce, no overshoot |
| Screen change | cross-fade 450 ms (View Transitions root) |
| **Place opens (signature)** | the tapped thumbnail grows into the Place hero photo, 560 ms; Back shrinks it back. Use `<Link viewTransition>` with the same `view-transition-name` on thumbnail and hero (`transition.ts`). Only the tapped item may carry the name. |
| Sheet | rises 48 px and fades in, 460 ms, after the photo lands |
| Toast | drops 8 px, 220 ms; confirms, never asks; hides after 2.2 s |
| SOS countdown | number changes once a second; Cancel always visible; no other motion on the screen |
| Reduced motion | everything above off; screens swap instantly |

The tap-through preview (`reference/tap-through.html`) shows the place photo transition: open Explore or Map and tap a place.

## 7. Performance and the slow-phone fallback

- **Blur budget:** at most three blurred layers visible at once; blur 22 px (glass) and 34 px (frost).
- **Lite mode:** `useKaachLite()` sets `<html data-kaach-lite>` when the phone saves data, has 3 GB of memory or less or 4 cores
  or fewer, or its median frame time is over 24 ms for one second after load. Then every see-through glass becomes solid smoke
  (`#141A22` at 92%) and the photo drift stops. White, red and green buttons and selected chips keep their colour. The same
  fallback applies when the browser has no `backdrop-filter` or the user asks for reduced transparency.
- Add "Lighter glass" (Auto / On / Off) to Settings → Theme, passed as the `setting` argument.
- Photos are WebP, 27 to 108 KB each. Preload the next screen's photo when a list row comes into view.

## 8. Dark map

`src/styles/kaach-map.css` darkens the existing OpenStreetMap tiles with a CSS filter on the tile pane only (no new provider,
no API key, attribution unchanged). Markers and the route keep real colours:

- route `Polyline className="k-route"` (walked part `k-route--walked`), blue `--k-act`;
- your location `divIcon` `k-me` (blue dot with white ring and halo);
- stops `divIcon` `k-pin` with the stop number; help points `k-pin k-pin--help` (green);
- zoom and attribution as dark glass, 44 px buttons.

If `VITE_MAP_TILE_URL` is switched to a provider that already serves dark tiles, set `data-dark-tiles` on the map container.

## 9. Data the screens need

| Need | Today | Do |
|---|---|---|
| Marathi place names (`nameMr`) | only Marathi kind labels (`MARATHI_KIND` in `features/places.ts`) | use the kind label for now; list places missing names and ask |
| A photo per place | none | `photoForKind()` fallback; ask before adding any image source |
| Theme value `kaach` | `ThemeName` is `'classic' \| 'deccan'` in `stores/theme.ts` and `api/types.ts`; the server stores it | add on the client; **ask before changing the server** |
| "Show Marathi names", "Lighter glass" settings | not stored | keep them local (zustand persist) unless told otherwise |

Never invent opening hours, prices or distances in code. The reference screens use sample values.

## 10. Safety (must not change)

- SOS logic, the 112 dialler, SMS sending, live-location sharing and the shake trigger: **restyle only**. Keep every handler.
  Never place a real call or send a real SMS while testing; use the existing test mocks.
- Auth, itinerary optimisation, caching, the service worker's existing routes.
- Secrets: never read or print `.env` values.

## 11. Landing page

The Kaach landing page (live wallpaper and motion graphics) is specified separately in `docs/LANDING.md`, with its own
prompt `PROMPT-landing.md`. It is a separate job from the app theme and changes only `apps/landing`.
