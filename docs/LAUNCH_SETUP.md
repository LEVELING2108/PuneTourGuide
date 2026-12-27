# Launch setup checklist

Everything Pune Explorer needs from the outside world, in the order to set it up, with a way to
check each piece really works. Updated at the end of every build phase.

**How to use it:** work top to bottom. Each step lists the features that depend on it, the
settings to fill in, and a **Verify** check you can run for real. Tick the box when it passes.
Development defaults (console SMS, public demo servers) keep everything working locally, but
none of them are allowed in production.

_Last updated: after Phase 8. Every build phase is done. Section 0 is the free student route through this list; sections 1–5 are the full reference._

---

## 0. Free student setup, step by step

The ₹0 route for a student without a credit card. Do the parts in order; each one ends with a check. Where it says **send me**, paste the value in our chat. Secret keys (passwords, API keys, tokens) go only into the server file in Part 5, never into the chat.

| Piece | Service | Cost |
| --- | --- | --- |
| Domain | Name.com `.app` / `.dev` (GitHub Student Pack) | free, 1 year |
| Server (app, safety service, Postgres + PostGIS, Redis, HTTPS) | Google Cloud, e2-medium VM in Mumbai | free-trial credit (ours lasts until 2027-01-19) |
| Building and deploying | GitHub Actions + GitHub Container Registry | free (public repository) |
| Crash reports | Sentry (Student Pack) | free |
| Map tiles | MapTiler free plan | free (non-commercial) |
| Email | Resend free plan | free (3,000 / month) |
| Google sign-in | Google Cloud | free |
| SMS | Twilio trial | free credit |

**Part 1: accounts that take time to approve (do these first)**
1. **GitHub Student Developer Pack:** <https://education.github.com/pack> → *Get student benefits*. Sign in with GitHub, add your college email, and upload your college ID card. Approval takes from a few hours to a few days.
2. **Google Cloud:** <https://console.cloud.google.com> → start the free trial and create a project (ours: `pune-tour-guide`). The trial credit pays for the server.
3. **Twilio:** <https://www.twilio.com/try-twilio>. Sign up, verify your own mobile number, then:
   - Under *Phone Numbers → Verified Caller IDs*, also verify the phone of each person you'll test SOS with. A trial account can only text verified numbers.
   - Get a trial number from the console.
- **Check:** the Google Cloud Console shows your project and the free-trial credit under *Billing*.

**Part 2: once the Student Pack is approved**
1. **Domain:** on the Student Pack page, open **Name.com** → claim the free domain, and pick a `.app` or `.dev` name (e.g. `puneexplorer.app`). **Send me** the name.
2. **Sentry:** on the Student Pack page, open **Sentry** and activate the student plan. Create two projects: *Node.js* (call it `pune-explorer-api`) and *Browser JavaScript* (`pune-explorer-web`). **Send me** the two DSN links. They aren't secret: one ends up in the website's code anyway.

**Part 3: the server (Google Cloud Console)**

Postgres + PostGIS runs on the same server in Docker (no separate database service to pay for); the disk's daily snapshots are its backups.
1. **Create the server:** *Compute Engine → VM instances → Create instance* (enable the Compute Engine API if asked).
   - Name `pune-explorer`, region **asia-south1 (Mumbai)**, zone any, machine **E2 → e2-medium** (2 vCPU, 4 GB), provisioning **Standard** (not Spot).
   - *OS and storage → Change*: **Ubuntu 24.04 LTS, x86/64** (not Arm64, not Minimal), **Balanced persistent disk, 30 GB**. Keep the default snapshot schedule (daily backups).
   - *Networking*: tick **Allow HTTP traffic** and **Allow HTTPS traffic** (not the load balancer health checks: Caddy on the server handles HTTPS). Open the `nic0` interface → *External IPv4 address* → **Reserve static external IP address** (`pune-explorer-ip`).
   - About $33 a month (Mumbai, October 2026), paid from the free-trial credit.
2. **Send me** the external IP. (Ours: `35.200.160.80`.)
- **Check:** the VM shows a green tick in *VM instances*.

**Part 4: DNS and the first build (me, with you)**
1. At Name.com → your domain → *Manage DNS records*, add two `A` records pointing at the server's IP: `@` and `www`.
2. The work happens on the **`research`** branch: every change goes in through a pull request into `research`, and `research` is merged into `main` when the work is complete. Each push to `research` makes GitHub Actions build the app images tagged `research`, and `main` builds `latest`. Watch them under the repository's *Actions* tab.
3. The images are public, because they come from a public repository, so the server can download them without a login. (Checked 2026-10-11: `pune-explorer-app:research` and `pune-explorer-safety:research` are both published.)
- **Check:** <https://dnschecker.org> shows your domain pointing at the server IP, and the repository's *Actions* tab shows a green *Release* run.

**Part 5: set up the server (about 10 minutes)**
1. Connect: *Compute Engine → VM instances* → **SSH** next to `pune-explorer`. A terminal opens in the browser; no key file needed.
2. On the server, run the commands below, using your own domain and email. The script installs Docker, adds swap memory, turns on the firewall and automatic security updates, and creates `/opt/pune-explorer/.env.production` with new random secrets.
   ```
   curl -fsSL https://raw.githubusercontent.com/LEVELING2108/PuneTourGuide/research/deploy/server-setup.sh -o setup.sh
   BRANCH=research bash setup.sh puneexplorer.dev you@example.com
   ```
   It also creates the database password and switches on the Postgres container (`COMPOSE_PROFILES=db`). With a managed database instead, run it with `DB=managed` and set `DATABASE_URL` yourself.
3. **Back up the medical-data key:** run `grep MEDICAL_ENC_KEY /opt/pune-explorer/.env.production` and copy the value into your password manager. Without it, saved medical info can never be read again.
4. Log out (`exit`), log back in, then start everything and load the real data:
   ```
   cd /opt/pune-explorer
   docker compose --env-file .env.production pull
   docker compose --env-file .env.production up -d
   docker compose --env-file .env.production run --rm app node dist/seed.js --force
   docker compose --env-file .env.production --profile jobs run --rm refresh-help
   ```
- **Check:** `https://your-domain/api/v1/health/ready` shows `"ready"`, and `https://your-domain` opens the app on your phone with a padlock.

**Part 6: switch on each service.** Edit `/opt/pune-explorer/.env.production` for the secret ones, then run `docker compose --env-file .env.production up -d` to apply. The **GitHub Variables** (repository *Settings → Secrets and variables → Actions → Variables*) are public values that get baked into the website. After changing any of them, re-run the *Release* workflow (*Actions → Release → Run workflow*).

| Service | What to do | Server file (.env.production) | GitHub Variable |
| --- | --- | --- | --- |
| Map tiles (MapTiler) | Sign up at <https://cloud.maptiler.com> → *API keys* → *New key*. Under allowed HTTP origins, use bare names without `https://` or a port: `puneexplorer.dev` and `localhost` | `MAP_TILE_ORIGINS=https://api.maptiler.com` | `VITE_MAP_TILE_URL=https://api.maptiler.com/maps/streets-v2/256/{z}/{x}/{y}{r}.png?key=YOUR_KEY` (`{r}` gives sharp tiles on phone screens). The map credit is filled in automatically, so don't add a `VITE_MAP_TILE_ATTRIBUTION` variable (its quote marks break the build settings). |
| Crash reports (Sentry) | the DSNs from Part 2 | `SENTRY_DSN=` (the Node one) | `VITE_SENTRY_DSN=` (the Browser one) |
| SMS (Twilio) | Console → *Account info* | `SMS_PROVIDER=twilio`, `SMS_API_KEY=ACxxxx:your_auth_token`, `SMS_SENDER_ID=+1your_twilio_number` | — |
| Email (Resend) | Sign up at <https://resend.com> → *Domains → Add* your domain → add the DNS records it shows at Name.com → *API Keys → Create* | `EMAIL_API_KEY=re_...`, `EMAIL_FROM=Pune Explorer <no-reply@your-domain>` | — |
| Google sign-in | <https://console.cloud.google.com> → new project → *OAuth consent screen* (External; app name, your email, privacy URL `https://your-domain/privacy`) → *Credentials → Create OAuth client ID → Web application* → Authorised JavaScript origins `https://your-domain` | `GOOGLE_CLIENT_ID=...apps.googleusercontent.com` | `VITE_GOOGLE_CLIENT_ID=` (same value) |
| Google Maps (photos, ratings, side quests) | Same Google Cloud project → enable **Places API (New)** and **Routes API** → *Credentials → Create credentials → API key* named `pune-explorer-server`: API restrictions = those two APIs only; application restrictions = *IP addresses* → your server's IP. Set a budget alert (*Billing → Budgets & alerts*, ₹1,000, untick the savings boxes). Then on the server: `docker compose --env-file .env.production exec tour-api npm run google:link` | `GOOGLE_MAPS_SERVER_KEY=AIza...`, optional `GOOGLE_DAILY_CAPS=details=230,nearby=230,photo=150,thumb=250` | — (the key never goes in the website) |
| Privacy contact | an email you read, for data requests (DPDP Act) | — | `VITE_CONTACT_EMAIL=you@...` |

