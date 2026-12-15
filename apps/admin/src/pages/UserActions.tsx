/**
 * Dialogs for what admins can do to an account (A4). Each has its own address, so the row menu, the
 * profile and the Back button all work. Every one needs a reason, which goes to the audit log.
 */
import { useState } from 'react';
import { Navigate, useNavigate, useOutletContext, useParams, useSearchParams } from 'react-router';
import { Dialog, Note, Seg } from '../components/ui';
import { ApiError, download, errorText, post } from '../lib/api';
import { languageName, num, when } from '../lib/format';
import { showToast } from '../lib/toast';
import type { UserDetail } from '../lib/types';

export type UserOutlet = {
  user: UserDetail;
  reload: () => void;
  reveal: (field: 'email' | 'phone', value: string, seconds: number) => void;
};

const OTHER = 'Other';

/** A common reason plus a note. "Other" needs the note. */
function useReason(presets: string[]) {
  const [preset, setPreset] = useState(presets[0]);
  const [note, setNote] = useState('');
  const text = note.trim();
  const reason = preset === OTHER ? text : text ? `${preset}: ${text}` : preset;
  const ready = reason.length >= 4;
  const fields = (noteLabel = 'Ticket or note') => (
    <>
      <label className="fld">
        <span>Reason</span>
        <select className="inp" value={preset} onChange={(e) => setPreset(e.target.value)}>
          {[...presets, OTHER].map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
      </label>
      <label className="fld">
        <span>
          {noteLabel} <em>{preset === OTHER ? 'required' : 'optional'}, saved to the audit log</em>
        </span>
        <input className="inp" value={note} maxLength={400} onChange={(e) => setNote(e.target.value)} />
      </label>
    </>
  );
  return { reason, ready, fields };
}

/** Run the action once, keep its error in the dialog, and go back to the page when it worked. */
function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  };
  return { busy, error, run };
}

function useUser() {
  const ctx = useOutletContext<UserOutlet>();
  const navigate = useNavigate();
  const back = () => navigate(`/users/${ctx.user.id}`, { preventScrollReset: true });
  const done = (text: string, warn?: boolean) => {
    showToast(text, warn);
    ctx.reload();
    back();
  };
  return { ...ctx, name: ctx.user.name || `User #${ctx.user.id}`, first: ctx.user.name.split(' ')[0] || `user #${ctx.user.id}`, back, done };
}

/** True of every way an account loses its session; the phone's own SOS never depends on it. */
const SosNote = () => (
  <Note tone="blue">
    SOS on their phone still works: it dials 112 and can text their saved contacts from the phone’s own SMS app. The automatic texts from our server stop once the phone is signed out, within 15
    minutes.
  </Note>
);

export function RevealDialog() {
  const { user, reveal, first, back } = useUser();
  const { field } = useParams();
  const { reason, ready, fields } = useReason(['Support ticket', 'Account recovery', 'User asked for help']);
  const [agreed, setAgreed] = useState(false);
  const { busy, error, run } = useAction();
  if ((field !== 'email' && field !== 'phone') || !user[field]) return <Navigate to={`/users/${user.id}`} replace />;

  return (
    <Dialog
      size="sm"
      tone="warn"
      icon="eye"
      title={`Reveal ${first}’s ${field === 'email' ? 'email' : 'phone number'}?`}
      sub="It shows for 60 seconds, then hides again."
      submit="Reveal for 60 s"
      ready={ready && agreed}
      busy={busy}
      error={error}
      onClose={back}
      onSubmit={() =>
        run(async () => {
          try {
            const r = await post<{ value: string; seconds: number }>(`/users/${user.id}/reveal`, { field, reason });
            reveal(field, r.value, r.seconds);
            back();
          } catch (err) {
            if (err instanceof ApiError && err.code === 'RATE_LIMITED') throw new ApiError(400, err.code, 'You can reveal 10 contact details an hour. Try again later.');
            throw err;
          }
        })
      }
    >
      {fields()}
      <label className="chk">
        <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
        I understand this is logged and the Owner can see it
      </label>
      <Note icon="lock">Emergency contacts and medical details can’t be revealed by any admin.</Note>
    </Dialog>
  );
}

