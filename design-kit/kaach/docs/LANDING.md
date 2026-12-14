# Pune Explorer · Kaach landing page · spec

The approved design is `reference/landing/landing.html` (open it in a browser; it loads photos from `../../assets/photos`).
Screenshots: `landing-desktop.jpg`, `landing-phone.jpg`. Motion: `landing-motion.mp4` (a scroll through the page).
All animation CSS is in `src/styles/kaach-landing-motion.css`, exactly as approved.

Same sections and wording as the current `apps/landing/index.html`, rebuilt on Kaach: each section sits on a real Pune
photo, with glass panels and the Kaach app screens in phone frames. The page is static HTML and CSS (the stack
`apps/landing` already uses). The only script needed in production is the small one in "Production" below.

## 1. Sections

| # | Section | Photo | Content |
|---|---|---|---|
| 1 | Hero | `wada` (Shaniwar Wada at dusk) | "See more of Pune.", Marathi line, lede, white "Open the web app" + glass "Android waitlist", facts with hairlines, Home screen in a phone frame, credit, ribbon of places |
| 2 | Discover | `temple` (Kasba Ganpati) | "What's next to where you're standing.", three kinds, glass card listing six nearby places |
| 3 | Plan | `night` (peths at night) | route map (dashed order added vs white route after Optimise), 131 → 81 min |
| 4 | Trip mode | `mist` (Sinhagad in mist) | "Plan it. Walk it. Stamp it.", Plan, Live trip and Day done screens on a dotted path |
| 5 | Safety | none: flat red | four SOS steps, "Sent" messages, SOS countdown screen, disclaimer |
| 6 | Offline | `monsoon` (ghat road) | Marathi signal warning card, download bar, Offline packs screen |
| 7 | Sign-up | `lake` (Katraj at sunset) | waitlist form, "Open the web app" |
| 8 | Footer | none | team names, GitHub, Privacy, Terms |

## 2. Live wallpaper (layer 1)

Two layers in every photo section, CSS only (transform and opacity, no blur filters):

- `.lw-pin`, inside the photo `.ph`: glows pinned to things in the photo (lamps, the sun, water). It moves with the photo
  drift. Desktop only: on phones the photo crops differently, so it is hidden under 960 px.
- `.lw`, above the scrim and below the content: free motion (embers, smoke, city-light bokeh, fog, rain, birds).

| Section | Pinned (desktop) | Free |
|---|---|---|
| Hero, Shaniwar Wada | dusk sky breathes (`lw-sky` 11 s), two gate lamps flicker (`lw-lamp` ~3 s) | 16 warm embers rise (`lw-ember` 14 to 26 s), a faint light sweep crosses the gate (`lw-sweep` 16 s) |
| Kasba Ganpati | four diya glows flicker | incense smoke rises from two points (`lw-smoke` 16 to 22 s) |
| Peths at night | four street lamps pulse | 16 bokeh lights drift and twinkle (`lw-bokeh` 6 to 12 s) |
| Sinhagad mist | | three fog banks roll in opposite directions (`lw-fog` 70, 95, 120 s) |
| Safety | none: SOS stays flat red | none |
| Monsoon ghat | | rain at two depths (`lw-rain` 1.4 s and 0.8 s; the near layer only on the right, so the text column stays clear), soft veil |
| Katraj lake | sun glow breathes, light glints on the water | three birds glide across the sky (`lw-bird` 46 to 58 s) |

Positions and timings for every glow and particle are in the reference HTML; particle counts drop under 960 px.

## 3. Motion graphics (layer 2)

| Where | What | Timing |
|---|---|---|
| Hero | heading, Marathi line, lede, buttons and facts rise in turn | once on load, 0.05 to 0.54 s delays, 0.9 s each |
| Hero | gold swoosh draws under "Pune." | once, 1.1 s after 0.8 s |
| Hero | phone slides up, then floats | once 1.2 s, then 7 s loop |
| Hero | ribbon of 12 places scrolls across the bottom (gold squares between names) | 48 s loop |
| All phones | float out of step; a soft light sweeps across each screen | 7 s and 9 s loops |
| Discover | blue "you are here" dot pings; the six rows light up in turn | 2.2 s and 12 s loops |
| Plan | gold dot walks the optimised route (SVG `animateMotion`); start point pings; red line strikes "131"; "81" lands | 7 s, 2.4 s, 6 s loops |
| Trip mode | walker moves along the dotted path from Plan to Stamp | 6 s loop |
| Safety | signal ripples spread from the phone; steps 1 to 4 light up in turn; "Sent" messages slide in | 2.6 s, 8 s, 8 s loops |
| Offline | download bar fills, then "Saved offline" appears | 6 s loop |
| Buttons | shine passes over "Notify me" and the hero's main button; arrows nudge | 5 s and 2.6 s loops |

With `prefers-reduced-motion: reduce`, every animation is off, the wallpaper layers and the route dot are hidden, and all
content shows in its final state.

## 4. Production (do these when porting to `apps/landing`)

The design embeds photos in the page so it can be previewed anywhere. A real page must not:

1. **Photos as files.** Serve `assets/photos/*.webp` (with the `.jpg` as fallback) as separate files. The hero photo loads
   eagerly with `fetchpriority="high"`; every other section's photo loads only when the section is near the viewport
   (an `IntersectionObserver` sets the CSS variable or class that holds the background).
2. **Pause what is off screen.** Animations in sections you can't see still cost GPU time and battery on mid-range phones:

   ```js
   // pauses every animation inside a section while it is off screen
   const io = new IntersectionObserver((entries) => {
     for (const e of entries) e.target.classList.toggle("is-off", !e.isIntersecting);
   }, { rootMargin: "200px 0px" });
   document.querySelectorAll("section.pane").forEach((s) => io.observe(s));
   ```
   ```css
   .pane.is-off *, .pane.is-off *::before, .pane.is-off *::after { animation-play-state: paused !important; }
   .pane.is-off .runner { visibility: hidden; }
   ```
3. **Fixed nav.** The design board uses `position:absolute` for the nav and `min-height:900px` for sections; on the real page
   use `position:fixed` and `min-height:100vh` (as the original `index.html` does).
4. **Budgets** on a mid-range Android phone over 4G (Lighthouse, mobile): hero visible (LCP) under 2.5 s, performance 90+,
   accessibility 95+, layout shift (CLS) under 0.1. Check that scrolling stays smooth with all sections in view.
5. **Pause control (recommended, ask first).** WCAG 2.2.2 asks that motion lasting over 5 s can be paused. The approved
   design has no control; a small "Pause motion" button in the nav that adds `is-off` to every section meets it. A calmer
   alternative cut also exists on the design canvas ("Landing page, desktop (calmer)") if the team wants less motion.

## 5. Must not change

- Wording, links (`https://app.puneexplorer.dev/`, privacy, terms) and the waitlist form's real behaviour from the current
  `apps/landing`. The design's form does not send anything; keep the existing submission code.
- SOS section: flat red, no photo, no blur.
- `apps/web`: the landing page job does not touch the app.
