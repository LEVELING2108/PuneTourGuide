import { useTranslation } from 'react-i18next';
import type { DayPacks } from '../features/routePacks';

/** Plan line: offline help for a day with weak-signal stops (downloading, saved, or Save). */
export function DayPacksLine({ packs, radius, onSave }: { packs: DayPacks; radius: string; onSave: () => void }) {
  const { t } = useTranslation();
  return (
    <div
      className="rise d4"
      role="status"
      style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '12px 14px', borderRadius: radius, background: 'var(--surface)', border: '1px solid var(--line)' }}
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--primary)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0 }}>
        <path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14" />
      </svg>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--ink)' }}>{packs.title}</div>
        <div style={{ fontSize: '12.5px', color: 'var(--muted)' }}>{packs.sub}</div>
        {packs.state === 'busy' && (
          <div role="progressbar" aria-label={t('packs.progressLabel')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={packs.pct} style={{ height: '4px', borderRadius: '2px', background: 'var(--line)', overflow: 'hidden', marginTop: '6px' }}>
            <div style={{ width: `${packs.pct}%`, height: '4px', background: 'var(--gold)', transition: 'width .3s' }} />
          </div>
        )}
      </div>
      {packs.state === 'done' && (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--primary)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0 }}>
          <path d="M5 12l5 5 9-10" />
        </svg>
      )}
      {packs.state === 'later' && (
        <button
          className="tap"
          onClick={onSave}
          aria-label={t('packs.saveLabel')}
          style={{ minHeight: '44px', padding: '0 16px', borderRadius: '22px', border: '1px solid var(--primary)', background: 'transparent', color: 'var(--primary)', fontFamily: 'var(--font-body)', fontSize: '14px', fontWeight: 600, flexShrink: 0, cursor: 'pointer' }}
        >
          {t('packs.save')}
        </button>
      )}
    </div>
  );
}