export function ResetDialog() {
  const { user, name, back, done } = useUser();
  const { reason, ready, fields } = useReason(['Support ticket', 'User can’t sign in', 'Account may be stolen']);
  const [signOutAll, setSignOutAll] = useState(false);
  const { busy, error, run } = useAction();
  if (!user.email) return <Navigate to={`/users/${user.id}`} replace />;

  return (
    <Dialog
      icon="mail"
      tone="blue"
      title="Send a password reset link?"
      sub={`To ${name} at ${user.email}. The link works for 30 minutes.`}
      submit="Send the link"
      ready={ready}
      busy={busy}
      error={error}
      onClose={back}
      onSubmit={() =>
        run(async () => {
          await post(`/users/${user.id}/password-reset`, { reason, signOutAll });
          done(signOutAll ? 'Reset link sent and all sessions signed out' : 'Reset link sent');
        })
      }
    >
      {fields()}
      <label className="chk">
        <input type="checkbox" checked={signOutAll} onChange={(e) => setSignOutAll(e.target.checked)} />
        Also sign out all sessions now
      </label>
      <Note>Their current password works until they choose a new one. Choosing it signs out every device. You never see the link.</Note>
      {signOutAll && <SosNote />}
    </Dialog>
  );
}

export function SignOutDialog() {
  const { user, name, back, done } = useUser();
  const { reason, ready, fields } = useReason(['Lost or stolen phone', 'Account may be stolen', 'User asked']);
  const { busy, error, run } = useAction();
  const n = user.activity.activeSessions;
  return (
    <Dialog
      icon="out"
      tone="warn"
      title={`Sign ${name} out everywhere?`}
      sub={n === 1 ? '1 open session.' : `${num(n)} open sessions.`}
      submit="Sign out all sessions"
      ready={ready}
      busy={busy}
      error={error}
      onClose={back}
      onSubmit={() =>
        run(async () => {
          await post(`/users/${user.id}/sign-out`, { reason });
          done('All sessions signed out');
        })
      }
    >
      {fields()}
      <ul className="list-b">
        <li>
          <span>Phones and browsers</span>
          <b>Signed out within 15 minutes</b>
        </li>
        <li>
          <span>Signing in again</span>
          <b>Allowed</b>
        </li>
        <li>
          <span>Trips, stamps and data</span>
          <b>Kept</b>
        </li>
      </ul>
      <SosNote />
    </Dialog>
  );
}

const DURATIONS = [
  { value: '24h', label: '24 h' },
  { value: '7d', label: '7 days' },
  { value: 'until_restored', label: 'Until restored' },
] as const;
type Duration = (typeof DURATIONS)[number]['value'];

