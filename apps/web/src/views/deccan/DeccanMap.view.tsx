// Generated from design-reference/deccan/DeccanMap.dc.html by scripts/convert-designs.py, then wired up by hand.
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import type { ViewProps } from '../types';

const css = `
.scr-deccan-DeccanMap a{color:var(--primary)}
.scr-deccan-DeccanMap a:hover{color:var(--primary-strong)}
@keyframes dDeccanMap-rise{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
@keyframes dDeccanMap-sheet{from{opacity:0;transform:translateY(60px)}to{opacity:1;transform:none}}
@keyframes dDeccanMap-swap{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
@keyframes dDeccanMap-drop{0%{opacity:0;transform:translateY(-16px) scale(.8)}70%{opacity:1;transform:translateY(2px) scale(1.04)}100%{opacity:1;transform:none}}
@keyframes dDeccanMap-halo{from{transform:scale(1);opacity:.5}to{transform:scale(2.6);opacity:0}}
@keyframes dDeccanMap-draw{from{stroke-dashoffset:400}to{stroke-dashoffset:0}}
@keyframes dDeccanMap-dash{to{stroke-dashoffset:-40}}
.scr-deccan-DeccanMap .rise{animation:dDeccanMap-rise .7s cubic-bezier(.2,.7,.2,1) both}
.scr-deccan-DeccanMap .sheet{animation:dDeccanMap-sheet .8s cubic-bezier(.2,.7,.2,1) .2s both}
.scr-deccan-DeccanMap .swap{animation:dDeccanMap-swap .45s cubic-bezier(.2,.7,.2,1) both}
.scr-deccan-DeccanMap .pin{animation:dDeccanMap-drop .55s cubic-bezier(.2,.7,.2,1) both}
.scr-deccan-DeccanMap .p1{animation-delay:.05s}
.scr-deccan-DeccanMap .p2{animation-delay:.12s}
.scr-deccan-DeccanMap .p3{animation-delay:.19s}
.scr-deccan-DeccanMap .p4{animation-delay:.26s}
.scr-deccan-DeccanMap .p5{animation-delay:.33s}
.scr-deccan-DeccanMap .me::after{content:"";position:absolute;inset:-4px;border-radius:50%;background:#2F6FD6;animation:dDeccanMap-halo 2.4s ease-out infinite;z-index:-1}
.scr-deccan-DeccanMap .draw{stroke-dasharray:400;animation:dDeccanMap-draw 1.1s cubic-bezier(.4,.1,.2,1) both}
.scr-deccan-DeccanMap .weak{animation:dDeccanMap-dash 2.4s linear infinite}
.scr-deccan-DeccanMap .tap{transition:transform .2s cubic-bezier(.2,.7,.2,1),box-shadow .3s,background-color .3s,color .3s,border-color .3s}
.scr-deccan-DeccanMap .tap:active{transform:scale(.96)}
.scr-deccan-DeccanMap .row{transition:background-color .3s}
.scr-deccan-DeccanMap .row:hover{background-color:var(--bg)}
.scr-deccan-DeccanMap .navi:hover{color:var(--bg)}
.scr-deccan-DeccanMap .cta{transition:transform .25s cubic-bezier(.2,.7,.2,1),box-shadow .35s}
.scr-deccan-DeccanMap .cta:hover{transform:translateY(-2px);box-shadow:0 16px 30px -14px rgba(122,31,78,.7)}
.scr-deccan-DeccanMap .cta:active{transform:scale(.97)}
@media (prefers-reduced-motion:reduce){.scr-deccan-DeccanMap *,.scr-deccan-DeccanMap *::after{animation:none!important;transition:none!important}}
`;

