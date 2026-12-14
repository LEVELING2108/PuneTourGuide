import { Link, useParams } from 'react-router';
import { Page } from '../components/Layout';
import { Avatar, Card, Empty, Kpi, Kv, Loadable, Note, Pill } from '../components/ui';
import { ago, date, languageName, num, when } from '../lib/format';
import { useApi } from '../lib/hooks';
import type { UserDetail as Detail } from '../lib/types';

const METHOD_WORDS = { email: 'Email and password', phone: 'Phone (OTP)', google: 'Google' } as const;
const END_WORDS: Record<string, string> = { complete: 'Finished', user: 'Ended by user', replaced: 'Another trip started', auto: 'Ended automatically' };

/** One profile, masked. Opening it is written to the audit log by the API. */
export function UserDetail() {
  const { id } = useParams();
  const valid = /^\d+$/.test(id ?? '');
  const { data: u, error, loading, reload } = useApi<Detail>(valid ? `/users/${id}` : null);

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
                  <Pill tone={u.activity.activeSessions ? 'ok' : 'mute'}>{u.activity.activeSessions ? 'Signed in' : 'Signed out'}</Pill>
                  <Link className="btn ghost" to="/users">
                    All users
                  </Link>
                </div>
              </section>

              <div className="c4 stack">
                <Card title="Profile">
                  <Kv
                    rows={[
                      ['Email', u.email ? <span className="mask">{u.email}</span> : <span className="no">None</span>],
                      ['Phone', u.phone ? <span className="mask">{u.phone}</span> : <span className="no">None</span>],
                      ['Signed in with', u.signIn.length ? u.signIn.map((m) => METHOD_WORDS[m]).join(', ') : 'None'],
                      ['Joined', date(u.createdAt)],
                      ['Last active', ago(u.lastActiveAt)],
                      ['Open sessions', num(u.activity.activeSessions)],
                    ]}
                  />
                  <Note>Contact details stay masked. Revealing one (with a reason, written to the audit log) comes with the user actions.</Note>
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
    </Page>
  );
}
