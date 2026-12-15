import { useState } from 'react';
import { Link } from 'react-router';
import { Bars, Legend, LineChart } from '../components/Charts';
import { Icon } from '../components/Icons';
import { Page } from '../components/Layout';
import { Card, Empty, Kpi, Loadable, Pill, Seg } from '../components/ui';
import { delta, greeting, languageName, ms, num, pct, shortDay, when } from '../lib/format';
import { useApi, useSession } from '../lib/hooks';
import type { Counts, DayPoint, Overview as OverviewData, Range, Safety, Services } from '../lib/types';

const RANGES: { value: Range; label: string }[] = [
  { value: '24h', label: '24h' },
  { value: '7d', label: '7d' },
  { value: '30d', label: '30d' },
];
const RANGE_WORDS: Record<Range, string> = { '24h': 'the last 24 hours', '7d': 'the last 7 days', '30d': 'the last 30 days' };
const VS: Record<Range, string> = { '24h': 'vs the 24 h before', '7d': 'vs the week before', '30d': 'vs the 30 days before' };

/** Last 14 known values of one daily count, for a KPI sparkline. */
const spark = (series: DayPoint[] | undefined, key: keyof Counts) => (series ?? []).slice(-14).map((d) => (d.missing ? null : ((d[key] as number | undefined) ?? null)));

function Delta({ cur, prev, range }: { cur: number | null; prev: number | null; range: Range }) {
  const d = delta(cur, prev);
  return (
    <>
      {d ? <span className={`delta ${d.up ? 'up' : 'mute'}`}>{d.text}</span> : null}
      <span className="mut sm">{d ? VS[range] : 'nothing to compare yet'}</span>
    </>
  );
}

export function ServiceList({ services, apiP95 }: { services: Services; apiP95?: number | null }) {
  const rows: [string, string, boolean][] = [
    ['API (Express)', apiP95 !== undefined ? `${ms(apiP95)} p95` : 'answering', true],
    ['Postgres + PostGIS', `${ms(services.database.ms)} ping`, services.database.up],
    ['Redis', `${ms(services.redis.ms)} ping`, services.redis.up],
    ['SOS service', `${ms(services.safety.ms)} health`, services.safety.up],
  ];
  return (
    <ul className="health">
      {rows.map(([name, detail, up]) => (
        <li key={name}>
          <span className="svc">
            <b>{name}</b>
          </span>
          <span className="mut sm">{detail}</span>
          <Pill tone={up ? 'ok' : 'bad'}>{up ? 'Up' : 'Down'}</Pill>
        </li>
      ))}
    </ul>
  );
}

