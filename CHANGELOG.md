# 📜 Changelog

All notable changes to **Pune Explorer** will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [Unreleased]

### Added
- Admin console groundwork (A1): admin accounts with password and 2-step code, Owner/Admin/Support/Viewer roles, an append-only audit log, and a guard that refuses any admin response containing locations, emergency contacts or medical details. Switched off until `ADMIN_JWT_SECRET` is set.
- Admin console data (A2): overview, users (masked), user profiles, safety events and counts, system health, nightly job runs, traffic per route and an audit log viewer, as read-only API routes. Nightly chart totals per day; requests counted per route pattern in Redis with no IPs stored.
- Admin website (A3), `apps/admin`, served at admin.puneexplorer.dev when `ADMIN_HOST` is set: sign-in with password and 2-step code, first-time setup with a QR code, and read-only Overview, Users, User profile, Safety & SOS, System and Audit pages in the Kaach admin design. Website only, never in the Android app.
- Admin user actions (A4): reveal one email or phone for 60 seconds, send a password reset, sign out all sessions, suspend or restore, export a CSV without contact details, and (Owner only) delete an account. Each needs a reason and is written to the audit log. A suspended account can't sign in by any method and sees "Your account is paused"; SOS on the phone keeps working.
- Admin places (A5a): the Places & data page lists the catalogue with filters for drafts, hidden places and missing Marathi names. Owner, Admin and Support can edit a place (names, kind, area, fee, description, map pin, hours); Owner and Admin can add a place as a draft, publish it, hide it or show it again. Changes reach the app at once and keep a history of who changed what. A hidden place leaves Explore, the map, search, routes and new offline packs but stays in plans already made. Re-running the place seed no longer overwrites edits made in the admin console.
- User reports (A5b): "Report a problem" on every place (wrong hours, fee, closed, pin or something else, with an optional note) for signed-in people, up to 10 a day, in all 18 languages. Admins see open reports grouped by place and problem on Places & data, fix the place beside what people said, mark it fixed (with an optional +5 XP thank-you each) or dismiss it with a reason. The place screen tells each reporter what happened. Reporters appear as a user number only; closed reports are deleted after 180 days.
- Admins and roles (A6a), Owner only: invite an admin by email with a one-time link that works for 7 days (or copy the link when email is off), change a role, reset a lost password or 2-step phone, disable and enable again, and choose what Admin, Support and Viewer can do. Changes apply on the next click, and each one is in the audit log. Deleting accounts and managing admins stay with the Owner; no role can be given locations, emergency contacts or medical details.
- Admin bell and search (A6b): a bell on every page lists SOS alerts, texts not delivered, failed or partly failed nightly jobs and new user reports from the last 7 days, plus what is wrong right now (SOS service or Redis down, a Google budget nearly used). Each admin marks them read on their own; the menu shows how many are new under Safety, System and Places. One search box, opened from any page with `/`, Ctrl+K or ⌘K, finds users by name or number, places by English or Marathi name, and audit entries, each only for roles that may open them; an email or phone is not looked up as you type, the box offers the Users page, which logs it once. Esc now closes only the top window.
- Kaach design kit in `design-kit/kaach/` (app theme, landing page and admin console designs).
- Kaach app theme groundwork (K0): a third theme, dark and photo-first, accepted by the server (`theme: "kaach"`; older app versions show Classic). Screens without their own Kaach look yet show the Classic layout in Kaach colours, with a dark map; the SOS countdown and live-location screens keep the Classic colours until their Kaach look lands. Two settings saved on the phone only: "Lighter glass" (Auto, On, Off; solid panels on older phones) under Theme, and "Show Marathi names" under Language, in all 18 languages. The 12 Kaach photos are kept for offline once seen. Theme → Kaach shows only in development builds until the first Kaach screens ship (K1).
- Kaach Home, Explore and Filters (K1a): photo screens with glass panels, a frosted tab bar and SOS at the top right. Home shows today's next stop and "Collect the city" with your stamps per collection; Explore has chips, ready-made days and places with a kind photo and + to add; Filters is a glass sheet with the same filters and count. A small Marathi line sits under titles in English (from the Marathi translations), and follows the "Show Marathi names" setting. Still dev-only until K1b.
- Kaach Map, Place and Side quest (K1b), and Kaach (Beta) in Settings → Theme for everyone. The map is dark with gold place pins, a Places / My route / Help nearby switch and a frosted sheet: nearby places, today's next stop with "Start directions", or hospitals and police with call buttons and the same Call 112 link. Place shows its own Google photo with its credit (otherwise a photo for its kind) above a sheet with the name and its Marathi line, hours, entry and visit time, help nearby, and Directions and Add to plan; in Marathi the title is the Marathi name and the English name sits underneath. On phones that support it, the photo you tap in Explore or on the map grows into the place's photo.
- Kaach Plan, sheets and arrival (K2a): Plan shows the day over a photo with glass stop cards (photo by kind, time, stop number, help nearby), the next stop outlined, day tabs, XP earned today, Optimise, Share live trip and Start day. Every Yes / Cancel sheet (sharing your trip, ending a day and others) is a frosted sheet in Kaach, and "You've arrived" is a centred card with the place photo, a green Mark visited and Not now. Same actions as before; Classic and Deccan unchanged.
- Kaach Directions, Trip and Day done (K2b): Directions has a white turn card beside SOS, the blue route on the dark map with a gold destination pin, and a glass card with the place, time and distance left, Walk / Auto and Back to trip. Trip shows the next stop large over its photo with its Marathi line, notes (closed, weak signal, idle, offline), progress, Directions, Google Maps, I'm here, Skip, live sharing with each contact's text status, today's stops and End day. Day done shows the day's places, km and time, the XP earned, your level and XP to the next one, and a stamp for each place ticked that day. Same actions as before; Classic and Deccan unchanged.
- Kaach Profile, Settings and history (K3a): in Kaach, Profile is its own screen with your level and its Marathi line, a passport card (XP, a bar to the next level, your latest three stamps and See all) and rows to Saved places, Trip history and Safety, contacts & settings. Settings has a Safety profile group (contacts, medical info, Shake to SOS switch, offline packs) and a Settings group (edit profile, language, theme, trip reminders switch), then Sign out. Places visited, Saved places, Trip history and one trip use the same glass rows over a photo. Same actions as before; Classic and Deccan unchanged. In right-to-left languages the Kaach back arrow now points the right way.
- Kaach Edit profile, Language, Theme, Sign out, Delete account, Terms and Privacy (K3b): Edit profile has your photo with Change photo, name, email, phone and what you like in one glass card, with Save pinned below. Language lists English, Marathi, Hindi and Gujarati as choices with a preview, the Match the state and Show Marathi names switches, and the other Indian languages. Theme shows Kaach, Deccan and Classic as cards (Lighter glass under Kaach). Sign out is a centred card with the SOS note and Delete my account. Delete account lists what goes, says SOS keeps working, and still needs DELETE typed before the red button works. Terms and Privacy are one page with a switch between them. Same actions as before; Classic and Deccan unchanged.
- Kaach states (K4): while a screen loads, Kaach shows its photo with a shimmering glass card (Home does the same while your plan loads). Something went wrong is a glass card with Reload, Go to Home and Emergency? Call 112. Empty and not-found states are one centred card: Explore with no results lists your filters, each removable, and Clear filters; an empty plan offers Open Explore and loads "Old Pune peth walk" into that day; Saved, Places visited and Trip history when empty; a removed place says Place not found with Back to Explore. A live-location link that has ended or isn't valid is a card that keeps Call 112 and Directions / Ambulance 108. On a trip, weak signal at the next stop is a banner at the top, with Help on the map first and the nearest hospital's distance when it is known. New text in all 18 languages. Classic and Deccan unchanged.
- Kaach get started, part 1 (K5a): Splash over Shaniwar Wada with the app's name and its Marathi line; Intro with three swipeable slides, one real Heritage, Temple and Fort place from the catalogue on the first (with its kind, no distance), working English / मराठी / हिन्दी / ગુજરાતી chips, Get started and Log in; Permissions with Location and Motion cards (Allow, then Allowed); Almost there with name, optional email and the Terms tick box; and the first emergency contact with name, relation, +91 number, Pick from my contacts and the preview of the real SOS text. SOS is at the top right on all but Splash. Same actions and checks as before; Classic and Deccan unchanged.
- Kaach get started, part 2 (K5b): Log in, Sign up, Check your messages, Forgot password and Set a new password over Pune's peths at night, each in one glass card with SOS at the top right. Continue with Google, the password eye and Forgot link, password strength bars, the Terms tick box, the six code boxes (typing, pasting and the phone's own code fill still work) and the resend countdown all stay; the Email / Mobile switch and "Log in with a code instead" show only while phone login is on. No Marathi line on these screens. Sign-in itself is unchanged; Classic and Deccan are unchanged.
- Kaach safety settings (K6a): Emergency contacts, Add / Edit contact, Medical info and Offline packs. Restyle only: masked numbers, Call and Edit, the test alert, texting from the phone, one primary contact, Remove with a question first, encrypted medical details, downloads with progress and Delete with Undo all work as before. Classic and Deccan unchanged.
- Kaach SOS and live location (K6b): flat red SOS screens with no photo, blur or motion, and the dark live-location page. Restyle only: the countdown, the 112 call, the alert, live location, texting from the phone and cancelling work as before. "I'm safe" and "Call 112 now" stay in the same place when the countdown ends, so a late tap on "Call 112 now" cannot cancel the SOS. Every Kaach screen now has its own look. Classic and Deccan unchanged.
- Kaach is no longer marked Beta in Settings → App theme. Classic stays the look new visitors see first.

