/**
 * Admins and roles (A6a), for the Owner: the two cards on Audit & roles, and the dialogs behind them.
 * Each dialog has its own address. The role editor is its own page (RoleEditor.tsx).
 */
import { useState, type ReactNode } from 'react';
import { Link, Navigate, useNavigate, useOutletContext, useParams } from 'react-router';
import { Icon } from '../components/Icons';
import { ActionsMenu } from '../components/RowMenu';
import { Avatar, Card, Dialog, Empty, Loadable, Note, Pill } from '../components/ui';
import { errorText, patch, post } from '../lib/api';
import { ago, ROLE_NAMES, when } from '../lib/format';
import { useApi } from '../lib/hooks';
import { PERMISSION_GROUPS, TEAM_ROLES, type TeamRole } from '../lib/roles';
import { showToast } from '../lib/toast';
import type { RolesReply, TeamMember, TeamReply } from '../lib/types';

export type TeamOutlet = { team: TeamReply | null; reloadTeam: () => void };

const STATUS: Record<TeamMember['status'], { tone: 'ok' | 'warn' | 'bad' | 'mute'; text: string }> = {
  active: { tone: 'ok', text: 'On' },
  invited: { tone: 'warn', text: 'Invited' },
  expired: { tone: 'bad', text: 'Link expired' },
  disabled: { tone: 'mute', text: 'Disabled' },
};

const lastSeen = (a: TeamMember) => {
  if (a.status === 'invited' && a.inviteExpiresAt) return `Link works until ${when(a.inviteExpiresAt)}`;
  return a.lastSeenAt ? `Active ${ago(a.lastSeenAt)}` : 'Never signed in';
};

function MemberMenu({ a }: { a: TeamMember }) {
  const base = `/audit/admins/${a.id}`;
  const off = a.status === 'disabled';
  const waiting = a.status === 'invited' || a.status === 'expired';
  return (
    <ActionsMenu
      name={a.name}
      everyday={[
        { to: `${base}/role`, label: 'Change role', icon: 'user', show: !off },
        { to: `${base}/link`, label: waiting ? 'Send the invite again' : 'Reset password and 2-step', icon: waiting ? 'mail' : 'lock', show: !off },
      ]}
      careful={[
        { to: `${base}/disable`, label: 'Disable', icon: 'ban', show: !off, danger: true },
        { to: `${base}/enable`, label: 'Enable again', icon: 'check', show: off },
      ]}
    />
  );
}

