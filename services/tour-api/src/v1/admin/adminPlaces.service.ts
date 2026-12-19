/**
 * Places & data (A5a): list, edit, add, publish, hide and show the catalogue.
 *
 * Edits go live at once: the place caches are cleared after every change. Offline packs people
 * already downloaded keep the old details until they download again.
 */
import type { Place, PlaceReportKind, PlaceStatus, Prisma } from '@prisma/client';
import type { z } from 'zod';
import { badRequest, conflict, notFound } from '../../lib/errors';
import { nearestHospital } from '../../seed/catalogue';
import { invalidateCache } from '../../services/cacheService';
import { helpRepo } from '../help/help.repository';
import { REPORT_THANKS_XP } from '../places/places.service';
import type { AuditEntry } from './admin.repository';
import type { placeCreateBody, placePatchBody, placesQuery } from './admin.schemas';
import { adminPlacesRepo, type AdminPlaceListRow } from './adminPlaces.repository';

type Fields = z.infer<typeof placeCreateBody>;
type Patch = z.infer<typeof placePatchBody>;
type Query = z.infer<typeof placesQuery>;
type Key = keyof Fields;

const WEEK_MS = 7 * 86_400_000;
const STATUS_WORDS: Record<PlaceStatus, string> = { DRAFT: 'draft', PUBLISHED: 'published', HIDDEN: 'hidden' };
const status = (s: PlaceStatus) => STATUS_WORDS[s];

/** Fields whose old and new values are too long for the history: only "edited" is kept. */
const LONG: Key[] = ['description', 'descriptionMr'];

