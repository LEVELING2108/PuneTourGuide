import { useState } from 'react';
import { useQuery, useQueryClient, type InfiniteData } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { ApiError } from '../../api/client';
import { itineraryApi, type Trip } from '../../api/itinerary';
import { useConfirm } from '../../components/Confirm';
import { useAccountRequired } from '../../features/account';
import { kindText, placeTone } from '../../features/places';
import { tripLongDate, visitTime } from '../../features/trips';
import { dateLocale, ltrUnits } from '../../i18n';
import { durText } from '../../lib/geo';
import { useFlash } from '../../lib/useFlash';
import { useTheme } from '../../stores/theme';
import KaachListView from '../../views/kaach/KaachList.view';
import { placePicture } from '../../components/kaach';
import { Button, Toast } from '../../components/kaach';
import { sentence } from '../../views/kaach/text';

const css = `
@keyframes trip-day-rise{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
@keyframes trip-day-toast{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}
.trip-day .rise{animation:trip-day-rise .6s cubic-bezier(.2,.7,.2,1) both}
.trip-day .row{transition:background-color .2s}
.trip-day .row:hover{background:var(--bg)}
.trip-day .toast{animation:trip-day-toast .25s ease-out both}
@media (prefers-reduced-motion:reduce){.trip-day .rise,.trip-day .toast{animation:none}}
`;

const kicker = { fontSize: '11.5px', fontWeight: 600, letterSpacing: '0.16em', color: 'var(--muted)' } as const;
const row = { display: 'flex', alignItems: 'center', gap: '12px', padding: '14px 16px', color: 'var(--ink)', textDecoration: 'none' } as const;

type Pages = InfiniteData<{ trips: Trip[]; nextCursor: string | null }>;

