import { useTranslation } from 'react-i18next';
import { toggleColors, usePalette } from '../../lib/palette';
import { useKaachStore } from '../../stores/kaach';

/** Kaach only: the small Marathi line under place names, on or off. Saved on this phone only. */
export function MarathiNamesRow() {
  const { t } = useTranslation();
  const p = usePalette();
  const on = useKaachStore((s) => s.marathiNames);
  const setMarathiNames = useKaachStore((s) => s.setMarathiNames);
  const sw = toggleColors(p, on);
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
      <div style={{ flex: '1', display: 'flex', flexDirection: 'column', gap: '2px' }}>
        <div style={{ fontSize: '14.5px', fontWeight: '600' }}>{t('language.marathiNames')}</div>
        <div style={{ fontSize: '12.5px', color: 'var(--muted)' }}>{t('language.marathiNamesHint')}</div>
      </div>
      <button
        type="button"
        role="switch"
        onClick={() => setMarathiNames(!on)}
        aria-label={t('language.marathiNames')}
        aria-checked={on}
        style={{ position: 'relative', width: '52px', height: '32px', border: 'none', padding: '0', background: 'transparent', cursor: 'pointer', flexShrink: '0' }}
      >
        <span className="track" style={{ position: 'absolute', inset: '0', borderRadius: '16px', background: sw.track }} />
        <span className="knob" style={{ position: 'absolute', top: '4px', insetInlineStart: sw.knob, width: '24px', height: '24px', borderRadius: '12px', background: 'var(--surface)', boxShadow: '0 2px 6px rgba(0,0,0,0.25)' }} />
      </button>
    </div>
  );
}
