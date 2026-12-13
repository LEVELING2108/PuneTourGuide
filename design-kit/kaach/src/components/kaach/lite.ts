/* Slow-phone fallback (SPEC §7).
 * Blur over moving photos is the most expensive thing in Kaach. On weak devices we swap every glass surface for
 * solid smoke (#141A22 at 92%) and stop the photo drift, by setting <html data-kaach-lite>. The design stays the same.
 */
import { useEffect } from "react";

type LiteSetting = "auto" | "on" | "off";

interface NavigatorHints {
  deviceMemory?: number;
  hardwareConcurrency?: number;
  connection?: { saveData?: boolean };
}

export function isWeakDevice(): boolean {
  if (typeof navigator === "undefined") return false;
  const n = navigator as Navigator & NavigatorHints;
  if (n.connection?.saveData) return true;
  if (typeof n.deviceMemory === "number" && n.deviceMemory <= 3) return true;
  if (typeof n.hardwareConcurrency === "number" && n.hardwareConcurrency <= 4) return true;
  return false;
}

/** Measures frame time for ~1 s once the screen is idle; resolves true if the median frame is slower than 24 ms. */
export function probeJank(durationMs = 1000): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof requestAnimationFrame === "undefined") return resolve(false);
    const times: number[] = [];
    let last = performance.now();
    const start = last;
    const tick = (now: number) => {
      times.push(now - last);
      last = now;
      if (now - start < durationMs) requestAnimationFrame(tick);
      else {
        times.sort((a, b) => a - b);
        resolve((times[Math.floor(times.length / 2)] ?? 0) > 24);
      }
    };
    requestAnimationFrame(tick);
  });
}

function apply(on: boolean) {
  const el = document.documentElement;
  if (on) el.setAttribute("data-kaach-lite", "");
  else el.removeAttribute("data-kaach-lite");
}

/** Call once in RootLayout while the Kaach theme is active. `setting` comes from Settings → Theme → "Lighter glass". */
export function useKaachLite(active: boolean, setting: LiteSetting = "auto") {
  useEffect(() => {
    if (!active) return apply(false);
    if (setting !== "auto") return apply(setting === "on");
    if (isWeakDevice()) return apply(true);
    let cancelled = false;
    const id = window.setTimeout(() => {
      void probeJank().then((slow) => {
        if (!cancelled && slow) apply(true);
      });
    }, 2500);
    return () => {
      cancelled = true;
      window.clearTimeout(id);
    };
  }, [active, setting]);
}
