import { useCallback, useEffect, useState } from 'react';
import { Link, Outlet, useParams } from 'react-router';
import { Icon } from '../components/Icons';
import { Page } from '../components/Layout';
import { Avatar, Card, Empty, Kpi, Kv, Loadable, Note, Pill } from '../components/ui';
import { ago, date, languageName, num, when } from '../lib/format';
import { useApi, useCan } from '../lib/hooks';
import type { UserDetail as Detail } from '../lib/types';
import type { UserOutlet } from './UserActions';

const METHOD_WORDS = { email: 'Email and password', phone: 'Phone (OTP)', google: 'Google' } as const;
const END_WORDS: Record<string, string> = { complete: 'Finished', user: 'Ended by user', replaced: 'Another trip started', auto: 'Ended automatically' };

type Revealed = { field: 'email' | 'phone'; value: string; until: number };

/** A revealed email or phone: only in this page's memory, gone after its 60 seconds or on leaving. */
function useRevealed(userId: string | undefined) {
  const [shown, setShown] = useState<Revealed | null>(null);
  const [left, setLeft] = useState(0);
  useEffect(() => setShown(null), [userId]);
  useEffect(() => {
    if (!shown) return;
    const tick = () => {
      const s = Math.ceil((shown.until - Date.now()) / 1000);
      if (s <= 0) setShown(null);
      else setLeft(s);
    };
    tick();
    const timer = window.setInterval(tick, 500);
    return () => window.clearInterval(timer);
  }, [shown]);
  const reveal = useCallback((field: Revealed['field'], value: string, seconds: number) => setShown({ field, value, until: Date.now() + seconds * 1000 }), []);
  return { shown, left, reveal, hide: () => setShown(null) };
}