- **Twilio and India:** a trial texts only the numbers you verified, which is fine for a demo. For the public, Indian carriers require DLT registration (step 9). Plan to move to MSG91 then; only the settings change.
- **Check each one** using the **Verify** line of its step below: 7 (map), 19 (Sentry), 9 (SMS), 16 (email), 17 (Google), 17b (Google Maps), 18 (Terms and Privacy).

**Part 7: automatic deploys and monitoring**
1. **Automatic deploys:** every merge into `research` (and later `main`) updates the server by itself, through a separate `deploy` user that can only run Docker.
   - **On the server** (SSH window), create the user and let it use Docker and write the small version file `.env.release`:
     ```
     sudo adduser --disabled-password --gecos "" deploy
     sudo usermod -aG docker deploy
     sudo chgrp deploy /opt/pune-explorer && sudo chmod g+rwx /opt/pune-explorer
     sudo chgrp deploy /opt/pune-explorer/.env.production && sudo chmod 640 /opt/pune-explorer/.env.production
     ```
     (Being in the `docker` group is close to admin rights on that machine; it is still separate from your own account and has no `sudo`.)
   - **On your computer**, make a key used only for deploys, with no passphrase: `ssh-keygen -t ed25519 -N "" -C deploy -f pune-deploy`. It creates `pune-deploy` (private) and `pune-deploy.pub` (public).
   - **On the server**, add the public half (paste the one line from `pune-deploy.pub`):
     ```
     sudo -u deploy mkdir -p -m 700 /home/deploy/.ssh
     echo 'ssh-ed25519 AAAA... deploy' | sudo -u deploy tee /home/deploy/.ssh/authorized_keys
     sudo chmod 600 /home/deploy/.ssh/authorized_keys
     ```
   - **The server's fingerprint** (so GitHub only talks to your server): `ssh-keygen -lf /etc/ssh/ssh_host_ecdsa_key.pub`. Copy the `SHA256:...` part.
   - **Firewall:** *VPC network → Firewall* must have a rule allowing TCP 22 from `0.0.0.0/0` (Google Cloud's `default-allow-ssh`). GitHub's machines have changing addresses.
   - **GitHub → Settings → Secrets and variables → Actions:**
     - Secrets: `DEPLOY_HOST` (server IP), `DEPLOY_USER` (`deploy`), `DEPLOY_SSH_KEY` (the whole text of the private file `pune-deploy`, including the BEGIN/END lines), `DEPLOY_HOST_FINGERPRINT` (`SHA256:...`).
     - Variable: `DEPLOY_ENABLED=true`.
     - Then delete `pune-deploy` from your computer, or keep it in a password manager. Never share it.
   - **How it runs:** the Release workflow builds the images, then writes the exact version into `/opt/pune-explorer/.env.release` and runs `docker compose --env-file .env.production --env-file .env.release pull && up -d`, then waits for `/api/v1/health/ready`. Red run = the last 50 app log lines are in the run.
   - **If the fingerprint is refused** ("ssh: handshake failed"), the server offered a different key type: use `ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub` instead.
   - **Roll back:** GitHub → *Actions → Release* → open an older green run → *Re-run all jobs*. It redeploys that exact version (a re-run skips the branch check below, on purpose).
   - **Branches:** work goes into `research` through PRs; `main` only takes `research`, by a PR merged with *Create a merge commit*. Both deploy to this one server, so the Release run's first job (`guard`) stops a deploy whose branch lacks changes the other branch has (for example a fix committed straight to `main`): merge the other branch in first. CI's `main-from-research` check fails any PR into `main` from another branch.
   - **GitHub rules (once):** *Settings → Rules → Rulesets → New branch ruleset*:
     - `main`: Enforcement *Active*; target branch `main`; turn on *Restrict deletions*, *Block force pushes*, *Require a pull request before merging* (Allowed merge methods: *Merge* only) and *Require status checks to pass* with `main-from-research`, `node`, `safety`, `image`.
     - `research`: target `research`; *Restrict deletions*, *Block force pushes*, *Require a pull request before merging*, *Require status checks to pass* with `node`, `safety`, `image`.
     - Leave *Bypass list* empty unless you need an emergency fix; the checks above are what keep the live server consistent.
   - **By hand** (e.g. GitHub is down): `cd /opt/pune-explorer && docker compose --env-file .env.production --env-file .env.release pull && docker compose --env-file .env.production --env-file .env.release up -d`. Leaving out `--env-file .env.release` runs the newest `research` (or `latest`) images instead.
2. **Uptime alerts:** a free [UptimeRobot](https://uptimerobot.com) monitor on `https://your-domain/api/v1/health/ready`, alerting your email or phone (step 21).
- **Check:** push any small change; within about 10 minutes the *Release* run is green and the site shows it.

**When the trial credit ends:** keep the VM on paid billing (about $33 a month), downsize it, or move the same setup to any server with Docker (step 20). The domain renewal costs about ₹1,000–1,500 a year.

---


## 1. Which feature uses what

| Feature | Database (Postgres + PostGIS) | Redis | Other services |
| --- | --- | --- | --- |
| Log in, sign up, sessions | Users, refresh tokens | Rate limits | — |
| Mobile sign-in (OTP) | Users, one-time codes (hashed) | Resend wait, codes per hour, rate limits | **SMS provider** (OTP template); Twilio for “Call me” |
| Sign in with Google | Users | Rate limits | **Google Identity Services** (OAuth client ID) |
| Forgot / reset password | Users, reset links (hashed) | Rate limits | **Email provider** (Resend) |
| Trip reminders (8 AM email) | Users, plan days | 8 AM schedule (BullMQ), sent-once marks, rate limits | **Email provider** (Resend) |
| Explore, filters, place detail | Places (PostGIS distance), saved places | Places cache, rate limits | — |
| Home weather | — | Weather cache | **Open-Meteo** |
| Explore address search | — | Geocode cache, 1 request/s slot | **Nominatim** (OSM geocoder) |
| Plan, tick → XP + stamp | Itinerary, stamps | — | — |
| Plan → Optimise | Itinerary | Travel-time cache | **OSRM** (car) |
| Map: places / my route | Places, itinerary | Route cache | **Map tiles provider**, **OSRM** |
| Map: help nearby, nearest hospital | Help points (imported from OSM) | Help cache | **Overpass** (nightly import); safety service as fallback |
| Directions (walk / auto) | — | Route cache | **OSRM** (foot + car), **map tiles** |
| SOS: call 112 | — | — | The phone itself (works with no network) |
| SOS: alert contacts | SOS events, contacts, medical (encrypted), SMS log | SMS queue, rate limits | **SMS provider**, **safety service** |
| Live location / tracking page | — | Session + last location, live fan-out | **Safety service** (WebSocket) |
| Share live trip | Trip shares, contacts, SMS log | SMS queue | **SMS provider**, **safety service** |
| Emergency contacts + test alert | Contacts, SMS log | Daily test-alert counter | **SMS provider** |
| Medical info | Medical profile (encrypted with `MEDICAL_ENC_KEY`) | — | — |
| Profile photo | Avatars (WebP bytes) | — | — |
| Offline packs | Places, help points | Pack bundle cache | **Map tiles provider** (only if it allows offline) |
| Works offline (app shell) | — | — | Needs **HTTPS** (service worker) |
| Crash and error reports | — | — | **Sentry** (optional, step 19) |
| Android app | Same as the web app | Same | Google Play (step 23); talks to the same API over HTTPS |

## 2. What is stored where

| Where | What | Notes |
| --- | --- | --- |
| Postgres | Users, places, plans, stamps, contacts, SOS events, trip shares, help points, avatars, SMS delivery log (masked numbers only), medical profile | Medical details, blood group included, are AES-256-GCM encrypted. Back up the database **and** `MEDICAL_ENC_KEY` separately |
| Redis | Rate-limit counters (hashed keys), caches, SMS job queue (job contents encrypted), live-tracking sessions and last location (24 h) | Can be wiped safely; it rebuilds. Without it, limits and caches fall back to one server's memory |
| Phone (browser) | Theme, language, settings, last position, a copy of emergency contacts (for SOS with no network), offline packs (IndexedDB), cached app shell and map tiles | No login tokens are stored in browser storage. The refresh token is an httpOnly cookie (`SameSite=Lax`); a second cookie, `pe_session=1`, only says "signed in" and holds nothing secret |
| Phone (Android app) | The same, plus the refresh token | The token is encrypted with a key in the Android Keystore. App data is excluded from cloud backups and device transfers |
| Logs (your host) | One JSON line per request: time, request id, method, path, status | Never bodies, query strings, tokens, codes or medical data; phone numbers masked. Keep 14–30 days |

---

## 3. Setup steps

### ☐ 1. Domain and HTTPS
**Needed by:** everything. Browsers only allow location, the camera, the service worker (offline) and secure cookies on HTTPS.
- Get a domain and serve the web app and the Tour API from the **same origin** (the API under `/api`), which is how the refresh cookie works. The production image does exactly this; step 20 has two ready-made ways to host it.
- Settings (Tour API): `APP_URL=https://your-domain`, `CORS_ORIGINS=https://your-domain`, `NODE_ENV=production`.
- **Verify:** open the site on a phone. The browser shows a padlock, the location prompt appears on Home, and logging in survives a reload.

### ☐ 2. PostgreSQL with PostGIS
**Needed by:** all data. Ours runs in Docker on the server (`COMPOSE_PROFILES=db`, set up by `server-setup.sh`; migrations run when the app starts). A managed Postgres with the PostGIS extension also works: set `DATABASE_URL` to it.
- Settings: `DATABASE_URL=postgresql://…?schema=public&connection_limit=10&pool_timeout=10`. Keep instances × `connection_limit` under the server's maximum connections, or use PgBouncer (`&pgbouncer=true`).
- Run `npm run prisma:deploy`. This applies every migration, including the PostGIS indexes and triggers.
- **Verify:** `GET https://your-domain/api/v1/health/ready` returns `"db": true`.

### ☐ 3. Redis
**Needed by:** shared rate limits, caches, the SMS queue, live tracking across servers. Required as soon as you run more than one API or safety instance. Ours runs in Docker on the server, password-protected.
- Settings: `REDIS_URL` on **both** the Tour API and the safety service (the same Redis).
- **Verify:** `/api/v1/health/ready` returns `"redis": true`. Then log in with a wrong password 6 times: the 6th attempt returns "Too many attempts", even when retried against a second instance.

### ☐ 4. Secrets
**Needed by:** logins (`JWT_SECRET`) and medical info (`MEDICAL_ENC_KEY`). In production the API refuses to start without them.
- Generate:
  - `JWT_SECRET`: `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`
  - `MEDICAL_ENC_KEY`: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
- ⚠️ Store `MEDICAL_ENC_KEY` in a password manager or secrets vault. **Losing it makes every saved medical profile unreadable.** Never change it without a migration plan.
- **Verify:** the API starts with `NODE_ENV=production`. Save medical info in the app, reload, and it reads back. In the database, `MedicalProfile.allergiesEnc` is unreadable text.

### ☐ 5. Safety service (live tracking, help fallback)
**Needed by:** SOS live location, the tracking page contacts open, Share live trip, and Help nearby outside the imported area. This is the RoadSoS FastAPI app in `services/safety` (it has its own Dockerfile).
- Settings (safety): `REDIS_URL`, `ALLOWED_ORIGINS=https://your-domain`, and optionally `OVERPASS_ENDPOINTS`.
- Settings (web build): `VITE_SAFETY_URL=https://safety.your-domain`, or serve it under `/safety` on the same domain through your proxy, with WebSocket upgrade enabled for `/safety/ws/`.
- **Verify:**
  - `GET /safety/health` returns `healthy`.
  - Start an SOS on phone A (as a test you can cancel; see step 9). Open the tracking link on phone B: the blue dot moves as phone A moves.
  - Tap "I'm safe" on phone A: phone B shows "Sharing has ended".

### ☐ 6. Help points (hospitals, police, fire) from OpenStreetMap
**Needed by:** Help nearby, each place's nearest hospital, the SOS "nearest trauma care" line, and offline packs.
- Run `npm run refresh:help` once after deploy, then **nightly** (`server-setup.sh` adds the cron line). If the download is broken or partial, the existing data is kept.
- Area: all of Pune district plus the highways out of it (Expressway to Panvel, NH48 to Satara, NH60 to Nashik); `HELP_AREAS` in `services/tour-api/src/v1/help/help.service.ts`. Outside it, the app asks the safety service live, which waits up to 20 s per Overpass server and answers within 25 s.
- The public Overpass servers are shared and often slow. For reliability, set `OVERPASS_ENDPOINTS` to a paid or self-hosted Overpass instance; the variable is read by both the import and the safety service.
- **Verify:**
  - The command prints about 1,800+ points, hospitals the largest group.
  - `GET /api/v1/help?near=18.5195,73.8553` lists real hospitals, emergency ones first, and so do Lonavala (`18.75,73.41`) and Satara (`17.68,74.0`), each with `"covered":true`.
  - Spot-check 3 hospitals and their phone numbers against Google Maps or a phone call.

### ☐ 7. Map tiles provider
**Needed by:** Map, Directions, the tracking page, and offline packs (for map tiles).
- The development default is the OpenStreetMap public tile server, which **forbids app traffic and bulk downloading**. Sign up with a provider, for example **MapTiler** or **Stadia Maps**, which have free tiers.
- Settings (web build):
  - `VITE_MAP_TILE_URL=https://api.maptiler.com/maps/streets-v2/{z}/{x}/{y}.png?key=YOUR_KEY`
  - `VITE_MAP_TILE_ATTRIBUTION` with the HTML the provider requires.
  - `VITE_MAP_TILES_OFFLINE=true` **only if** the provider's terms allow offline caching.
- Settings (Tour API): `MAP_TILE_ORIGINS` = the tile host(s), comma-separated, e.g. `https://api.maptiler.com`. The browser refuses tiles from any host not listed (Content-Security-Policy).
- **Verify:**
  - The Map shows tiles with the provider's attribution at the top right.
  - On the Offline packs screen, download "Old Pune peths". With offline tiles enabled the pack no longer says "no map tiles".
  - Then switch on aeroplane mode: the old-Pune map still draws.

### ☐ 8. Routing (OSRM)
**Needed by:** Directions (walk and auto), Optimise, and My route on the Map.
- The defaults are **public demo servers**: `router.project-osrm.org` for car and `routing.openstreetmap.de` for foot. They're for testing only.
- For production, either self-host OSRM with the western-India (`india-latest` or Maharashtra) extract, or use an OSRM-compatible provider.
- Settings (Tour API): `OSRM_URL` (car), `OSRM_FOOT_URL` (walking).
- **Verify:**
  - Directions from Shaniwar Wada to Dagdusheth show a sensible route and ETA in both Walk and Auto.
  - Optimise on a day with a far fort says "saves about N min".
  - If routing is down, Optimise still works and shows "(estimate)".

### ☐ 9. SMS provider
**Needed by:** server texts: SOS alerts to contacts, "I'm safe", Share live trip, the contacts test alert, and phone-number login (OTP).
- **Until a provider reaches every Indian number, the phone does the texting** (the website setting `VITE_SERVER_SMS=false`, the default): after the 112 call SOS opens the messaging app with every contact and the alert filled in, trip shares use the phone's share menu, the test alert opens the messaging app, and phone-number login is hidden. Nothing to set up; the person taps Send. Server SOS texts still go as a backup (a trial or console provider is fine for that).
- **Turning server texts on:** once MSG91 (DLT) or a paid Twilio sender is live, set the GitHub Variable `VITE_SERVER_SMS=true` (and in `.env.production` for local builds), then let Release rebuild and update the app. Phone login comes back and trip shares are texted by the server with delivery status.
- **India (MSG91):** DLT registration is required by law and takes several days. Register your entity and a sender ID, then get one template approved per message type:
  - Login code / OTP (variable: otp). Keep the last line `@your-domain #code` so Android can fill the code in automatically
  - SOS alert (variables: name, link, map, hospital, medical)
  - I'm safe (name, time)
  - Trip link (name, link)
  - Test alert (name)

  The exact message texts are in `services/tour-api/src/v1/notify/messages.ts`.
  - Settings: `SMS_PROVIDER=msg91`, `SMS_API_KEY=<authkey>`, `MSG91_TEMPLATE_OTP`, `MSG91_TEMPLATE_SOS`, `MSG91_TEMPLATE_SAFE`, `MSG91_TEMPLATE_TRIP`, `MSG91_TEMPLATE_TEST`.
- **“Call me” (voice code)** works with Twilio only. With MSG91 the app sends the SMS again and says so.
- **International or testing (Twilio):** `SMS_PROVIDER=twilio`, `SMS_API_KEY=AccountSid:AuthToken`, `SMS_SENDER_ID=+1…`.
- **Local runs never send real texts** (`NODE_ENV` other than `production`), even with live keys in `.env`: texts only go to the API log. To test one real text locally, set `SMS_DEV_SEND=true`, send it, then set it back. Production ignores this setting.
  - Verify: run the API locally with Twilio keys in `.env`, send a test alert, and check the log shows `sms (console)` and no text arrives.
- **Verify (phone texting, the default):**
  - Settings → Emergency contacts → Send: the messaging app opens with every contact and the TEST text; send it and check it arrives.
  - SOS drill with a friend who knows it is a drill (hang up the 112 call before it connects): back in the app, the messaging app opens with the alert, the live link and a map pin; send it and they can open the live map.
  - Plan → Share live trip: the share menu opens with the live link.
- **Verify (server texts, after `VITE_SERVER_SMS=true`):**
  - Log in → Mobile with your own number: the code arrives within seconds and Android offers to fill it in.
  - Settings → Emergency contacts → Send a test alert: your contact's phone receives the TEST message, and the `SmsMessage` table shows `sent`.
  - Then do one real SOS drill with a friend who knows it is a drill (you can hang up the 112 call before it connects): they receive the alert with the live link and the hospital line; tap "I'm safe" and they receive the follow-up.

### ☐ 10. Background worker (when you scale)
**Needed by:** SMS delivery. By default each API server also runs the worker.
- At scale, run `npm run worker -w services/tour-api` (build: `node dist/worker.js`) as its own service and set `RUN_WORKERS=false` on the API servers.
- **Verify:** stop the API worker, send a test alert, and confirm it arrives through the dedicated worker.

### ☐ 11. Weather (Open-Meteo)
**Needed by:** the Home header temperature.
- No key is needed, but Open-Meteo's free API is for **non-commercial use**. If the app earns money, buy their commercial plan (or switch provider in `services/tour-api/src/clients/weather.ts`).
- **Verify:** Home shows today's Pune temperature, matching a weather site to within about 2°.

### ☐ 12. Address search (Nominatim)
**Needed by:** Explore and Map search when the text is not a known place.
- The public Nominatim server allows at most 1 request a second for the whole app (enforced through Redis) and requires a real User-Agent, which is set in `clients/nominatim.ts`; update the contact URL there. For heavy use, switch to a provider such as LocationIQ or MapTiler geocoding.
- **Verify:** search "FC Road" on the Map: it moves to FC Road.

### ☐ 13. Verify the place data
**Needed by:** Explore, Place, Plan and routes. The 52 curated places live in `services/tour-api/src/seed/catalogue.ts`. In production, load them with `node dist/seed.js --force` (Part 5); after adding places, run it again, then `node dist/scripts/link-google-places.js` so the new ones get photos and side quests.
- **Pins:** checked on 2026-10-11 against OpenStreetMap with `npm run check:places -w services/tour-api`. 25 of 26 are confirmed, and 7 were corrected (Empress Garden, Goodluck Cafe, Mahatma Phule Museum, Vetal Tekdi, Pashan Lake, Vishrambaug Wada, Vaishali). **Bedekar Misal** is not in OpenStreetMap: confirm its pin on the spot.
- **Hours:** filled in from current public listings where they were blank. Where sources disagree, or a place has a weekly closed day or a lunch break, only the text is shown, and the app doesn't claim "open now".
- **Still to confirm at the counter or by phone** (public sources disagree):
  - Shaniwar Wada fee: ₹25 in the app; some sources say ₹5 for Indians.
  - Aga Khan Palace fee: ₹25 in the app; it may now be ₹20 online.
  - Lal Mahal: fee and its 1–4 PM break.
  - Bedekar Misal: hours and closed day.
  - Lohagad: entry fee.
- **Verify:** for each place, the hours and fee on the Place screen match the official source, and its pin sits on the real entrance.

### ☐ 14. Translations
**Needed by:** the language setting. The SOS screen and the crash screen are translated into Marathi, Hindi and Gujarati in `apps/web/src/i18n/locales/*.json`. They were reviewed on 2026-10-11, and "emergency" was changed from आणीबाणी / आपातकाल, which mean the political Emergency, to आपत्कालीन स्थिती / आपात स्थिति. **A native speaker should still read each one**, since these are emergency instructions. The rest of the app is English for now.
- **Verify:** Settings → Language → मराठी, then open SOS: a Marathi speaker confirms every line reads naturally and correctly.

### ☐ 15. App install (PWA)
**Needed by:** "Add to Home screen" and opening offline.
- Icons are generated from `apps/web/art/icon-source.png` by `npm run icons` (normal, maskable, Apple and Android sizes). Replace that file and rerun it if the logo changes.
- **Verify:**
  - On Android Chrome, use "Install app": the home-screen icon is the fort tile with no grey corners.
  - Long-press the icon: an **SOS** shortcut appears and opens the SOS screen.
  - Open it in aeroplane mode: Home and SOS open, and SOS still offers to call 112.

---

### ☐ 16. Email provider (password reset)
**Needed by:** Forgot password. Without it, reset emails are only noted in the server log (recipient and subject, never the link).
- Create a [Resend](https://resend.com) account, verify your sending domain (it gives you SPF and DKIM DNS records to add), and create an API key.
- Settings (Tour API): `EMAIL_API_KEY`, `EMAIL_FROM="Pune Explorer <no-reply@your-domain>"`.
- **Verify:** Log in → Forgot? → your email → the email arrives (check that it isn't in spam). The link opens `/reset`, you set a new password, other phones are signed out, and the old link no longer works.

### ☐ 16b. Android waitlist (landing page)
**Needed by:** the "Android waitlist" form on the landing page (`POST /api/v1/waitlist`, same origin, no login). Only the email is stored, lower-cased; a repeat sign-up changes nothing and gets the same answer. 20 sign-ups per hour per IP.
- Nothing to set up: the table comes with the `20261108120000_waitlist` migration on deploy.
- **Launch day:** on the server, `docker compose --env-file .env.production run --rm app node dist/scripts/waitlist-export.js > waitlist.txt` prints the emails not yet sent to. Send the one launch email (Resend, step 16) to exactly that list, then run the same command with `--mark-notified <id>` using the id it printed. Delete `waitlist.txt` afterwards. Rows must be deleted 30 days after that (privacy policy): the nightly cleanup job does it once it lands (next PR); until then nobody is notified, so nothing is due.
- **Verify:** on the landing page, join with your email → "You're on the list"; join again with capitals → same message; on the server the export prints your email once.

### ☐ 17c. Trip mode (Start Day N)
**Needed by:** the Plan tab's Start Day button and the trip screen. Nothing new to set up: it uses the database (migration `20261022120000_trip_mode`, applied when the app starts), the SMS provider for the live-share texts (step 9), and the safety service for live location (step 5).
- **Verify:**
  - Add 2–3 places to Day 1, tap **Start Day 1**: the trip screen shows "Stop 1 of 3"; reload the page and it carries on.
  - Walk to the first place and wait half a minute with the app open: "You've arrived?" appears; Mark visited → next stop, XP and stamp.
  - Turn on aeroplane mode, tick a place: "saved, will sync"; turn it off: the plan shows it ticked within half a minute.
  - Start sharing with a contact whose number your SMS account can't reach (e.g. not verified on a Twilio trial): the trip screen says **Couldn't text** and offers **Send the link yourself**.
  - End day: the summary shows places, XP, km and time.

### ☐ 17d. Trip history
**Needed by:** Profile → Trip history and the "See all your trips" link on the day summary. Nothing to set up: the migration `20261209120000_trip_history` runs when the app starts and fills in the places of trips that already ended (from the stops still in the plan; a trip whose stops were deleted keeps its totals but shows no places).
- **Verify:**
  - Start a day with 2 places, mark both visited, end the day: the summary shows **See all your trips**; tap it and the trip is at the top, with today's date, "2 places", km, time and XP.
  - Open the trip: both places in the order you visited them, with times. Then remove one of them from your plan: the trip still lists it.
  - **Remove from history** → confirm: back on the list, "Trip removed from your history", and your XP and stamps are unchanged.
  - Logged out, Profile → Trip history goes to the login screen and comes back after.
  - Server check (optional): `docker compose --env-file .env.production --env-file .env.release exec -T postgres sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "SELECT count(*) FILTER (WHERE jsonb_array_length(visits) > 0) AS with_places, count(*) AS ended FROM \"DayRun\" WHERE \"endedAt\" IS NOT NULL;"'` shows counts only, no personal data.

### ☐ 17b. Google Maps: photos, ratings and side quests
**Needed by:** the real photo, "★ rating · Open now" line, Side quests and Food nearby on each place, and the side-quest pages. Without it, places show as before (no photo, our own food list).
- Settings (Tour API): `GOOGLE_MAPS_SERVER_KEY`, and optionally `GOOGLE_DAILY_CAPS`. Google's own quotas can't be lowered on a trial account, so these caps (per day, Pune time, counted in Redis) are the hard limit; when one is reached the app hides Google extras until the next day. Details and nearby search stay inside the India free amounts (7,000 a month each). Photos are 400 a day (150 big photos + 250 row thumbnails), so at most about 5,000 paid photos a month (~₹900 at $2.10 per 1,000) on top of the free 7,000. If your server's `.env.production` sets `GOOGLE_DAILY_CAPS` with only `photo=`, thumbnails share that one limit; add `thumb=` to give them their own.
- Link places once, and again after adding places: `npm run google:link -w services/tour-api`. It prints each match; fix a wrong one by editing `googlePlaceId` in the Place table.
- **Verify:**
  - Open Sinhagad Fort: a photo with "Photo: <name>", and "★ 4.6 · … reviews · Open/Closed now" under the name.
  - Scroll down: Side quests (e.g. Sunrise Point, Kalyan Darwaja) and Food nearby, each card with a photo and rating; tap one → its page with hours, address and Open in Google Maps.
  - "Been here?" on a side quest → +10 XP once; Profile → Places visited shows "1 side quest done".
  - In the browser's dev tools, `/api/v1/google/...` responses carry `Cache-Control: no-store` (Google's terms forbid storing their content).

### ☐ 17. Sign in with Google
**Needed by:** the "Continue with Google" buttons on Log in and Sign up. Without it, the button explains that Google sign-in isn't set up.
- In Google Cloud Console → APIs & Services → Credentials, create an **OAuth client ID** of type *Web application*. Add `https://your-domain` (and `http://localhost:5050` for development) to **Authorised JavaScript origins**. Fill in the OAuth consent screen (app name, privacy policy URL).
- Settings: `GOOGLE_CLIENT_ID` (Tour API) and `VITE_GOOGLE_CLIENT_ID` (web build), both set to the same client ID.
- **Verify:**
  - Tap Continue with Google: Google's account chooser opens, and a new account lands on "Add your first contact".
  - Doing it again logs straight in.
  - If you already had an email account with the same Gmail address, it is linked rather than duplicated.

### ☐ 18. Terms, privacy policy and account deletion
**Needed by:** sign-up consent (accounts store `termsAcceptedAt`), India's DPDP Act, Google sign-in's consent screen and the Play Store.
- **Pages:** the app has `/terms` and `/privacy`, linked from Sign up and Almost there. The text in `apps/web/src/content/legal.ts` describes exactly what the app collects, who it is shared with and how long it's kept. Have it reviewed by someone qualified before a public launch, and update `LAST_UPDATED` whenever it changes.
- **Contact:** set `VITE_CONTACT_EMAIL` (GitHub Variable) to the address that handles data requests.
- **Account deletion:** in Settings → Sign out → *Delete my account*, typing DELETE erases the account, contacts, medical info, plans, photo, sessions and SOS records (`DELETE /api/v1/users/me`). Use `https://your-domain/settings/delete-account` as the deletion link in the Play Console.
- **Verify:**
  - `https://your-domain/privacy` shows your contact email.
  - Delete a test account: you can't log in with it again, and its contacts are gone from the phone.

### ☐ 19. Error reporting (Sentry)
**Needed by:** finding out about crashes before users tell you. Optional, and free for a small app.
- Create a [Sentry](https://sentry.io) organisation with two projects: one *Node* (Tour API and worker), one *Browser JavaScript* (web app). The safety service can share the Node one or have a *Python* project.
- Settings: `SENTRY_DSN` (Tour API, worker, safety service), `VITE_SENTRY_DSN` (web build), optionally `SENTRY_ENVIRONMENT`. `RELEASE` (compose) or Render's commit id tags each report with the version.
- What is sent: the error, stack and screen or route. Bodies, headers, cookies, query strings, IP addresses, user details and breadcrumbs are stripped before sending, so tokens, codes, phone numbers and medical data never reach Sentry.
- **Verify:** stop the database for a moment and load Explore.
  - One "unhandled error" event appears in Sentry, showing the route but no request data.
  - The user sees "Something went wrong", and the response's `X-Request-Id` matches the log line.

### ☐ 20. Deploy
One server with Docker serves the app and API from one domain and keeps SOS working if the API is down. Ours is the Google Cloud VM from section 0; any Linux server with 2 GB RAM or more works the same way.

1. Point your domain's DNS `A` record at the server and install Docker.
2. `deploy/server-setup.sh` prepares the server, as in section 0 Part 5. Or copy `deploy/.env.production.example` to `.env.production` and fill it in; every line names its step here.
3. Ready-made images: `docker compose --env-file .env.production pull && docker compose --env-file .env.production up -d`. To build on the server instead (2 GB+ RAM, whole repository): `docker compose -f deploy/docker-compose.prod.yml -f deploy/docker-compose.build.yml --env-file deploy/.env.production up -d --build`.
4. Caddy fetches the HTTPS certificate by itself. The app, the safety service (under `/safety`) and Redis (password-protected, persistent) start, and migrations run automatically. `COMPOSE_PROFILES=db` adds Postgres + PostGIS on the server; `worker` adds a separate SMS worker (then set `RUN_WORKERS=false`).
5. Nightly help import (step 6): add a cron line on the server:
   `30 21 * * * cd /opt/pune-explorer && docker compose --env-file .env.production --env-file .env.release --profile jobs run --rm refresh-help` (`server-setup.sh` adds it for you)
6. More traffic: `... up -d --scale app=3`. Caddy spreads requests, and Redis keeps rate limits and live tracking shared.
7. Backups: step 20b (nightly copy to Cloud Storage plus a restore drill), or a managed Postgres. Keep `MEDICAL_ENC_KEY` separately (step 4).

- **Verify:**
  - `https://your-domain/api/v1/health/ready` returns `{"status":"ready","db":true,"redis":true}`.
  - `curl -I https://your-domain/` shows `Strict-Transport-Security`, `Content-Security-Policy` and `X-Request-Id`.
  - Open the site on a phone, sign up, reload: still signed in.
  - The browser console shows no "Content Security Policy" errors on Home, Map and Log in.

### ☐ 20b. Database backups
**Needed by:** getting your data back after a broken disk, a bad migration or a mistake. The disk's daily snapshot is not enough on its own: it restores the whole server, can lose up to a day, and lives in the same project.
- **What runs:** `deploy/backup-db.sh` every night at 02:00 IST (20:30 UTC). It dumps the database (`pg_dump -Fc`, compressed), checks the dump can be read back and has the key tables, and uploads it to a private Cloud Storage bucket as `db/YYYY-MM-DD_HHMM.dump`. The server's account can add and read backups but **not delete or overwrite** them, so a break-in can't wipe them; the bucket deletes copies after 30 days.
- **Not in the backup:** `MEDICAL_ENC_KEY` and the rest of `.env.production`. Keep both in a password manager: without the key, medical details in any restore can never be read.
- **Set up once (Google Cloud console, project `pune-tour-guide`):**
  1. *Cloud Storage → Buckets → Create*: a unique name (e.g. `pune-explorer-backups-<random>`), region `asia-south1`, class *Standard*, **Enforce public access prevention**, access control *Uniform*. Keep soft delete on (7 days). Then *Lifecycle → Add a rule → Delete object*, age **30** days.
  2. *IAM → Service accounts → Create*: `pune-explorer-vm`. No project roles. Then on the bucket's *Permissions → Grant access*: that account gets **Storage Object Creator** and **Storage Object Viewer** (not Admin).
  3. Late at night: *Compute Engine → VM instances → pune-explorer → Stop* (the site is down for about two minutes; SOS still dials 112 and texts from the phone). *Edit → Service account* = `pune-explorer-vm`, *Access scopes* = **Allow full access to all Cloud APIs** (the account's roles are the real limit). Save, then *Start*. The IP stays the same.
  4. On the server: add `BACKUP_BUCKET=<bucket name>` (and optionally `BACKUP_PING_URL` from a free [Healthchecks.io](https://healthchecks.io) check set to daily) to `.env.production`, copy `backup-db.sh` and `restore-test.sh` from `deploy/` into `/opt/pune-explorer` (`server-setup.sh` does this), and add the cron line: `30 20 * * * /opt/pune-explorer/backup-db.sh >> /opt/pune-explorer/backup.log 2>&1` (`server-setup.sh` adds it when `BACKUP_BUCKET` is set).
- **Alert when a night is missed (recommended):** create a free [Healthchecks.io](https://healthchecks.io) check (period 1 day, grace 2 hours), put its ping URL in `.env.production` as `BACKUP_PING_URL=https://hc-ping.com/…`. The script pings it on start, success and failure, so you get an email when a backup fails *or* never runs (cron gone, server down). Without it a failure only shows in `backup.log`.
- **When it fails:** `tail -n 3 /opt/pune-explorer/backup.log` shows the reason (gcloud's or pg_dump's last error line). `billing account … disabled in state delinquent` means the billing account has no payment method Google can charge automatically (a UPI QR code is not enough): add a card or UPI Autopay in *Billing → Payment overview*, then run `./backup-db.sh` by hand as `deploy`.
- **Restore drill** (after setup, then every few months): `cd /opt/pune-explorer && ./restore-test.sh`. It restores the newest backup into a temporary database, prints row counts next to the live ones, and deletes the copy. The live database is never written to.
- **Real restore** (disaster): stop the app (`docker compose --env-file .env.production --env-file .env.release stop app safety`), download a backup (`gcloud storage cp gs://<bucket>/db/<file>.dump /tmp/r.dump`), then `docker compose --env-file .env.production exec -T postgres sh -c 'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists --no-owner' < /tmp/r.dump`, put the same `MEDICAL_ENC_KEY` back, and start the app again. On a new server: run `server-setup.sh` first, restore, then start.
- **Verify:**
  - `./backup-db.sh` prints `backup ok: gs://…` and the file shows in the bucket.
  - `./restore-test.sh` ends with `RESTORE TEST PASSED`.
  - Next morning `tail backup.log` shows the night's backup (and Healthchecks.io shows a green ping).

### ☐ 20c. Nightly cleanup (data retention)
**Needed by:** the privacy policy's "How long we keep it". Without it, old rows pile up forever.
- **What runs:** `node dist/scripts/cleanup.js` every night at 03:30 IST (22:00 UTC), after the backup (02:00) and the help import (03:00). It deletes, and logs only counts:
  - login codes and password-reset links a day after they expire (or are used)
  - sessions 30 days after they expire or are signed out
  - trip shares 30 days after they end (or 30 days after starting, if never ended)
  - text delivery records after 90 days
  - waitlist emails 30 days after the launch email (`notifiedAt`)
  - **never** SOS events: they stay until the account is deleted.
- **Set up once on the server:**
  1. Optional, recommended: a second [Healthchecks.io](https://healthchecks.io) check `pune-explorer cleanup` (period 1 day, grace 2 hours); add `CLEANUP_PING_URL=https://hc-ping.com/…` to `.env.production`.
  2. Preview first (deletes nothing): `cd /opt/pune-explorer && docker compose --env-file .env.production --env-file .env.release --profile jobs run --rm cleanup node dist/scripts/cleanup.js --dry-run`
  3. Add the cron line (`server-setup.sh` adds it for you): `0 22 * * * cd /opt/pune-explorer && docker compose --env-file .env.production --env-file .env.release --profile jobs run --rm cleanup >> /opt/pune-explorer/cleanup.log 2>&1` Jobs use `.env.release` (written by each deploy) so they run the deployed version of the app, not an old copy.
- **Verify:** the next morning `tail -n 8 /opt/pune-explorer/cleanup.log` shows six `[cleanup] …: deleted N` lines and no `FAILED`; the Healthchecks check is green.

### ☐ 21. Logs and uptime
- Logs are JSON on standard output: your host's log viewer (`docker compose logs app`) is enough to start. Search by `reqId` to follow one request. Set `LOG_LEVEL=info` (or `warn` to reduce volume).
- Add a free uptime monitor (UptimeRobot, Better Stack) on `https://your-domain/api/v1/health/ready` and `https://your-domain/safety/health`, alerting your phone.
- Lines to set alerts on: `"No SMS provider configured"`, `"sms queue unavailable"`, `"Redis unavailable"`, and any `"level":50` (error) spike.
- **Verify:** stop the safety service for two minutes: the uptime monitor alerts you, and SOS in the app still dials 112.

### ☐ 22. Load test before launch
- Run against **staging**, never production: production limits each IP to 600 API calls a minute, so a single test machine mostly measures the limiter.
  `BASE=https://staging.your-domain CONNECTIONS=100 DURATION=60 npm run load-test`
- It hits Explore near me, place detail, Help nearby and the health check, with locations spread around Pune, and fails if p97.5 latency goes over 500 ms or any request errors.
- Reference: one API instance on a laptop handled about 600 Explore requests a second at p97.5 = 176 ms (50 connections), and about 2,300 a second for Help nearby. Use your staging numbers to choose the instance size and count.
- **Verify:** the script prints `PASS` and the server logs show no errors during the run.

### ☐ 23. Android app (APK from the website; Google Play later)
**Needed by:** people who prefer an installed app. It is the same web build inside Capacitor (`apps/web/android`), with the login token in the Android Keystore.
1. Install Android Studio (it brings the SDK and Java), then `cp apps/web/.env.android.example apps/web/.env.android` and set your HTTPS domain in it.
2. Allow the app's origin: add `https://localhost` to `CORS_ORIGINS` (Tour API) and to `ALLOWED_ORIGINS` (safety service).
3. Test build: `npm run android:apk -w apps/web` → `apps/web/android/app/build/outputs/apk/debug/app-debug.apk`. Install it on a phone.
4. Release:
   - Create an upload key once (command in `apps/web/android/keystore.properties.example`) and back up the `.jks` file and its passwords: every Play update needs them.
   - Then run `npm run android:release -w apps/web` to produce `app-release.aab`.
   - Upload it in the Play Console. That requires a developer account (one-time fee) and a privacy policy URL (step 18).
   - Declare location use in the Data safety form.
5. Before the first upload, decide the package name in `apps/web/capacitor.config.ts` and `android/app/build.gradle` (now `com.puneexplorer.app`). **It can never change afterwards.**
6. Google sign-in in the app. Google blocks its web sign-in inside apps, so the app opens the phone's own Google account picker. It asks for an ID token for the website's client, so the Tour API needs no change. Do this once:
   - Get the signing key's SHA-1. In PowerShell, in the folder with the key:
     `& "C:\Program Files\Java\jdk-21\bin\keytool.exe" -list -v -keystore pune-explorer.jks -alias pune-explorer`
     and copy the `SHA1:` line.
   - Google Cloud console → *APIs & Services → Credentials → Create credentials → OAuth client ID → Android*. Package name `com.puneexplorer.app`, SHA-1 from above. Save. Nothing from this client goes into the app or the server: Google only checks it exists.
   - Test builds (debug APKs) are signed with another key. To test sign-in on them, add a second Android client with the debug SHA-1 (`cd apps/web/android; ./gradlew signingReport`).
   - The **Android APK** workflow builds with the repository variable `VITE_GOOGLE_CLIENT_ID` (the website's one); for local builds put the same value in `.env.android`.
   - Google Play (A3) re-signs apps with its own key: add a third Android client with the SHA-1 from Play Console → *App integrity* then.
   - **Verify:** in the installed app, **Continue with Google** opens the phone's account list and signs you in. "Google sign-in didn't work" means the Android client is missing or its SHA-1 is wrong.
7. Live location keeps going with the screen off (SOS and live trip):
   - The app runs a small location service with an ongoing "Live location shared" notification and a Stop button. The browser's location stops when the phone locks, so the app no longer relies on it.
   - Permissions it asks for: location while the app is in use (as before) and, on Android 13 and newer, notifications. It does **not** ask for "Allow all the time".
   - If location or notifications are refused, sharing still runs as before, but only while the app is on screen.
   - Play Console: declare a foreground service of type "location" (Policy → App content → Foreground service permissions). Give the reason "the person shares their live location with their emergency contacts during an SOS or a trip they started", plus a short video of starting and stopping it.
   - Sharing from the app (track link) opens Android's own share sheet.
8. Download from the website (no Play account needed). Do this once, then release whenever you like:
   - **Create the signing key, once.** In PowerShell:
     `& "C:\Program Files\Java\jdk-21\bin\keytool.exe" -genkeypair -v -keystore pune-explorer.jks -alias pune-explorer -keyalg RSA -keysize 4096 -validity 10000`
     Pick a strong password and give the same one when asked for the key password. Answer the name questions as you like (they are shown in the certificate).
   - **Back it up now.** Put `pune-explorer.jks` and the password in your password manager. Every update must be signed with this key: if it is lost, every installed app has to be uninstalled before a new one fits, and it is also the key Google Play will use (A3). Never commit it.
   - **Add 4 repository secrets** (GitHub → Settings → Secrets and variables → Actions → New repository secret):
     - `ANDROID_KEYSTORE_B64`: run `[Convert]::ToBase64String([IO.File]::ReadAllBytes("pune-explorer.jks")) | Set-Clipboard` in the folder with the key, then paste.
     - `ANDROID_KEYSTORE_PASSWORD` and `ANDROID_KEY_PASSWORD`: the password.
     - `ANDROID_KEY_ALIAS`: `pune-explorer`.
   - **Release:** GitHub → Actions → **Android APK** → Run workflow, branch `main`, optional notes. It builds, checks the signature and publishes `android-v1.0.N` plus the fixed `android` release. `https://puneexplorer.dev/android` then serves the new APK, the landing page shows **Download for Android**, and installed apps offer the update on their next start (within an hour).
   - **Force an update** (only when an old app would break, e.g. a removed API): set `ANDROID_MIN_VERSION_CODE` in `.env.production` to the oldest versionCode that still works (shown on each release page) and restart the app container. Older apps then show **Please update** with **Open SOS**; SOS keeps working.
   - Test builds you installed yourself (debug APKs) are signed with another key: uninstall them once before installing a downloaded APK.
- **Verify** (all were checked on an Android 14 emulator against a local production build):
  - Log in, close the app completely, reopen: still signed in.
  - Profile → Sign out → reopen: signed out.
  - Hardware back walks back through screens.
  - SOS → after the countdown the dialer opens with 112.
  - Allow location: Home and Help nearby use the phone's position.
  - Trip → share live trip, then lock the phone for a minute: the person following the link keeps seeing it move. The notification shows "Live trip" with Stop.
  - Turn mobile data off for 20 s and back on: the dot catches up within a few seconds.
  - Swipe the app away from Recents: the notification stays and sharing continues.
  - Tap Stop in the notification: the notification goes and the follower's map stops moving. In the app the live trip shows as off (if the app was swiped away, this happens when it is next opened).
  - SOS (on a test contact) with the screen locked after the dialer opens: the contact's map keeps moving.
  - After a release: `https://puneexplorer.dev/android` downloads `pune-explorer.apk`, and the landing page shows its version, size and SHA-256.
  - Install it on a phone, then release again: on the next start the app shows **Update available**; Update downloads it and it installs over the old one, still signed in.
  - `curl https://app.puneexplorer.dev/api/v1/app-config` shows the newest version under `data.android.latest`.

---

### ☐ 24. Landing page on the main address, app on `app.` (host split)
**Needed by:** the landing page at `https://DOMAIN/` (`apps/landing`, shipped inside the app image). The app moves to `https://app.DOMAIN/`; `/api` and `/safety` keep working on both addresses.
**How it works:** with `LANDING_HOST=DOMAIN`, the app shows the landing page on that host and sends every other page there (texted `/track/…` links, reset emails, bookmarks) with a permanent redirect to the same path on `APP_URL`. Phones that installed the app from `DOMAIN` get the **bridge** (`apps/landing/sw.js`): it replaces the old app's cached copy with an offline page that still calls 112 and texts the emergency contacts saved on that phone; online, their icon opens the landing, which forwards them to `app.DOMAIN/?install=1` to install again. **Undo:** remove `LANDING_HOST` and set `APP_URL` back, then `docker compose … up -d app`.
- **Phase A, app also on `app.` (nothing changes for users):**
  1. DNS: an `A` record `app` → the server's IP. Check: `nslookup app.DOMAIN` shows the IP.
  2. Google Cloud → APIs & Services → Credentials: OAuth client → *Authorized JavaScript origins* add `https://app.DOMAIN`. Maps **browser** key → *Website restrictions* add `https://app.DOMAIN/*`. MapTiler key → *Allowed HTTP origins* add `app.DOMAIN`.
  3. Server: `cd /opt/pune-explorer && sudo cp Caddyfile Caddyfile.bak && sudo curl -fsSL https://raw.githubusercontent.com/LEVELING2108/PuneTourGuide/research/deploy/Caddyfile -o Caddyfile && docker compose --env-file .env.production --env-file .env.release restart caddy`
  4. `.env.production`: `CORS_ORIGINS=https://DOMAIN,https://app.DOMAIN` (the API refuses browser requests from any address not listed, even its own), then `docker compose --env-file .env.production --env-file .env.release up -d app`.
  5. Verify: `https://app.DOMAIN/` opens the app with a valid certificate; map tiles load; you can sign in (password and Google) and save a contact there.
- **Phase B, the switch (at night):**
  1. `.env.production`: `LANDING_HOST=DOMAIN` and `APP_URL=https://app.DOMAIN` (texts and reset emails now link to `app.`).
  2. `docker compose --env-file .env.production --env-file .env.release up -d app`
- **Verify after the switch, in this order:**
  - On `app.DOMAIN`, logged out and in flight mode: SOS opens and dials 112. Logged in once online, then offline: SOS texts the contacts.
  - On a phone that had the app installed from `DOMAIN`: online, the icon opens the landing and goes on to `app.DOMAIN/?install=1` with "Install Pune Explorer again"; offline, it shows *Emergency* with *Call 112* and *Text my contacts*.
  - `https://DOMAIN/track/<an old id>` and `https://DOMAIN/privacy` move to `app.DOMAIN`; a new trip share or SOS text links to `app.DOMAIN/track/…`; a password-reset email links to `app.DOMAIN/reset`.
  - Landing waitlist form: "You're on the list".
- **Tell testers:** open the app once online, install it again from the prompt, sign in again, then remove the old icon.

### ☐ 25. Trip reminders (8 AM email)
**Needed by:** the *Trip reminders* toggle in Settings. **How it works:** every day at 8:00 Pune time the app's background worker (inside the API, or `npm run worker` with `RUN_WORKERS=false` on the API) emails each person with the toggle on, an email address, and a plan day dated today that still has stops to do: the stops, nearest hospitals, a weak-signal note for forts, 112, and a **Stop trip reminders** link (also one-click in Gmail / Outlook). The schedule lives in Redis, so however many instances run it sends once; each day is marked sent in Redis, so a restart or retry never sends twice. Nothing to set up beyond the email provider in step 16 (`EMAIL_API_KEY`, `EMAIL_FROM`); without a key the emails only appear in the log.
- **Limits:** Resend's free plan allows 100 emails a day and 3,000 a month. Past that, upgrade the plan before turning reminders on for many people.
- **Verify:**
  1. Turn on *Trip reminders* in Settings (an account with an email) and add a stop to Day 1.
  2. Next morning after 8:00: the email arrives, subject "Today: …". Server log: `docker compose --env-file .env.production --env-file .env.release logs app --since 2h | grep "trip reminders"` shows `sent: 1`.
  3. Tap *Stop trip reminders* in the email, then the button: the page says "Trip reminders are off", and the toggle in Settings is off.

### ☐ 26. Admin console (admin.DOMAIN)
**Needed by:** the admin console (design-kit/kaach/admin/docs/ADMIN.md), built in steps A1 to A6. **How it works:** admins have their own accounts (password + a 2-step code from an authenticator app), their own tokens (`ADMIN_JWT_SECRET`, 30 minutes, at most 12 hours per sign-in) and four roles (Owner, Admin, Support, Viewer). Every sign-in, profile view and action is written to an audit log that the database refuses to edit or delete. No admin page can see live locations, emergency contacts or medical details. Without `ADMIN_JWT_SECRET` every admin route answers 503.
- **Do this once the admin website (A3) is merged and deployed:**
  1. DNS first: an `A` record `admin` pointing at the server IP (same as `app`). Check it answers: `nslookup admin.DOMAIN`.
  2. `.env.production`: add `ADMIN_JWT_SECRET` (new random value, different from `JWT_SECRET`; command in the example file), `ADMIN_URL=https://admin.DOMAIN` and `ADMIN_HOST=admin.DOMAIN` (the API then accepts browser calls from `https://admin.DOMAIN` without adding it to `CORS_ORIGINS`). Store the secret in your password manager.
  3. Caddy (it gets the HTTPS certificate for `admin.DOMAIN` by itself once DNS points here): `cd /opt/pune-explorer && sudo cp Caddyfile Caddyfile.bak && sudo curl -fsSL https://raw.githubusercontent.com/LEVELING2108/PuneTourGuide/research/deploy/Caddyfile -o Caddyfile && docker compose --env-file .env.production --env-file .env.release restart caddy`
  4. Restart the API: `docker compose --env-file .env.production --env-file .env.release up -d app`
  5. Create the Owner (you): `docker compose --env-file .env.production --env-file .env.release run --rm app node dist/scripts/admin-owner.js --email YOU@EXAMPLE.COM --name "Your Name"`. It prints a setup link valid 24 hours. Open it on your computer, scan the QR code with an authenticator app (Google Authenticator, Microsoft Authenticator, Aegis), choose a password of 12+ characters and enter the first code. Never paste the link anywhere.
- **Optional, monitors on the System page:** in UptimeRobot, *My Settings → API Settings → Read-Only API Key → Create*. Put it in `.env.production` as `UPTIMEROBOT_API_KEY=` and restart the API. It can only read monitors, never change them. Without it the System page shows the server's own checks only.
- **Charts:** the admin charts are filled by a job at 00:30 Pune time inside the API (nothing to schedule). The first run also fills the 30 days before it from what the database still holds; sign-ins older than 30 days and texts older than 90 days are already deleted by the nightly cleanup, so early days show fewer active users and texts.
- **Lost phone or password:** run the same command with `--new-link` instead of `--name`. The old password and 2-step code stop working and every admin session ends.
- **Verify:** `curl -s -o /dev/null -w "%{http_code}\n" https://admin.DOMAIN/api/v1/admin/me` prints `401` (before step 2 it prints `503`). `curl -sI https://admin.DOMAIN/ | grep -i x-robots-tag` prints `noindex, nofollow`, and `https://app.DOMAIN/signin` still shows the app, not the console. After setup, signing in asks for the password, then the code; the same code a second time is refused. Every page opens from the menu, and reloading a page keeps you signed in (for up to 12 hours).
- **Verify the user actions (A4), with a test account of your own, never a real user's:** nothing new to set up; the database change runs with the deploy, and emails use the key from step 16. (1) Users → the row's "…" menu → *Suspend account*, 24 h: signing in to the app with that account says "Your account is paused", and the SOS screen still opens and offers 112 (do not place the call). (2) *Restore account*: signing in works again. (3) *Send password reset*: the email arrives and the link works once. (4) *Reveal email*: it hides after 60 seconds. (5) *Export CSV*: the file has no emails or phone numbers. (6) Audit & roles lists all five with your reasons.
- **Verify places (A5a):** nothing new to set up; the database change runs with the deploy and every existing place stays published. (1) Places & data → open a place → change the entry fee → *Save changes*: the app shows the new fee straight away and the place's History lists your change. Change it back. (2) *Add place* → fill in a test place → *Save draft*: searching for it in the app finds nothing. Then *Delete draft* (a published place can only be hidden, never deleted, so don't publish a test place). (3) Pick a quiet place, *Hide place*: it leaves Explore and search; *Show in the app again* brings it straight back. (4) Audit & roles → *Places* lists each step. After this, `node dist/seed.js --force` (Part 5) no longer undoes anything changed here.
- **Verify user reports (A5b):** nothing new to set up; the database change runs with the deploy. (1) In the app, signed in, open a place → *Report a problem* → pick *Entry fee is wrong* → *Send report*: the place says "We're checking it". (2) Admin site → Places & data → *User reports* shows it → *Fix*, change the fee, *Save changes*, then *Mark fixed* with *Thank them* ticked. (3) Reopen the place in the app: "Fixed after your report · +5 XP". (4) Audit & roles lists "Fixed what people reported".
- **Verify admins and roles (A6a), signed in as the Owner:** nothing new to set up; the database change runs with the deploy, and invites use the email key from step 16. (1) Audit & roles → *Invite* → a second email address of your own, *Viewer* → *Send invite*: open the emailed link in a private window, set a password and the 2-step code. That window shows no Users page. (2) In your own window: their row → *Change role* → *Support*: the other window can open Users after a reload. (3) *Support* in the table → switch *Reveal email or phone* off → *Save role*: the Reveal buttons are gone for them. Switch it back on. (4) Their row → *Disable*: the other window is signed out on its next click. Never paste a setup link into chat: whoever opens it first becomes that admin.
- **Verify the bell and search (A6b):** nothing new to set up; the database change runs with the deploy. (1) In the app, signed in, open any place → *Report a problem* → *Wrong hours* → send. Within a minute the bell has a dot and Places & data in the menu shows 1. Open the bell: *New report: (that place)* opens the place; dismiss the report there. *Mark all read* clears the dot. (SOS alerts show the same way under Safety; don't send a real SOS to test it.) (2) Press `/` on any page and type a user's first name: they show under Users; Enter opens their profile. Type a place name: it shows under Places. (3) Type an email address: nothing is looked up; the row *Find the user with this email* opens Users, and the audit log then has one *Searched users by contact* entry. (4) Signed in as a Viewer, the search box offers no Users or Places.

## 4. Settings not used yet
`CLOUDINARY_URL` (avatars are stored in Postgres instead) can stay empty. `WEATHER_API_KEY` and `GEMINI_API_KEY` belonged to the pre-2.0 API and are no longer read; remove them from `.env.production` if they are there.

## 5. Notes for your proxy and security headers
- If the safety service runs on a **different domain** from the app, set `SAFETY_PUBLIC_URL` (Tour API, for the Content-Security-Policy) and `VITE_SAFETY_URL` (web build) to its address. It must support WebSockets.
- The Content-Security-Policy allows Google sign-in (`accounts.google.com/gsi`), Sentry, and the tile hosts in `MAP_TILE_ORIGINS` (step 7). The one inline script (theme before first paint) is allowed by its hash, computed from the build at start-up, so no `unsafe-inline` is needed for scripts.
- Caching: files under `/assets/` are cached for a year (their names change every build); `index.html`, `sw.js` and `manifest.json` are re-checked on every visit, so a deploy reaches phones on their next open. A CDN in front must keep these headers.
- Your proxy must pass `X-Forwarded-For` (exactly one proxy hop is trusted) and may pass `X-Request-Id`; the API reuses it in its logs.
- Cookies are `SameSite=Lax`. Only if the web app and API end up on **different sites** set `COOKIE_SAMESITE=none` and list the web origin in `CORS_ORIGINS`.
- Fonts are served by the app itself (no Google Fonts), so nothing extra is needed for them.
