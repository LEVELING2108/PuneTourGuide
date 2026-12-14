import { useState } from 'react';
import { Link, Outlet, useNavigate, useParams } from 'react-router';
import { Bars, Legend, LineChart } from '../components/Charts';
import { Page } from '../components/Layout';
import { Card, Drawer, Empty, Kpi, Kv, Loadable, Note, Pill, Section, Seg } from '../components/ui';
import { duration, hourLabel, ms, num, pct, shortDay, SMS_KINDS, stamp, when } from '../lib/format';
import { useApi } from '../lib/hooks';
import type { JobRun, JobRunRow, Monitor, Range, System as SystemData, Traffic } from '../lib/types';
import { ServiceList } from './Overview';

/** What each nightly job does, in words. */
const JOBS: Record<string, string> = {
  'daily-stats': 'Daily totals for the charts (00:30)',
  cleanup: 'Delete old sessions, codes and texts',
  'help-refresh': 'Refresh nearby hospitals and police',
};

function JobStatusPill({ status }: { status: JobRunRow['status'] }) {
  return status === 'OK' ? <Pill tone="ok">Finished</Pill> : status === 'FAILED' ? <Pill tone="bad">Failed</Pill> : <Pill tone="blue">Running</Pill>;
}

const monitorPill = (m: Monitor) =>
  m.status === 'up' ? <Pill tone="ok">Up</Pill> : m.status === 'down' ? <Pill tone="bad">Down</Pill> : m.status === 'paused' ? <Pill>Paused</Pill> : <Pill tone="warn">Checking</Pill>;

const uptime = (n: number | null) => (n === null ? '–' : `${n.toFixed(2).replace(/\.?0+$/, '')}%`);

