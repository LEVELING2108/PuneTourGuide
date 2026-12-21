import { useEffect, useState } from 'react';
import { Link, Outlet, useNavigate, useParams, useSearchParams } from 'react-router';
import { Page } from '../components/Layout';
import { Card, Drawer, Empty, Kv, Loadable, Note, Pill, Section } from '../components/ui';
import { ROLE_NAMES, stamp, when } from '../lib/format';
import { useApi, useCan } from '../lib/hooks';
import { permissionText } from '../lib/roles';
import type { AuditPage, AuditRow, Role, TeamReply } from '../lib/types';
import { AdminNames, AdminsCard, RolesCard, type TeamOutlet } from './Admins';

/** Audit actions in words. Anything new still shows, as its code. */
const ACTIONS: Record<string, string> = {
  'admin.login': 'Signed in',
  'admin.login.failed': 'Sign-in failed',
  'admin.logout': 'Signed out',
  'admin.setup': 'Set up their account',
  'admin.created': 'Account created',
  'admin.setup.relinked': 'Got a new setup link',
  'admin.invite': 'Invited an admin',
  'admin.invite.resend': 'Sent an invite again',
  'admin.role': 'Changed an admin’s role',
  'admin.disable': 'Disabled an admin',
  'admin.enable': 'Enabled an admin again',
  'role.edit': 'Changed what a role can do',
  'user.search': 'Searched users by contact',
  'user.view': 'Opened a profile',
  'user.reveal': 'Revealed a contact detail',
  'user.password.reset': 'Sent a password reset',
  'user.signout': 'Signed a user out everywhere',
  'user.suspend': 'Suspended an account',
  'user.restore': 'Restored an account',
  'user.export': 'Exported users as CSV',
  'user.delete': 'Deleted an account',
  'sos.view': 'Opened an SOS alert',
  'share.view': 'Opened a live share',
  'place.create': 'Added a place (draft)',
  'place.edit': 'Edited a place',
  'place.publish': 'Published a place',
  'place.hide': 'Hid a place',
  'place.show': 'Showed a place again',
  'place.discard': 'Deleted a draft place',
  'place.reports.fix': 'Fixed what people reported',
  'place.reports.dismiss': 'Dismissed user reports',
};

const FILTERS = [
  { value: '', label: 'Everything' },
  { value: 'admin', label: 'Admins' },
  { value: 'role', label: 'Roles' },
  { value: 'user', label: 'Users' },
  { value: 'sos', label: 'SOS' },
  { value: 'share', label: 'Live shares' },
  { value: 'place', label: 'Places' },
];

const actionText = (r: Pick<AuditRow, 'action' | 'meta'>) => {
  const base = ACTIONS[r.action] ?? r.action;
  const step = r.meta && typeof r.meta.step === 'string' ? r.meta.step : null;
  return step ? `${base} (${step === 'code' ? 'wrong code' : 'wrong password'})` : base;
};

/** Permission names in a role change, in words; everything else as it is. */
const detail = (r: AuditRow, v: unknown) => {
  if (v === null) return 'none';
  if (r.action === 'role.edit') return String(v).split(', ').map(permissionText).join(', ');
  if (r.action.startsWith('admin.') && typeof v === 'string') return ROLE_NAMES[v as Role] ?? v;
  return typeof v === 'object' ? JSON.stringify(v) : String(v);
};

function Target({ r }: { r: AuditRow }) {
  if (!r.targetId) return <span className="mut">{r.targetType === 'user' ? 'Users list' : r.targetType}</span>;
  if (r.targetType === 'user') return <Link to={`/users/${r.targetId}`}>User #{r.targetId}</Link>;
  if (r.targetType === 'sos') return <Link to={`/safety/sos/${r.targetId}`}>SOS #{r.targetId}</Link>;
  if (r.targetType === 'share') return <Link to={`/safety/shares/${r.targetId}`}>Share #{r.targetId}</Link>;
  if (r.targetType === 'admin') return <span>Admin #{r.targetId}</span>;
  if (r.targetType === 'role') return <span>{ROLE_NAMES[r.targetId as Role] ?? r.targetId}</span>;
  if (r.targetType === 'place') return <Link to={`/places/${r.targetId}`}>Place #{r.targetId}</Link>;
  return (
    <span>
      {r.targetType} #{r.targetId}
    </span>
  );
}

