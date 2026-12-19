/**
 * Add a place (/places/new) or edit one (/places/:id). Saving sends only what changed; the app shows
 * it straight away. Publish, hide, show and delete-draft are dialogs with their own address.
 */
import { useEffect, useState, type ReactNode } from 'react';
import { Link, Navigate, Outlet, useNavigate, useOutletContext, useParams } from 'react-router';
import { Icon } from '../components/Icons';
import { Page } from '../components/Layout';
import { Card, Dialog, Empty, Kv, Loadable, Note, Pill } from '../components/ui';
import { ApiError, errorText, patch, post } from '../lib/api';
import { ago, num, when } from '../lib/format';
import { useApi, useCan } from '../lib/hooks';
import { showToast } from '../lib/toast';
import type { PlaceCategory, PlaceDetail, PlaceFields, ReportGroup, ReportKind } from '../lib/types';
import { clock, peopleText, REPORT_WHERE, REPORT_WORDS, STATUS_PILL } from '../lib/places';

const CATEGORIES: PlaceCategory[] = ['Heritage', 'Temple', 'Fort', 'Museum', 'Nature', 'Food'];

/** Field names in words, for the unsaved-changes list and the history. */
const FIELD_WORDS: Record<keyof PlaceFields, string> = {
  name: 'Name',
  nameMr: 'Marathi name',
  category: 'Category',
  kind: 'Kind',
  area: 'Area',
  description: 'Description',
  descriptionMr: 'Marathi description',
  hours: 'Hours text',
  opensAt: 'Opens',
  closesAt: 'Closes',
  entryFee: 'Entry fee',
  free: 'Free entry',
  visitMinutes: 'Visit time',
  accessible: 'Step-free access',
  weakSignal: 'Weak phone signal',
  pin: 'Map pin',
};

/** The form keeps what was typed; numbers and times are worked out on save. */
type Form = {
  name: string;
  nameMr: string;
  category: PlaceCategory;
  kind: string;
  area: string;
  description: string;
  descriptionMr: string;
  hours: string;
  timed: boolean;
  opens: string;
  closes: string;
  entryFee: string;
  free: boolean;
  visitMinutes: string;
  accessible: boolean;
  weakSignal: boolean;
  lat: string;
  lng: string;
};

const EMPTY: Form = {
  name: '',
  nameMr: '',
  category: 'Heritage',
  kind: '',
  area: '',
  description: '',
  descriptionMr: '',
  hours: '',
  timed: true,
  opens: '09:00',
  closes: '18:00',
  entryFee: '',
  free: false,
  visitMinutes: '45',
  accessible: false,
  weakSignal: false,
  lat: '',
  lng: '',
};

const hhmm = (m: number | null) => (m === null ? '' : `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`);
const minutesOf = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
};

function toForm(p: PlaceDetail): Form {
  return {
    name: p.name,
    nameMr: p.nameMr ?? '',
    category: p.category,
    kind: p.kind ?? '',
    area: p.area,
    description: p.description,
    descriptionMr: p.descriptionMr ?? '',
    hours: p.hours,
    timed: p.opensAt !== null && p.closesAt !== null,
    opens: hhmm(p.opensAt) || '09:00',
    closes: hhmm(p.closesAt) || '18:00',
    entryFee: p.entryFee,
    free: p.free,
    visitMinutes: p.visitMinutes === null ? '' : String(p.visitMinutes),
    accessible: p.accessible,
    weakSignal: p.weakSignal,
    lat: p.pin ? String(p.pin[0]) : '',
    lng: p.pin ? String(p.pin[1]) : '',
  };
}

