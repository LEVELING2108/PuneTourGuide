import i18n from '../i18n';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { nativeGoogleToken, renderGoogleButton, type GoogleContext } from '../features/google';
import { isNative } from '../lib/native';
import { useSettingsStore } from '../stores/settings';

type Props = {
  context: GoogleContext;
  onToken: (idToken: string) => void;
  /** Called with a message when the stand-in is tapped because Google's button isn't available. */
  onUnavailable: (message: string) => void;
  className?: string;
  style?: CSSProperties;
  /** The themed stand-in button, shown until Google's own button is drawn (or if it can't be). */
  children: ReactNode;
};

/** Google's official sign-in button, with the screen's own button standing in until it loads. */
export function GoogleButton({ context, onToken, onUnavailable, className, style, children }: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const slot = useRef<HTMLDivElement>(null);
  const tokenRef = useRef(onToken);
  tokenRef.current = onToken;
  const language = useSettingsStore((s) => s.language);
  const [ready, setReady] = useState(false);
  const [problem, setProblem] = useState('');

  useEffect(() => {
    let live = true;
    // In the Android app the themed button stays and opens the phone's account picker instead.
    if (isNative() || !wrap.current || !slot.current) return;
    setReady(false);
    renderGoogleButton(slot.current, {
      context,
      width: wrap.current.offsetWidth,
      locale: language,
      onToken: (t) => tokenRef.current(t),
    })
      .then(() => live && setReady(true))
      .catch((e: unknown) => live && setProblem(e instanceof Error ? e.message : i18n.t('auth.googleLoadFailed')));
    return () => {
      live = false;
    };
  }, [context, language]);

  const standIn = (e: React.MouseEvent) => {
    e.preventDefault();
    if (isNative()) {
      nativeGoogleToken()
        .then((t) => t && tokenRef.current(t))
        .catch((err: unknown) => onUnavailable(err instanceof Error ? err.message : i18n.t('auth.googleFailed')));
      return;
    }
    onUnavailable(problem || i18n.t('auth.googleLoading'));
  };

  return (
    <div ref={wrap} className={className} style={{ height: '54px', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', ...style }}>
      {/* Google's frame is a light page: inside a dark theme the browser would paint a white box behind it */}
      <div ref={slot} style={{ colorScheme: 'light', display: ready ? 'flex' : 'none', justifyContent: 'center', width: '100%' }} />
      {!ready && (
        <div onClickCapture={standIn} style={{ width: '100%' }}>
          {children}
        </div>
      )}
    </div>
  );
}
