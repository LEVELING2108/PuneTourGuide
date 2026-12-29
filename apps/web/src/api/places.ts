import { api, apiWithMeta } from './client';

export type Category = 'Heritage' | 'Temple' | 'Fort' | 'Museum' | 'Nature' | 'Food';

export type PlaceSummary = {
  id: number;
  name: string;
  nameMr: string | null;
  category: Category;
  kind: string | null;
  area: string | null;
  km: number | null;
  hospital: { name: string; km: number | null } | null;
  weakSignal: boolean;
  free: boolean;
  accessible: boolean;
  xp: number;
  hours: string | null;
  openNow: boolean | null;
  entryFee: string | null;
  visitMinutes: number | null;
  lat: number | null;
  lng: number | null;
  curated: boolean;
  /** Its name in our catalogue; stays the same when an admin renames the place. Missing in data kept from an older version. */
  catalogueName?: string | null;
  isSaved: boolean;
  planStopId: number | null;
  /** When you collected this place's stamp (ISO), or null. */
  visitedAt: string | null;
};

export type ReportKind = 'hours' | 'fee' | 'closed' | 'location' | 'other';

/** Your own latest "Report a problem" on a place (signed in only). */
export type MyReport = { kind: ReportKind; status: 'open' | 'fixed' | 'dismissed'; xp: number; createdAt: string; resolvedAt: string | null };

export type PlaceDetail = PlaceSummary & {
  description: string;
  descriptionMr: string | null;
  address: string;
  estYear: string | null;
  myReport?: MyReport | null;
};

export type PlaceQuery = {
  q?: string;
  category?: string;
  kind?: string;
  near?: string;
  radiusKm?: number;
  openNow?: boolean;
  free?: boolean;
  accessible?: boolean;
  helpWithinKm?: number;
  saved?: boolean;
  limit?: number;
  cursor?: number;
};

export const placesApi = {
  list: (query: PlaceQuery) => apiWithMeta<PlaceSummary[], { nextCursor: number | null }>('/places', { query }),
  count: (query: PlaceQuery) => api<{ count: number }>('/places/count', { query }).then((r) => r.count),
  categories: () => api<Record<string, number>>('/places/categories'),
  get: (id: number, near?: string) => api<PlaceDetail>(`/places/${id}`, { query: { near } }),
  /** "Also nearby" + "Food nearby"; km is from that place. */
  nearby: (id: number) => api<{ places: PlaceSummary[]; food: PlaceSummary[] }>(`/places/${id}/nearby`),
  visit: (id: number) =>
    api<{ placeId: number; stampCollected: boolean; xpAwarded: number; totalXp: number; visitedAt: string }>(`/places/${id}/visit`, { method: 'POST' }),
  save: (id: number) => api<{ isSaved: boolean }>(`/places/${id}/save`, { method: 'PUT' }),
  unsave: (id: number) => api<{ isSaved: boolean }>(`/places/${id}/save`, { method: 'DELETE' }),
  report: (id: number, kind: ReportKind, note: string) =>
    api<{ created: boolean; myReport: MyReport | null }>(`/places/${id}/reports`, { method: 'POST', body: { kind, note: note.trim() || undefined } }),
};

export const miscApi = {
  weather: () => api<{ tempC: number; condition: string; isRaining: boolean } | null>('/weather'),
  geocode: (q: string) => api<{ name: string; lat: number; lng: number } | null>('/geocode', { query: { q } }),
};