/** Optional words to the user; not offered when there is no email to send them to. */
function MessageField({ user, value, onChange }: { user: UserDetail; value: string; onChange: (v: string) => void }) {
  if (!user.email) return <Note>This account has no email, so you can’t send a message with this.</Note>;
  return (
    <label className="fld">
      <span>
        Message to the user <em>optional, sent to {user.email}</em>
      </span>
      <textarea className="inp" rows={3} maxLength={1000} value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

const messageBody = (message: string) => (message.trim() ? { message: message.trim() } : {});

export function SuspendDialog() {
  const { user, name, back, done } = useUser();
  const { reason, ready, fields } = useReason(['Spam or fake account', 'Abuse or threats', 'Account may be stolen']);
  const [duration, setDuration] = useState<Duration>('7d');
  const [message, setMessage] = useState('');
  const { busy, error, run } = useAction();
  const words = { '24h': 'for 24 hours', '7d': 'for 7 days', until_restored: 'until restored' }[duration];

  return (
    <Dialog
      icon="ban"
      tone="warn"
      title={`Suspend ${name}?`}
      sub="They can’t sign in until the suspension ends or an admin restores the account."
      submit={`Suspend ${words}`}
      danger
      ready={ready}
      busy={busy}
      error={error}
      onClose={back}
      onSubmit={() =>
        run(async () => {
          const r = await post<{ suspendedUntil: string | null; emailed: boolean | null }>(`/users/${user.id}/suspend`, { reason, duration, ...messageBody(message) });
          const text = r.suspendedUntil ? `Suspended until ${when(r.suspendedUntil)}` : 'Suspended until restored';
          done(r.emailed === false ? `${text}. The email could not be sent.` : r.emailed ? `${text}. Email sent.` : text, r.emailed === false);
        })
      }
    >
      <div className="fld">
        <span>For how long</span>
        <Seg<Duration> label="For how long" value={duration} options={[...DURATIONS]} onChange={setDuration} />
      </div>
      {fields('Note')}
      <MessageField user={user} value={message} onChange={setMessage} />
      <ul className="list-b">
        <li>
          <span>Signing in, every method</span>
          <b>Blocked</b>
        </li>
        <li>
          <span>Phones and browsers signed in now</span>
          <b>Stop within 15 minutes</b>
        </li>
        <li>
          <span>Trips, stamps and data</span>
          <b>Kept</b>
        </li>
      </ul>
      <SosNote />
    </Dialog>
  );
}

export function RestoreDialog() {
  const { user, name, back, done } = useUser();
  const { reason, ready, fields } = useReason(['Suspended by mistake', 'Sorted out with the user']);
  const [message, setMessage] = useState('');
  const { busy, error, run } = useAction();
  if (!user.suspension) return <Navigate to={`/users/${user.id}`} replace />;
  return (
    <Dialog
      icon="check"
      tone="blue"
      title={`Restore ${name}?`}
      sub="They can sign in again straight away."
      submit="Restore account"
      ready={ready}
      busy={busy}
      error={error}
      onClose={back}
      onSubmit={() =>
        run(async () => {
          const r = await post<{ emailed: boolean | null }>(`/users/${user.id}/restore`, { reason, ...messageBody(message) });
          done(r.emailed === false ? 'Account restored. The email could not be sent.' : r.emailed ? 'Account restored. Email sent.' : 'Account restored', r.emailed === false);
        })
      }
    >
      {fields('Note')}
      <MessageField user={user} value={message} onChange={setMessage} />
    </Dialog>
  );
}

const DELETED = ['Profile, photo and sign-in', 'Trips, plans, visits and stamps', 'Emergency contacts and medical info', 'SOS alerts and live shares'];
const KEPT = ['Daily counts with no name', 'Text log with masked numbers', 'Audit log entries', 'Copies in database backups, until those expire'];

export function DeleteDialog() {
  const { user, name, back } = useUser();
  const navigate = useNavigate();
  const { reason, ready, fields } = useReason(['User asked to delete the account', 'Fake account']);
  const [typed, setTyped] = useState('');
  const { busy, error, run } = useAction();
  const list = (title: string, items: string[]) => (
    <div className="sec">
      <h4>{title}</h4>
      <ul className="list-b">
        {items.map((t) => (
          <li key={t}>
            <span>{t}</span>
          </li>
        ))}
      </ul>
    </div>
  );
  return (
    <Dialog
      icon="trash"
      tone="bad"
      title={`Delete ${name}’s account for good?`}
      sub="Only the Owner can do this. It can’t be undone."
      submit="Delete permanently"
      danger
      ready={ready && typed.trim() === String(user.id)}
      busy={busy}
      error={error}
      onClose={back}
      onSubmit={() =>
        run(async () => {
          await post(`/users/${user.id}/delete`, { reason, confirmId: user.id });
          showToast(`Account #${user.id} deleted`);
          navigate('/users', { replace: true });
        })
      }
    >
      <div className="f2">
        {list('Deleted now', DELETED)}
        {list('Kept', KEPT)}
      </div>
      {fields('Note')}
      <label className="fld">
        <span>
          Type the user ID to confirm <em>{user.id}</em>
        </span>
        <input className="inp mono" inputMode="numeric" autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} />
      </label>
    </Dialog>
  );
}

const COLUMNS = ['Name', 'User ID', 'Joined', 'Last active', 'Language', 'Theme', 'Trips', 'Level', 'Safety set up', 'Status'];

export function ExportDialog() {
  const { total } = useOutletContext<{ total: number | null }>();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { reason, ready, fields } = useReason(['Growth report', 'Support work', 'Data request']);
  const { busy, error, run } = useAction();
  const back = () => navigate({ pathname: '/users', search: params.toString() }, { preventScrollReset: true });

  const filter = Object.fromEntries(['q', 'method', 'language', 'status'].map((k) => [k, params.get(k)]).filter(([, v]) => v)) as Partial<Record<'q' | 'method' | 'language' | 'status', string>>;
  const words = [
    filter.q && `matching “${filter.q}”`,
    filter.method && `signed in with ${filter.method}`,
    filter.language && `using ${languageName(filter.language)}`,
    filter.status && 'suspended',
  ].filter(Boolean);
  const accounts = (n: number) => `${num(n)} ${n === 1 ? 'account' : 'accounts'}`;

  return (
    <Dialog
      icon="export"
      tone="blue"
      title="Export users as CSV"
      sub={total === null ? 'Counting…' : `${accounts(total)}, ${words.length ? words.join(', ') : 'no filter'}.`}
      submit={total === null ? 'Export' : `Export ${num(total)} ${total === 1 ? 'row' : 'rows'}`}
      ready={ready && !!total}
      busy={busy}
      error={error}
      onClose={back}
      onSubmit={() =>
        run(async () => {
          const { rows } = await download('/users/export', { reason, ...filter });
          const cut = total !== null && rows < total;
          showToast(cut ? `Exported the newest ${num(rows)} of ${accounts(total)}` : `Exported ${accounts(rows)}`, cut);
          back();
        })
      }
    >
      <div className="sec">
        <h4>Columns</h4>
        <p className="hint">{COLUMNS.join(', ')}</p>
      </div>
      {fields()}
      <Note icon="lock">Email, phone, emergency contacts, medical details and locations are never exported, whatever your role.</Note>
    </Dialog>
  );
}