export default function DeccanMapView({ v }: ViewProps) {
  const { t } = useTranslation();
  return (
    <div className="scr scr-deccan-DeccanMap" style={{ width: "100%", height: "100%", boxSizing: "border-box", position: "relative", overflow: "hidden", background: "#EDE3D0", fontFamily: "var(--font-body)", color: "var(--ink)" }}>
      <style href="scr-deccan-DeccanMap" precedence="screens">{css}</style>
      {v.mapNode}
      <div data-scroll="" style={{ position: "absolute", inset: "0", overflowY: "auto", overflowX: "hidden", paddingBottom: "calc(var(--sab) + 112px)", pointerEvents: "none", zIndex: "3" }}>
        <svg width="390" height="10" viewBox="0 0 390 10" aria-hidden="true" style={{ position: "absolute", top: "0", insetInlineStart: "0", zIndex: "6", pointerEvents: "none" }}>
          <defs>
            <pattern id="zz" width="10" height="10" patternUnits="userSpaceOnUse">
              <rect width="10" height="10" fill="var(--gold)" />
              <path d="M0 10 L5 2 L10 10 Z" fill="var(--primary-strong)" />
            </pattern>
          </defs>
          <rect width="390" height="10" fill="url(#zz)" />
        </svg>
        <div className="rise" style={{ position: "absolute", top: "calc(var(--sb) + 16px)", insetInlineStart: "20px", insetInlineEnd: "20px", display: "flex", flexDirection: "column", gap: "10px", zIndex: "3", pointerEvents: "auto" }}>
          <label style={{ display: "flex", alignItems: "center", gap: "12px", height: "52px", padding: "0 18px", borderRadius: "26px", background: "var(--surface)", boxShadow: "0 10px 30px -14px rgba(35,28,23,0.35)" }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--muted)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-3.5-3.5" />
            </svg>
            <input type="search" enterKeyHint="search" aria-label={t('map.search')} placeholder={t('map.search')} value={v.q} onChange={v.onQuery} onKeyDown={v.onSearch} style={{ border: "none", outline: "none", flex: "1", fontFamily: "var(--font-body)", fontSize: "15px", background: "transparent" }} />
          </label>
          <div style={{ display: "flex", gap: "8px" }}>
            <button className="tap" onClick={v.pickPlaces} aria-pressed={v.placesPressed} style={{ height: "38px", padding: "0 16px", borderRadius: "19px", border: `1px solid ${v.placesBd}`, background: v.placesBg, color: v.placesFg, fontFamily: "var(--font-body)", fontSize: "13.5px", fontWeight: "600", cursor: "pointer" }}>{t('map.places')}</button>
            <button className="tap" onClick={v.pickRoute} aria-pressed={v.routePressed} style={{ height: "38px", padding: "0 16px", borderRadius: "19px", border: `1px solid ${v.routeBd}`, background: v.routeBg, color: v.routeFg, fontFamily: "var(--font-body)", fontSize: "13.5px", fontWeight: "600", cursor: "pointer" }}>{t('map.myRoute')}</button>
            <button className="tap" onClick={v.toggleHelp} aria-pressed={v.helpPressed} style={{ height: "38px", padding: "0 16px", borderRadius: "19px", border: `1px solid ${v.helpBd}`, background: v.helpBg, color: v.helpFg, fontFamily: "var(--font-body)", fontSize: "13.5px", fontWeight: "600", display: "flex", alignItems: "center", gap: "8px", cursor: "pointer" }}>
              <span style={{ width: "7px", height: "7px", borderRadius: "4px", background: "#E0563F" }} />
              {t('common.helpNearby')}
            </button>
          </div>
        </div>
      </div>
      <div className="sheet" style={{ position: "absolute", insetInlineStart: "0", insetInlineEnd: "0", bottom: "0", background: "var(--surface)", borderRadius: "30px 30px 0 0", borderTop: "3px solid var(--gold)", boxShadow: "0 -20px 40px -24px rgba(35,28,23,0.35)", padding: "10px 24px calc(var(--sab) + 104px)", zIndex: "3" }}>
        <div style={{ width: "36px", height: "4px", borderRadius: "2px", background: "#D8C6A6", margin: "0 auto 14px" }} />
        {v.sheetPlaces && (
          <>
            <div className="swap" style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", paddingBottom: "6px" }}>
                <div style={{ display: "flex", flexDirection: "column" }}>
                  <div style={{ fontFamily: "var(--font-accent)", fontSize: "16px", lineHeight: "1.25", color: "#A4462B" }}>{t('deccan.mapPlaces')}</div>
                  <h2 style={{ margin: "0", fontFamily: "var(--font-display)", fontSize: "28px", fontWeight: "400" }}>{t('map.placesNear')}</h2>
                </div>
                <div style={{ fontSize: "12px", color: "var(--muted)" }}>{v.placesCount}</div>
              </div>
              {((v.placeRows ?? []) as any[]).map((r: any) => (
                <Link key={r.key} to={r.href} className="row" style={{ display: "flex", alignItems: "center", gap: "14px", padding: "10px 8px", margin: "0 -8px", borderRadius: "16px", borderBottom: r.last ? "none" : "1px solid #EADFCC", textDecoration: "none", color: "var(--ink)" }}>
                  <div style={{ padding: "3px", border: "1.5px dashed #CDB894", borderRadius: "4px", flexShrink: "0" }}>
                    <div style={{ width: "36px", height: "36px", borderRadius: "2px", background: r.tone }} />
                  </div>
                  <div style={{ flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "2px" }}>
                    <div style={{ fontSize: "15px", fontWeight: "600", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.name}</div>
                    <div style={{ fontSize: "12.5px", color: "var(--muted)" }}>{r.meta}</div>
                  </div>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--muted)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M9 6l6 6-6 6" />
                  </svg>
                </Link>
              ))}
              {v.noPlaces && <div style={{ fontSize: "13px", color: "var(--muted)", lineHeight: "1.4" }}>{t('map.noPlaces')}</div>}
            </div>
          </>
        )}
        {v.sheetRoute && (
          <>
            <div className="swap" style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", paddingBottom: "0" }}>
                <div style={{ display: "flex", flexDirection: "column" }}>
                  <div style={{ fontFamily: "var(--font-accent)", fontSize: "16px", lineHeight: "1.25", color: "#A4462B" }}>{t('deccan.mapRoute')}</div>
                  <h2 style={{ margin: "0", fontFamily: "var(--font-display)", fontSize: "28px", fontWeight: "400" }}>{t('map.todaysRoute')}</h2>
                </div>
                <div style={{ fontSize: "12px", color: "var(--muted)" }}>{v.routeCount}</div>
              </div>
              {v.routeNeedsLogin && (
                <>
                  <div style={{ fontSize: "13px", color: "var(--muted)", lineHeight: "1.4" }}>{t('map.loginToSee')}</div>
                  <Link to={v.loginHref} className="cta" style={{ flex: "1", height: "52px", borderRadius: "26px", background: "var(--primary)", color: "var(--bg)", display: "flex", alignItems: "center", justifyContent: "center", gap: "8px", fontSize: "15px", fontWeight: "600", textDecoration: "none" }}>{t('map.logIn')}</Link>
                </>
              )}
              {v.routeEmpty && (
                <>
                  <div style={{ fontSize: "13px", color: "var(--muted)", lineHeight: "1.4" }}>{t('map.nothingPlanned')}</div>
                  <Link to="/explore" className="cta" style={{ flex: "1", height: "52px", borderRadius: "26px", background: "var(--primary)", color: "var(--bg)", display: "flex", alignItems: "center", justifyContent: "center", gap: "8px", fontSize: "15px", fontWeight: "600", textDecoration: "none" }}>{t('plan.openExplore')}</Link>
                </>
              )}
              {v.routeDone && (
                <>
                  <div style={{ fontSize: "13px", color: "var(--muted)", lineHeight: "1.4" }}>{t('map.allVisited')}</div>
                  <Link to="/plan" className="cta" style={{ flex: "1", height: "52px", borderRadius: "26px", background: "var(--primary)", color: "var(--bg)", display: "flex", alignItems: "center", justifyContent: "center", gap: "8px", fontSize: "15px", fontWeight: "600", textDecoration: "none" }}>{t('map.openPlan')}</Link>
                </>
              )}
              {v.routeReady && (
                <>
                  <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
                    <div style={{ width: "32px", height: "32px", borderRadius: "16px", background: "var(--primary)", color: "var(--surface)", fontSize: "13px", fontWeight: "700", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0" }}>{v.nextNo}</div>
                    <div style={{ flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "2px" }}>
                      <div style={{ fontSize: "11px", fontWeight: "600", letterSpacing: "0.14em", color: "var(--muted)" }}>{v.nextKicker}</div>
                      <div style={{ fontFamily: "var(--font-display)", fontSize: "22px", lineHeight: "1.05" }}>{v.nextName}</div>
                      <div style={{ fontSize: "12.5px", color: "var(--muted)" }}>{v.nextMeta}</div>
                    </div>
                  </div>
                  {v.hasAfter && (
                    <div style={{ display: "flex", alignItems: "center", gap: "14px", padding: "10px 12px", borderRadius: "14px", background: v.afterBg }}>
                      <div style={{ width: "28px", height: "28px", borderRadius: "14px", border: `2px solid ${v.afterRing}`, boxSizing: "border-box", color: v.afterNoColor, fontSize: "12px", fontWeight: "700", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0" }}>{v.afterNo}</div>
                      <div style={{ fontSize: "12.5px", color: v.afterColor }}>{v.afterText}</div>
                    </div>
                  )}
                  <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
                    <Link to={v.directionsHref} className="cta" style={{ flex: "1", height: "52px", borderRadius: "26px", background: "var(--primary)", color: "var(--bg)", display: "flex", alignItems: "center", justifyContent: "center", gap: "8px", fontSize: "15px", fontWeight: "600", textDecoration: "none" }}>
                      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M3 11l18-8-8 18-2-8z" />
                      </svg>
                      {t('map.startDirections')}
                    </Link>
                    {v.liveSharing && (
                      <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "12px", color: "var(--primary)", fontWeight: "600" }}>
                        <span style={{ width: "7px", height: "7px", borderRadius: "4px", background: "#2FA58A" }} />
                        {t('map.liveSharing')}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </>
        )}
        {v.sheetHelp && (
          <>
            <div className="swap" style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", paddingBottom: "6px" }}>
                <div style={{ display: "flex", flexDirection: "column" }}>
                  <div style={{ fontFamily: "var(--font-accent)", fontSize: "16px", lineHeight: "1.25", color: "#A4462B" }}>{t('deccan.mapHelp')}</div>
                  <h2 style={{ margin: "0", fontFamily: "var(--font-display)", fontSize: "28px", fontWeight: "400" }}>{t('map.helpNear')}</h2>
                </div>
                <div style={{ fontSize: "12px", color: "var(--muted)" }}>{t('map.traumaFirst')}</div>
              </div>
              {((v.helpRows ?? []) as any[]).map((r: any) => (
                <div key={r.key} className="row" style={{ display: "flex", alignItems: "center", gap: "14px", padding: "10px 8px", margin: "0 -8px", borderRadius: "16px", borderBottom: r.last ? "none" : "1px solid #EADFCC" }}>
                  <div style={{ width: "8px", height: "8px", borderRadius: "4px", background: r.dot, flexShrink: "0" }} />
                  <div style={{ flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "2px" }}>
                    <div style={{ fontSize: "15px", fontWeight: "600", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.name}</div>
                    <div style={{ fontSize: "12.5px", color: "var(--muted)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.meta}</div>
                  </div>
                  {r.isCall ? (
                    <a className="tap" href={r.callHref} aria-label={r.callLabel} style={{ width: "44px", height: "44px", borderRadius: "22px", border: "1px solid #D8C6A6", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0" }}>
                      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="var(--ink)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" />
                      </svg>
                    </a>
                  ) : (
                    <Link className="tap" to={r.callHref} aria-label={r.callLabel} style={{ width: "44px", height: "44px", borderRadius: "22px", border: "1px solid #D8C6A6", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0" }}>
                      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="var(--ink)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M3 11l18-8-8 18-2-8z" />
                      </svg>
                    </Link>
                  )}
                </div>
              ))}
              {v.helpLoading && <div role="status" style={{ fontSize: "13px", color: "var(--muted)", lineHeight: "1.4", minHeight: "192px" }}>{t('map.findingHelp')}</div>}
              {v.helpError && !v.helpLoading && (
                <div className="row" style={{ display: "flex", alignItems: "center", gap: "14px", padding: "10px 8px", margin: "0 -8px", borderRadius: "16px" }}>
                  <div style={{ width: "8px", height: "8px", borderRadius: "4px", background: "#C8321C", flexShrink: "0" }} />
                  <div style={{ flex: "1", display: "flex", flexDirection: "column", gap: "2px" }}>
                    <div style={{ fontSize: "15px", fontWeight: "600" }}>{t('map.helpError')}</div>
                    <div style={{ fontSize: "12.5px", color: "var(--muted)" }}>{t('map.call112Text')}</div>
                  </div>
                  <a className="tap" href="tel:112" aria-label={t('map.call112')} style={{ width: "44px", height: "44px", borderRadius: "22px", border: "1px solid #D8C6A6", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0" }}>
                    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="var(--ink)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" />
                      </svg>
                  </a>
                </div>
              )}
            </div>
          </>
        )}
      </div>
      <nav className="rise" aria-label={t('nav.main')} style={{ position: "absolute", insetInlineStart: "16px", insetInlineEnd: "16px", bottom: "calc(var(--sab) + 20px)", height: "64px", borderRadius: "32px", background: "var(--ink)", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 8px", boxSizing: "border-box", boxShadow: "0 20px 40px -18px rgba(35,28,23,0.6)", zIndex: "4" }}>
        <Link to="/" className="tap navi" aria-label={t('nav.home')} style={{ width: "48px", height: "48px", borderRadius: "24px", color: "#B5A795", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />
          </svg>
        </Link>
        <Link to="/explore" className="tap navi" aria-label={t('nav.explore')} style={{ width: "48px", height: "48px", borderRadius: "24px", color: "#B5A795", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="9" />
            <path d="M15.5 8.5l-2 5-5 2 2-5z" />
          </svg>
        </Link>
        <Link to="/map" className="tap" style={{ height: "48px", padding: "0 18px", borderRadius: "24px", background: "var(--bg)", color: "var(--ink)", display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", fontWeight: "600", textDecoration: "none" }}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14" />
          </svg>
          {t('nav.map')}
        </Link>
        <Link to="/plan" className="tap navi" aria-label={t('nav.plan')} style={{ width: "48px", height: "48px", borderRadius: "24px", color: "#B5A795", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="5" width="18" height="16" rx="2" />
            <path d="M3 10h18M8 3v4M16 3v4" />
          </svg>
        </Link>
        <Link to="/profile" className="tap navi" aria-label={t('nav.profile')} style={{ width: "48px", height: "48px", borderRadius: "24px", color: "#B5A795", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="8" r="4" />
            <path d="M4 21c1-4 4-6 8-6s7 2 8 6" />
          </svg>
        </Link>
      </nav>
    </div>
  );
}
