/**
 * The bell and the search box of the admin console (A6b, kit screens 21 and 22).
 *
 * The bell is built on the fly from what the database already holds, so nothing is copied and
 * nothing can drift: SOS alerts, failed texts, failed job runs, open user reports, plus what is
 * wrong right now (a service down, a Google budget nearly used). Each group shows only to roles
 * that may open the page it links to. Names are shortened as on the Safety page; never a position,
 * a contact or a note.
 */
import { googleUsageToday } from '../../lib/googleBudget';
import { maskEmail, maskPhone, type Permission } from './permissions';
import { serviceChecks, shortName, usersWhere } from './dashboard.service';
import { inboxRepo } from './inbox.repository';

const DAY = 24 * 3600_000;
/** How far back the bell looks */
export const INBOX_DAYS = 7;
const PER_GROUP = 5;

export type InboxGroup = 'safety' | 'system' | 'data';

type Base = { id: string; group: InboxGroup; at: string | null; ongoing: boolean; unread: boolean; link: string };
export type InboxItem = Base &
  (
    | { type: 'sos'; user: string; contactsTexted: number; markedSafeAt: string | null; minutesToSafe: number | null; startedAt: string }
    | { type: 'texts'; kind: string; count: number }
    | { type: 'job'; job: string; status: 'FAILED' | 'PARTIAL'; note: string | null }
    | { type: 'service'; service: 'safety' | 'redis' }
    | { type: 'google'; kind: string; used: number; cap: number }
    | { type: 'report'; placeId: number; place: string; kind: string; count: number; people: number }
    | { type: 'marathi'; count: number }
  );

// Service checks call the SOS service over HTTP; every open admin tab asks once a minute
let checksCache: { at: number; value: Promise<Awaited<ReturnType<typeof serviceChecks>>> } | null = null;
function cachedChecks() {
  if (!checksCache || Date.now() - checksCache.at > 30_000) checksCache = { at: Date.now(), value: serviceChecks() };
  return checksCache.value;
}
export const resetInboxCacheForTests = () => {
  checksCache = null;
};

const iso = (d: Date | null | undefined) => (d ? d.toISOString() : null);

