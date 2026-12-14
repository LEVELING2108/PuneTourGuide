# Prompt for Claude Code: Kaach landing page (optional, separate job)

Copy this whole folder into the repo as `design-kit/kaach/` first, then paste the prompt below. This job changes only
`apps/landing`. It is separate from the app theme in `PROMPT.md`.

---

You are rebuilding the Pune Explorer landing page (`apps/landing`: static `index.html`, `styles.css`, `sos-offline.html`)
in the Kaach style, from the approved design in `design-kit/kaach/`:

- `docs/LANDING.md`: sections, the live wallpaper, every motion graphic with timings, and the production rules. **Read it first.**
- `reference/landing/landing.html`: the approved page (open it in a browser), `landing-desktop.jpg`, `landing-phone.jpg`,
  and `landing-motion.mp4` for how it moves.
- `src/styles/kaach-landing-motion.css`: the exact animation CSS.
- `assets/photos/`: the 12 photos as WebP and JPEG.

## How to work

1. **Explore first, change nothing.** Read LANDING.md, the reference page and the current `apps/landing` files (how it is
   built and deployed, the waitlist form's submission code, the offline SOS page, meta tags, fonts). Write a short plan:
   which files change, where photos go, how the form keeps working. **Stop and show me the plan before editing.**
2. Work on a new branch `feat/kaach-landing`. Don't commit or push until I say so.
3. Build it as static HTML and CSS like today. Keep the current wording, links, form behaviour and `sos-offline.html`.
4. Apply every rule in LANDING.md §4: photos as separate lazy-loaded files, the off-screen pause script, fixed nav,
   and the performance budgets. Ask me before adding the pause button (§4.5).
5. Check at 1440×900 and 390×844 against the reference screenshots, with reduced motion on and off, and run Lighthouse
   (mobile). Tell me the scores and what differs.

## Must not change

- `apps/web` (the app), the waitlist's real submission, the offline SOS page's behaviour.
- The SOS section stays flat red with no photo and no blur.
- Secrets: never read or print `.env` values.