/** One profile, masked. Opening it is written to the audit log by the API. */
export function UserDetail() {
  const { id } = useParams();
  const valid = /^\d+$/.test(id ?? '');
  const { data: u, error, loading, reload } = useApi<Detail>(valid ? `/users/${id}` : null);
  const can = useCan();
  const { shown, left, reveal, hide } = useRevealed(id);

  const contact = (field: 'email' | 'phone', masked: string | null) => {
    if (!masked) return <span className="no">None</span>;
    if (shown?.field === field) {
      return (
        <span className="contact">
          <span className="plain-v">{shown.value}</span>
          <small className="mut">{left} s</small>
          <button type="button" className="reveal on" aria-label={`Hide ${field}`} title="Hide now" onClick={hide}>
            <Icon name="eye" size={14} />
          </button>
        </span>
      );
    }
    return (
      <span className="contact">
        <span className="mask">{masked}</span>
        {can('users.reveal') && (
          <Link className="reveal" to={`reveal/${field}`} aria-label={`Reveal ${field}`} title="Reveal for 60 seconds">
            <Icon name="eye" size={14} />
          </Link>
        )}
      </span>
    );
  };

  return (
    <Page photo="parvati" title="User profile" sub={u ? `User #${u.id}, joined ${date(u.createdAt)}` : valid ? 'Loading…' : 'Not a user id'}>
      {!valid ? (
        <Empty>That is not a user id.</Empty>
      ) : (
        <Loadable loading={loading && !u} error={error} onRetry={reload}>
          {u && (
            <div className="grid">
              <section className="card c12 hero-u">
                <div className="who big">
                  <Avatar name={u.name} size="xl" />
                  <span>
                    <b>{u.name}</b>
                    <small>
                      Level {u.level}, {u.levelName}
                      <i className="sep" />
                      {num(u.xp)} XP
                      <i className="sep" />
                      {languageName(u.language)}
                      <i className="sep" />
                      {u.theme[0].toUpperCase() + u.theme.slice(1)} theme
                    </small>
                  </span>
                </div>
                <div className="hero-act">
                  {u.suspension ? (
                    <Pill tone="bad">Suspended</Pill>
                  ) : (
                    <Pill tone={u.activity.activeSessions ? 'ok' : 'mute'}>{u.activity.activeSessions ? 'Signed in' : 'Signed out'}</Pill>
                  )}
                  <Link className="btn ghost" to="/users">
                    All users
                  </Link>
                  {can('users.suspend') && u.email && (
                    <Link className="btn ghost" to="reset">
                      <Icon name="mail" size={16} />
                      Reset password
                    </Link>
                  )}
                  {can('users.suspend') &&
                    (u.suspension ? (
                      <Link className="btn main" to="restore">
                        <Icon name="check" size={16} />
                        Restore
                      </Link>
                    ) : (
                      <Link className="btn ghost" to="suspend">
                        <Icon name="ban" size={16} />
                        Suspend
                      </Link>
                    ))}
                  {can('users.delete') && (
                    <Link className="btn danger" to="delete">
                      <Icon name="trash" size={16} />
                      Delete account
                    </Link>
                  )}
                </div>
              </section>

              {u.suspension && (
                <section className="card c12">
                  <dl className="facts">
                    <div>
                      <dt>Suspended</dt>
                      <dd>{when(u.suspension.since)}</dd>
                    </div>
                    <div>
                      <dt>Ends</dt>
                      <dd>{u.suspension.until ? `${when(u.suspension.until)}, by itself` : 'When an admin restores it'}</dd>
                    </div>
                    <div>
                      <dt>Reason</dt>
                      <dd>{u.suspension.reason ?? '–'}</dd>
                    </div>
                  </dl>
                  <Note tone="warn" icon="warn">
                    Signing in is blocked. SOS on their phone still works.
                  </Note>
                </section>
              )}

              <div className="c4 stack">
                <Card title="Profile">
                  <Kv
                    rows={[
                      ['Email', contact('email', u.email)],
                      ['Phone', contact('phone', u.phone)],
                      ['Signed in with', u.signIn.length ? u.signIn.map((m) => METHOD_WORDS[m]).join(', ') : 'None'],
                      ['Joined', date(u.createdAt)],
                      ['Last active', ago(u.lastActiveAt)],
                      ['Open sessions', num(u.activity.activeSessions)],
                    ]}
                  />
                  {can('users.suspend') && u.activity.activeSessions > 0 && (
                    <Link className="btn ghost full" to="sign-out">
                      <Icon name="out" size={16} />
                      Sign out all sessions
                    </Link>
                  )}
                  <Note icon="lock">{can('users.reveal') ? 'Revealing an email or phone needs a reason and is written to the audit log.' : 'Contact details stay masked for your role.'}</Note>
                </Card>
                <Card title="Safety setup">
                  <ul className="plain">
                    <li>
                      <span>Emergency contacts</span>
                      <b>{u.activity.emergencyContactCount ? `${u.activity.emergencyContactCount} set up` : 'None yet'}</b>
                    </li>
                    <li>
                      <span>SOS alerts sent</span>
                      <b>{num(u.activity.sosAlerts)}</b>
                    </li>
                    <li>
                      <span>Live shares started</span>
                      <b>{num(u.activity.tripShares)}</b>
                    </li>
                  </ul>
                  <Note icon="lock">Contacts, medical details and locations are never shown to admins. Only the user and, during an SOS, their contacts see them.</Note>
                </Card>
              </div>

              <div className="c8 stack">
                <div className="grid inner">
                  <Kpi label="Trips" value={u.activity.trips} foot={<span className="mut sm">{num(u.activity.planDays)} plan days</span>} />
                  <Kpi label="Places visited" value={u.activity.stamps} foot={<span className="mut sm">{num(u.activity.spotVisits)} spots too</span>} />
                  <Kpi label="Saved places" value={u.activity.savedPlaces} foot={<span className="mut sm">{num(u.activity.plannedStops)} planned stops</span>} />
                  <Kpi label="SOS alerts" value={u.activity.sosAlerts} foot={<span className="mut sm">all time</span>} />
                </div>
                <Card title="Recent trips" aside={<span className="mut sm">newest first</span>}>
                  {u.recentTrips.length ? (
                    <div className="tbl">
                      <table>
                        <thead>
                          <tr>
                            <th>Started</th>
                            <th>Plan day</th>
                            <th>How it ended</th>
                            <th className="num">Places</th>
                            <th className="num">Distance</th>
                            <th className="num">XP</th>
                          </tr>
                        </thead>
                        <tbody>
                          {u.recentTrips.map((t) => (
                            <tr key={t.id}>
                              <td>{when(t.startedAt)}</td>
                              <td>Day {t.dayNumber}</td>
                              <td>{t.endedAt ? (END_WORDS[t.endReason ?? ''] ?? 'Ended') : <Pill tone="blue">In progress</Pill>}</td>
                              <td className="num">{num(t.placesVisited)}</td>
                              <td className="num">{t.km === null ? '–' : `${t.km.toFixed(1)} km`}</td>
                              <td className="num">{num(t.xpEarned)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <Empty>No trips yet.</Empty>
                  )}
                </Card>
                <Note icon="info">You opening this profile was written to the audit log.</Note>
              </div>
            </div>
          )}
        </Loadable>
      )}
      {u && <Outlet context={{ user: u, reload, reveal } satisfies UserOutlet} />}
    </Page>
  );
}
