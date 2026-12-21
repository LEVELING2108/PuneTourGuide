/** Shapes of the /api/v1/admin replies (services/tour-api/src/v1/admin/dashboard.service.ts). */

export type Role = 'OWNER' | 'ADMIN' | 'SUPPORT' | 'VIEWER';

export type Permission =
  | 'dashboards.view'
  | 'users.view'
  | 'users.reveal'
  | 'users.suspend'
  | 'users.export'
  | 'users.delete'
  | 'places.edit'
  | 'places.manage'
  | 'jobs.run'
  | 'admins.manage';

export type Admin = { id: number; name: string; email: string; role: Role; permissions: Permission[] };

export type Range = '24h' | '7d' | '30d';

export type Counts = {
  signups: number;
  activeUsers: number | null;
  tripsStarted: number;
  tripsFinished: number;
  checkIns: number;
  spotVisits: number;
  sosAlerts: number;
  sosMarkedSafe: number;
  tripShares: number;
  smsSent: number;
  smsFailed: number;
};

/** One Pune day. `missing`: the nightly job has not filled it; `partial`: today so far. */
export type DayPoint = { day: string; partial?: boolean; missing?: boolean } & Partial<Counts>;

export type Check = { up: boolean; ms: number };
export type Services = { database: Check; redis: Check; safety: Check };

export type Attention = { kind: string; severity: 'warning' | 'info'; title: string; detail: string };

export type Overview = {
  range: Range;
  kpis: { current: Counts; previous: Counts };
  series: DayPoint[];
  topPlaces: { placeId: number; name: string; checkIns: number }[];
  totals: {
    users: number;
    signIn: { email: number; phone: number; google: number };
    waitlist: number;
    plannedStops: number;
    savedPlaces: number;
    placesMissingMarathi: number;
  };
  languages: { language: string; users: number }[];
  services: Services;
  traffic: { requests: number; serverErrorRate: number; p95Ms: number | null; byClient: { web: number; android: number } } | null;
  needsAttention: Attention[];
};

export type UserRow = {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  signIn: ('email' | 'phone' | 'google')[];
  language: string;
  theme: string;
  xp: number;
  level: number;
  createdAt: string;
  lastActiveAt: string | null;
  status: 'active' | 'suspended';
};

export type UsersPage = { items: UserRow[]; total: number; nextCursor: number | null };

export type UserDetail = UserRow & {
  levelName: string;
  /** `until` null: until an admin restores it. */
  suspension: { since: string; until: string | null; reason: string | null } | null;
  activity: {
    planDays: number;
    plannedStops: number;
    savedPlaces: number;
    stamps: number;
    spotVisits: number;
    trips: number;
    sosAlerts: number;
    tripShares: number;
    emergencyContactCount: number;
    activeSessions: number;
  };
  recentTrips: {
    id: number;
    dayNumber: number;
    startedAt: string;
    endedAt: string | null;
    endReason: string | null;
    placesVisited: number | null;
    xpEarned: number | null;
    km: number | null;
  }[];
};

export type Texts = { sent: number; failed: number; queued: number };

export type SosEvent = {
  id: number;
  at: string;
  user: { id: number; name: string } | null;
  contactsTexted: number;
  outcome: 'open' | 'marked_safe';
  markedSafeAt: string | null;
  minutesToSafe: number | null;
};

export type Share = {
  id: number;
  startedAt: string;
  endedAt: string | null;
  user: { id: number; name: string };
  contactsTexted: number;
  status: 'live' | 'ended' | 'stale';
  minutes: number | null;
};

export type Safety = {
  days: number;
  totals: { sosAlerts: number; sosMarkedSafe: number; sosStillOpen: number; tripShares: number; activeShares: number };
  sms: Record<string, Texts>;
  series: { day: string; sosAlerts: number | null; tripShares: number | null }[];
  recentSos: SosEvent[];
  recentShares: Share[];
};

export type RouteStat = { route: string; requests: number; clientErrors: number; serverErrors: number; avgMs: number | null; p95Ms: number | null };

export type Traffic =
  | { recording: false; range: Range }
  | {
      recording: true;
      range: Range;
      totals: { requests: number; clientErrors: number; serverErrors: number; serverErrorRate: number; avgMs: number | null; p50Ms: number | null; p95Ms: number | null };
      byClient: { web: number; android: number };
      series: { at: string; requests: number; clientErrors: number; serverErrors: number }[];
      visitors: { day: string; count: number }[];
      topRoutes: RouteStat[];
      slowRoutes: RouteStat[];
    };

export type JobStatus = 'RUNNING' | 'OK' | 'FAILED' | 'PARTIAL';
export type JobRunRow = { id: number; job: string; startedAt: string; finishedAt: string | null; status: JobStatus; rows: number | null; note: string | null };
export type JobRun = JobRunRow & { log: string };

export type Monitor = {
  name: string;
  url: string;
  status: 'up' | 'down' | 'paused' | 'pending';
  uptime: { day: number | null; week: number | null; month: number | null };
  responseMs: number | null;
};

export type System = {
  services: Services;
  sms: { provider: string; last24h: Record<string, Texts> };
  email: { provider: string };
  google: { kind: string; used: number; cap: number }[];
  monitors: { configured: false } | { configured: true; ok: true; monitors: Monitor[] } | { configured: true; ok: false };
  jobs: { latest: JobRunRow[]; recent: JobRunRow[] };
  traffic: Traffic;
  process: {
    version: string;
    node: string;
    uptimeSeconds: number;
    memoryMb: { rss: number; heapUsed: number };
    serverMemoryMb: { total: number; free: number };
    loadAverage: number[];
  };
};