const clock = (m: number | null) => {
  if (m === null) return 'none';
  const h = Math.floor(m / 60) % 24;
  return `${h % 12 || 12}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};

/** The API's names for a place's fields, read from the database row. */
function fieldsOf(p: Place): Fields {
  return {
    name: p.name,
    nameMr: p.name_mr || null,
    category: p.category as Fields['category'],
    kind: p.kind || null,
    area: p.area ?? '',
    description: p.description,
    descriptionMr: p.description_mr || null,
    hours: p.hours,
    opensAt: p.opensAt,
    closesAt: p.closesAt,
    entryFee: p.entryFee,
    free: p.free,
    visitMinutes: p.visitMinutes,
    accessible: p.accessible,
    weakSignal: p.weakSignal,
    pin: [p.latitude ?? 0, p.longitude ?? 0],
  };
}

const visitTime = (m: number | null) => (m === null ? '' : m >= 60 ? `${Math.round((m / 60) * 10) / 10} hr` : `${m} min`);

/** The database columns for a set of changed fields. */
function columnsFor(f: Partial<Fields>): Prisma.PlaceUncheckedUpdateManyInput {
  const data: Prisma.PlaceUncheckedUpdateManyInput = {};
  if (f.name !== undefined) data.name = f.name;
  if (f.nameMr !== undefined) data.name_mr = f.nameMr;
  if (f.category !== undefined) data.category = f.category;
  if (f.kind !== undefined) data.kind = f.kind;
  if (f.area !== undefined) {
    data.area = f.area;
    data.address = `${f.area}, Pune`;
  }
  if (f.description !== undefined) data.description = f.description;
  if (f.descriptionMr !== undefined) data.description_mr = f.descriptionMr;
  if (f.hours !== undefined) data.hours = f.hours;
  if (f.opensAt !== undefined) data.opensAt = f.opensAt;
  if (f.closesAt !== undefined) data.closesAt = f.closesAt;
  if (f.entryFee !== undefined) data.entryFee = f.entryFee;
  if (f.free !== undefined) data.free = f.free;
  if (f.visitMinutes !== undefined) {
    data.visitMinutes = f.visitMinutes;
    data.visitTime = visitTime(f.visitMinutes);
  }
  if (f.accessible !== undefined) data.accessible = f.accessible;
  if (f.weakSignal !== undefined) data.weakSignal = f.weakSignal;
  if (f.pin !== undefined) {
    [data.latitude, data.longitude] = f.pin;
    // Until the nightly OSM import has hospitals, the bootstrap list gives the nearest one
    const h = nearestHospital({ lat: f.pin[0], lng: f.pin[1] });
    data.nearestHospitalName = h.name;
    data.nearestHospitalKm = h.km;
  }
  return data;
}

/** "Open now" needs both times, closing after opening (a place open past midnight leaves them empty). */
function checkTimes(opensAt: number | null, closesAt: number | null) {
  if ((opensAt === null) !== (closesAt === null)) throw badRequest('PLACE_HOURS', 'Give both the opening and the closing time, or neither');
  if (opensAt !== null && closesAt !== null && closesAt <= opensAt) throw badRequest('PLACE_HOURS', 'The closing time must be after the opening time');
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

const shown = (key: Key, v: unknown): string => {
  if (v === null || v === '') return 'none';
  if (key === 'opensAt' || key === 'closesAt') return clock(v as number | null);
  if (key === 'pin') return (v as number[]).map((n) => n.toFixed(5)).join(', ');
  if (typeof v === 'boolean') return v ? 'yes' : 'no';
  return String(v).slice(0, 90);
};

/** What changed, for the audit entry and the place's history: "₹5 → ₹10". Values are public place data. */
function changesOf(before: Fields, patch: Partial<Fields>) {
  const changed = (Object.keys(patch) as Key[]).filter((k) => patch[k] !== undefined && !same(before[k], patch[k]));
  const meta: Record<string, string> = {};
  for (const k of changed) meta[k] = LONG.includes(k) ? 'edited' : `${shown(k, before[k])} → ${shown(k, patch[k])}`;
  return { changed, meta };
}

const clearPlaceCaches = () => Promise.all(['tour:places:*', 'tour:routes:*', 'tour:offline:*'].map(invalidateCache));

/** Real nearest hospitals from the OSM import, when there are any (one UPDATE, a no-op otherwise). */
const refreshHospitals = () => helpRepo.refreshPlaceHospitals();

function whereFor(q: Query): Prisma.PlaceWhereInput {
  const and: Prisma.PlaceWhereInput[] = [];
  if (q.filter === 'curated') and.push({ curated: true });
  if (q.filter === 'drafts') and.push({ status: 'DRAFT' });
  if (q.filter === 'hidden') and.push({ status: 'HIDDEN' });
  if (q.filter === 'missing-marathi') and.push({ curated: true, status: { not: 'HIDDEN' } }, adminPlacesRepo.missingMarathi);
  if (q.filter === 'side-quests') and.push({ curated: false });
  const text = q.q?.trim();
  if (text) {
    and.push(
      /^\d{1,9}$/.test(text)
        ? { OR: [{ id: Number(text) }, { name: { contains: text, mode: 'insensitive' } }] }
        : { OR: [{ name: { contains: text, mode: 'insensitive' } }, { name_mr: { contains: text } }, { area: { contains: text, mode: 'insensitive' } }] }
    );
  }
  return and.length ? { AND: and } : {};
}

const listItem = (p: AdminPlaceListRow, checkIns7d: number, openReports: number) => ({
  id: p.id,
  name: p.name,
  nameMr: p.name_mr || null,
  category: p.category,
  kind: p.kind,
  area: p.area,
  status: status(p.status),
  curated: p.curated,
  hours: p.hours || null,
  opensAt: p.opensAt,
  closesAt: p.closesAt,
  checkIns7d,
  openReports,
  updatedAt: p.updatedAt.toISOString(),
  editedAt: p.adminEditedAt?.toISOString() ?? null,
});

type OpenReport = Awaited<ReturnType<typeof adminPlacesRepo.openReports>>[number];
const kindOf = (k: PlaceReportKind) => k.toLowerCase() as Lowercase<PlaceReportKind>;

/** Reports grouped by place and problem, the biggest and newest first. Reporters by user id only. */
function groupReports(rows: OpenReport[]) {
  const groups = new Map<string, { placeId: number; place: string; placeStatus: string; kind: string; reports: { id: number; userId: number; note: string | null; createdAt: string }[] }>();
  for (const r of rows) {
    const key = `${r.placeId}:${r.kind}`;
    const g = groups.get(key) ?? { placeId: r.placeId, place: r.place.name, placeStatus: status(r.place.status), kind: kindOf(r.kind), reports: [] };
    g.reports.push({ id: r.id, userId: r.userId, note: r.note, createdAt: r.createdAt.toISOString() });
    groups.set(key, g);
  }
  return [...groups.values()]
    .map((g) => ({ ...g, count: g.reports.length, people: new Set(g.reports.map((r) => r.userId)).size, lastAt: g.reports[0].createdAt }))
    .sort((a, b) => b.count - a.count || b.lastAt.localeCompare(a.lastAt));
}

export const adminPlacesService = {
  async reports() {
    return { groups: groupReports(await adminPlacesRepo.openReports()) };
  },

  /**
   * Fixed or dismissed: closes every open report of that problem on that place. Fixed can thank
   * each reporter with XP once; the app shows them the outcome on the place.
   */
  async resolveReports(placeId: number, kind: Lowercase<PlaceReportKind>, outcome: 'fixed' | 'dismissed', thank: boolean, adminId: number, entry: (meta: Record<string, string | number | boolean>) => AuditEntry) {
    if (!(await adminPlacesRepo.byId(placeId))) throw notFound('PLACE_NOT_FOUND', 'No place with that id');
    const xp = outcome === 'fixed' && thank ? REPORT_THANKS_XP : 0;
    const counts = await adminPlacesRepo.resolveReports(placeId, kind.toUpperCase() as PlaceReportKind, outcome === 'fixed' ? 'FIXED' : 'DISMISSED', adminId, xp, (c) =>
      entry({ kind, reports: c.reports, people: c.people, xpEach: xp })
    );
    if (!counts.reports) throw conflict('NO_OPEN_REPORTS', 'There are no open reports of this problem any more.');
    return { ...counts, xpEach: xp };
  },

  async list(q: Query) {
    const where = whereFor(q);
    const skip = q.cursor ?? 0;
    const [rows, total, totals] = await Promise.all([adminPlacesRepo.list(where, q.limit + 1, skip), adminPlacesRepo.count(where), adminPlacesRepo.totals()]);
    const page = rows.slice(0, q.limit);
    const ids = page.map((p) => p.id);
    const [checkIns, reports] = await Promise.all([adminPlacesRepo.checkIns(ids, new Date(Date.now() - WEEK_MS)), adminPlacesRepo.openReportCounts(ids)]);
    return {
      items: page.map((p) => listItem(p, checkIns.get(p.id) ?? 0, reports.get(p.id) ?? 0)),
      total,
      nextCursor: rows.length > q.limit ? skip + q.limit : null,
      totals,
    };
  },

  async detail(id: number) {
    const p = await adminPlacesRepo.byId(id);
    if (!p) throw notFound('PLACE_NOT_FOUND', 'No place with that id');
    const [usage, history, reports] = await Promise.all([adminPlacesRepo.usage(id, new Date(Date.now() - WEEK_MS)), adminPlacesRepo.history(id), adminPlacesRepo.openReports(id)]);
    const f = fieldsOf(p);
    return {
      id: p.id,
      ...f,
      // Public catalogue data (GET /places returns it too); not anyone's position
      pin: p.latitude === null || p.longitude === null ? null : f.pin,
      status: status(p.status),
      curated: p.curated,
      xp: p.xp,
      googleLinked: !!p.googlePlaceId,
      hospital: p.nearestHospitalName ? { name: p.nearestHospitalName, km: p.nearestHospitalKm } : null,
      usage,
      createdAt: p.createdAt.toISOString(),
      updatedAt: p.updatedAt.toISOString(),
      editedAt: p.adminEditedAt?.toISOString() ?? null,
      reports: groupReports(reports),
      history: history.map((h) => ({ id: h.id, at: h.at.toISOString(), action: h.action, admin: h.admin.name, changes: (h.meta ?? {}) as Record<string, string> })),
    };
  },

  /** A new place starts as a draft that only admins see. */
  async create(f: Fields, entry: (id: number) => AuditEntry) {
    checkTimes(f.opensAt, f.closesAt);
    const id = await adminPlacesRepo.create(
      {
        ...(columnsFor(f) as Prisma.PlaceUncheckedCreateInput),
        name: f.name,
        category: f.category,
        description: f.description,
        curated: true,
        status: 'DRAFT',
        adminEditedAt: new Date(),
      },
      entry
    );
    await refreshHospitals();
    return { id, status: status('DRAFT') };
  },

  async update(id: number, patch: Patch, entry: (meta: Record<string, string>) => AuditEntry) {
    const p = await adminPlacesRepo.byId(id);
    if (!p) throw notFound('PLACE_NOT_FOUND', 'No place with that id');
    const { expectedUpdatedAt, ...fields } = patch;
    const before = fieldsOf(p);
    const { changed, meta } = changesOf(before, fields);
    if (!changed.length) return { id, changed: [], updatedAt: p.updatedAt.toISOString() };
    if (new Date(expectedUpdatedAt).getTime() !== p.updatedAt.getTime()) {
      throw conflict('PLACE_CHANGED', 'Someone else saved this place after you opened it. Reload to see their changes.');
    }
    const after = { ...before, ...fields };
    checkTimes(after.opensAt, after.closesAt);

    const only = Object.fromEntries(changed.map((k) => [k, fields[k]])) as Partial<Fields>;
    await adminPlacesRepo.update(id, p.updatedAt, { ...columnsFor(only), adminEditedAt: new Date() }, entry({ changed: changed.join(', '), ...meta }));
    if (changed.includes('pin')) await refreshHospitals();
    await clearPlaceCaches();
    const fresh = await adminPlacesRepo.byId(id);
    return { id, changed, updatedAt: fresh!.updatedAt.toISOString() };
  },

  /** publish: draft → published. hide: published → hidden. show: hidden → published. */
  async setStatus(id: number, action: 'publish' | 'hide' | 'show', entry: AuditEntry) {
    const move: Record<typeof action, [PlaceStatus[], PlaceStatus]> = { publish: [['DRAFT'], 'PUBLISHED'], hide: [['PUBLISHED'], 'HIDDEN'], show: [['HIDDEN'], 'PUBLISHED'] };
    const [from, to] = move[action];
    const p = await adminPlacesRepo.byId(id);
    if (!p) throw notFound('PLACE_NOT_FOUND', 'No place with that id');
    if (action === 'publish' && (p.latitude === null || p.longitude === null)) throw badRequest('PLACE_NO_PIN', 'Put the place on the map before publishing it');
    if (!(await adminPlacesRepo.setStatus(id, from, to, entry))) {
      throw conflict('PLACE_STATE', `This place is ${status(p.status)}, so it can’t be ${action === 'publish' ? 'published' : action === 'hide' ? 'hidden' : 'shown again'}`);
    }
    await clearPlaceCaches();
    return { id, status: status(to) };
  },

  /** Only a draft can be thrown away: nobody outside the console has seen it. */
  async discard(id: number, entry: AuditEntry) {
    const p = await adminPlacesRepo.byId(id);
    if (!p) throw notFound('PLACE_NOT_FOUND', 'No place with that id');
    if (!(await adminPlacesRepo.discardDraft(id, entry))) throw conflict('PLACE_STATE', 'Only a draft can be deleted. Hide a published place instead.');
    return { id, deleted: true };
  },
};
