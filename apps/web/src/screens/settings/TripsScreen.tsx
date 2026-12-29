import { useEffect } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { Link, useLocation, useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { itineraryApi } from '../../api/itinerary';
import { useAccountRequired } from '../../features/account';
import { tripDate, tripRoute, tripsByMonth, tripStats } from '../../features/trips';
import { dateLocale, ltrUnits } from '../../i18n';
import { useFlash } from '../../lib/useFlash';
import { useTheme } from '../../stores/theme';
import KaachListView from '../../views/kaach/KaachList.view';
import { Button, Toast } from '../../components/kaach';

const css = `
@keyframes trips-rise{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
@keyframes trips-toast{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}
.trips .toast{animation:trips-toast .25s ease-out both}
.trips .rise{animation:trips-rise .6s cubic-bezier(.2,.7,.2,1) both}
.trips .row{transition:background-color .2s}
.trips .row:hover{background:var(--bg)}
@media (prefers-reduced-motion:reduce){.trips .rise,.trips .toast{animation:none}}
`;

const kicker = { fontSize: '11.5px', fontWeight: 600, letterSpacing: '0.16em', color: 'var(--muted)' } as const;

/** Profile → Trip history: every finished "Start Day" trip, newest first, grouped by month (both themes). */
export default function TripsScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const loggedIn = useAccountRequired();
  const q = useInfiniteQuery({
    queryKey: ['trips'],
    queryFn: ({ pageParam }) => itineraryApi.trips(pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled: loggedIn,
  });
  const trips = q.data?.pages.flatMap((p) => p.trips) ?? [];
  const toast = useFlash(4000);
  const { state, pathname } = useLocation();
  const navigate = useNavigate();
  const removed = (state as { removed?: boolean } | null)?.removed;
  useEffect(() => {
    if (!removed) return;
    toast.flash(t('trips.removed'));
    navigate(pathname, { replace: true, state: null }); // a reload shouldn't say it again
  }, [removed, toast, t, navigate, pathname]);

  if (theme === 'kaach')
    return (
      <KaachListView
        v={{
          name: 'Trips',
          photo: 'parvati',
          backHref: '/profile',
          title: t('profile.tripHistory'),
          titleKey: 'profile.tripHistory',
          status: q.isLoading ? t('trips.loading') : q.isError && !trips.length ? t('trips.error') : undefined,
          error: q.isError && !trips.length,
          empty: q.isSuccess && trips.length === 0 ? { title: t('trips.empty'), titleKey: 'trips.empty', icon: 'route', text: t('trips.emptyText'), href: '/plan', label: t('map.openPlan') } : null,
          groups: tripsByMonth(trips).map((g) => ({
            key: g.month,
            heading: g.month,
            rows: g.items.map((trip) => ({
              key: trip.id,
              href: `/profile/trips/${trip.id}`,
              lead: (
                <span className="k-list__lead" aria-hidden="true">
                  <span className="k-small k-muted">{t('trips.dayShort')}</span>
                  <b>{trip.dayNumber.toLocaleString(dateLocale())}</b>
                </span>
              ),
              name: tripDate(trip.startedAt),
              lines: [tripStats(trip), tripRoute(trip)],
              end: ltrUnits(`+${trip.summary.xpEarned} XP`),
            })),
          })),
          after: q.hasNextPage ? (
            <Button variant="second" disabled={q.isFetchingNextPage} onClick={() => void q.fetchNextPage()}>
              {t(q.isFetchingNextPage ? 'trips.loading' : 'trips.older')}
            </Button>
          ) : null,
          footer: toast.show && toast.text ? <Toast>{toast.text}</Toast> : null,
        }}
      />
    );

  return (
    <div className={`scr scr-${theme}-Trips trips`} style={{ width: '100%', height: '100%', position: 'relative', overflow: 'hidden', background: 'var(--bg)', fontFamily: 'var(--font-body)', color: 'var(--ink)' }}>
      <style href="trips" precedence="screens">{css}</style>
      <div data-scroll="" style={{ position: 'absolute', inset: 0, overflowY: 'auto', overflowX: 'hidden' }}>
        <div style={{ padding: 'calc(var(--sb) + 12px) 24px 40px', display: 'flex', flexDirection: 'column', gap: '22px' }}>
          <div className="rise" style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <Link to="/profile" aria-label={t('common.back')} style={{ width: '44px', height: '44px', borderRadius: '22px', border: '1px solid var(--line)', background: 'var(--surface)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--ink)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M15 5l-7 7 7 7" />
              </svg>
            </Link>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 0 }}>
              <div style={kicker}>{t('trips.kicker')}</div>
              <h1 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: '34px', fontWeight: 400, lineHeight: 1 }}>{t('profile.tripHistory')}</h1>
            </div>
          </div>

          {q.isLoading && <div style={{ fontSize: '13.5px', color: 'var(--muted)' }}>{t('trips.loading')}</div>}
          {q.isError && !trips.length && (
            <div role="alert" style={{ fontSize: '13.5px', color: 'var(--muted)' }}>
              {t('trips.error')}
            </div>
          )}

          {q.isSuccess && trips.length === 0 && (
            <div className="rise" style={{ background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: '20px', padding: '18px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <div style={{ fontFamily: 'var(--font-display)', fontSize: '22px', lineHeight: 1.05 }}>{t('trips.empty')}</div>
              <div style={{ fontSize: '13px', color: 'var(--muted)' }}>{t('trips.emptyText')}</div>
              <Link to="/plan" style={{ marginTop: '6px', fontSize: '13px', fontWeight: 600, color: 'var(--primary)', textDecoration: 'none' }}>
                {t('map.openPlan')}
              </Link>
            </div>
          )}

          {tripsByMonth(trips).map((g) => (
            <section key={g.month} className="rise" aria-label={g.month} style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <h2 style={{ ...kicker, margin: '0 0 4px' }}>{g.month.toUpperCase()}</h2>
              <ul style={{ listStyle: 'none', margin: 0, padding: 0, background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: '20px', overflow: 'hidden' }}>
                {g.items.map((trip, i) => (
                  <li key={trip.id} style={{ borderTop: i ? '1px solid var(--line)' : 'none' }}>
                    <Link to={`/profile/trips/${trip.id}`} className="row" style={{ display: 'flex', alignItems: 'center', gap: '14px', padding: '14px 16px', color: 'var(--ink)', textDecoration: 'none' }}>
                      <span aria-hidden="true" style={{ width: '44px', height: '44px', borderRadius: '14px', background: 'var(--bg)', border: '1px solid var(--line)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', flexShrink: 0, lineHeight: 1 }}>
                        <span style={{ fontSize: '9.5px', fontWeight: 700, letterSpacing: '0.08em', color: 'var(--muted)' }}>{t('trips.dayShort')}</span>
                        <span style={{ fontFamily: 'var(--font-display)', fontSize: '20px', color: 'var(--primary)' }}>{trip.dayNumber.toLocaleString(dateLocale())}</span>
                      </span>
                      <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '3px' }}>
                        <span style={{ fontFamily: 'var(--font-display)', fontSize: '19px', lineHeight: 1.1 }}>{tripDate(trip.startedAt)}</span>
                        <span style={{ fontSize: '12.5px', color: 'var(--muted)' }}>{tripStats(trip)}</span>
                        <span dir="auto" style={{ fontSize: '12.5px', color: 'var(--ink)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{tripRoute(trip)}</span>
                      </span>
                      <span dir="ltr" style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--primary)', flexShrink: 0 }}>{`+${trip.summary.xpEarned} XP`}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}

          {q.hasNextPage && (
            <button
              className="tap"
              disabled={q.isFetchingNextPage}
              onClick={() => void q.fetchNextPage()}
              style={{ height: '48px', borderRadius: '24px', border: '1px solid var(--line)', background: 'var(--surface)', color: 'var(--ink)', fontFamily: 'var(--font-body)', fontSize: '14px', fontWeight: 600, cursor: 'pointer' }}
            >
              {t(q.isFetchingNextPage ? 'trips.loading' : 'trips.older')}
            </button>
          )}
        </div>
      </div>
      {toast.show && toast.text && (
        <div key={toast.key} className="toast" role="status" style={{ position: 'absolute', insetInlineStart: '16px', insetInlineEnd: '16px', bottom: 'calc(var(--sab) + 24px)', zIndex: 2, minHeight: '52px', borderRadius: '16px', paddingInline: '16px', display: 'flex', alignItems: 'center', background: 'var(--ink)', color: 'var(--bg)', fontSize: '14px', boxShadow: '0 14px 28px -14px rgba(0,0,0,0.5)' }}>
          {toast.text}
        </div>
      )}
    </div>
  );
}
