import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { Icon } from '../components/Icons';
import { Page } from '../components/Layout';
import { Card, Empty, Kpi, Loadable, Pill } from '../components/ui';
import { ago, num } from '../lib/format';
import { useApi, useCan } from '../lib/hooks';
import { clock, peopleText, REPORT_WORDS, STATUS_PILL } from '../lib/places';
import type { PlaceFilter, PlaceRow, PlacesPage, ReportGroup } from '../lib/types';

const PAGE = 25;

const FILTERS: { value: PlaceFilter; label: string }[] = [
  { value: 'curated', label: 'Curated' },
  { value: 'drafts', label: 'Drafts' },
  { value: 'hidden', label: 'Hidden' },
  { value: 'missing-marathi', label: 'Missing Marathi name' },
  { value: 'side-quests', label: 'Side quests' },
];

function Hours({ p }: { p: PlaceRow }) {
  if (p.opensAt !== null && p.closesAt !== null) return <>{`${clock(p.opensAt)} to ${clock(p.closesAt)}`}</>;
  return p.hours ? <span title="Shown in the app, but “Open now” can’t be worked out without times">{p.hours}</span> : <span className="no">Not set</span>;
}

/** Open "Report a problem" reports from the app, one row per place and problem. */
function UserReports() {
  const { data, error, loading, reload } = useApi<{ groups: ReportGroup[] }>('/places/reports');
  const groups = data?.groups ?? [];
  return (
    <Card className="c12" title="User reports" aside={data && <span className="mut sm">{groups.length ? `${groups.length} open` : 'All clear'}</span>}>
      <Loadable loading={loading && !data} error={error} onRetry={reload}>
        {groups.length ? (
          <ul className="reports">
            {groups.map((g) => {
              const notes = g.reports.filter((r) => r.note);
              return (
                <li key={`${g.placeId}:${g.kind}`}>
                  <div>
                    <b>
                      {g.place}: {REPORT_WORDS[g.kind]}, {peopleText(g.people)}
                    </b>
                    <small className="mut">
                      Last {ago(g.lastAt)}
                      {g.placeStatus !== 'published' && `, place is ${STATUS_PILL[g.placeStatus].text.toLowerCase()}`}
                    </small>
                    {notes.length > 0 && <p className="sm">“{notes[0].note}”{notes.length > 1 && <span className="mut"> and {notes.length - 1} more {notes.length === 2 ? 'note' : 'notes'}</span>}</p>}
                  </div>
                  <div className="acts">
                    <Link className="btn sm" to={`/places/${g.placeId}`}>
                      Fix
                    </Link>
                    <Link className="btn ghost sm" to={`/places/${g.placeId}/reports/${g.kind}/dismiss`}>
                      Dismiss
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <Empty>No open reports. When someone taps “Report a problem” on a place, it shows here.</Empty>
        )}
      </Loadable>
    </Card>
  );
}

/** The catalogue: curated places, drafts, hidden ones and side quests. Filters live in the address. */
export function Places() {
  const navigate = useNavigate();
  const can = useCan();
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const filter = (FILTERS.find((f) => f.value === params.get('filter'))?.value ?? 'curated') as PlaceFilter;
  const [cursors, setCursors] = useState<number[]>([]);
  const [text, setText] = useState(q);

  useEffect(() => {
    setCursors([]);
    setText(q);
  }, [q, filter]);

  const query = new URLSearchParams({ limit: String(PAGE), filter });
  if (q) query.set('q', q);
  if (cursors.length) query.set('cursor', String(cursors[cursors.length - 1]));
  const { data, error, loading, reload } = useApi<PlacesPage>(`/places?${query}`);
  const t = data?.totals;

  const setParam = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next);
  };
  const search = (e: FormEvent) => {
    e.preventDefault();
    setParam('q', text.trim());
  };
  const start = cursors.length * PAGE;

  return (
    <Page
      photo="caves"
      title="Places & data"
      sub="The curated places, side quests from OpenStreetMap, and what the app shows for each."
      actions={
        can('places.manage') && (
          <Link className="btn main" to="/places/new">
            <Icon name="pin" size={16} />
            Add place
          </Link>
        )
      }
    >
      <div className="grid">
        <Kpi className="w3" label="Curated places in the app" value={t?.published ?? null} foot={<span className="mut sm">{t ? `+ ${num(t.sideQuests)} side quests from OSM` : ''}</span>} />
        <Kpi className="w3" label="Missing a Marathi name" value={t?.missingMarathi ?? null} foot={<span className="mut sm">The app shows the category instead</span>} />
        <Kpi className="w3" label="Drafts" value={t?.drafts ?? null} foot={<span className="mut sm">Only admins see these</span>} />
        <Kpi className="w3" label="Hidden" value={t?.hidden ?? null} foot={<span className="mut sm">Kept in plans already made</span>} />

        <UserReports />

        <section className="card c12 flush">
          <div className="toolbar">
            <div className="chips" role="group" aria-label="Show">
              {FILTERS.map((f) => (
                <button key={f.value} type="button" className={`chip${filter === f.value ? ' on' : ''}`} aria-pressed={filter === f.value} onClick={() => setParam('filter', f.value === 'curated' ? '' : f.value)}>
                  {f.label}
                </button>
              ))}
            </div>
            <form className="tb-r" role="search" onSubmit={search}>
              <label className="search sm">
                <Icon name="search" size={16} />
                <input type="search" aria-label="Place name, area or id" placeholder="Place name, area or id" value={text} onChange={(e) => setText(e.target.value)} />
              </label>
              <button className="btn ghost" type="submit">
                Search
              </button>
            </form>
          </div>
          <div className="pad-y">
            <Loadable loading={loading && !data} error={error} onRetry={reload}>
              {data?.items.length ? (
                <div className="tbl places">
                  <table>
                    <thead>
                      <tr>
                        <th>Place</th>
                        <th>Marathi name</th>
                        <th>Hours</th>
                        <th className="num">Check-ins, 7 d</th>
                        <th>Reports</th>
                        <th>Last edited</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.items.map((p) => (
                        <tr key={p.id} onClick={() => navigate(`/places/${p.id}`)}>
                          <td>
                            <span className="who">
                              <span className="av">
                                <Icon name="pin" size={16} />
                              </span>
                              <span>
                                <b>
                                  <Link to={`/places/${p.id}`} onClick={(e) => e.stopPropagation()}>
                                    {p.name}
                                  </Link>
                                </b>
                                <small>{[p.kind ?? p.category, p.area].filter(Boolean).join(', ')}</small>
                              </span>
                            </span>
                          </td>
                          <td lang="mr">{p.nameMr ?? <Pill tone="warn">Missing</Pill>}</td>
                          <td>
                            <Hours p={p} />
                          </td>
                          <td className="num">{num(p.checkIns7d)}</td>
                          <td>{p.openReports ? <Pill tone="warn">{`${num(p.openReports)} open`}</Pill> : <span className="no">None</span>}</td>
                          <td>{p.editedAt ? ago(p.editedAt) : <span className="no">Never</span>}</td>
                          <td>
                            <Pill tone={STATUS_PILL[p.status].tone}>{STATUS_PILL[p.status].text}</Pill>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="pad">
                  <Empty>{q ? `No place matches “${q}”.` : filter === 'drafts' ? 'No drafts. Add a place to start one.' : filter === 'hidden' ? 'No hidden places.' : 'Nothing here.'}</Empty>
                </div>
              )}
            </Loadable>
          </div>
          {data && data.total > 0 && (
            <div className="pager">
              <span className="mut sm">
                Showing {num(start + 1)} to {num(start + data.items.length)} of {num(data.total)}
              </span>
              <div className="pg">
                <button className="btn ghost sm" type="button" disabled={!cursors.length} onClick={() => setCursors((c) => c.slice(0, -1))}>
                  Previous
                </button>
                <button className="btn ghost sm" type="button" disabled={data.nextCursor === null} onClick={() => data.nextCursor !== null && setCursors((c) => [...c, data.nextCursor!])}>
                  Next
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </Page>
  );
}