/** The API's fields from the form, or what is still wrong with it. */
function fromForm(f: Form): { fields: PlaceFields | null; problems: string[] } {
  const problems: string[] = [];
  if (f.name.trim().length < 2) problems.push('Give the place a name.');
  if (f.area.trim().length < 2) problems.push('Say which area of Pune it is in.');
  if (f.description.trim().length < 10) problems.push('Write a short description (at least 10 characters).');
  const lat = Number(f.lat);
  const lng = Number(f.lng);
  const pinOk = f.lat.trim() !== '' && f.lng.trim() !== '' && lat >= 17.5 && lat <= 19.8 && lng >= 73 && lng <= 75.5;
  if (!pinOk) problems.push('Put the pin in or near Pune: latitude about 18.5, longitude about 73.8.');
  const visit = f.visitMinutes.trim() === '' ? null : Number(f.visitMinutes);
  if (visit !== null && (!Number.isInteger(visit) || visit < 5 || visit > 720)) problems.push('Visit time is in minutes, from 5 to 720.');
  let opensAt: number | null = null;
  let closesAt: number | null = null;
  if (f.timed) {
    if (!f.opens || !f.closes) problems.push('Give both the opening and the closing time.');
    else {
      opensAt = minutesOf(f.opens);
      closesAt = minutesOf(f.closes) || 1440;
      if (closesAt <= opensAt) problems.push('The closing time must be after the opening time. For a place open past midnight, turn off “Open now” times.');
    }
  }
  if (problems.length) return { fields: null, problems };
  return {
    problems,
    fields: {
      name: f.name.trim(),
      nameMr: f.nameMr.trim() || null,
      category: f.category,
      kind: f.kind.trim() || null,
      area: f.area.trim(),
      description: f.description.trim(),
      descriptionMr: f.descriptionMr.trim() || null,
      hours: f.hours.trim(),
      opensAt,
      closesAt,
      entryFee: f.free ? f.entryFee.trim() || 'Free' : f.entryFee.trim(),
      free: f.free,
      visitMinutes: visit,
      accessible: f.accessible,
      weakSignal: f.weakSignal,
      pin: [lat, lng],
    },
  };
}

const fieldsOf = (p: PlaceDetail): PlaceFields => ({ ...p, pin: p.pin ?? [0, 0] });

const shown = (k: keyof PlaceFields, v: unknown) => {
  if (v === null || v === '') return 'none';
  if (k === 'opensAt' || k === 'closesAt') return clock(v as number);
  if (k === 'pin') return (v as number[]).map((n) => n.toFixed(5)).join(', ');
  if (typeof v === 'boolean') return v ? 'yes' : 'no';
  if (k === 'description' || k === 'descriptionMr') return 'edited';
  return String(v);
};

function changedKeys(before: PlaceFields, after: PlaceFields) {
  return (Object.keys(FIELD_WORDS) as (keyof PlaceFields)[]).filter((k) => JSON.stringify(before[k]) !== JSON.stringify(after[k]));
}

export type PlaceOutlet = { place: PlaceDetail; reload: () => void; dirty: boolean };

/** "18.5106, 73.8521" pasted from Google Maps fills both boxes. */
const parsePair = (text: string) => {
  const m = /(-?\d{1,2}\.\d+)\s*,\s*(-?\d{2,3}\.\d+)/.exec(text);
  return m ? { lat: m[1], lng: m[2] } : null;
};

function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <label className="fld">
      <span>
        {label} {hint && <em>{hint}</em>}
      </span>
      {children}
    </label>
  );
}