### Changed
- Kaach base look, on every Kaach screen: clear glass with a lit edge instead of dark panels, warmer neutrals, lighter text, and green kept for icons and the buttons that ask for a tap. Background photos stay still, a screen settles once as it opens, and controls inside a panel no longer blur a second time. Text over photos still measures at least 4.5:1, with full glass and with Lighter glass. The SOS screen keeps its bold text. Classic and Deccan unchanged.
- Kaach Home, Explore, Place, Plan and Trip: lists are one panel with thin dividers instead of a box for each row. On Plan and Trip a gold line joins the day's stops, with a ring on the next one, and done is a filled round tick. Start day stays in view above the tabs, and the line that says who can see your location sits above Optimise and Share. Facts under a name no longer end a line with a stray divider, the Home search hint fits, and "In your plan" shows a tick. Classic and Deccan unchanged.
- Kaach Map, Profile, Settings, Emergency contacts, Offline packs, Saved places, Places visited and Trip history follow: one panel per list, icons and round buttons without a box of their own, and your name on its own line under SOS on Profile. Tab labels are at least 11 px on the narrowest phones, and a search hint that is too long ends in dots. Classic and Deccan unchanged.

### Fixed
- Urdu, Sindhi and Kashmiri: a number and its unit keep their order everywhere ("72 KB", "11:30 AM", "2.4 km", "+30 XP" instead of "KB 72"). SOS texts are unchanged.
- Visited stops on Plan (Classic) and visited or skipped stops on Trip (Classic and Deccan) were too faint to read easily. Their text is now full strength; a visited stop keeps its tick and sits on a softer card, a skipped one keeps its strike-through.
- Small phones: the Optimise button on Plan (Classic, in Malayalam and Kannada), "Move to Day 2" on its cards (in Malayalam) and the XP line on Places visited (in Tamil) move to their own line instead of running off the screen.
- Kaach showed one photo for every place of a kind, so Lal Mahal had Shaniwar Wada's photo and every temple had Kasba Ganpati's. The eight places we have a photo of now show their own; the others show an icon for their kind in lists and, when Google has no photo, a general one of Pune on their page. Offline packs for Rajgad, Torna and Lohagad no longer show Sinhagad. A place keeps its photo when it is renamed in the admin console: the API now also sends its catalogue name (`catalogueName`).
- Kaach Plan and Trip: the gold line meets the next stop even when one row is much taller than the other.
- SOS, nearest hospital: a first SOS with no saved position kept saying "Finding the nearest hospital…", and an old saved position in another city could put a hospital there on the screen and in the text to contacts. The search now uses the position the SOS just got. The 112 call, the alert and live location are unchanged.
- Admin System page: a nightly job that only partly worked now says "Partly worked", not "Running".
- Admin site on phones: the page header wraps (search and bell on top, the page's buttons below), and the Users and Admins tables scroll inside their cards instead of widening the page. Every page now fits at 320 px.
- Admin traffic: today's visitors are no longer missing between 00:00 and 00:30 Pune time.
- Deploys: the server removes the images of past releases (only ones no container uses) before and after each update. Before, every release left its images behind until the disk filled and updates failed.
- Kaach forms: tapping a greyed-out main button (Sign up without the Terms ticked, First contact without a name) now says what is missing; before, nothing happened. Placeholder text is readable, fields stay inside their card at 320 px, and in Urdu, Sindhi and Kashmiri switches slide the right way and sizes like "5 KB" read in order.
- Safety wording that was not true, in all 18 languages: Medical info said the details stay on this phone (they are saved to your account and sent to your emergency contacts in an SOS), Emergency contacts said they are alerted before 112 is called (the phone calls 112 first), and Sign out said medical info stays on this phone (it does not).
- Kaach is easier to read (K7): text over photos was often too faint on light parts of a picture, so the glass, the shade over photos, the SOS red and the green buttons are a little darker on every Kaach screen. Text now reaches at least 4.5:1 (3:1 for large titles), measured on the pictures themselves. Small links and round buttons are easier to tap, and text scrolling under a pinned button no longer shows through.
- Kaach on small phones (320 px) with long words, such as Malayalam: buttons wrap instead of running off the screen, tab names fit, and 108, 100 and 1091 stay in view during the SOS countdown. The "Emergency contacts" title no longer runs off the screen in Classic and Deccan either.
- Google's sign-in button no longer sits in a white box on the dark Kaach sign-in screens.
- Kaach opens faster the first time: the twelve theme photos kept for offline use are fetched one at a time after the first screen has settled, and not at all on data saver.
- Kaach landing page at puneexplorer.dev: Pune at dusk behind clear glass panels, with real screenshots of the Kaach app. Press Optimise to see a tangled route redraw itself (131 to 81 minutes), scroll the trip section to watch one phone go from Plan to Walk to Stamp, and switch between the Kaach, Deccan and Classic looks. Content settles in once; only the rain on the offline section keeps moving, and a pause button in the menu (remembered on the device) or the phone's reduce-motion setting stops that too. The Android download with its version and SHA-256 and the email form work as before.

### Security
- Blood group is now encrypted in the database (AES-256-GCM) like allergies, medicines and notes. The API encrypts the ones already saved when it starts. The SOS alert and every screen show it as before.

## [2.0.0-alpha] - 2026-12-11

Pune Explorer: PuneTourGuide merged with RoadSoS, rebuilt in TypeScript. Details are in the merged pull requests on GitHub.

### Added
- New app (React 19 + Vite + TypeScript PWA) in two themes, Classic and Deccan, from the approved designs.
- 18 languages across the whole app, including right-to-left Urdu, Sindhi and Kashmiri.
- SOS from any screen or by shaking the phone: dials 112 itself, works logged out and offline, and texts emergency contacts a live-location link.
- Help nearby: about 2,600 hospitals, clinics, police and fire stations across Pune district from OpenStreetMap, refreshed nightly.
- 52 curated places with Google Maps photos, ratings and opening hours, side quests and food nearby.
- Two-day plans with route optimisation, trip mode with arrival check-ins, live trip sharing and trip history.
- Stamps, XP, levels and a travel passport.
- Accounts: email and password, Google sign-in, mobile OTP, password reset, account deletion.
- Encrypted medical info, shared only in an SOS.
- Landing page at puneexplorer.dev; the app moved to app.puneexplorer.dev.
- Android app (Capacitor): APK download from the website with in-app updates; live location with the screen off; native Google sign-in, contact picker, clipboard and camera.

### Infrastructure
- Tour API: Express 5, Zod, Prisma on PostgreSQL + PostGIS, Redis, BullMQ.
- Production on one Google Cloud server with Docker Compose and Caddy; automatic deploys from GitHub Actions; nightly backups, help-point refresh and data cleanup.
- Branch rules: changes go through `research`; `main` only takes `research`.

---

## [1.1.0] - 2026-10-06

### 🙏 Special Thanks & Contributor Acknowledgements

A heartfelt thank you to all the contributors whose dedication, creativity, and code made **Release v1.1.0** possible!

- **Sanika Darekar ([@sanikadarekar](https://github.com/sanikadarekar))**:
  - **PR #62**: Established robust open-source foundations by creating [`CONTRIBUTING.md`](./CONTRIBUTING.md) with comprehensive development workflows, PR review checklists, and commit standards.
  - Added multi-container `docker-compose.yml` for zero-configuration local PostgreSQL (with PostGIS) and Redis orchestration.
  - Synchronized and updated [`BACKEND.md`](./BACKEND.md) documentation to perfectly align with Prisma schema models and live REST API endpoints.
  - Provided root-level `.env.example` templates and streamlined the local setup instructions.

- **Sourav Suman ([@LEVELING2108](https://github.com/LEVELING2108))**:
  - Implemented live OpenStreetMap (Overpass API) viewport discovery with strict category categorization and word-boundary negative keyword filtering.
  - Added dual node and way spatial centroid processing for accurate heritage structures, parks, and forts.
  - Security hardening: isolated user bookmarks, sanitized Overpass query strings, and added rate limiting.
  - Performance optimizations: code-splitting, backend Gzip compression, and graceful Redis degradation.

- **OpenStreetMap & Overpass Community**:
  - For open geospatial data powering authentic Pune heritage, nature, temple, food, and wellness discovery.

---

### 🚀 What's New & Changed in v1.1.0

#### 🐳 DevOps & Contributor Experience
- **Docker Compose Orchestration**: Spin up PostgreSQL 14 (PostGIS) and Redis with a single command: `docker compose up -d`.
- **Contribution Guidelines**: Added [`CONTRIBUTING.md`](./CONTRIBUTING.md) detailing PR workflows, Git conventions, code styles, and local testing instructions.
- **Environment Templates**: Added root `.env.example` and synchronized `backend/.env.example`.
- **Documentation Overhaul**: Updated `README.md` and `BACKEND.md` with complete architecture maps, service port tables, and API endpoint specs.

#### 🗺️ Map & OpenStreetMap Data Engine
- **Live Viewport Sourcing**: Dynamic Overpass API querying when panning/zooming across Pune.
- **Dual Node & Way Centroids**: Accurately computes geographic centers for large areas such as Shaniwar Wada, Saras Baug, and Sinhagad Fort.
- **Strict Tourist Filtering**: Rejects non-tourist locations (banks, clinics, schools, apartments, generic offices) using word-boundary matching.

#### 🔒 Security & Reliability
- **Isolated User Bookmarks**: Enforced user-specific data isolation for saved spots with authenticated and guest handling.
- **Query Sanitization**: Prevented Overpass query injection with regex escaping.
- **Graceful Redis Degradation**: In-memory fallback and safe operation when Redis is offline.

#### ⚡ Performance & Polish
- **Frontend Code Splitting**: Vite chunk optimization with lazy loading for all primary screens.
- **Gzip & Compression**: Express backend compression and layered in-memory cache.
- **In-App Contributor Recognition**: Interactive Contributor Acknowledgements & Release Notes modal in the Profile screen.

---

## [1.0.0] - 2026-06-30

### Initial Release
- Interactive Leaflet map with Pune tourist spots.
- Dynamic itinerary builder with OSRM TSP route sequence optimization.
- Punekar gamification (levels, badges, and XP tracking).
- Multilingual localization support (English, Marathi, Hindi, Gujarati).
- PWA support with service worker caching.
