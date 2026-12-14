import { useState } from 'react';
import { Link, Outlet, useNavigate, useParams } from 'react-router';
import { BarChart, Legend } from '../components/Charts';
import { Page } from '../components/Layout';
import { Card, Drawer, Empty, Kpi, Kv, Loadable, Note, Pill, Section, Seg } from '../components/ui';
import { num, shortDay, SMS_KINDS, stamp, when } from '../lib/format';
import { useApi } from '../lib/hooks';
import type { Safety as SafetyData, Share, SosEvent, Texts } from '../lib/types';

function SosOutcome({ e }: { e: Pick<SosEvent, 'outcome' | 'minutesToSafe'> }) {
  return e.outcome === 'marked_safe' ? <Pill tone="ok">Marked safe{e.minutesToSafe !== null ? ` after ${e.minutesToSafe} min` : ''}</Pill> : <Pill tone="sos">Not marked safe</Pill>;
}

const ShareStatus = ({ s }: { s: Pick<Share, 'status'> }) =>
  s.status === 'live' ? <Pill tone="blue">Sharing now</Pill> : s.status === 'stale' ? <Pill tone="warn">Never ended</Pill> : <Pill>Ended</Pill>;

const textsLine = (t: Texts) => {
  const parts = [`${num(t.sent)} delivered`];
  if (t.failed) parts.push(`${num(t.failed)} failed`);
  if (t.queued) parts.push(`${num(t.queued)} waiting`);
  return parts.join(', ');
};

