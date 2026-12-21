import type { Config } from 'tailwindcss';

/** Kaach preset (design-kit/kaach/design/tailwind.kaach.cjs): `kaach-*` colours and `k-*` sizes. The values point at
 *  the variables in src/styles/kaach-tokens.css, so they only resolve under <html data-theme="kaach">. */
export default {
  theme: {
    extend: {
      colors: {
        kaach: {
          night: "var(--k-night)",
          ink: "var(--k-ink)",
          paper: "var(--k-paper)",
          "paper-2": "var(--k-paper-2)",
          "paper-3": "var(--k-paper-3)",
          glass: "var(--k-glass)",
          "glass-2": "var(--k-glass-2)",
          edge: "var(--k-glass-edge)",
          smoke: "var(--k-smoke)",
          "smoke-2": "var(--k-smoke-2)",
          solid: "var(--k-solid)",
          act: "var(--k-act)",
          sos: "var(--k-sos)",
          "sos-top": "var(--k-sos-top)",
          "sos-deep": "var(--k-sos-deep)",
          ok: "var(--k-ok)",
          xp: "var(--k-xp)",
        },
      },
      fontFamily: { kaach: ['"Mukta"', "system-ui", "sans-serif"] },
      fontSize: {
        "k-s": ["13px", { lineHeight: "1.4" }],
        "k-m": ["16px", { lineHeight: "1.45" }],
        "k-l": ["19px", { lineHeight: "1.4" }],
        "k-xl": ["23px", { lineHeight: "1.2" }],
        "k-2xl": ["28px", { lineHeight: "1.1" }],
        "k-3xl": ["33px", { lineHeight: "1.08" }],
        "k-4xl": ["40px", { lineHeight: "1.05" }],
      },
      borderRadius: { "k-control": "12px", "k-surface": "24px" },
      transitionTimingFunction: { "k-out": "cubic-bezier(.16,1,.3,1)" },
      transitionDuration: { "k-micro": "120ms", "k-short": "220ms", "k-sheet": "460ms", "k-photo": "560ms" },
      backdropBlur: { "k-glass": "22px", "k-frost": "34px" },
    },
  },
} satisfies Partial<Config>;