export function Overview() {
  const session = useSession();
  const [range, setRange] = useState<Range>('24h');
  const [days, setDays] = useState<7 | 30 | 90>(30);
  const { data, error, loading, reload } = useApi<OverviewData>(`/overview?range=${range}&days=${days}`);
  const safety = useApi<Safety>('/safety?days=7');
  const cur = data?.kpis.current;
  const prev = data?.kpis.previous;
  const first = session?.admin.name.split(' ')[0] ?? '';

  const chartSeries = [
    { name: 'Active users', color: 'var(--blue)', values: (data?.series ?? []).map((d) => (d.missing ? null : (d.activeUsers ?? null))), area: true },
    { name: 'Trips started', color: 'var(--teal)', values: (data?.series ?? []).map((d) => (d.missing ? null : (d.tripsStarted ?? null))) },
  ];

  const events = [
    ...(safety.data?.recentSos ?? []).map((e) => ({
      key: `sos-${e.id}`,
      at: e.at,
      to: `/safety/sos/${e.id}`,
      who: e.user?.name ?? 'Signed out',
      what: 'SOS alert',
      outcome: e.outcome === 'marked_safe' ? <Pill tone="ok">Marked safe{e.minutesToSafe !== null ? ` after ${e.minutesToSafe} min` : ''}</Pill> : <Pill tone="sos">Not marked safe</Pill>,
      contacts: e.contactsTexted,
    })),
    ...(safety.data?.recentShares ?? []).map((s) => ({
      key: `share-${s.id}`,
      at: s.startedAt,
      to: `/safety/shares/${s.id}`,
      who: s.user.name,
      what: 'Live share',
      outcome: s.status === 'live' ? <Pill tone="blue">Sharing now</Pill> : s.status === 'stale' ? <Pill tone="warn">Not ended</Pill> : <Pill>Ended</Pill>,
      contacts: s.contactsTexted,
    })),
  ]
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 6);

  return (
    <Page
      photo="wada"
      title={`${greeting()}, ${first}`}
      sub={`Everything across the app, ${RANGE_WORDS[range]}.`}
      actions={<Seg label="Time range" value={range} options={RANGES} onChange={setRange} />}
    >
      <Loadable loading={loading && !data} error={error} onRetry={reload}>
        {data && cur && prev && (
          <div className="grid">
            <Kpi label="Active users" value={cur.activeUsers} foot={<Delta cur={cur.activeUsers} prev={prev.activeUsers} range={range} />} spark={spark(data.series, 'activeUsers')} />
            <Kpi label="New sign-ups" value={cur.signups} foot={<Delta cur={cur.signups} prev={prev.signups} range={range} />} spark={spark(data.series, 'signups')} sparkColor="var(--teal)" />
            <Kpi label="Trips started" value={cur.tripsStarted} foot={<Delta cur={cur.tripsStarted} prev={prev.tripsStarted} range={range} />} spark={spark(data.series, 'tripsStarted')} />
            <Kpi label="Places visited" value={cur.checkIns} foot={<span className="mut sm">check-ins, {num(cur.spotVisits)} spots</span>} />
            <Kpi
              sos
              label="SOS alerts"
              value={cur.sosAlerts}
              foot={<span className="mut sm">{cur.sosAlerts ? `${num(cur.sosMarkedSafe)} marked safe` : 'none in this time'}</span>}
            />
            <Kpi
              label="API requests"
              value={data.traffic?.requests ?? null}
              foot={<span className="mut sm">{data.traffic ? `p95 ${ms(data.traffic.p95Ms)}, ${pct(data.traffic.serverErrorRate, 2)} errors` : 'not recording (no Redis)'}</span>}
            />

            <Card
              className="c8"
              title="Daily active users"
              aside={
                <>
                  <Legend series={chartSeries} />
                  <Seg
                    label="Days shown"
                    value={days}
                    options={[
                      { value: 7, label: '7 days' },
                      { value: 30, label: '30 days' },
                      { value: 90, label: '90 days' },
                    ]}
                    onChange={setDays}
                  />
                </>
              }
            >
              <LineChart label="Active users and trips started per day" labels={data.series.map((d) => shortDay(d.day))} series={chartSeries} height={320} />
              {data.series.some((d) => d.missing) && <p className="mut sm cap">Gaps are days before the nightly count started. Today is so far.</p>}
            </Card>

            <Card className="c4" title="Service health" aside={<Link className="link" to="/system">System</Link>}>
              <ServiceList services={data.services} apiP95={data.traffic?.p95Ms ?? null} />
            </Card>

            <Card className="c7" title="Recent safety events" aside={<Link className="link" to="/safety">Safety & SOS</Link>}>
              <Loadable loading={safety.loading && !safety.data} error={safety.error} onRetry={safety.reload}>
                {events.length ? (
                  <div className="tbl">
                    <table>
                      <thead>
                        <tr>
                          <th>Time</th>
                          <th>User</th>
                          <th>Event</th>
                          <th>Outcome</th>
                          <th className="num">Contacts texted</th>
                        </tr>
                      </thead>
                      <tbody>
                        {events.map((e) => (
                          <tr key={e.key}>
                            <td>
                              <Link to={e.to}>{when(e.at)}</Link>
                            </td>
                            <td>
                              <span className="who">
                                <b>{e.who}</b>
                              </span>
                            </td>
                            <td>{e.what}</td>
                            <td>{e.outcome}</td>
                            <td className="num">{num(e.contacts)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <Empty>No SOS alerts or live shares in the last 7 days.</Empty>
                )}
              </Loadable>
            </Card>

            <div className="c5 stack">
              <Card title="Needs attention">
                {data.needsAttention.length ? (
                  <ul className="alerts">
                    {data.needsAttention.map((a) => (
                      <li key={a.title} className={`al ${a.severity === 'warning' ? 'warn' : 'info'}`}>
                        <Icon name={a.severity === 'warning' ? 'warn' : a.kind === 'data' ? 'flag' : 'info'} />
                        <span>
                          <b>{a.title}</b>
                          <span className="mut sm">{a.detail}</span>
                        </span>
                        <small>{a.severity === 'warning' ? 'Warning' : 'Info'}</small>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <Empty>Nothing needs attention right now.</Empty>
                )}
              </Card>
              <Card title="Top places" aside={<span className="mut sm">check-ins</span>}>
                {data.topPlaces.length ? <Bars rows={data.topPlaces.map((p) => ({ label: p.name, value: p.checkIns }))} /> : <Empty>No check-ins in this time.</Empty>}
              </Card>
            </div>

            <Card className="c6" title="People" aside={<span className="mut sm">all time</span>}>
              <div className="mini3">
                <div>
                  <span className="lbl">Accounts</span>
                  <b>{num(data.totals.users)}</b>
                </div>
                <div>
                  <span className="lbl">Waiting for launch</span>
                  <b>{num(data.totals.waitlist)}</b>
                </div>
                <div>
                  <span className="lbl">Saved places</span>
                  <b>{num(data.totals.savedPlaces)}</b>
                </div>
              </div>
              <Bars
                color="var(--teal)"
                max={Math.max(1, data.totals.users)}
                rows={[
                  { label: 'Email and password', value: data.totals.signIn.email },
                  { label: 'Phone', value: data.totals.signIn.phone },
                  { label: 'Google', value: data.totals.signIn.google },
                ]}
              />
              <p className="mut sm cap">Sign-in methods; one person can have more than one.</p>
            </Card>
            <Card className="c6" title="Languages" aside={<span className="mut sm">app language</span>}>
              {data.languages.length ? <Bars rows={data.languages.slice(0, 7).map((l) => ({ label: languageName(l.language), value: l.users }))} /> : <Empty>No accounts yet.</Empty>}
            </Card>
          </div>
        )}
      </Loadable>
    </Page>
  );
}
