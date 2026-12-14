import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import QRCode from 'qrcode';
import { errorText, finishSetup, startSetup, type SetupInfo } from '../lib/api';
import { groupSecret, ROLE_NAMES } from '../lib/format';
import { Icon } from '../components/Icons';
import { AuthFrame } from './SignIn';

/**
 * First sign-in from a setup link: /setup#<token>. The token sits in the fragment so it never
 * reaches a server log or a Referer header; it is read once and removed from the address bar.
 */
let linkToken: string | null = null;

function takeToken() {
  const fromHash = window.location.hash.slice(1);
  if (fromHash) {
    linkToken = fromHash;
    window.history.replaceState(null, '', window.location.pathname);
  }
  return linkToken;
}

export function Setup() {
  const navigate = useNavigate();
  const [token] = useState(takeToken);
  const [info, setInfo] = useState<SetupInfo | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(token ? null : 'This page needs the full setup link. Open the link the Owner sent you.');
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let live = true;
    startSetup(token).then(
      async (i) => {
        if (!live) return;
        setInfo(i);
        // Drawn here, in the browser: the secret never goes to a QR service
        setQr(await QRCode.toDataURL(i.otpauthUrl, { margin: 1, width: 192, errorCorrectionLevel: 'M' }));
      },
      (err) => live && setLoadError(errorText(err))
    );
    return () => {
      live = false;
    };
  }, [token]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (password.length < 12) return setError('Use at least 12 characters for the password.');
    if (password !== again) return setError('The two passwords are not the same.');
    setBusy(true);
    setError(null);
    try {
      await finishSetup(token!, password, code);
      linkToken = null;
      navigate('/', { replace: true });
    } catch (err) {
      setError(errorText(err));
      setCode('');
    } finally {
      setBusy(false);
    }
  };

  if (loadError) {
    return (
      <AuthFrame title="Set up your admin account">
        <p className="note bad" role="alert">
          <Icon name="warn" size={16} />
          <span>{loadError}</span>
        </p>
        <a className="btn ghost" href="/signin">
          Go to sign in
        </a>
      </AuthFrame>
    );
  }

  if (!info) {
    return (
      <AuthFrame title="Set up your admin account">
        <p className="mut sm" role="status">
          Checking your link…
        </p>
      </AuthFrame>
    );
  }

  return (
    <AuthFrame title={`Welcome, ${info.name.split(' ')[0]}`} sub={`${info.email}, ${ROLE_NAMES[info.role]}. Two steps and you're in.`}>
      <form className="form" onSubmit={submit}>
        <div className="sec">
          <h4>1. Add Pune Explorer to your authenticator app</h4>
          <p className="hint">Google Authenticator, Microsoft Authenticator or Aegis: scan the code, or type the key.</p>
          <div className="qr-row">
            {qr ? <img className="qr" src={qr} width={160} height={160} alt="QR code for your authenticator app" /> : <span className="qr" />}
            <div className="fld">
              <span>Key</span>
              <code className="inp mono secret">{groupSecret(info.secret)}</code>
            </div>
          </div>
        </div>
        <div className="sec">
          <h4>2. Choose a password</h4>
          <p className="hint">12 characters or more. A password manager is the easy way.</p>
          <div className="form">
            <label className="fld">
              <span>Password</span>
              <input className="inp" type="password" autoComplete="new-password" minLength={12} maxLength={128} required value={password} onChange={(e) => setPassword(e.target.value)} />
            </label>
            <label className="fld">
              <span>Password again</span>
              <input className="inp" type="password" autoComplete="new-password" required value={again} onChange={(e) => setAgain(e.target.value)} />
            </label>
            <label className="fld">
              <span>6-digit code from the app</span>
              <input className="inp code" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} />
            </label>
          </div>
        </div>
        {error && (
          <p className="note bad" role="alert">
            <Icon name="warn" size={16} />
            <span>{error}</span>
          </p>
        )}
        <button className="btn main full" type="submit" disabled={busy || code.length !== 6}>
          {busy ? 'Saving…' : 'Finish and sign in'}
        </button>
      </form>
    </AuthFrame>
  );
}