export function Audit() {
  const navigate = useNavigate();
  const isOwner = useCan()('admins.manage');
  const team = useApi<TeamReply>(isOwner ? '/admins' : null);
  const [params, setParams] = useSearchParams();
  const action = params.get('action') ?? '';
  const adminId = params.get('admin') ?? '';
  const [cursor, setCursor] = useState<number | null>(null);
  const [rows, setRows] = useState<AuditRow[]>([]);

  useEffect(() => {
    setCursor(null);
    setRows([]);
  }, [action, adminId]);

  const query = new URLSearchParams({ limit: '50' });
  if (action) query.set('action', action);
  if (adminId) query.set('adminId', adminId);
  if (cursor) query.set('cursor', String(cursor));
  const { data, error, loading, reload } = useApi<AuditPage>(`/audit?${query}`);

  // "Load more" appends the next page to what is already shown
  useEffect(() => {
    if (!data) return;
    setRows((prev) => {
      const seen = new Set(prev.map((r) => r.id));
      return [...prev, ...data.items.filter((r) => !seen.has(r.id))].sort((a, b) => b.id - a.id);
    });
  }, [data]);

  // A change to an admin is also a new entry at the top of the log
  const refresh = () => {
    team.reload();
    setCursor(null);
    reload();
  };

  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next);
  };

  return (
    <Page photo="garden" title="Audit & roles" sub="Who can do what, and a record of everything admins did. The record can't be edited or deleted.">
      <div className="grid">
        {isOwner && <AdminsCard team={team.data} error={team.error} loading={team.loading} reload={team.reload} />}
        {isOwner && <RolesCard />}
        <section className="card c8 flush">
          <div className="toolbar">
            <div className="chips" role="group" aria-label="Show">
              {FILTERS.map((f) => (
                <button key={f.value} type="button" className={`chip${action === f.value ? ' on' : ''}`} aria-pressed={action === f.value} onClick={() => set('action', f.value)}>
                  {f.label}
                </button>
              ))}
            </div>
            <label className="chip select">
              <select aria-label="Admin" value={adminId} onChange={(e) => set('admin', e.target.value)}>
                <option value="">Every admin</option>
                {data?.admins.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="pad-y">
            <Loadable loading={loading && !rows.length} error={error} onRetry={reload}>
              {rows.length ? (
                <div className="tbl">
                  <table>
                    <thead>
                      <tr>
                        <th>Time</th>
                        <th>Admin</th>
                        <th>Did</th>
                        <th>On</th>
                        <th>Field</th>
                        <th>Reason</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((r) => (
                        <tr key={r.id} onClick={() => navigate(`/audit/${r.id}${window.location.search}`)}>
                          <td>
                            <Link to={`/audit/${r.id}${window.location.search}`} onClick={(e) => e.stopPropagation()}>
                              {when(r.at)}
                            </Link>
                          </td>
                          <td>{r.admin.name}</td>
                          <td>{r.action === 'admin.login.failed' ? <Pill tone="warn">{actionText(r)}</Pill> : actionText(r)}</td>
                          <td onClick={(e) => e.stopPropagation()}>
                            <Target r={r} />
                          </td>
                          <td>{r.field ?? ''}</td>
                          <td className="clip">{r.reason ?? ''}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="pad">
                  <Empty>Nothing recorded{action || adminId ? ' for these filters' : ''} yet.</Empty>
                </div>
              )}
            </Loadable>
          </div>
          {data?.nextCursor && (
            <div className="pager">
              <span className="mut sm">{rows.length} shown, newest first</span>
              <button className="btn ghost sm" type="button" disabled={loading} onClick={() => setCursor(data.nextCursor)}>
                {loading ? 'Loading…' : 'Load more'}
              </button>
            </div>
          )}
        </section>

        <div className="c4 stack">
          {!isOwner && <AdminNames admins={data?.admins} />}
          <Card title="What is recorded">
            <Note icon="lock">
              Every sign-in, failed sign-in, profile opened, SOS alert or live share opened, search by email or phone, every action on an account with its reason, every change to a place with its old and new
              values, and every change to an admin or a role. Searches and reveals record the field, never the value.
            </Note>
          </Card>
        </div>
      </div>
      <Outlet context={{ team: team.data, reloadTeam: refresh } satisfies TeamOutlet} />
    </Page>
  );
}

export function AuditDrawer() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data: r, error, loading, reload } = useApi<AuditRow>(`/audit/${id}`);
  return (
    <Drawer title={r ? actionText(r) : `Entry #${id}`} sub={r ? stamp(r.at) : undefined} onClose={() => navigate(`/audit${window.location.search}`, { preventScrollReset: true })}>
      <Loadable loading={loading && !r} error={error} onRetry={reload}>
        {r && (
          <>
            <Section title="Entry">
              <Kv
                rows={[
                  ['When', stamp(r.at)],
                  ['Admin', `${r.admin.name} (${ROLE_NAMES[r.admin.role]})`],
                  ['Action', <code>{r.action}</code>],
                  ['On', <Target r={r} />],
                  ['Field', r.field ?? '–'],
                  ['Reason', r.reason ?? '–'],
                ]}
              />
            </Section>
            <Section title="From">
              <Kv
                rows={[
                  ['IP address', r.ip ?? '–'],
                  ['Browser', <span className="clip">{r.userAgent ?? '–'}</span>],
                ]}
              />
            </Section>
            {r.meta && Object.keys(r.meta).length > 0 && (
              <Section title="Details">
                <Kv rows={Object.entries(r.meta).map(([k, v]) => [k, detail(r, v)])} />
              </Section>
            )}
            <Note icon="lock">Entry #{r.id}. The database refuses to change or delete audit entries.</Note>
          </>
        )}
      </Loadable>
    </Drawer>
  );
}