export type AuditAdmin = { id: number; name: string; role: Role };

export type AuditRow = {
  id: number;
  at: string;
  adminId: number;
  action: string;
  targetType: string;
  targetId: string | null;
  field: string | null;
  reason: string | null;
  ip: string | null;
  userAgent: string | null;
  meta: Record<string, unknown> | null;
  admin: AuditAdmin;
};

export type AuditPage = {
  items: AuditRow[];
  nextCursor: number | null;
  admins: (AuditAdmin & { disabledAt: string | null; lastSeenAt: string | null })[];
};

// ── Admins and roles (A6a, Owner only) ──────────────────────────
export type TeamMember = {
  id: number;
  name: string;
  email: string;
  role: Role;
  status: 'active' | 'invited' | 'expired' | 'disabled';
  twoStep: boolean;
  inviteExpiresAt: string | null;
  createdAt: string;
  lastSeenAt: string | null;
};
export type TeamReply = { items: TeamMember[]; emailOn: boolean };

export type RolesReply = {
  ownerOnly: Permission[];
  /** A permission that only works together with another one */
  requires: Partial<Record<Permission, Permission>>;
  roles: { role: Role; permissions: Permission[]; edited: { at: string; by: string | null } | null }[];
};

// ── Places & data (A5a) ─────────────────────────────────────────
export type PlaceStatus = 'draft' | 'published' | 'hidden';
export type PlaceCategory = 'Heritage' | 'Temple' | 'Fort' | 'Museum' | 'Nature' | 'Food';
export type PlaceFilter = 'curated' | 'drafts' | 'hidden' | 'missing-marathi' | 'side-quests';

export type PlaceRow = {
  id: number;
  name: string;
  nameMr: string | null;
  category: string;
  kind: string | null;
  area: string | null;
  status: PlaceStatus;
  curated: boolean;
  hours: string | null;
  opensAt: number | null;
  closesAt: number | null;
  checkIns7d: number;
  updatedAt: string;
  editedAt: string | null;
  openReports: number;
};

export type PlacesPage = {
  items: PlaceRow[];
  total: number;
  nextCursor: number | null;
  totals: { published: number; drafts: number; hidden: number; sideQuests: number; missingMarathi: number; openReports: number };
};

/** What an admin edits. `pin` is [latitude, longitude]: public catalogue data, not a person's position. */
export type PlaceFields = {
  name: string;
  nameMr: string | null;
  category: PlaceCategory;
  kind: string | null;
  area: string;
  description: string;
  descriptionMr: string | null;
  hours: string;
  opensAt: number | null;
  closesAt: number | null;
  entryFee: string;
  free: boolean;
  visitMinutes: number | null;
  accessible: boolean;
  weakSignal: boolean;
  pin: [number, number];
};

export type PlaceDetail = Omit<PlaceFields, 'pin'> & {
  id: number;
  pin: [number, number] | null;
  status: PlaceStatus;
  curated: boolean;
  xp: number;
  googleLinked: boolean;
  hospital: { name: string; km: number | null } | null;
  usage: { checkIns7d: number; checkIns: number; saves: number; planStops: number };
  createdAt: string;
  updatedAt: string;
  editedAt: string | null;
  history: { id: number; at: string; action: string; admin: string; changes: Record<string, string> }[];
  reports: ReportGroup[];
};

// ── User reports (A5b) ──────────────────────────────────────────
export type ReportKind = 'hours' | 'fee' | 'closed' | 'location' | 'other';

/** Open reports of one problem on one place. Reporters are user ids only. */
export type ReportGroup = {
  placeId: number;
  place: string;
  placeStatus: PlaceStatus;
  kind: ReportKind;
  reports: { id: number; userId: number; note: string | null; createdAt: string }[];
  count: number;
  people: number;
  lastAt: string;
};

// ── Bell and search (A6b) ───────────────────────────────────────
export type InboxGroup = 'safety' | 'system' | 'data';
type InboxBase = { id: string; group: InboxGroup; at: string | null; ongoing: boolean; unread: boolean; link: string };
export type InboxItem = InboxBase &
  (
    | { type: 'sos'; user: string; contactsTexted: number; markedSafeAt: string | null; minutesToSafe: number | null; startedAt: string }
    | { type: 'texts'; kind: string; count: number }
    | { type: 'job'; job: string; status: 'FAILED' | 'PARTIAL'; note: string | null }
    | { type: 'service'; service: 'safety' | 'redis' }
    | { type: 'google'; kind: string; used: number; cap: number }
    | { type: 'report'; placeId: number; place: string; kind: ReportKind; count: number; people: number }
    | { type: 'marathi'; count: number }
  );
export type InboxReply = { items: InboxItem[]; unread: Record<'all' | InboxGroup, number>; seenAt: string | null; days: number };
export type SearchReply = {
  q: string;
  contact: 'email' | 'phone' | null;
  users: { id: number; name: string | null; email: string | null; phone: string | null; createdAt: string }[] | null;
  places: { id: number; name: string; nameMr: string | null; area: string | null; status: PlaceStatus }[] | null;
  audit: { id: number; at: string; action: string; targetType: string; targetId: string | null; admin: string | null }[] | null;
};
