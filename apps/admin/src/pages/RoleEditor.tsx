/** What one role can do (/audit/roles/:role), Owner only. Saving applies on people's next click. */
import { useEffect, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router';
import { Icon } from '../components/Icons';
import { Page } from '../components/Layout';
import { Avatar, Card, Empty, Loadable, Note, Pill } from '../components/ui';
import { errorText, patch } from '../lib/api';
import { date, ROLE_NAMES, when } from '../lib/format';
import { useApi } from '../lib/hooks';
import { PERMISSION_GROUPS, permissionText, TEAM_ROLES, toggled } from '../lib/roles';
import { showToast } from '../lib/toast';
import type { Permission, RolesReply, TeamReply } from '../lib/types';

function Switch({ label, on, locked, onChange }: { label: string; on: boolean; locked?: boolean; onChange?: (on: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={locked} className={`tg${on ? ' on' : ''}${locked ? ' lock' : ''}`} onClick={() => onChange?.(!on)}>
      <i />
    </button>
  );
}

export function RoleEditor() {
  const role = useParams().role?.toUpperCase();
  const known = TEAM_ROLES.find((r) => r.role === role)?.role;
  const { data, error, loading, reload } = useApi<RolesReply>(known ? '/roles' : null);
  const { data: team } = useApi<TeamReply>(known ? '/admins' : null);
  const saved = data?.roles.find((r) => r.role === known);
  // Null until something is switched, so the saved list shows as it is
  const [draft, setDraft] = useState<Permission[] | null>(null);
  const perms = draft ?? saved?.permissions ?? [];
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const changes = saved ? PERMISSION_GROUPS.flatMap((g) => g.items.map((i) => i.perm)).filter((p) => perms.includes(p) !== saved.permissions.includes(p)) : [];
  const dirty = changes.length > 0;
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  if (!known) return <Navigate to="/audit" replace />;
  const name = ROLE_NAMES[known];
  const people = team?.items.filter((a) => a.role === known && a.status !== 'disabled');

  const save = async () => {
    setBusy(true);
    setSaveError(null);
    try {
      await patch(`/roles/${known.toLowerCase()}`, { permissions: perms });
      showToast(`Saved. ${name} has the new permissions now.`);
      reload();
    } catch (err) {
      setSaveError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Page
      photo="garden"
      title={`Edit role: ${name}`}
      sub={people ? `${people.length} ${people.length === 1 ? 'admin has' : 'admins have'} this role. Changes apply straight away.` : 'Changes apply straight away.'}
      actions={
        <>
          <Link className="btn ghost" to="/audit">
            {dirty ? 'Cancel' : 'Back'}
          </Link>
          <button type="button" className="btn main" disabled={!dirty || busy} onClick={save}>
            <Icon name="check" size={16} />
            {busy ? 'Saving…' : 'Save role'}
          </button>
        </>
      }
    >
      <Loadable loading={loading && !data} error={error} onRetry={reload}>
        {data && saved && (
          <div className="grid">
            <Card className="c8" title="Permissions" aside={<span className="mut sm">Owner-only permissions can’t be given to other roles</span>}>
              <div className="perm-g">
                {PERMISSION_GROUPS.map((g) => (
                  <div key={g.title} role="group" aria-label={g.title}>
                    <div className="ph">{g.title}</div>
                    {g.items.map((i) => {
                      const needs = data.requires[i.perm];
                      return (
                        <div className="pr" key={i.perm}>
                          <span>
                            <b>{i.text}</b>
                            {i.hint && <small>{i.hint}</small>}
                            {needs && !perms.includes(needs) && <small>Also turns on “{permissionText(needs)}”</small>}
                          </span>
                          <Switch label={i.text} on={perms.includes(i.perm)} locked={data.ownerOnly.includes(i.perm)} onChange={(on) => setDraft(toggled(perms, i.perm, on, data.requires))} />
                        </div>
                      );
                    })}
                  </div>
                ))}
                <div role="group" aria-label="Never, for any role">
                  <div className="ph">Never, for any role</div>
                  <div className="pr">
                    <span>
                      <b>See live locations, emergency contacts or medical details</b>
                      <small>Built into the server, not a setting</small>
                    </span>
                    <Switch label="See live locations, emergency contacts or medical details" on={false} locked />
                  </div>
                </div>
              </div>
            </Card>

            <div className="c4 stack">
              {saveError && (
                <div role="alert">
                  <Note tone="bad" icon="warn">
                    {saveError}
                  </Note>
                </div>
              )}
              <Card title="Changes" aside={dirty && <Pill tone="warn">{`${changes.length} ${changes.length === 1 ? 'change' : 'changes'}`}</Pill>}>
                {dirty ? (
                  <ul className="changes">
                    {changes.map((p) => (
                      <li key={p}>
                        <b>{permissionText(p)}</b>
                        <span>{perms.includes(p) ? 'off → on' : 'on → off'}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <Empty>{saved.edited ? `Last changed ${when(saved.edited.at)}${saved.edited.by ? ` by ${saved.edited.by}` : ''}.` : 'Not changed yet: these are the permissions the console came with.'}</Empty>
                )}
                {dirty && !perms.includes('dashboards.view') && (
                  <Note tone="warn" icon="warn">
                    Without dashboards, {name} can’t open the overview they land on after signing in.
                  </Note>
                )}
                <Note icon="lock">Saving writes the change to the audit log.</Note>
              </Card>
              <Card title="Admins with this role">
                {people?.length ? (
                  <ul className="plain">
                    {people.map((a) => (
                      <li key={a.id}>
                        <span>
                          <Avatar name={a.name} />
                          <b className="row-t">{a.name}</b>
                        </span>
                        <span className="mut sm">Since {date(a.createdAt)}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <Empty>{people ? 'Nobody has this role yet.' : 'Loading…'}</Empty>
                )}
              </Card>
            </div>
          </div>
        )}
      </Loadable>
    </Page>
  );
}
