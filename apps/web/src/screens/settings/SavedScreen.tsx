import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { googlePhotoUrl } from '../../api/google';
import type { PlaceSummary } from '../../api/places';
import { DeccanOnly } from '../../components/Themed';
import { useAccountRequired } from '../../features/account';
import { useGooglePlace } from '../../features/googlePlaces';
import { nearParam, useCurrentPosition } from '../../features/location';
import { kmText, placeLabel, placeTone, usePlaces, useToggleSave } from '../../features/places';
import { useFlash } from '../../lib/useFlash';
import { useSeen } from '../../lib/useSeen';
import { useTheme } from '../../stores/theme';
import KaachListView from '../../views/kaach/KaachList.view';
import { photoForKind } from '../../components/kaach';
import { Icon, Toast, photoBackground } from '../../components/kaach';

const css = `
@keyframes saved-rise{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
@keyframes saved-toast{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}
.saved .rise{animation:saved-rise .6s cubic-bezier(.2,.7,.2,1) both}
.saved .row{transition:background-color .2s}
.saved .row:hover{background:var(--bg)}
.saved .toast{animation:saved-toast .25s ease-out both}
.saved .name{font-family:var(--font-display);font-size:19px;line-height:1.1;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.saved .thumb{width:56px;height:56px;border-radius:14px;flex-shrink:0;object-fit:cover}
[data-theme="deccan"] .saved .thumb{border-radius:4px;outline:1px solid var(--gold);outline-offset:2px}
[data-theme="deccan"] .saved .box{border-radius:6px}
@media (max-width:359px){.saved .pad{padding-left:16px!important;padding-right:16px!important}.saved .name{font-size:17px}.saved h1{font-size:28px!important}}
@media (prefers-reduced-motion:reduce){.saved .rise,.saved .toast{animation:none}}
`;

const kicker = { fontSize: '11.5px', fontWeight: 600, letterSpacing: '0.16em', color: 'var(--muted)' } as const;
const box = { background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: '20px' } as const;

/** Photo from Google once the row is on screen (each one is a paid call); the category colour otherwise. */
function Thumb({ place, tone }: { place: PlaceSummary; tone: string }) {
  const [ref, seen] = useSeen<HTMLSpanElement>(true);
  const [failed, setFailed] = useState(false);
  const g = useGooglePlace(seen ? place.id : null).data;
  const photo = g?.available && g.photo && !failed ? googlePhotoUrl(g.photo, 112) : null;
  return (
    <span ref={ref} aria-hidden="true" style={{ display: 'flex', flexShrink: 0 }}>
      {photo ? (
        <img className="thumb" src={photo} alt="" decoding="async" onError={() => setFailed(true)} style={{ background: tone }} />
      ) : (
        <span className="thumb" style={{ background: `color-mix(in srgb, ${tone} 22%, var(--surface))`, borderInlineStart: `6px solid ${tone}`, boxSizing: 'border-box' }} />
      )}
    </span>
  );
}

/** Kaach: the place's Google photo once on screen, else the kit photo for its kind. */
function KaachThumb({ place }: { place: PlaceSummary }) {
  const [ref, seen] = useSeen<HTMLDivElement>(true);
  const [failed, setFailed] = useState(false);
  const g = useGooglePlace(seen ? place.id : null).data;
  const photo = g?.available && g.photo && !failed ? googlePhotoUrl(g.photo, 112) : null;
  return (
    <div ref={ref} className="k-thumb" aria-hidden="true" style={{ width: 46, height: 46, backgroundImage: photoBackground(photoForKind(place.kind, place.category)) }}>
      {photo && <img src={photo} alt="" decoding="async" onError={() => setFailed(true)} style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 'inherit' }} />}
    </div>
  );
}

const bookmark = (
  <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" fill="var(--primary)" stroke="var(--primary)" strokeWidth="1.6" strokeLinejoin="round">
    <path d="M6 3h12v18l-6-4-6 4z" />
  </svg>
);