function TrafficCard() {
  const [range, setRange] = useState<Range>('24h');
  const { data: t, error, loading, reload } = useApi<Traffic>(`/traffic?range=${range}`);
  const series = [
    { name: 'Requests', color: 'var(--blue)', values: t?.recording ? t.series.map((s) => s.requests) : [], area: true },
    { name: 'Server errors', color: 'var(--bad)', values: t?.recording ? t.series.map((s) => s.serverErrors) : [] },
  ];
  return (
    <Card
      className="c12"
      title="API traffic"
      aside={
        <>
          <Legend series={series} />
          <Seg
            label="Traffic time range"
            value={range}
            options={[
              { value: '24h', label: '24h' },
              { value: '7d', label: '7d' },
              { value: '30d', label: '30d' },
            ]}
            onChange={setRange}
          />
        </>
      }
    >
      <Loadable loading={loading && !t} error={error} onRetry={reload}>
        {t && !t.recording && <Empty>Not recording: traffic is counted in Redis, and Redis is not connected.</Empty>}
        {t?.recording && (
          <>
            <div className="mini3 mini4">
              <div>
                <span className="lbl">Requests</span>
                <b>{num(t.totals.requests)}</b>
              </div>
              <div>
                <span className="lbl">Response time p50 / p95</span>
                <b>
                  {ms(t.totals.p50Ms)} / {ms(t.totals.p95Ms)}
                </b>
              </div>
              <div>
                <span className="lbl">Server errors</span>
                <b>
                  {num(t.totals.serverErrors)} <span className="mut sm">({pct(t.totals.serverErrorRate, 2)})</span>
                </b>
              </div>
              <div>
                <span className="lbl">Web / Android</span>
                <b>
                  {num(t.byClient.web)} / {num(t.byClient.android)}
                </b>
              </div>
            </div>
            <LineChart label="Requests and server errors over time" labels={t.series.map((s) => (range === '24h' ? hourLabel(s.at) : shortDay(s.at)))} series={series} height={240} />
            <div className="split">
              <div>
                <h3 className="sub-h">Busiest routes</h3>
                {t.topRoutes.length ? (
                  <div className="tbl">
                    <table>
                      <thead>
                        <tr>
                          <th>Route</th>
                          <th className="num">Requests</th>
                          <th className="num">p95</th>
                          <th className="num">4xx / 5xx</th>
                        </tr>
                      </thead>
                      <tbody>
                        {t.topRoutes.map((r) => (
                          <tr key={r.route}>
                            <td>
                              <code>{r.route}</code>
                            </td>
                            <td className="num">{num(r.requests)}</td>
                            <td className="num">{ms(r.p95Ms)}</td>
                            <td className="num">
                              {num(r.clientErrors)} / {r.serverErrors ? <span className="warn-t">{num(r.serverErrors)}</span> : '0'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <Empty>No requests counted yet.</Empty>
                )}
              </div>
              <div>
                <h3 className="sub-h">Slowest routes</h3>
                {t.slowRoutes.length ? (
                  <Bars rows={t.slowRoutes.map((r) => ({ label: r.route, value: r.p95Ms ?? 0 }))} color="var(--gold)" />
                ) : (
                  <Empty>Routes need 20 requests before they are ranked.</Empty>
                )}
                <h3 className="sub-h">Visitors per day</h3>
                <Bars rows={t.visitors.slice(-7).map((v) => ({ label: shortDay(v.day), value: v.count }))} color="var(--teal)" />
                <p className="mut sm cap">Counted without keeping IP addresses (a daily salted hash). Admin pages and health checks are not counted.</p>
              </div>
            </div>
          </>
        )}
      </Loadable>
    </Card>
  );
}

export function System() {
  const navigate = useNavigate();
  const { data, error, loading, reload } = useApi<SystemData>('/system');
  const p = data?.process;
  return (
    <Page
      photo="caves"
      title="System"
      sub="Servers, uptime monitors, texts and the nightly jobs."
      actions={
        <button type="button" className="btn ghost" onClick={reload} disabled={loading}>
          {loading ? 'Checking…' : 'Check again'}
        </button>
      }
    >
      <Loadable loading={loading && !data} error={error} onRetry={reload}>
        {data && p && (
          <div className="grid">
            <Kpi className="w3" label="API up for" value={p.uptimeSeconds} format={(n) => (n === null ? '–' : duration(n))} foot={<span className="mut sm">this instance, {p.version.slice(0, 7)}</span>} />
            <Kpi className="w3" label="API memory" value={p.memoryMb.rss} format={(n) => `${num(n)} MB`} foot={<span className="mut sm">heap {num(p.memoryMb.heapUsed)} MB, Node {p.node}</span>} />
            <Kpi
              className="w3"
              label="Server memory free"
              value={p.serverMemoryMb.free}
              format={(n) => `${num(n)} MB`}
              foot={<span className="mut sm">of {num(p.serverMemoryMb.total)} MB</span>}
            />
            <Kpi className="w3" label="Load average" value={null} format={() => p.loadAverage.map((n) => n.toFixed(2)).join('  ')} foot={<span className="mut sm">1, 5 and 15 minutes</span>} />

            <Card className="c4" title="Services" aside={<span className="mut sm">checked now</span>}>
              <ServiceList services={data.services} apiP95={data.traffic.recording ? data.traffic.totals.p95Ms : undefined} />
            </Card>

            <Card className="c8" title="Uptime monitors" aside={<span className="src">UptimeRobot</span>}>
              {!data.monitors.configured ? (
                <Empty>Not connected. Add a read-only UptimeRobot key as UPTIMEROBOT_API_KEY (docs/LAUNCH_SETUP.md step 26).</Empty>
              ) : !data.monitors.ok ? (
                <Empty>UptimeRobot did not answer. Trying again in a minute.</Empty>
              ) : data.monitors.monitors.length ? (
                <ul className="monitors">
                  {data.monitors.monitors.map((m) => (
                    <li key={m.name + m.url}>
                      <span className="svc">
                        <span>
                          <b>{m.name}</b>
                          <small>{m.url}</small>
                        </span>
                      </span>
                      {monitorPill(m)}
                      <span className="m-n">
                        <b>{uptime(m.uptime.month)}</b>
                        <small>30 days</small>
                      </span>
                      <span className="m-n">
                        <b>{ms(m.responseMs)}</b>
                        <small>response</small>
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <Empty>No monitors set up in UptimeRobot.</Empty>
              )}
            </Card>

            <TrafficCard />

            <Card className="c7" title="Nightly jobs" aside={<span className="mut sm">newest run of each</span>}>
              {data.jobs.latest.length ? (
                <ul className="health">
                  {data.jobs.latest.map((j) => (
                    <li key={j.job}>
                      <span className="svc">
                        <span>
                          <b>
                            <Link to={`/system/jobs/${j.id}`}>{j.job}</Link>
                          </b>
                          <small className="mut sm"> {JOBS[j.job] ?? ''}</small>
                        </span>
                      </span>
                      <span className="mut sm">{when(j.startedAt)}</span>
                      <JobStatusPill status={j.status} />
                    </li>
                  ))}
                </ul>
              ) : (
                <Empty>No job has run yet. The daily totals run at 00:30 Pune time.</Empty>
              )}
              {data.jobs.recent.length > 0 && (
                <div className="tbl cap">
                  <table>
                    <thead>
                      <tr>
                        <th>Started</th>
                        <th>Job</th>
                        <th>Status</th>
                        <th className="num">Rows</th>
                        <th>Note</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.jobs.recent.slice(0, 10).map((j) => (
                        <tr key={j.id} onClick={() => navigate(`/system/jobs/${j.id}`)}>
                          <td>
                            <Link to={`/system/jobs/${j.id}`} onClick={(e) => e.stopPropagation()}>
                              {when(j.startedAt)}
                            </Link>
                          </td>
                          <td>{j.job}</td>
                          <td><JobStatusPill status={j.status} /></td>
                          <td className="num">{num(j.rows)}</td>
                          <td className="clip">{j.note ?? ''}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>

            <div className="c5 stack">
              <Card title="Texts and email" aside={<span className="mut sm">last 24 hours</span>}>
                <Kv
                  rows={[
                    ['SMS provider', data.sms.provider],
                    ['Email provider', data.email.provider],
                    ...Object.entries(data.sms.last24h).map(([k, t]): [string, string] => [SMS_KINDS[k] ?? k, `${num(t.sent)} delivered${t.failed ? `, ${num(t.failed)} failed` : ''}`]),
                  ]}
                />
              </Card>
              <Card title="Google Maps budget" aside={<span className="mut sm">today, Pune time</span>}>
                {data.google.length ? (
                  <ul className="bars">
                    {data.google.map((g) => (
                      <li key={g.kind}>
                        <span>{g.kind}</span>
                        <span className="meter">
                          <i style={{ width: `${g.cap ? Math.min(100, (g.used / g.cap) * 100) : 0}%`, background: g.cap && g.used / g.cap >= 0.9 ? 'var(--warn)' : 'var(--blue)' }} />
                        </span>
                        <b className="num">
                          {num(g.used)} / {num(g.cap)}
                        </b>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <Empty>No Google calls today.</Empty>
                )}
                <p className="mut sm cap">Past a cap the app shows places without Google data until midnight.</p>
              </Card>
            </div>
          </div>
        )}
      </Loadable>
      <Outlet />
    </Page>
  );
}

/** One job run with its log (no personal data is ever written to job logs). */
export function JobDrawer() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data: run, error, loading, reload } = useApi<JobRun>(`/jobs/${id}`);
  const took = run?.finishedAt ? Math.round((new Date(run.finishedAt).getTime() - new Date(run.startedAt).getTime()) / 1000) : null;
  return (
    <Drawer wide title={run ? run.job : `Job run #${id}`} sub={run ? JOBS[run.job] : undefined} onClose={() => navigate('/system', { preventScrollReset: true })}>
      <Loadable loading={loading && !run} error={error} onRetry={reload}>
        {run && (
          <>
            <Section title="Run">
              <Kv
                rows={[
                  ['Status', <JobStatusPill status={run.status} />],
                  ['Started', stamp(run.startedAt)],
                  ['Finished', run.finishedAt ? stamp(run.finishedAt) : '–'],
                  ['Took', took === null ? '–' : took < 60 ? `${took} s` : duration(took)],
                  ['Rows', num(run.rows)],
                  ['Note', run.note ?? '–'],
                ]}
              />
            </Section>
            <Section title="Log" hint="The last 200 lines.">
              {run.log ? <pre className="logbox">{run.log}</pre> : <Empty>Nothing was logged.</Empty>}
            </Section>
            {run.status === 'FAILED' && <Note tone="warn" icon="warn">Running a job again from here comes with the admin actions. Until then it runs again on its next schedule.</Note>}
          </>
        )}
      </Loadable>
    </Drawer>
  );
}