export const inboxService = {
  async list(adminId: number, permissions: readonly Permission[], now = new Date()) {
    const since = new Date(now.getTime() - INBOX_DAYS * DAY);
    const dashboards = permissions.includes('dashboards.view');
    const places = permissions.includes('places.edit');
    const [seenAt, sos, texts, jobs, checks, google, reports, missingMr] = await Promise.all([
      inboxRepo.seenAt(adminId),
      dashboards ? inboxRepo.sos(since) : [],
      dashboards ? inboxRepo.failedTexts(since) : [],
      dashboards ? inboxRepo.badJobs(since) : [],
      dashboards ? cachedChecks() : null,
      dashboards ? googleUsageToday(now) : [],
      places ? inboxRepo.openReports() : [],
      places ? inboxRepo.placesMissingMarathi() : 0,
    ]);
    const isNew = (at: Date) => !seenAt || at > seenAt;
    const items: InboxItem[] = [];

    // What is wrong right now: stays (and counts) until it is fixed, whatever "Mark all read" says
    if (checks && !checks.safety.up) items.push({ id: 'service:safety', group: 'system', type: 'service', service: 'safety', at: null, ongoing: true, unread: true, link: '/system' });
    if (checks && !checks.redis.up) items.push({ id: 'service:redis', group: 'system', type: 'service', service: 'redis', at: null, ongoing: true, unread: true, link: '/system' });
    for (const g of google) {
      if (g.cap > 0 && g.used / g.cap >= 0.9) items.push({ id: `google:${g.kind}`, group: 'system', type: 'google', kind: g.kind, used: g.used, cap: g.cap, at: null, ongoing: true, unread: false, link: '/system' });
    }
    if (missingMr) items.push({ id: 'marathi', group: 'data', type: 'marathi', count: missingMr, at: null, ongoing: true, unread: false, link: '/places' });

    for (const e of sos) {
      const at = e.cancelledAt && e.cancelledAt > e.startedAt ? e.cancelledAt : e.startedAt;
      items.push({
        id: `sos:${e.id}:${e.cancelledAt ? 'safe' : 'open'}`,
        group: 'safety',
        type: 'sos',
        user: e.user ? shortName(e.user.name) : 'a signed-out user',
        contactsTexted: e.contactsAlerted,
        startedAt: e.startedAt.toISOString(),
        markedSafeAt: iso(e.cancelledAt),
        minutesToSafe: e.cancelledAt ? Math.round((e.cancelledAt.getTime() - e.startedAt.getTime()) / 60_000) : null,
        at: at.toISOString(),
        ongoing: false,
        unread: isNew(at),
        link: `/safety/sos/${e.id}`,
      });
    }
    for (const t of texts) {
      const at = t._max.createdAt ?? now;
      items.push({ id: `texts:${t.kind}:${at.getTime()}`, group: 'safety', type: 'texts', kind: t.kind, count: t._count._all, at: at.toISOString(), ongoing: false, unread: isNew(at), link: '/safety' });
    }
    for (const j of jobs) {
      items.push({
        id: `job:${j.id}`,
        group: 'system',
        type: 'job',
        job: j.job,
        status: j.status as 'FAILED' | 'PARTIAL',
        note: j.note,
        at: j.startedAt.toISOString(),
        ongoing: false,
        unread: isNew(j.startedAt),
        link: `/system/jobs/${j.id}`,
      });
    }
    for (const r of reports) {
      items.push({
        id: `report:${r.placeId}:${r.kind}:${r.count}`,
        group: 'data',
        type: 'report',
        placeId: r.placeId,
        place: r.place,
        kind: r.kind.toLowerCase(),
        count: r.count,
        people: r.people.size,
        at: r.lastAt.toISOString(),
        ongoing: false,
        unread: isNew(r.lastAt),
        link: `/places/${r.placeId}`,
      });
    }

    // Ongoing first, then newest
    items.sort((a, b) => Number(b.ongoing) - Number(a.ongoing) || (b.at ?? '').localeCompare(a.at ?? ''));
    const unread = { all: 0, safety: 0, system: 0, data: 0 };
    for (const i of items) {
      if (!i.unread) continue;
      unread.all += 1;
      unread[i.group] += 1;
    }
    return { items: items.slice(0, 40), unread, seenAt: iso(seenAt), days: INBOX_DAYS };
  },

  markSeen: async (adminId: number, now = new Date()) => {
    await inboxRepo.markSeen(adminId, now);
    return { seenAt: now.toISOString() };
  },

  /**
   * One box for everything the admin may open. Users by name or number only: an email or phone
   * typed here is not looked up (each keystroke would be a logged contact search); the site offers
   * the Users page for that, which logs it once.
   */
  async search(q: string, actions: string[], permissions: readonly Permission[]) {
    const contact: 'email' | 'phone' | null = q.includes('@') ? 'email' : /^[+\d][\d\s-]{6,}$/.test(q) ? 'phone' : null;
    const canUsers = permissions.includes('users.view');
    const [users, places, audit] = await Promise.all([
      canUsers && !contact ? inboxRepo.users(usersWhere({ q }).where, PER_GROUP) : null,
      permissions.includes('places.edit') ? inboxRepo.places(q, PER_GROUP) : null,
      permissions.includes('dashboards.view') ? inboxRepo.audit(q, actions, PER_GROUP) : null,
    ]);
    return {
      q,
      contact: canUsers ? contact : null,
      users: canUsers ? (users ?? []).map((u) => ({ id: u.id, name: u.name, email: u.email ? maskEmail(u.email) : null, phone: u.phone ? maskPhone(u.phone) : null, createdAt: u.createdAt })) : null,
      places: places?.map((p) => ({ id: p.id, name: p.name, nameMr: p.name_mr, area: p.area, status: p.status.toLowerCase() })) ?? null,
      audit: audit?.map((a) => ({ id: a.id, at: a.at, action: a.action, targetType: a.targetType, targetId: a.targetId, admin: a.admin?.name ?? null })) ?? null,
    };
  },
};

export { PER_GROUP as SEARCH_PER_GROUP };
