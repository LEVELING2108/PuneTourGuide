import { useEffect, useState, type FormEvent } from 'react';
import { Link, Outlet, useNavigate, useSearchParams } from 'react-router';
import { Icon } from '../components/Icons';
import { Page } from '../components/Layout';
import { RowMenu } from '../components/RowMenu';
import { Avatar, Empty, Loadable, Note, Pill } from '../components/ui';
import { ago, date, languageName, num } from '../lib/format';
import { useApi, useCan } from '../lib/hooks';
import type { UserRow, UsersPage } from '../lib/types';

const METHODS = [
  { value: '', label: 'All' },
  { value: 'email', label: 'Email' },
  { value: 'phone', label: 'Phone' },
  { value: 'google', label: 'Google' },
] as const;

const LANGS = ['en', 'mr', 'hi', 'gu', 'ta', 'te', 'kn', 'ml', 'bn', 'or', 'pa', 'ne', 'as', 'kok', 'mai', 'ur', 'sd', 'ks'];

const PAGE = 25;

const signInWords = (m: UserRow['signIn']) => (m.length ? m.map((x) => ({ email: 'Email', phone: 'Phone', google: 'Google' })[x]).join(', ') : 'None');

/** Search and filters live in the address, so Back and shared links keep them. */
export function Users() {
  const navigate = useNavigate();
  const can = useCan();
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const method = params.get('method') ?? '';
  const language = params.get('language') ?? '';
  const suspended = params.get('status') === 'suspended';
  const filtered = !!(q || method || language || suspended);
  const [cursors, setCursors] = useState<number[]>([]);
  const [text, setText] = useState(q);

  // A new search starts from the first page
  useEffect(() => {
    setCursors([]);
    setText(q);
  }, [q, method, language, suspended]);

  const query = new URLSearchParams({ limit: String(PAGE) });
  if (q) query.set('q', q);
  if (method) query.set('method', method);
  if (language) query.set('language', language);
  if (suspended) query.set('status', 'suspended');
  if (cursors.length) query.set('cursor', String(cursors[cursors.length - 1]));
  const { data, error, loading, reload } = useApi<UsersPage>(`/users?${query}`);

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

  const contactSearch = q.includes('@') || /^[+\d][\d\s-]{6,}$/.test(q);
  const start = cursors.length * PAGE;

  return (
    <Page photo="lal" title="Users" sub={`${data ? `${num(data.total)} ${filtered ? 'matching ' : ''}${data.total === 1 ? 'account' : 'accounts'}. ` : ''}Contact details are masked.`}>
      <section className="card c12 flush">
        <div className="toolbar">
          <div className="chips" role="group" aria-label="Filters">
            {METHODS.map((m) => (
              <button key={m.value} type="button" className={`chip${method === m.value ? ' on' : ''}`} aria-pressed={method === m.value} onClick={() => setParam('method', m.value)}>
                {m.label}
              </button>
            ))}
            <label className="chip select">
              <span className="sr-only">Language</span>
              <select value={language} onChange={(e) => setParam('language', e.target.value)} aria-label="Language">
                <option value="">Any language</option>
                {LANGS.map((l) => (
                  <option key={l} value={l}>
                    {languageName(l)}
                  </option>
                ))}
              </select>
            </label>
            <button type="button" className={`chip${suspended ? ' on' : ''}`} aria-pressed={suspended} onClick={() => setParam('status', suspended ? '' : 'suspended')}>
              Suspended
            </button>
          </div>
          <form className="tb-r" role="search" onSubmit={search}>
            <label className="search sm">
              <Icon name="search" size={16} />
              <input type="search" aria-label="Name, user id, email or phone" placeholder="Name, user id, email or phone" value={text} onChange={(e) => setText(e.target.value)} />
            </label>
            <button className="btn ghost" type="submit">
              Search
            </button>
            {can('users.export') && (
              <Link className="btn ghost" to={{ pathname: '/users/export', search: params.toString() }}>
                <Icon name="export" size={16} />
                Export CSV
              </Link>
            )}
          </form>
        </div>
        {contactSearch && (
          <div className="pad">
            <Note icon="lock">Searching by email or phone matches the exact value only, and the search is written to the audit log (which field, never what you typed).</Note>
          </div>
        )}
        <div className="pad-y">
          <Loadable loading={loading && !data} error={error} onRetry={reload}>
            {data?.items.length ? (
              <div className="tbl users">
                <table>
                  <thead>
                    <tr>
                      <th>User</th>
                      <th>Phone</th>
                      <th>Signed in with</th>
                      <th>Joined</th>
                      <th>Last active</th>
                      <th>Language</th>
                      <th className="num">Level</th>
                      <th>Status</th>
                      <th>
                        <span className="sr-only">Actions</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.items.map((u) => (
                      <tr key={u.id} onClick={() => navigate(`/users/${u.id}`)}>
                        <td>
                          <span className="who">
                            <Avatar name={u.name} />
                            <span>
                              <b>
                                <Link to={`/users/${u.id}`} onClick={(e) => e.stopPropagation()}>
                                  {u.name}
                                </Link>
                              </b>
                              <small>
                                #{u.id}
                                {u.email ? `, ${u.email}` : ''}
                              </small>
                            </span>
                          </span>
                        </td>
                        <td>{u.phone ?? <span className="no">None</span>}</td>
                        <td>{signInWords(u.signIn)}</td>
                        <td>{date(u.createdAt)}</td>
                        <td>{ago(u.lastActiveAt)}</td>
                        <td>{languageName(u.language)}</td>
                        <td className="num">
                          {u.level} <span className="mut">({num(u.xp)} XP)</span>
                        </td>
                        <td>{u.status === 'suspended' ? <Pill tone="bad">Suspended</Pill> : <Pill tone="ok">Active</Pill>}</td>
                        <td className="acts" onClick={(e) => e.stopPropagation()}>
                          <RowMenu user={u} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="pad">
                <Empty>{q ? `No account matches “${q}”.` : 'No accounts match these filters.'}</Empty>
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
              <button className="btn ghost sm" type="button" disabled={!data.nextCursor} onClick={() => data.nextCursor && setCursors((c) => [...c, data.nextCursor!])}>
                Next
              </button>
            </div>
          </div>
        )}
      </section>
      <Outlet context={{ total: data?.total ?? null }} />
    </Page>
  );
}
