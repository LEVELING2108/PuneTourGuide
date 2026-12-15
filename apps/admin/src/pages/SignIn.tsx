import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { ApiError, errorText, signIn, verifyCode } from '../lib/api';
import { PHOTOS } from '../components/Layout';
import { Icon } from '../components/Icons';

/** Photo, brand and one glass card: the frame for sign-in and first-time setup. */
export function AuthFrame({ title, sub, children }: { title: string; sub?: ReactNode; children: ReactNode }) {
  useEffect(() => {
    document.title = `${title} · Pune Explorer admin`;
  }, [title]);
  return (
    <main className="auth" style={{ backgroundImage: `url(${PHOTOS.wada})` }}>
      <div className="auth-card view enter">
        <div className="brand">
          <span className="logo">PE</span>
          <span>
            <b>Pune Explorer</b>
            <small>Admin console</small>
          </span>
        </div>
        <div>
          <h1>{title}</h1>
          {sub && <p className="mut">{sub}</p>}
        </div>
        {children}
      </div>
    </main>
  );
}

/** Step 1 password, step 2 the 6-digit code from the authenticator app. */
export function SignIn() {
  const navigate = useNavigate();
  const location = useLocation();
  const [ticket, setTicket] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>((location.state as { notice?: string } | null)?.notice ?? null);
  const codeInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (ticket) codeInput.current?.focus();
  }, [ticket]);

  const from = (location.state as { from?: string } | null)?.from ?? '/';

  const submitPassword = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      setTicket((await signIn(email, password)).ticket);
      setPassword('');
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const submitCode = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await verifyCode(ticket!, code);
      navigate(from, { replace: true });
    } catch (err) {
      // The ticket lasts 5 minutes; past that, start again from the password
      if (err instanceof ApiError && err.code === 'ADMIN_TICKET_INVALID') setTicket(null);
      setError(errorText(err));
      setCode('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthFrame title={ticket ? 'Enter your 2-step code' : 'Sign in'} sub={ticket ? 'Open your authenticator app and type the 6-digit code for Pune Explorer admin.' : 'For Pune Explorer admins only. Every sign-in is recorded.'}>
      {error && (
        <p className="note bad" role="alert">
          <Icon name="warn" size={16} />
          <span>{error}</span>
        </p>
      )}
      {!ticket ? (
        <form className="form" onSubmit={submitPassword}>
          <label className="fld">
            <span>Email</span>
            <input className="inp" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label className="fld">
            <span>Password</span>
            <input className="inp" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>
          <button className="btn main full" type="submit" disabled={busy}>
            {busy ? 'Checking…' : 'Continue'}
          </button>
        </form>
      ) : (
        <form className="form" onSubmit={submitCode}>
          <label className="fld">
            <span>6-digit code</span>
            <input
              ref={codeInput}
              className="inp code"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="\d{6}"
              maxLength={6}
              required
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            />
          </label>
          <button className="btn main full" type="submit" disabled={busy || code.length !== 6}>
            {busy ? 'Checking…' : 'Sign in'}
          </button>
          <button
            type="button"
            className="btn ghost"
            onClick={() => {
              setTicket(null);
              setCode('');
              setError(null);
            }}
          >
            Use a different account
          </button>
        </form>
      )}
      <p className="mut sm">Lost your phone or password? Ask the Owner for a new setup link.</p>
    </AuthFrame>
  );
}