export function PlaceEditor() {
  const { id } = useParams();
  const isNew = id === undefined;
  const valid = isNew || /^\d+$/.test(id);
  const can = useCan();
  const navigate = useNavigate();
  const { data: place, error, loading, reload } = useApi<PlaceDetail>(!isNew && valid ? `/places/${id}` : null);
  const [form, setForm] = useState<Form>(EMPTY);
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState<{ text: string; stale?: boolean } | null>(null);
  const [tried, setTried] = useState(false);

  useEffect(() => {
    if (place) setForm(toForm(place));
  }, [place]);

  const { fields, problems } = fromForm(form);
  const changed = place && fields ? changedKeys(fieldsOf(place), fields) : [];
  const original = place ? toForm(place) : EMPTY;
  const dirty = JSON.stringify(form) !== JSON.stringify(original);

  // Closing the tab with unsaved changes asks first
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  if (!valid) return <Navigate to="/places" replace />;
  if (isNew && !can('places.manage')) {
    return (
      <Page photo="caves" title="Add a place">
        <Empty>
          Your role can’t add places. <Link to="/places">Back to places</Link>
        </Empty>
      </Page>
    );
  }

  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((f) => ({ ...f, [key]: value }));
  const text = (key: keyof Form, props: { maxLength: number; lang?: string; placeholder?: string } = { maxLength: 80 }) => (
    <input className="inp" value={form[key] as string} onChange={(e) => set(key, e.target.value as never)} {...props} />
  );

  const save = async () => {
    setTried(true);
    setSaveError(null);
    if (!fields) return;
    setBusy(true);
    try {
      if (isNew) {
        const r = await post<{ id: number }>('/places', fields);
        showToast('Draft saved. Only admins can see it until you publish it.');
        navigate(`/places/${r.id}`, { replace: true });
      } else if (place) {
        const body: Record<string, unknown> = { expectedUpdatedAt: place.updatedAt };
        for (const k of changed) body[k] = fields[k];
        await patch(`/places/${place.id}`, body);
        showToast(place.status === 'published' ? 'Saved. The app shows the change now.' : 'Saved.');
        setTried(false);
        reload();
      }
    } catch (err) {
      setSaveError({ text: errorText(err), stale: err instanceof ApiError && err.code === 'PLACE_CHANGED' });
    } finally {
      setBusy(false);
    }
  };

  const discard = () => {
    setForm(original);
    setTried(false);
    setSaveError(null);
  };

  const title = isNew ? 'Add a place' : place ? `Edit: ${place.name}` : 'Edit place';
  const sub = isNew
    ? 'A new curated place starts as a draft that only admins see.'
    : place
      ? place.status === 'published'
        ? 'Published. Changes go live when you save.'
        : place.status === 'draft'
          ? 'Draft. Only admins see it until it is published.'
          : 'Hidden from Explore, the map and search. Plans already made keep it.'
      : 'Loading…';

  const actions = (
    <>
      {!isNew && (
        <button type="button" className="btn ghost" onClick={discard} disabled={!dirty || busy}>
          Discard changes
        </button>
      )}
      <button type="button" className="btn main" onClick={save} disabled={busy || (!isNew && !dirty)}>
        <Icon name="check" size={16} />
        {busy ? 'Saving…' : isNew ? 'Save draft' : 'Save changes'}
      </button>
    </>
  );

  const editor = (
    <div className="grid place-ed">
      <div className="c8 stack">
        <Card title="Basics">
          <div className="form2">
            <Field label="Name in English">{text('name')}</Field>
            <Field label="Name in Marathi" hint="shown under the name">
              {text('nameMr', { maxLength: 80, lang: 'mr' })}
            </Field>
            <Field label="Category">
              <select className="inp" value={form.category} onChange={(e) => set('category', e.target.value as PlaceCategory)}>
                {CATEGORIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </Field>
            <Field label="Kind" hint="optional, e.g. Wada, Hill, Food lane">
              {text('kind', { maxLength: 40 })}
            </Field>
            <Field label="Area" hint="e.g. Kasba Peth">
              {text('area', { maxLength: 60 })}
            </Field>
            <Field label="Visit time" hint="minutes">
              <input className="inp" inputMode="numeric" value={form.visitMinutes} onChange={(e) => set('visitMinutes', e.target.value.replace(/\D/g, ''))} />
            </Field>
            <Field label="Entry fee" hint="as people should read it, e.g. ₹25">
              {text('entryFee', { maxLength: 40 })}
            </Field>
            <label className="chk pad-chk">
              <input type="checkbox" checked={form.free} onChange={(e) => set('free', e.target.checked)} />
              Free entry
            </label>
          </div>
          <div className="form1">
            <Field label="Short description">
              <textarea className="inp" rows={3} maxLength={1000} value={form.description} onChange={(e) => set('description', e.target.value)} />
            </Field>
            <Field label="Description in Marathi" hint="optional">
              <textarea className="inp" rows={3} maxLength={1000} lang="mr" value={form.descriptionMr} onChange={(e) => set('descriptionMr', e.target.value)} />
            </Field>
          </div>
        </Card>

        <Card title="Location" aside={<span className="mut sm">paste coordinates from Google Maps</span>}>
          <div className="form2">
            <Field label="Latitude">
              <input
                className="inp"
                inputMode="decimal"
                value={form.lat}
                onChange={(e) => {
                  const pair = parsePair(e.target.value);
                  if (pair) setForm((f) => ({ ...f, ...pair }));
                  else set('lat', e.target.value);
                }}
              />
            </Field>
            <Field label="Longitude">
              <input className="inp" inputMode="decimal" value={form.lng} onChange={(e) => set('lng', e.target.value)} />
            </Field>
          </div>
          {form.lat && form.lng && (
            <p className="sm map-check">
              <a href={`https://www.google.com/maps?q=${encodeURIComponent(`${form.lat},${form.lng}`)}`} target="_blank" rel="noreferrer noopener">
                Check this spot on Google Maps
                <Icon name="ext" size={14} />
              </a>
            </p>
          )}
          <Note>
            In Google Maps, right-click the entrance and click the coordinates to copy them, then paste both into Latitude. Moving the pin also updates the nearest hospital.
          </Note>
        </Card>

        <Card title="Opening hours">
          <div className="form1">
            <Field label="Hours as the app shows them" hint="e.g. 9:00 AM - 1:00 PM, 4:00 PM - 8:00 PM, closed Monday">
              {text('hours', { maxLength: 80 })}
            </Field>
            <label className="chk">
              <input type="checkbox" checked={form.timed} onChange={(e) => set('timed', e.target.checked)} />
              Opening and closing times for “Open now”
              <small>leave off if unknown or open past midnight</small>
            </label>
          </div>
          {form.timed && (
            <div className="form2">
              <Field label="Opens">
                <input className="inp" type="time" value={form.opens} onChange={(e) => set('opens', e.target.value)} />
              </Field>
              <Field label="Closes">
                <input className="inp" type="time" value={form.closes} onChange={(e) => set('closes', e.target.value)} />
              </Field>
            </div>
          )}
        </Card>

        <Card title="For visitors">
          <div className="chkl">
            <label className="chk">
              <input type="checkbox" checked={form.accessible} onChange={(e) => set('accessible', e.target.checked)} />
              Step-free access
            </label>
            <label className="chk">
              <input type="checkbox" checked={form.weakSignal} onChange={(e) => set('weakSignal', e.target.checked)} />
              Weak phone signal
              <small>the app suggests an offline pack and texting someone first</small>
            </label>
          </div>
        </Card>
      </div>

      <div className="c4 stack">
        {(saveError || (tried && problems.length > 0)) && (
          <div role="alert">
            {saveError && (
              <Note tone="bad" icon="warn">
                {saveError.text}{' '}
                {saveError.stale && (
                  <button type="button" className="linkish" onClick={() => (setSaveError(null), reload())}>
                    Reload the place
                  </button>
                )}
              </Note>
            )}
            {tried && problems.length > 0 && (
              <Note tone="bad" icon="warn">
                {problems.join(' ')}
              </Note>
            )}
          </div>
        )}
        {place && place.reports.length > 0 && <ReportsCard groups={place.reports} />}
        {place && <StatusCard place={place} dirty={dirty} />}
        {place && changed.length > 0 && (
          <Card title="Unsaved changes" aside={<Pill tone="warn">{`${changed.length} ${changed.length === 1 ? 'change' : 'changes'}`}</Pill>}>
            <ul className="changes">
              {changed.map((k) => (
                <li key={k}>
                  <b>{FIELD_WORDS[k]}</b>
                  <span>
                    {k === 'description' || k === 'descriptionMr' ? 'edited' : `${shown(k, fieldsOf(place)[k])} → ${shown(k, fields?.[k] ?? null)}`}
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        )}
        {isNew && <Checklist form={form} fields={fields} />}
        {place && <History place={place} />}
      </div>
    </div>
  );

  return (
    <Page photo="caves" title={title} sub={sub} actions={(isNew || place) && actions}>
      {isNew ? (
        editor
      ) : (
        <Loadable loading={loading && !place} error={error} onRetry={reload}>
          {place && (
            <>
              {editor}
              <Outlet context={{ place, reload, dirty } satisfies PlaceOutlet} />
            </>
          )}
        </Loadable>
      )}
    </Page>
  );
}

function Checklist({ form, fields }: { form: Form; fields: PlaceFields | null }) {
  const rows: [string, boolean][] = [
    ['Marathi name', !!form.nameMr.trim()],
    ['Hours', !!form.hours.trim() || form.timed],
    ['Location on the map', !!fields || (!!form.lat && !!form.lng)],
    ['Description', form.description.trim().length >= 10],
  ];
  return (
    <Card title="Before publishing">
      <Kv rows={rows.map(([k, ok]) => [k, ok ? <Pill tone="ok">Added</Pill> : <Pill tone="warn">Missing</Pill>])} />
      <Note>Save the draft first. Publishing is a separate step, on the next screen.</Note>
    </Card>
  );
}

function StatusCard({ place, dirty }: { place: PlaceDetail; dirty: boolean }) {
  const can = useCan();
  const pill = STATUS_PILL[place.status];
  const u = place.usage;
  return (
    <Card title="Status" aside={<Pill tone={pill.tone}>{pill.text}</Pill>}>
      <Kv
        rows={[
          ['Check-ins, 7 days', num(u.checkIns7d)],
          ['Check-ins, all time', num(u.checkIns)],
          ['Saved by', `${num(u.saves)} ${u.saves === 1 ? 'person' : 'people'}`],
          ['In plans', num(u.planStops)],
          ['Nearest hospital', place.hospital ? `${place.hospital.name}${place.hospital.km !== null ? `, ${place.hospital.km} km` : ''}` : <span className="no">Not known</span>],
          ['Google photos and rating', place.googleLinked ? 'Linked' : <span className="no">Not linked</span>],
          ['Source', place.curated ? 'Curated' : 'Side quest (OpenStreetMap)'],
        ]}
      />
      {can('places.manage') && (
        <div className="status-acts">
          {dirty && place.status !== 'hidden' && <p className="mut sm">Save or discard your changes first.</p>}
          {place.status === 'draft' && (
            <>
              <Link className={`btn main${dirty ? ' off' : ''}`} to="publish" aria-disabled={dirty} onClick={(e) => dirty && e.preventDefault()}>
                Publish
              </Link>
              <Link className="btn danger" to="discard">
                <Icon name="trash" size={16} />
                Delete draft
              </Link>
            </>
          )}
          {place.status === 'published' && (
            <Link className="btn danger" to="hide">
              <Icon name="ban" size={16} />
              Hide place
            </Link>
          )}
          {place.status === 'hidden' && (
            <Link className="btn" to="show">
              <Icon name="eye" size={16} />
              Show in the app again
            </Link>
          )}
        </div>
      )}
    </Card>
  );
}

/** What people said about this place: the admin fixes the fields, saves, then marks it fixed. */
function ReportsCard({ groups }: { groups: ReportGroup[] }) {
  const total = groups.reduce((n, g) => n + g.count, 0);
  return (
    <Card title="What people reported" aside={<Pill tone="warn">{`${total} open`}</Pill>}>
      <ul className="reports in-ed">
        {groups.map((g) => (
          <li key={g.kind}>
            <div>
              <b>
                {REPORT_WORDS[g.kind][0].toUpperCase() + REPORT_WORDS[g.kind].slice(1)}, {peopleText(g.people)}
              </b>
              <small className="mut">Check: {REPORT_WHERE[g.kind]}</small>
              <ul className="said">
                {g.reports.map((r) => (
                  <li key={r.id}>
                    <span className="mut sm">
                      User #{r.userId}, {ago(r.createdAt)}
                    </span>
                    {r.note ? <span>“{r.note}”</span> : <span className="no">No note</span>}
                  </li>
                ))}
              </ul>
            </div>
            <div className="acts">
              <Link className="btn sm" to={`reports/${g.kind}/fix`}>
                <Icon name="check" size={14} />
                Mark fixed
              </Link>
              <Link className="btn ghost sm" to={`reports/${g.kind}/dismiss`}>
                Dismiss
              </Link>
            </div>
          </li>
        ))}
      </ul>
      <Note>Change the place and save, then mark it fixed. The app tells each person what happened.</Note>
    </Card>
  );
}

const ACTION_WORDS: Record<string, string> = {
  'place.create': 'Added as a draft',
  'place.edit': 'Changed',
  'place.publish': 'Published',
  'place.hide': 'Hid it',
  'place.show': 'Showed it again',
  'place.reports.fix': 'Fixed what people reported',
  'place.reports.dismiss': 'Dismissed user reports',
};

const KINDS = Object.keys(REPORT_WORDS) as ReportKind[];

function History({ place }: { place: PlaceDetail }) {
  return (
    <Card title="History">
      {place.history.length ? (
        <ol className="hist">
          {place.history.map((h) => (
            <li key={h.id}>
              <div>
                <b>
                  {h.admin}: {ACTION_WORDS[h.action] ?? h.action}
                </b>
                <small className="mut">{when(h.at)}</small>
              </div>
              {h.action === 'place.edit' && (
                <ul>
                  {Object.entries(h.changes)
                    .filter(([k]) => k in FIELD_WORDS)
                    .map(([k, v]) => (
                      <li key={k}>
                        {FIELD_WORDS[k as keyof PlaceFields]}: {v}
                      </li>
                    ))}
                </ul>
              )}
              {h.action.startsWith('place.reports.') && KINDS.includes(h.changes.kind as ReportKind) && (
                <p className="sm mut">
                  {REPORT_WORDS[h.changes.kind as ReportKind]}, {peopleText(Number(h.changes.people))}
                  {Number(h.changes.xpEach) > 0 && `, thanked with +${h.changes.xpEach} XP each`}
                </p>
              )}
              {h.changes.note && <p className="sm mut">“{h.changes.note}”</p>}
            </li>
          ))}
        </ol>
      ) : (
        <Empty>No changes from the admin console yet. It came from the catalogue{place.curated ? '' : ' import'}.</Empty>
      )}
    </Card>
  );
}

// ── Dialogs ─────────────────────────────────────────────────────

function usePlaceAction() {
  const ctx = useOutletContext<PlaceOutlet>();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const back = () => navigate(`/places/${ctx.place.id}`, { preventScrollReset: true });
  const run = async (fn: () => Promise<string>, after: 'reload' | 'list' = 'reload') => {
    setBusy(true);
    setError(null);
    try {
      const text = await fn();
      showToast(text);
      if (after === 'list') navigate('/places?filter=drafts', { replace: true });
      else {
        ctx.reload();
        back();
      }
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  };
  return { ...ctx, busy, error, back, run };
}

export function PublishDialog() {
  const { place, dirty, busy, error, back, run } = usePlaceAction();
  if (place.status !== 'draft') return <Navigate to={`/places/${place.id}`} replace />;
  return (
    <Dialog
      size="sm"
      tone="blue"
      icon="check"
      title={`Publish ${place.name}?`}
      sub="It shows in Explore, on the map and in search straight away."
      submit="Publish"
      ready={!dirty}
      busy={busy}
      error={error}
      onClose={back}
      onSubmit={() => run(async () => (await post(`/places/${place.id}/publish`, {}), `${place.name} is in the app now.`))}
    >
      {dirty && <Note tone="warn">Save or discard your changes first.</Note>}
      {!place.nameMr && <Note tone="warn">It has no Marathi name yet. The app shows the category in Marathi until it has one.</Note>}
    </Dialog>
  );
}

export function HideDialog() {
  const { place, busy, error, back, run } = usePlaceAction();
  const [note, setNote] = useState('');
  if (place.status !== 'published') return <Navigate to={`/places/${place.id}`} replace />;
  const u = place.usage;
  return (
    <Dialog
      size="sm"
      tone="bad"
      icon="ban"
      danger
      title={`Hide ${place.name}?`}
      sub="It leaves Explore, the map, search, ready-made routes and new offline downloads."
      submit="Hide place"
      busy={busy}
      error={error}
      onClose={back}
      onSubmit={() => run(async () => (await post(`/places/${place.id}/hide`, note.trim() ? { note: note.trim() } : {}), `${place.name} is hidden.`))}
    >
      <Note>
        Kept for the people who have it: {num(u.saves)} saved, {num(u.planStops)} in plans, {num(u.checkIns)} check-ins. They can still open it, but nobody new can add it. You can show it again any time.
      </Note>
      <label className="fld">
        <span>
          Why <em>optional, saved to the audit log</em>
        </span>
        <input className="inp" value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Closed for repairs until March" />
      </label>
    </Dialog>
  );
}

export function ShowDialog() {
  const { place, busy, error, back, run } = usePlaceAction();
  if (place.status !== 'hidden') return <Navigate to={`/places/${place.id}`} replace />;
  return (
    <Dialog
      size="sm"
      tone="blue"
      icon="eye"
      title={`Show ${place.name} again?`}
      sub="It comes back to Explore, the map, search and routes straight away."
      submit="Show in the app"
      busy={busy}
      error={error}
      onClose={back}
      onSubmit={() => run(async () => (await post(`/places/${place.id}/show`, {}), `${place.name} is back in the app.`))}
    >
      <Note>Offline packs people download from now on include it again.</Note>
    </Dialog>
  );
}

export function DiscardDialog() {
  const { place, busy, error, back, run } = usePlaceAction();
  if (place.status !== 'draft') return <Navigate to={`/places/${place.id}`} replace />;
  return (
    <Dialog
      size="sm"
      tone="bad"
      icon="trash"
      danger
      title={`Delete the draft ${place.name}?`}
      sub="Nobody outside the admin console has seen it. This can’t be undone."
      submit="Delete draft"
      busy={busy}
      error={error}
      onClose={back}
      onSubmit={() => run(async () => (await post(`/places/${place.id}/discard`, {}), 'Draft deleted.'), 'list')}
    >
      <Note>The audit log keeps a record that it existed.</Note>
    </Dialog>
  );
}

/** The open reports of :kind on this place, or a way back if they are gone. */
function useReportGroup() {
  const action = usePlaceAction();
  const { kind } = useParams();
  const group = action.place.reports.find((g) => g.kind === kind);
  return { ...action, group };
}

export function FixReportsDialog() {
  const { place, dirty, group, busy, error, back, run } = useReportGroup();
  const [thank, setThank] = useState(true);
  if (!group) return <Navigate to={`/places/${place.id}`} replace />;
  return (
    <Dialog
      size="sm"
      tone="blue"
      icon="check"
      title={`Mark “${REPORT_WORDS[group.kind]}” as fixed?`}
      sub={`Closes ${group.count === 1 ? 'the report' : `${group.count} reports`} from ${peopleText(group.people)}. The app shows them it was fixed.`}
      submit="Mark fixed"
      ready={!dirty}
      busy={busy}
      error={error}
      onClose={back}
      onSubmit={() =>
        run(async () => {
          const r = await post<{ reports: number; people: number; xpEach: number }>(`/places/${place.id}/reports/${group.kind}/fix`, { thank });
          return r.xpEach ? `Marked fixed. ${peopleText(r.people)} got +${r.xpEach} XP.` : 'Marked fixed.';
        })
      }
    >
      {dirty && <Note tone="warn">You have unsaved changes. Save them first, so the fix is really in the app.</Note>}
      <label className="chk">
        <input type="checkbox" checked={thank} onChange={(e) => setThank(e.target.checked)} />
        Thank them (+5 XP each)
        <small>once per person</small>
      </label>
    </Dialog>
  );
}

export function DismissReportsDialog() {
  const { place, group, busy, error, back, run } = useReportGroup();
  const [note, setNote] = useState('');
  if (!group) return <Navigate to={`/places/${place.id}`} replace />;
  return (
    <Dialog
      size="sm"
      tone="warn"
      icon="close"
      title={`Dismiss “${REPORT_WORDS[group.kind]}”?`}
      sub={`Closes ${group.count === 1 ? 'the report' : `${group.count} reports`} without changes. The app tells ${peopleText(group.people)} the details were checked and kept.`}
      submit="Dismiss"
      busy={busy}
      error={error}
      onClose={back}
      onSubmit={() => run(async () => (await post(`/places/${place.id}/reports/${group.kind}/dismiss`, note.trim() ? { note: note.trim() } : {}), 'Reports dismissed.'))}
    >
      <label className="fld">
        <span>
          Why <em>optional, saved to the audit log, not shown to them</em>
        </span>
        <input className="inp" value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Checked with the temple office: hours are right" />
      </label>
    </Dialog>
  );
}