function SmsTable({ sms }: { sms: Record<string, Texts> }) {
  const kinds = Object.keys(sms).sort((a, b) => Object.keys(SMS_KINDS).indexOf(a) - Object.keys(SMS_KINDS).indexOf(b));
  if (!kinds.length) return <Empty>No texts sent in this time.</Empty>;
  return (
    <div className="tbl">
      <table>
        <thead>
          <tr>
            <th>Kind</th>
            <th className="num">Delivered</th>
            <th className="num">Failed</th>
            <th className="num">Waiting</th>
          </tr>
        </thead>
        <tbody>
          {kinds.map((k) => (
            <tr key={k}>
              <td>{SMS_KINDS[k] ?? k}</td>
              <td className="num">{num(sms[k].sent)}</td>
              <td className="num">{sms[k].failed ? <span className="warn-t">{num(sms[k].failed)}</span> : '0'}</td>
              <td className="num">{num(sms[k].queued)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Safety() {
  const navigate = useNavigate();
  const [days, setDays] = useState<7 | 30 | 90>(30);
  const { data, error, loading, reload } = useApi<SafetyData>(`/safety?days=${days}`);
  const series = [
    { name: 'SOS alerts', color: 'var(--sos)', values: (data?.series ?? []).map((d) => d.sosAlerts) },
    { name: 'Live shares', color: 'var(--blue)', values: (data?.series ?? []).map((d) => d.tripShares) },
  ];

  return (
    <Page
      photo="lake"
      title="Safety & SOS"
      sub="Every SOS and live share, without anyone’s location, contacts or medical details."
      actions={
        <Seg
          label="Days shown"
          value={days}
          options={[
            { value: 7, label: '7d' },
            { value: 30, label: '30d' },
            { value: 90, label: '90d' },
          ]}
          onChange={setDays}
        />
      }
    >
      <Loadable loading={loading && !data} error={error} onRetry={reload}>
        {data && (
          <div className="grid">
            <Kpi sos className="w3" label="SOS alerts" value={data.totals.sosAlerts} foot={<span className="mut sm">last {days} days</span>} />
            <Kpi className="w3" label="Marked safe" value={data.totals.sosMarkedSafe} foot={<span className="mut sm">by the person, in the app</span>} />
            <Kpi className="w3" label="Not marked safe" value={data.totals.sosStillOpen} foot={<span className="mut sm">may have been fine, never tapped it</span>} />
            <Kpi className="w3" live={data.totals.activeShares > 0} label="Sharing live now" value={data.totals.activeShares} foot={<span className="mut sm">{num(data.totals.tripShares)} shares in {days} days</span>} />

            <Card className="c8" title="Per day" aside={<Legend series={series} />}>
              <BarChart label="SOS alerts and live shares per day" labels={data.series.map((d) => shortDay(d.day))} series={series} />
            </Card>
            <Card className="c4" title="Texts sent" aside={<span className="mut sm">last {days} days</span>}>
              <SmsTable sms={data.sms} />
              <Note>The phone itself calls 112 and texts contacts during an SOS; these are the texts our server sent on top.</Note>
            </Card>

            <Card className="c7" title="SOS alerts" aside={<span className="mut sm">newest 20</span>}>
              {data.recentSos.length ? (
                <div className="tbl">
                  <table>
                    <thead>
                      <tr>
                        <th>Time</th>
                        <th>User</th>
                        <th>Outcome</th>
                        <th className="num">Contacts texted</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.recentSos.map((e) => (
                        <tr key={e.id} onClick={() => navigate(`/safety/sos/${e.id}`)}>
                          <td>
                            <Link to={`/safety/sos/${e.id}`} onClick={(ev) => ev.stopPropagation()}>
                              {when(e.at)}
                            </Link>
                          </td>
                          <td>{e.user?.name ?? <span className="no">Signed out</span>}</td>
                          <td><SosOutcome e={e} /></td>
                          <td className="num">{num(e.contactsTexted)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <Empty>No SOS alerts in the last {days} days.</Empty>
              )}
            </Card>
            <Card className="c5" title="Live shares" aside={<span className="mut sm">newest 20</span>}>
              {data.recentShares.length ? (
                <div className="tbl">
                  <table>
                    <thead>
                      <tr>
                        <th>Started</th>
                        <th>User</th>
                        <th>Status</th>
                        <th className="num">Length</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.recentShares.map((s) => (
                        <tr key={s.id} onClick={() => navigate(`/safety/shares/${s.id}`)}>
                          <td>
                            <Link to={`/safety/shares/${s.id}`} onClick={(ev) => ev.stopPropagation()}>
                              {when(s.startedAt)}
                            </Link>
                          </td>
                          <td>{s.user.name}</td>
                          <td><ShareStatus s={s} /></td>
                          <td className="num">{s.minutes === null ? '–' : `${num(s.minutes)} min`}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <Empty>No live shares in the last {days} days.</Empty>
              )}
            </Card>
          </div>
        )}
      </Loadable>
      <Outlet />
    </Page>
  );
}

const closeTo = (navigate: ReturnType<typeof useNavigate>) => () => navigate('/safety', { preventScrollReset: true });

/** SOS event: time, outcome and delivery counts. No position, no contact names. */
export function SosDrawer() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data: e, error, loading, reload } = useApi<SosEvent & { texts: Record<string, Texts> }>(`/safety/sos/${id}`);
  return (
    <Drawer title={`SOS alert #${id}`} sub={e ? stamp(e.at) : undefined} onClose={closeTo(navigate)}>
      <Loadable loading={loading && !e} error={error} onRetry={reload}>
        {e && (
          <>
            <Section title="What happened">
              <Kv
                rows={[
                  ['Sent', stamp(e.at)],
                  ['User', e.user ? <Link to={`/users/${e.user.id}`}>{e.user.name}</Link> : 'Signed out (phone only)'],
                  ['Outcome', <SosOutcome e={e} />],
                  ['Marked safe at', e.markedSafeAt ? stamp(e.markedSafeAt) : '–'],
                  ['Contacts texted', num(e.contactsTexted)],
                ]}
              />
            </Section>
            <Section title="Texts from the server" hint="From one minute before the alert to 30 minutes after it ended.">
              {Object.keys(e.texts).length ? (
                <Kv rows={Object.entries(e.texts).map(([k, t]) => [SMS_KINDS[k] ?? k, textsLine(t)])} />
              ) : (
                <Empty>None. The phone may still have texted contacts itself.</Empty>
              )}
            </Section>
            <Note icon="lock">Where this happened, who was texted and any medical details are never shown here. Opening this alert was written to the audit log.</Note>
          </>
        )}
      </Loadable>
    </Drawer>
  );
}

/** Live share: when, how long, how many contacts. Never the route or positions. */
export function ShareDrawer() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data: s, error, loading, reload } = useApi<Share & { texts: Texts }>(`/safety/shares/${id}`);
  return (
    <Drawer title={`Live share #${id}`} sub={s ? stamp(s.startedAt) : undefined} onClose={closeTo(navigate)}>
      <Loadable loading={loading && !s} error={error} onRetry={reload}>
        {s && (
          <>
            <Section title="Share">
              <Kv
                rows={[
                  ['Started', stamp(s.startedAt)],
                  ['Ended', s.endedAt ? stamp(s.endedAt) : '–'],
                  ['User', <Link to={`/users/${s.user.id}`}>{s.user.name}</Link>],
                  ['Status', <ShareStatus s={s} />],
                  ['Length', s.minutes === null ? '–' : `${num(s.minutes)} min`],
                  ['Contacts sent the link', num(s.contactsTexted)],
                  ['Texts', textsLine(s.texts)],
                ]}
              />
            </Section>
            <Note icon="lock">The route and positions are never shown to admins. Opening this share was written to the audit log.</Note>
          </>
        )}
      </Loadable>
    </Drawer>
  );
}
