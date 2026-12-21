import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type LighterGlass = 'auto' | 'on' | 'off';

type KaachState = {
  /** Settings → Theme → "Lighter glass": solid smoke instead of blur (design-kit/kaach SPEC §7). */
  lighterGlass: LighterGlass;
  /** Settings → Language → "Show Marathi names": the small Marathi line under titles and places (SPEC §3). */
  marathiNames: boolean;
  setLighterGlass: (v: LighterGlass) => void;
  setMarathiNames: (v: boolean) => void;
};

/** Kaach settings. Kept on this phone only (no account field), as the kit suggests. */
export const useKaachStore = create<KaachState>()(
  persist(
    (set) => ({
      lighterGlass: 'auto',
      marathiNames: true,
      setLighterGlass: (lighterGlass) => set({ lighterGlass }),
      setMarathiNames: (marathiNames) => set({ marathiNames }),
    }),
    { name: 'pe_kaach' }
  )
);

/** Kaach shows in Settings → Theme. Off in production until the first Kaach screens exist (K1 turns it on). */
export const KAACH_PICKABLE = import.meta.env.DEV;
