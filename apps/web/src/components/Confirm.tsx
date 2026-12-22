import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useTheme } from '../stores/theme';
import type { IconName } from './kaach';
import { Sheet } from './Sheet';

/** `cancel` renames the Cancel button; `note` is a small line above the buttons; `icon` shows in Kaach only. */
type Ask = { title: string; detail?: string; confirm: string; cancel?: string; note?: ReactNode; icon?: IconName };

/** Yes / Cancel bottom sheet. */
export function ConfirmSheet({ title, detail, confirm, cancel, note, icon, onAnswer }: Ask & { onAnswer: (yes: boolean) => void }) {
  const yes = useRef<HTMLButtonElement>(null);
  const kaach = useTheme() === 'kaach';
  useEffect(() => yes.current?.focus(), []);
  if (kaach)
    return (
      <Sheet title={title} detail={detail} cancel={cancel} icon={icon} onClose={() => onAnswer(false)}>
        {note && <div className="k-small k-muted" style={{ display: 'flex', gap: 'var(--k-2)', alignItems: 'center' }}>{note}</div>}
        <button ref={yes} type="button" className="k-btn k-glass k-main" onClick={() => onAnswer(true)}>
          {confirm}
        </button>
      </Sheet>
    );
  return (
    <Sheet title={title} detail={detail} cancel={cancel} onClose={() => onAnswer(false)}>
      {note && <div style={{ fontSize: '12.5px', color: 'var(--muted)', display: 'flex', gap: '8px', alignItems: 'center' }}>{note}</div>}
      <button
        ref={yes}
        className="sheet-option"
        onClick={() => onAnswer(true)}
        style={{ height: '56px', marginTop: '4px', borderRadius: '28px', border: 'none', background: 'var(--primary)', color: 'var(--surface)', fontFamily: 'var(--font-body)', fontSize: '15px', fontWeight: 600, cursor: 'pointer' }}
      >
        {confirm}
      </button>
    </Sheet>
  );
}

/** `ask` resolves true on confirm, false on cancel; render `sheet` next to the screen's view. */
export function useConfirm() {
  const [req, setReq] = useState<(Ask & { resolve: (yes: boolean) => void }) | null>(null);
  const ask = useCallback((a: Ask) => new Promise<boolean>((resolve) => setReq({ ...a, resolve })), []);
  const onAnswer = useCallback(
    (yes: boolean) => {
      req?.resolve(yes);
      setReq(null);
    },
    [req]
  );
  const sheet = req ? <ConfirmSheet title={req.title} detail={req.detail} confirm={req.confirm} cancel={req.cancel} note={req.note} icon={req.icon} onAnswer={onAnswer} /> : null;
  return { ask, sheet };
}
