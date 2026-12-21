import { useTranslation } from 'react-i18next';
import { PHOTOS } from '../../components/kaach';
import { useKaachStore, type LighterGlass } from '../../stores/kaach';

const LIGHTER: LighterGlass[] = ['auto', 'on', 'off'];
const LIGHTER_KEY = { auto: 'theme.lighterAuto', on: 'theme.lighterOn', off: 'theme.lighterOff' } as const;

/**
 * The Kaach option on Settings → Theme, plus its "Lighter glass" setting (saved on this phone only).
 * The preview shows Kaach itself (photo under dark glass), so its colours are fixed, as the Deccan preview's are.
 */
export function KaachThemeCard({ checked, onPick, bd, ring, shadow }: { checked: boolean; onPick: () => void; bd: string; ring: string; shadow: string }) {
  const { t } = useTranslation();
  const lighterGlass = useKaachStore((s) => s.lighterGlass);
  const setLighterGlass = useKaachStore((s) => s.setLighterGlass);
  return (
    <>
      <button
        className="opt"
        role="radio"
        aria-checked={checked ? 'true' : 'false'}
        onClick={onPick}
        style={{ display: 'flex', flexDirection: 'column', gap: '12px', padding: '12px', borderRadius: '22px', border: `2px solid ${bd}`, background: 'var(--surface)', boxShadow: shadow, textAlign: 'start', cursor: 'pointer', fontFamily: 'var(--font-body)' }}
      >
        <div
          aria-hidden="true"
          style={{ position: 'relative', height: '112px', borderRadius: '14px', overflow: 'hidden', background: `#0A0C0F url(${PHOTOS.wada.webp}) ${PHOTOS.wada.position} / cover no-repeat` }}
        >
          <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(10,12,15,0) 30%, rgba(10,12,15,0.7) 100%)' }} />
          <div
            style={{ position: 'absolute', insetInline: '10px', bottom: '10px', padding: '8px 12px', borderRadius: '14px', background: 'rgba(20,26,34,0.62)', border: '1px solid rgba(255,255,255,0.14)', color: '#F7F8FA', fontFamily: "'Mukta', sans-serif", lineHeight: 1.15 }}
          >
            <div style={{ fontSize: '15px', fontWeight: 600 }}>Shaniwar Wada</div>
            <div lang="mr" style={{ fontSize: '12px', color: '#A9B0BA' }}>शनिवार वाडा</div>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '0 4px' }}>
          <div style={{ flex: '1' }}>
            <div style={{ fontSize: '15.5px', fontWeight: '600', color: 'var(--ink)' }}>
              {t('profile.kaach')} <span style={{ fontSize: '11.5px', fontWeight: 600, color: 'var(--muted)', border: '1px solid var(--line)', borderRadius: '8px', padding: '1px 6px', marginInlineStart: '4px' }}>{t('language.beta')}</span>
            </div>
            <div style={{ fontSize: '12.5px', color: 'var(--muted)' }}>{t('theme.kaachSub')}</div>
          </div>
          <span className="radio" style={{ width: '22px', height: '22px', borderRadius: '11px', boxSizing: 'border-box', border: ring, background: 'var(--surface)' }} />
        </div>
      </button>
      {checked && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', padding: '2px 4px 0' }}>
          <div id="kaach-lighter" style={{ fontSize: '14px', fontWeight: 600, color: 'var(--ink)' }}>
            {t('theme.lighterGlass')}
          </div>
          <div role="radiogroup" aria-labelledby="kaach-lighter" aria-describedby="kaach-lighter-hint" style={{ display: 'flex', gap: '6px', padding: '4px', borderRadius: '14px', background: 'var(--surface)', border: '1px solid var(--line)' }}>
            {LIGHTER.map((k) => {
              const on = lighterGlass === k;
              return (
                <button
                  key={k}
                  type="button"
                  role="radio"
                  aria-checked={on ? 'true' : 'false'}
                  onClick={() => setLighterGlass(k)}
                  style={{ flex: 1, minHeight: '44px', borderRadius: '10px', border: 0, cursor: 'pointer', fontFamily: 'var(--font-body)', fontSize: '14px', fontWeight: 600, background: on ? 'var(--ink)' : 'transparent', color: on ? 'var(--surface)' : 'var(--ink)' }}
                >
                  {t(LIGHTER_KEY[k])}
                </button>
              );
            })}
          </div>
          <div id="kaach-lighter-hint" style={{ fontSize: '12.5px', color: 'var(--muted)' }}>
            {t('theme.lighterGlassHint')}
          </div>
        </div>
      )}
    </>
  );
}
