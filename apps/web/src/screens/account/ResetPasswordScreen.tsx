import { useTranslation } from 'react-i18next';
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { authApi } from '../../api/auth';
import { ApiError } from '../../api/client';
import { DeccanOnly } from '../../components/Themed';
import { errorText, passwordScore } from './shared';
import { useTheme } from '../../stores/theme';
import KaachResetPasswordView from '../../views/kaach/KaachResetPassword.view';


/**
 * Opened from the emailed link (/reset?token=…). Not in the mockups; built from the same tokens
 * as Forgot password. After a reset every old session is signed out, so it goes to Log in.
 */
export default function ResetPasswordScreen() {
  const [params] = useSearchParams();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const theme = useTheme();
  const token = params.get('token') ?? '';
  const [pw, setPw] = useState('');
  const [again, setAgain] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  /** The link itself is no good (expired or used): offer a new one. */
  const [linkBad, setLinkBad] = useState(false);
  const [done, setDone] = useState(false);
  const score = passwordScore(pw);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setLinkBad(false);
    if (pw.length < 8) return setError(t('reset.min8'));
    if (score < 2) return setError(t('auth.stronger'));
    if (pw !== again) return setError(t('reset.noMatch'));
    setBusy(true);
    setError('');
    try {
      await authApi.reset(token, pw);
      setDone(true);
    } catch (err) {
      setError(errorText(err));
      setLinkBad(err instanceof ApiError && err.code === 'RESET_INVALID');
    } finally {
      setBusy(false);
    }
  };

  if (theme === 'kaach') {
    const v = {
      done,
      hasToken: !!token,
      pw,
      again,
      pwType: show ? 'text' : 'password',
      show,
      onPw: (e: React.ChangeEvent<HTMLInputElement>) => setPw(e.target.value),
      onAgain: (e: React.ChangeEvent<HTMLInputElement>) => setAgain(e.target.value),
      toggleShow: () => setShow(!show),
      score,
      strengthLabel: pw && score ? t(`auth.strength${score}`) : '',
      error,
      linkBad,
      busy: busy ? 'true' : 'false',
      submit,
      goLogin: () => navigate('/login', { replace: true }),
    };
    return <KaachResetPasswordView v={v} />;
  }

  const field: React.CSSProperties = { height: 52, borderRadius: 16, border: '1px solid var(--line)', background: 'var(--surface)', padding: '0 16px', fontFamily: 'var(--font-body)', fontSize: 15, color: 'var(--ink)', width: '100%', boxSizing: 'border-box' };
  const label: React.CSSProperties = { fontSize: 11, fontWeight: 600, letterSpacing: '0.14em', color: 'var(--muted)' };
  const cta: React.CSSProperties = { height: 56, borderRadius: 28, border: 'none', background: 'var(--primary)', color: 'var(--bg)', fontFamily: 'var(--font-body)', fontSize: 15, fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', textDecoration: 'none' };

  return (
    <div className="scr" style={{ width: '100%', height: '100%', overflowY: 'auto', background: 'var(--bg)', color: 'var(--ink)', fontFamily: 'var(--font-body)', padding: '72px 24px 32px', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 20 }}>
      <DeccanOnly>
        <div aria-hidden="true" style={{ position: 'absolute', top: 0, insetInlineStart: 0, insetInlineEnd: 0, height: 6, background: 'var(--gold)' }} />
      </DeccanOnly>
      <h1 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: 40, fontWeight: 400, lineHeight: 1 }}>
        {done ? t('reset.changed') : `${t('reset.title1')} `}
        {!done && <span style={{ fontStyle: 'italic', color: 'var(--primary)' }}>{t('reset.title2')}</span>}
      </h1>
      {done ? (
        <>
          <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5, color: 'var(--muted)' }}>{t('reset.signedOut')}</p>
          <button style={cta} onClick={() => navigate('/login', { replace: true })}>
            {t('auth.logIn')}
          </button>
        </>
      ) : !token ? (
        <>
          <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5, color: 'var(--muted)' }}>{t('reset.incomplete')}</p>
          <Link to="/forgot" style={cta}>
            {t('reset.newLink')}
          </Link>
        </>
      ) : (
        <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span style={label}>{t('reset.newPwLabel')}</span>
            <input type={show ? 'text' : 'password'} autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder={t('signUp.pwHint')} style={field} aria-label={t('reset.newPw')} />
          </label>
          {pw && <div style={{ fontSize: 12.5, color: score <= 1 ? '#A3281A' : 'var(--muted)' }}>{score ? t(`auth.strength${score}`) : ''}</div>}
          <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span style={label}>{t('reset.againLabel')}</span>
            <input type={show ? 'text' : 'password'} autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} style={field} aria-label={t('reset.againAria')} />
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13.5 }}>
            <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} /> {t('reset.show')}
          </label>
          {error && (
            <div role="alert" style={{ fontSize: 13, color: '#A3281A' }}>
              {error} {linkBad && <Link to="/forgot">{t('reset.newLink')}</Link>}
            </div>
          )}
          <button type="submit" style={{ ...cta, opacity: busy ? 0.7 : 1 }} disabled={busy}>
            {t(busy ? 'common.saving' : 'reset.save')}
          </button>
        </form>
      )}
    </div>
  );
}