/** Profile → Saved places: what you bookmarked, nearest first when we know where you are (both themes). */
export default function SavedScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const loggedIn = useAccountRequired();
  const pos = useCurrentPosition();
  const q = usePlaces({ saved: true, near: pos.known ? nearParam(pos) : undefined, limit: 100 }, loggedIn);
  const toggle = useToggleSave();
  const toast = useFlash(5000);
  const [removed, setRemoved] = useState<PlaceSummary | null>(null);

  // Unsaved rows leave the list at once (the cache is patched); Undo saves them again
  const places = (q.data?.data ?? []).filter((p) => p.isSaved);
  const unsave = (p: PlaceSummary) => {
    toggle.mutate({ id: p.id, isSaved: true });
    setRemoved(p);
    toast.flash(t('savedPage.removed', { name: p.name }));
  };
  const undo = () => {
    if (!removed) return;
    toggle.mutate({ id: removed.id, isSaved: false });
    setRemoved(null);
    toast.flash('');
  };

  if (theme === 'kaach')
    return (
      <KaachListView
        v={{
          name: 'Saved',
          photo: 'garden',
          backHref: '/profile',
          title: t('profile.savedPlaces'),
          titleKey: 'profile.savedPlaces',
          subtitle: places.length ? t(pos.known ? 'savedPage.countNearest' : 'savedPage.countNewest', { n: places.length }) : undefined,
          status: q.isLoading ? t('savedPage.loading') : q.isError ? t('savedPage.error') : undefined,
          error: q.isError,
          empty: q.isSuccess && places.length === 0 ? { title: t('savedPage.empty'), titleKey: 'savedPage.empty', icon: 'bookmark', text: t('savedPage.emptyText'), href: '/explore', label: t('savedPage.explore') } : null,
          groups: [
            {
              key: 'saved',
              rows: places.map((p) => ({
                key: p.id,
                href: `/place/${p.id}`,
                placeId: p.id,
                thumb: <KaachThumb place={p} />,
                name: p.name,
                lines: [[placeLabel(p), p.area, kmText(p.km)].filter(Boolean).join(' · ')],
                action: (
                  <button type="button" className="k-tile k-glass" onClick={() => unsave(p)} aria-label={t('savedPage.removeLabel', { name: p.name })} aria-pressed="true">
                    <Icon name="bookmark" size={18} />
                  </button>
                ),
              })),
            },
          ],
          after: places.length ? <p className="k-small k-muted k-on-photo">{t('savedPage.photos')}</p> : null,
          footer:
            toast.show && toast.text ? (
              <Toast>
                <span style={{ flex: 1, minWidth: 0 }}>{toast.text}</span>
                {removed && (
                  <button type="button" className="k-link" style={{ padding: '0 var(--k-2)', border: 0, background: 'none', minHeight: 44 }} onClick={undo}>
                    {t('savedPage.undo')}
                  </button>
                )}
              </Toast>
            ) : null,
        }}
      />
    );

  return (
    <div className={`scr scr-${theme}-Saved saved`} style={{ width: '100%', height: '100%', position: 'relative', overflow: 'hidden', background: 'var(--bg)', fontFamily: 'var(--font-body)', color: 'var(--ink)' }}>
      <style href="saved" precedence="screens">{css}</style>
      <DeccanOnly>
        <div aria-hidden="true" style={{ position: 'absolute', top: 0, insetInlineStart: 0, insetInlineEnd: 0, height: '10px', zIndex: 1, background: 'repeating-linear-gradient(90deg, var(--gold) 0 6px, var(--primary) 6px 12px)', opacity: 0.85 }} />
      </DeccanOnly>
      <div data-scroll="" style={{ position: 'absolute', inset: 0, overflowY: 'auto', overflowX: 'hidden' }}>
        <div className="pad" style={{ padding: 'calc(var(--sb) + 12px) 24px 110px', display: 'flex', flexDirection: 'column', gap: '22px' }}>
          <div className="rise" style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <Link to="/profile" aria-label={t('common.back')} style={{ width: '44px', height: '44px', borderRadius: '22px', border: '1px solid var(--line)', background: 'var(--surface)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--ink)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M15 5l-7 7 7 7" />
              </svg>
            </Link>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
              {theme === 'deccan' ? (
                <div lang="mr" style={{ ...kicker, letterSpacing: '0.04em', fontSize: '13px' }}>{t('saved.deccanKicker')}</div>
              ) : (
                <div style={kicker}>{t('savedPage.kicker')}</div>
              )}
              <h1 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: '34px', fontWeight: 400, lineHeight: 1 }}>{t('profile.savedPlaces')}</h1>
            </div>
          </div>

          {q.isLoading && <div style={{ fontSize: '13.5px', color: 'var(--muted)' }}>{t('savedPage.loading')}</div>}
          {q.isError && (
            <div role="alert" style={{ fontSize: '13.5px', color: 'var(--muted)' }}>
              {t('savedPage.error')}
            </div>
          )}

          {q.isSuccess && places.length === 0 && (
            <div className="rise box" style={{ ...box, padding: '22px 18px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ fontFamily: 'var(--font-display)', fontSize: '22px', lineHeight: 1.05 }}>{t('savedPage.empty')}</div>
              <div style={{ fontSize: '13.5px', color: 'var(--muted)' }}>{t('savedPage.emptyText')}</div>
              <Link to="/explore" className="box" style={{ marginTop: '6px', alignSelf: 'flex-start', minHeight: '44px', display: 'flex', alignItems: 'center', padding: '0 18px', borderRadius: theme === 'deccan' ? '4px' : '22px', background: 'var(--primary)', color: 'var(--bg)', fontSize: '14px', fontWeight: 600, textDecoration: 'none' }}>
                {t('savedPage.explore')}
              </Link>
            </div>
          )}

          {places.length > 0 && (
            <>
              <div style={{ fontSize: '13.5px', color: 'var(--muted)', marginTop: '-8px' }}>{t(pos.known ? 'savedPage.countNearest' : 'savedPage.countNewest', { n: places.length })}</div>
              <ul className="rise box" aria-label={t('profile.savedPlaces')} style={{ ...box, listStyle: 'none', margin: 0, padding: 0, overflow: 'hidden' }}>
                {places.map((p, i) => (
                  <li key={p.id} style={{ display: 'flex', alignItems: 'center', borderTop: i ? '1px solid var(--line)' : 'none' }}>
                    <Link to={`/place/${p.id}`} className="row" style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: '14px', paddingBlock: '12px', paddingInline: '12px 0', color: 'var(--ink)', textDecoration: 'none' }}>
                      <Thumb place={p} tone={placeTone(p.category, theme)} />
                      <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '2px' }}>
                        <span className="name">{p.name}</span>
                        {theme === 'deccan' && p.nameMr && (
                          <span lang="mr" style={{ fontFamily: "'Mukta', sans-serif", fontSize: '13.5px', lineHeight: 1.2, color: 'var(--primary)' }}>{p.nameMr}</span>
                        )}
                        <span style={{ fontSize: '12.5px', color: 'var(--muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {[placeLabel(p), p.area, kmText(p.km)].filter(Boolean).join(' · ')}
                        </span>
                      </span>
                    </Link>
                    <button type="button" className="tap" onClick={() => unsave(p)} aria-label={t('savedPage.removeLabel', { name: p.name })} aria-pressed="true" style={{ width: '44px', height: '44px', marginBlock: '0', marginInline: '4px 8px', border: 'none', background: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, cursor: 'pointer' }}>
                      {bookmark}
                    </button>
                  </li>
                ))}
              </ul>
              <div style={{ fontSize: '11px', color: 'var(--muted)', textAlign: 'end', marginTop: '-14px' }}>{t('savedPage.photos')}</div>
            </>
          )}
        </div>
      </div>

      {toast.show && toast.text && (
        <div key={toast.key} className="toast" role="status" style={{ position: 'absolute', insetInlineStart: '16px', insetInlineEnd: '16px', bottom: 'calc(var(--sab) + 24px)', zIndex: 2, minHeight: '52px', borderRadius: '16px', paddingBlock: '0', paddingInline: '16px 6px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', background: 'var(--ink)', color: 'var(--bg)', fontSize: '14px', boxShadow: '0 14px 28px -14px rgba(0,0,0,0.5)' }}>
          <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{toast.text}</span>
          {removed && (
            <button type="button" onClick={undo} style={{ minHeight: '44px', padding: '0 14px', border: 'none', background: 'none', color: 'var(--gold)', font: '600 14px var(--font-body)', cursor: 'pointer', flexShrink: 0 }}>
              {t('savedPage.undo')}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