/** Profile → Trip history → one trip: its summary and the places visited in order (both themes). */
export default function TripDetailScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const loggedIn = useAccountRequired();
  const id = Number(useParams().id);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const confirm = useConfirm();
  const toast = useFlash(5000);
  const [busy, setBusy] = useState(false);

  const fromList = () => qc.getQueryData<Pages>(['trips'])?.pages.flatMap((p) => p.trips).find((x) => x.id === id);
  const q = useQuery({
    queryKey: ['trip', id],
    queryFn: () => itineraryApi.trip(id),
    enabled: loggedIn && Number.isInteger(id) && id > 0,
    initialData: fromList,
    retry: (n, err) => !(err instanceof ApiError && err.status === 404) && n < 2,
  });
  const trip = q.data;
  const missing = !Number.isInteger(id) || id <= 0 || (q.error instanceof ApiError && q.error.status === 404);

  async function remove() {
    if (!trip) return;
    const yes = await confirm.ask({ title: t('trips.removeTitle'), detail: t('trips.removeDetail'), confirm: t('trips.remove') });
    if (!yes) return;
    setBusy(true);
    try {
      await itineraryApi.removeTrip(trip.id);
      qc.setQueryData<Pages>(['trips'], (d) => d && { ...d, pages: d.pages.map((p) => ({ ...p, trips: p.trips.filter((x) => x.id !== trip.id) })) });
      qc.removeQueries({ queryKey: ['trip', trip.id] });
      navigate('/profile/trips', { replace: true, state: { removed: true } });
    } catch (err) {
      toast.flash(err instanceof Error && err.message ? err.message : t('trips.removeFailed'));
      setBusy(false);
    }
  }

  const s = trip?.summary;
  const stat = (value: string, label: string) => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 0 }}>
      <span dir="auto" style={{ alignSelf: 'flex-start', fontFamily: 'var(--font-display)', fontSize: value.length > 6 ? '24px' : '30px', lineHeight: 1.05 }}>{value}</span>
      <span style={{ fontSize: '12px', opacity: 0.75 }}>{label}</span>
    </div>
  );

  if (theme === 'kaach') {
    const kStat = (value: string, label: string) => (
      <div>
        <b dir="auto">{value}</b>
        <span className="k-small k-muted">{label}</span>
      </div>
    );
    return (
      <KaachListView
        v={{
          name: 'TripDay',
          photo: 'parvati',
          backHref: '/profile/trips',
          title: trip ? tripLongDate(trip.startedAt) : t('profile.tripHistory'),
          subtitle: trip ? sentence(t('trips.dayKicker', { n: trip.dayNumber.toLocaleString(dateLocale()) })) : undefined,
          summary:
            trip && s ? (
              <>
                <div className="k-glass k-stats">
                  {kStat(s.placesVisited.toLocaleString(dateLocale()), t('trip.placesVisited', { count: s.placesVisited }))}
                  {kStat(`+${s.xpEarned}`, t('trip.xpEarned'))}
                  {kStat(s.km ? s.km.toLocaleString(dateLocale()) : '–', t('trip.kmBetween'))}
                  {kStat(s.minutes ? durText(s.minutes * 60) : '–', t('trip.outExploring'))}
                </div>
                {trip.endReason === 'auto' && <p className="k-small k-muted k-on-photo">{t('trip.endedAutoNote')}</p>}
                {trip.visits.length === 0 && <p className="k-muted k-on-photo">{t('trips.noPlaces')}</p>}
              </>
            ) : null,
          status: !trip && !missing && q.isLoading ? t('trips.loading') : !trip && (missing || q.isError) ? t(missing ? 'trips.notFound' : 'trips.errorOne') : undefined,
          error: !trip && (missing || q.isError),
          groups:
            trip && trip.visits.length
              ? [
                  {
                    key: 'visits',
                    heading: sentence(t('trips.placesHeading')),
                    ordered: true,
                    rows: trip.visits.map((v, i) => ({
                      key: `${v.at}-${i}`,
                      href: v.placeId ? `/place/${v.placeId}` : undefined,
                      placeId: v.placeId ?? undefined,
                      ...placePicture(v),
                      name: v.name,
                      lines: [[visitTime(v.at), v.category ? kindText(v.category) : '', v.area].filter(Boolean).join(' · ')],
                      end: v.xp > 0 ? ltrUnits(`+${v.xp} XP`) : undefined,
                    })),
                  },
                ]
              : [],
          after: trip ? (
            <>
              <Button variant="second" icon="trash" disabled={busy} onClick={() => void remove()}>
                {t('trips.remove')}
              </Button>
              <p className="k-small k-muted k-on-photo" style={{ textAlign: 'center' }}>
                {t('trips.removeDetail')}
              </p>
            </>
          ) : null,
          footer: (
            <>
              {toast.show && toast.text && <Toast>{toast.text}</Toast>}
              {confirm.sheet}
            </>
          ),
        }}
      />
    );
  }

  return (
    <div className={`scr scr-${theme}-TripDay trip-day`} style={{ width: '100%', height: '100%', position: 'relative', overflow: 'hidden', background: 'var(--bg)', fontFamily: 'var(--font-body)', color: 'var(--ink)' }}>
      <style href="trip-day" precedence="screens">{css}</style>
      <div data-scroll="" style={{ position: 'absolute', inset: 0, overflowY: 'auto', overflowX: 'hidden' }}>
        <div style={{ padding: 'calc(var(--sb) + 12px) 24px 40px', display: 'flex', flexDirection: 'column', gap: '22px' }}>
          <div className="rise" style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <Link to="/profile/trips" aria-label={t('common.back')} style={{ width: '44px', height: '44px', borderRadius: '22px', border: '1px solid var(--line)', background: 'var(--surface)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--ink)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M15 5l-7 7 7 7" />
              </svg>
            </Link>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', minWidth: 0 }}>
              <div style={kicker}>{trip ? t('trips.dayKicker', { n: trip.dayNumber.toLocaleString(dateLocale()) }) : t('profile.tripHistory').toUpperCase()}</div>
              <h1 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: '28px', fontWeight: 400, lineHeight: 1.05 }}>{trip ? tripLongDate(trip.startedAt) : t('profile.tripHistory')}</h1>
            </div>
          </div>

          {!trip && !missing && q.isLoading && <div style={{ fontSize: '13.5px', color: 'var(--muted)' }}>{t('trips.loading')}</div>}
          {!trip && (missing || q.isError) && (
            <div role="alert" style={{ fontSize: '13.5px', color: 'var(--muted)' }}>
              {t(missing ? 'trips.notFound' : 'trips.errorOne')}
            </div>
          )}

          {trip && s && (
            <>
              <div className="rise" style={{ background: 'var(--ink)', color: 'var(--bg)', borderRadius: '24px', padding: '20px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '18px' }}>
                {stat(s.placesVisited.toLocaleString(dateLocale()), t('trip.placesVisited', { count: s.placesVisited }))}
                {stat(`+${s.xpEarned}`, t('trip.xpEarned'))}
                {stat(s.km ? s.km.toLocaleString(dateLocale()) : '–', t('trip.kmBetween'))}
                {stat(s.minutes ? durText(s.minutes * 60) : '–', t('trip.outExploring'))}
              </div>
              {trip.endReason === 'auto' && <div style={{ fontSize: '13px', color: 'var(--muted)' }}>{t('trip.endedAutoNote')}</div>}

              <section className="rise" aria-label={t('trips.placesHeading')} style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <h2 style={{ ...kicker, margin: '0 0 4px' }}>{t('trips.placesHeading')}</h2>
                {trip.visits.length === 0 ? (
                  <div style={{ fontSize: '13px', color: 'var(--muted)' }}>{t('trips.noPlaces')}</div>
                ) : (
                  <ol style={{ listStyle: 'none', margin: 0, padding: 0, background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: '20px', overflow: 'hidden' }}>
                    {trip.visits.map((v, i) => {
                      const body = (
                        <>
                          <span dir="ltr" style={{ width: '62px', flexShrink: 0, fontSize: '12.5px', fontWeight: 600, color: 'var(--muted)', fontVariantNumeric: 'tabular-nums', textAlign: 'start' }}>{visitTime(v.at)}</span>
                          <span aria-hidden="true" style={{ width: '10px', height: '10px', borderRadius: '5px', background: placeTone(v.category, theme), flexShrink: 0 }} />
                          <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '3px' }}>
                            <span style={{ fontFamily: 'var(--font-display)', fontSize: '18px', lineHeight: 1.1 }}>{v.name}</span>
                            <span style={{ fontSize: '12.5px', color: 'var(--muted)', display: 'flex', flexWrap: 'wrap', columnGap: '6px' }}>
                              {[v.category ? kindText(v.category) : '', v.area].filter(Boolean).join(' · ')}
                              {v.xp > 0 && (
                                <span dir="ltr" style={{ fontWeight: 600, color: 'var(--primary)' }}>
                                  {`+${v.xp} XP`}
                                </span>
                              )}
                            </span>
                          </span>
                        </>
                      );
                      return (
                        <li key={`${v.at}-${i}`} style={{ borderTop: i ? '1px solid var(--line)' : 'none' }}>
                          {v.placeId ? (
                            <Link to={`/place/${v.placeId}`} className="row" style={row}>
                              {body}
                            </Link>
                          ) : (
                            <div style={row}>{body}</div>
                          )}
                        </li>
                      );
                    })}
                  </ol>
                )}
              </section>

              <button
                className="tap"
                disabled={busy}
                onClick={() => void remove()}
                style={{ height: '48px', borderRadius: '24px', border: '1px solid var(--line)', background: 'var(--surface)', color: 'var(--ink)', fontFamily: 'var(--font-body)', fontSize: '14px', fontWeight: 600, cursor: 'pointer' }}
              >
                {t('trips.remove')}
              </button>
              <div style={{ marginTop: '-12px', fontSize: '12px', color: 'var(--muted)', textAlign: 'center' }}>{t('trips.removeDetail')}</div>
            </>
          )}
        </div>
      </div>
      {confirm.sheet}
      {toast.show && toast.text && (
        <div key={toast.key} className="toast" role="status" style={{ position: 'absolute', insetInlineStart: '16px', insetInlineEnd: '16px', bottom: 'calc(var(--sab) + 24px)', zIndex: 2, minHeight: '52px', borderRadius: '16px', paddingInline: '16px', display: 'flex', alignItems: 'center', background: 'var(--ink)', color: 'var(--bg)', fontSize: '14px', boxShadow: '0 14px 28px -14px rgba(0,0,0,0.5)' }}>
          {toast.text}
        </div>
      )}
    </div>
  );
}