export function AdminsCard({ team, error, loading, reload }: { team: TeamReply | null; error: Error | null; loading: boolean; reload: () => void }) {
  return (
    <Card
      className="c5"
      title="Admins"
      aside={
        <Link className="btn ghost sm" to="/audit/invite" preventScrollReset>
          <Icon name="plus" size={14} />
          Invite
        </Link>
      }
    >
      <Loadable loading={loading && !team} error={error} onRetry={reload}>
        <div className="tbl team">
          <table>
            <thead>
              <tr>
                <th>Admin</th>
                <th>Role</th>
                <th>2-step sign-in</th>
                <th>
                  <span className="sr">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {team?.items.map((a) => (
                <tr key={a.id} className={a.status === 'disabled' ? 'off' : undefined}>
                  <td>
                    <span className="who">
                      <Avatar name={a.name} />
                      <span>
                        <b>{a.name}</b>
                        <small>
                          {a.email.slice(0, a.email.indexOf('@'))}
                          <wbr />
                          {a.email.slice(a.email.indexOf('@'))}
                        </small>
                        <small>{lastSeen(a)}</small>
                      </span>
                    </span>
                  </td>
                  <td>
                    <Pill tone={a.role === 'OWNER' || a.role === 'ADMIN' ? 'blue' : 'mute'}>{ROLE_NAMES[a.role]}</Pill>
                  </td>
                  <td>
                    <Pill tone={STATUS[a.status].tone}>{STATUS[a.status].text}</Pill>
                  </td>
                  <td className="acts">{a.role !== 'OWNER' && <MemberMenu a={a} />}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Loadable>
    </Card>
  );
}

/** Who can do what. The role names open the editor. */
export function RolesCard() {
  const { data, error, loading, reload } = useApi<RolesReply>('/roles');
  return (
    <Card className="c7" title="What each role can do" aside={<span className="mut sm">Choose a role to change it</span>}>
      <Loadable loading={loading && !data} error={error} onRetry={reload}>
        {data && (
          <div className="tbl matrix">
            <table>
              <thead>
                <tr>
                  <th>Permission</th>
                  {data.roles.map((r) => (
                    <th key={r.role}>{r.role === 'OWNER' ? 'Owner' : <Link to={`/audit/roles/${r.role.toLowerCase()}`}>{ROLE_NAMES[r.role]}</Link>}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {PERMISSION_GROUPS.flatMap((g) => g.items).map((i) => (
                  <tr key={i.perm}>
                    <td>{i.text}</td>
                    {data.roles.map((r) => (
                      <Tick key={r.role} on={r.permissions.includes(i.perm)} />
                    ))}
                  </tr>
                ))}
                <tr>
                  <td>See live locations, emergency contacts or medical details</td>
                  {data.roles.map((r) => (
                    <Tick key={r.role} on={false} />
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </Loadable>
    </Card>
  );
}

const Tick = ({ on }: { on: boolean }) => (
  <td className={on ? 'tick' : undefined}>
    {on && <Icon name="check" size={16} />}
    <span className="sr">{on ? 'Yes' : 'No'}</span>
  </td>
);

// ── Dialogs ─────────────────────────────────────────────────────

function useTeamAction() {
  const { team, reloadTeam } = useOutletContext<TeamOutlet>();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const back = () => navigate('/audit', { preventScrollReset: true });
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      reloadTeam();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };
  const done = (text: string) => {
    showToast(text);
    back();
  };
  return { team, busy, error, back, run, done };
}

/** The admin in the address; `null` while the list loads, and a way back if they can't be changed. */
function Member({ children }: { children: (a: TeamMember, emailOn: boolean) => ReactNode }) {
  const { id } = useParams();
  const { team } = useOutletContext<TeamOutlet>();
  if (!team) return null;
  const a = team.items.find((x) => String(x.id) === id);
  if (!a || a.role === 'OWNER') return <Navigate to="/audit" replace />;
  return <>{children(a, team.emailOn)}</>;
}

function RoleChoice({ value, onChange }: { value: TeamRole; onChange: (r: TeamRole) => void }) {
  return (
    <div className="rc" role="radiogroup" aria-label="Role">
      {TEAM_ROLES.map((r) => (
        <label key={r.role} className={value === r.role ? 'on' : undefined}>
          <input type="radio" name="role" checked={value === r.role} onChange={() => onChange(r.role)} />
          <b>{ROLE_NAMES[r.role]}</b>
          <small>{r.text}</small>
        </label>
      ))}
    </div>
  );
}

type LinkReply = { emailed: boolean; expiresAt: string; link?: string };

/** The one time a setup link is on screen: email is off, or the email did not go out. */
function LinkDialog({ name, reply, emailOn, onClose }: { name: string; reply: LinkReply; emailOn: boolean; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(reply.link!);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };
  return (
    <Dialog title={`Send this link to ${name}`} sub={`It works once, until ${when(reply.expiresAt)}.`} icon="lock" tone="warn" submit="Done" hideCancel onClose={onClose} onSubmit={onClose}>
      <Note tone="warn" icon="warn">
        {emailOn ? 'The email could not be sent.' : 'Email is not set up on this server.'} Copy the link now: it is not shown again. Whoever opens it first becomes this admin, so send it privately.
      </Note>
      <label className="fld">
        <span>Setup link</span>
        <input className="inp mono" readOnly value={reply.link} onFocus={(e) => e.target.select()} />
      </label>
      <button type="button" className="btn" onClick={copy}>
        <Icon name={copied ? 'check' : 'list'} size={16} />
        {copied ? 'Copied' : 'Copy link'}
      </button>
    </Dialog>
  );
}

export function InviteDialog() {
  const { team, busy, error, back, run, done } = useTeamAction();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<TeamRole>('SUPPORT');
  const [reply, setReply] = useState<LinkReply | null>(null);
  const ready = name.trim().length >= 2 && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim());
  const emailOn = team?.emailOn ?? true;

  if (reply?.link) return <LinkDialog name={name.trim()} reply={reply} emailOn={emailOn} onClose={back} />;
  return (
    <Dialog
      title="Invite an admin"
      sub={emailOn ? 'They get an email link that works once, for 7 days.' : 'You get a link to send them. It works once, for 7 days.'}
      icon="plus"
      tone="blue"
      submit={emailOn ? 'Send invite' : 'Make the link'}
      ready={ready}
      busy={busy}
      error={error}
      onClose={back}
      onSubmit={() =>
        run(async () => {
          const r = await post<LinkReply>('/admins', { email: email.trim(), name: name.trim(), role });
          if (r.link) setReply(r);
          else done(`Invite sent to ${email.trim()}.`);
        })
      }
    >
      <label className="fld">
        <span>Name</span>
        <input className="inp" value={name} maxLength={80} autoComplete="off" onChange={(e) => setName(e.target.value)} />
      </label>
      <label className="fld">
        <span>Email</span>
        <input className="inp" type="email" value={email} maxLength={254} autoComplete="off" onChange={(e) => setEmail(e.target.value)} />
      </label>
      <RoleChoice value={role} onChange={setRole} />
      <Note icon="lock">Everyone sets up a 2-step code before their first sign-in.</Note>
    </Dialog>
  );
}

export const ChangeRoleDialog = () => <Member>{(a) => <ChangeRole a={a} />}</Member>;

function ChangeRole({ a }: { a: TeamMember }) {
  const { busy, error, back, run, done } = useTeamAction();
  const [role, setRole] = useState(a.role as TeamRole);
  return (
    <Dialog
      title={`Change ${a.name}’s role`}
      sub={`Now ${ROLE_NAMES[a.role]}. The new role applies straight away.`}
      icon="user"
      tone="blue"
      submit="Change role"
      ready={role !== a.role}
      busy={busy}
      error={error}
      onClose={back}
      onSubmit={() =>
        run(async () => {
          await patch(`/admins/${a.id}`, { role });
          done(`${a.name} is now ${ROLE_NAMES[role]}.`);
        })
      }
    >
      <RoleChoice value={role} onChange={setRole} />
    </Dialog>
  );
}

export const SetupLinkDialog = () => <Member>{(a, emailOn) => <SetupLink a={a} emailOn={emailOn} />}</Member>;

function SetupLink({ a, emailOn }: { a: TeamMember; emailOn: boolean }) {
  const { busy, error, back, run, done } = useTeamAction();
  const [reply, setReply] = useState<LinkReply | null>(null);
  // Fixed when the dialog opens: the list reloads behind it once the reset is done
  const [waiting] = useState(a.status === 'invited' || a.status === 'expired');
  if (reply?.link) return <LinkDialog name={a.name} reply={reply} emailOn={emailOn} onClose={back} />;
  return (
    <Dialog
      size="sm"
      title={waiting ? `Invite ${a.name} again?` : `Reset ${a.name}’s sign-in?`}
      sub={waiting ? 'A new link for 7 days. The earlier one stops working.' : 'For a lost phone or password. They get a new setup link for 24 hours.'}
      icon={waiting ? 'mail' : 'lock'}
      tone={waiting ? 'blue' : 'warn'}
      submit={emailOn ? (waiting ? 'Send again' : 'Reset and email link') : waiting ? 'Make a new link' : 'Reset and make a link'}
      busy={busy}
      error={error}
      onClose={back}
      onSubmit={() =>
        run(async () => {
          const r = await post<LinkReply>(`/admins/${a.id}/setup-link`, {});
          if (r.link) setReply(r);
          else done(`Link sent to ${a.email}.`);
        })
      }
    >
      {waiting ? (
        <Note>
          {emailOn ? 'It goes to' : 'Send it to'} {a.email}.
        </Note>
      ) : (
        <Note tone="warn" icon="warn">
          Their password and 2-step code stop working now, and they are signed out everywhere.
        </Note>
      )}
    </Dialog>
  );
}

export const DisableAdminDialog = () => <Member>{(a) => (a.status === 'disabled' ? <Navigate to="/audit" replace /> : <Disable a={a} />)}</Member>;

function Disable({ a }: { a: TeamMember }) {
  const { busy, error, back, run, done } = useTeamAction();
  const [reason, setReason] = useState('');
  return (
    <Dialog
      size="sm"
      title={`Disable ${a.name}?`}
      sub="They are signed out at once and can’t sign in."
      icon="ban"
      tone="bad"
      danger
      submit="Disable"
      busy={busy}
      error={error}
      onClose={back}
      onSubmit={() =>
        run(async () => {
          await post(`/admins/${a.id}/disable`, reason.trim() ? { reason: reason.trim() } : {});
          done(`${a.name} is disabled.`);
        })
      }
    >
      <label className="fld">
        <span>
          Why <em>optional, saved to the audit log</em>
        </span>
        <input className="inp" value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} />
      </label>
      <Note>You can enable them again any time. What they did stays in the audit log.</Note>
    </Dialog>
  );
}

export const EnableAdminDialog = () => <Member>{(a) => (a.status === 'disabled' ? <Enable a={a} /> : <Navigate to="/audit" replace />)}</Member>;

function Enable({ a }: { a: TeamMember }) {
  const { busy, error, back, run, done } = useTeamAction();
  return (
    <Dialog
      size="sm"
      title={`Enable ${a.name} again?`}
      sub={`Back as ${ROLE_NAMES[a.role]}.`}
      icon="check"
      tone="blue"
      submit="Enable"
      busy={busy}
      error={error}
      onClose={back}
      onSubmit={() =>
        run(async () => {
          await post(`/admins/${a.id}/enable`, {});
          done(`${a.name} is enabled.`);
        })
      }
    >
      <Note>{a.twoStep ? 'They sign in with the same password and 2-step code as before.' : 'They never finished setting up, so send the invite again afterwards.'}</Note>
    </Dialog>
  );
}

/** For everyone else: names and roles only. */
export function AdminNames({ admins }: { admins: { id: number; name: string; role: TeamMember['role']; disabledAt: string | null; lastSeenAt: string | null }[] | undefined }) {
  return (
    <Card title="Admins">
      {admins ? (
        <ul className="plain">
          {admins.map((a) => (
            <li key={a.id}>
              <span>
                <Avatar name={a.name} />
                <span>
                  <b className="row-t">{a.name}</b>
                  <small className="mut sm"> {ROLE_NAMES[a.role]}</small>
                </span>
              </span>
              {a.disabledAt ? <Pill>Disabled</Pill> : <span className="mut sm">{a.lastSeenAt ? ago(a.lastSeenAt) : 'Invited'}</span>}
            </li>
          ))}
        </ul>
      ) : (
        <Empty>Loading…</Empty>
      )}
      <Note icon="lock">Only the Owner can invite admins or change roles.</Note>
    </Card>
  );
}
