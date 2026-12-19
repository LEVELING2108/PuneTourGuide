import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ReportKind } from '../api/places';
import { Sheet } from './Sheet';

const REPORT_KINDS: ReportKind[] = ['hours', 'fee', 'closed', 'location', 'other'];

type Props = { placeName: string; busy: boolean; error: string | null; onSend: (kind: ReportKind, note: string) => void; onClose: () => void };

/** "Report a problem" on a place (both themes, theme tokens only). "Something else" needs a note. */
export function ReportSheet({ placeName, busy, error, onSend, onClose }: Props) {
  const { t } = useTranslation();
  const [kind, setKind] = useState<ReportKind | null>(null);
  const [note, setNote] = useState('');
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => first.current?.focus(), []);

  const needsNote = kind === 'other';
  const ready = !!kind && (!needsNote || note.trim().length > 0) && !busy;

  return (
    <Sheet title={t('place.reportTitle')} detail={`${placeName} · ${t('place.reportDetail')}`} onClose={onClose}>
      <div role="radiogroup" aria-label={t('place.reportTitle')} style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {REPORT_KINDS.map((k, i) => {
          const on = kind === k;
          return (
            <button
              key={k}
              ref={i === 0 ? first : undefined}
              type="button"
              role="radio"
              aria-checked={on}
              className="sheet-option"
              onClick={() => setKind(k)}
              style={{ minHeight: '48px', padding: '10px 16px', borderRadius: '14px', border: `1.5px solid ${on ? 'var(--primary)' : 'var(--line)'}`, background: 'var(--surface)', color: 'var(--ink)', fontFamily: 'var(--font-body)', fontSize: '15px', fontWeight: on ? 600 : 500, textAlign: 'start', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '12px' }}
            >
              <span aria-hidden="true" style={{ width: '18px', height: '18px', borderRadius: '9px', border: `1.5px solid ${on ? 'var(--primary)' : 'var(--muted)'}`, boxShadow: on ? 'inset 0 0 0 4px var(--surface)' : 'none', background: on ? 'var(--primary)' : 'transparent', flexShrink: 0 }} />
              {t(`place.reportKind.${k}`)}
            </button>
          );
        })}
      </div>
      <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '13px', color: 'var(--muted)' }}>
        {t(needsNote ? 'place.reportNoteNeeded' : 'place.reportNote')}
        <textarea
          value={note}
          maxLength={500}
          rows={3}
          onChange={(e) => setNote(e.target.value)}
          style={{ resize: 'vertical', minHeight: '72px', padding: '10px 12px', borderRadius: '12px', border: '1px solid var(--line)', background: 'var(--surface)', color: 'var(--ink)', fontFamily: 'var(--font-body)', fontSize: '15px', lineHeight: 1.4 }}
        />
      </label>
      {error && (
        <div role="alert" style={{ fontSize: '13px', color: 'var(--ink)' }}>
          {error}
        </div>
      )}
      <button
        type="button"
        disabled={!ready}
        onClick={() => kind && onSend(kind, note)}
        style={{ height: '52px', borderRadius: '26px', border: 'none', background: 'var(--primary)', color: 'var(--surface)', fontFamily: 'var(--font-body)', fontSize: '15px', fontWeight: 600, cursor: ready ? 'pointer' : 'default', opacity: ready ? 1 : 0.45 }}
      >
        {busy ? t('place.reportSending') : t('place.reportSend')}
      </button>
    </Sheet>
  );
}
