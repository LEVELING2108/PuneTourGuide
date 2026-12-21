// Generated from design-reference/deccan/DeccanLanguage.dc.html by scripts/convert-designs.py, then wired up by hand.
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Fragment } from 'react';
import type { ViewProps } from '../types';

const css = `
.scr-deccan-DeccanLanguage a{color:var(--primary)}
.scr-deccan-DeccanLanguage a:hover{color:var(--primary-strong)}
@keyframes dDeccanLanguage-rise{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
.scr-deccan-DeccanLanguage .rise{animation:dDeccanLanguage-rise .7s cubic-bezier(.2,.7,.2,1) both}
.scr-deccan-DeccanLanguage .d1{animation-delay:.05s}
.scr-deccan-DeccanLanguage .d2{animation-delay:.12s}
.scr-deccan-DeccanLanguage .d3{animation-delay:.19s}
.scr-deccan-DeccanLanguage .d4{animation-delay:.26s}
.scr-deccan-DeccanLanguage .d5{animation-delay:.33s}
.scr-deccan-DeccanLanguage .d6{animation-delay:.4s}
.scr-deccan-DeccanLanguage .tap{transition:transform .2s cubic-bezier(.2,.7,.2,1),box-shadow .3s,background-color .3s,color .3s,border-color .3s}
.scr-deccan-DeccanLanguage .tap:active{transform:scale(.98)}
.scr-deccan-DeccanLanguage .radio{transition:border-color .3s,border-width .3s}
@keyframes dDeccanLanguage-swap{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
.scr-deccan-DeccanLanguage .swap{animation:dDeccanLanguage-swap .4s cubic-bezier(.2,.7,.2,1) both}
.scr-deccan-DeccanLanguage .knob{transition:left .35s cubic-bezier(.3,.8,.2,1)}
.scr-deccan-DeccanLanguage .track{transition:background-color .35s}
.scr-deccan-DeccanLanguage .cta{transition:transform .25s cubic-bezier(.2,.7,.2,1),box-shadow .35s}
.scr-deccan-DeccanLanguage .cta:hover{transform:translateY(-2px);box-shadow:0 16px 30px -14px rgba(122,31,78,.7)}
.scr-deccan-DeccanLanguage .cta:active{transform:scale(.97)}
@media (prefers-reduced-motion:reduce){.scr-deccan-DeccanLanguage *,.scr-deccan-DeccanLanguage *::after{animation:none!important;transition:none!important}}
`;

export default function DeccanLanguageView({ v }: ViewProps) {
  const { t } = useTranslation();
  return (
    <div className="scr scr-deccan-DeccanLanguage" style={{ width: "100%", height: "100%", boxSizing: "border-box", position: "relative", overflow: "hidden", background: "var(--bg)", fontFamily: "var(--font-body)", color: "var(--ink)" }}>
      <style href="scr-deccan-DeccanLanguage" precedence="screens">{css}</style>
      <div data-scroll="" data-flex="" style={{ position: "absolute", inset: "0", overflowY: "auto", overflowX: "hidden", padding: "calc(var(--sb) + 12px) 24px 32px", display: "flex", flexDirection: "column", gap: "20px" }}>
        <svg width="390" height="10" viewBox="0 0 390 10" aria-hidden="true" style={{ position: "absolute", top: "0", insetInlineStart: "0", zIndex: "6", pointerEvents: "none" }}>
          <defs>
            <pattern id="zz" width="10" height="10" patternUnits="userSpaceOnUse">
              <rect width="10" height="10" fill="var(--gold)" />
              <path d="M0 10 L5 2 L10 10 Z" fill="var(--primary-strong)" />
            </pattern>
          </defs>
          <rect width="390" height="10" fill="url(#zz)" />
        </svg>
        <div className="rise d1" style={{ display: "flex", alignItems: "center" }}>
          <Link to="/settings" className="tap" aria-label={t('common.back')} style={{ width: "44px", height: "44px", borderRadius: "22px", border: "1px solid #DCCDB6", background: "var(--surface)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--ink)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M15 5l-7 7 7 7" />
            </svg>
          </Link>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontFamily: "var(--font-accent)", fontSize: "19px", lineHeight: "1.25", color: "#A4462B" }}>{t('deccan.pickLanguage')}</div>
          <h1 className="rise d2" style={{ margin: "0", fontFamily: "var(--font-display)", fontSize: "40px", fontWeight: "400", lineHeight: "1" }}>{t('language.title')}</h1>
        </div>
        <div className="rise d3" style={{ position: "relative", overflow: "hidden", height: "112px", borderRadius: "16px", background: "var(--primary)", color: "var(--bg)", padding: "18px 20px", boxSizing: "border-box", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
          <svg width="390" height="10" viewBox="0 0 390 10" aria-hidden="true" style={{ position: "absolute", top: "0", insetInlineStart: "0", zIndex: "1", pointerEvents: "none" }}>
            <defs>
              <pattern id="zi" width="10" height="10" patternUnits="userSpaceOnUse">
                <rect width="10" height="10" fill="var(--gold)" />
                <path d="M0 10 L5 2 L10 10 Z" fill="var(--primary-strong)" />
              </pattern>
            </defs>
            <rect width="390" height="10" fill="url(#zi)" />
          </svg>
          <div style={{ fontSize: "11px", fontWeight: "600", letterSpacing: "0.16em", color: "#F2C9DC" }}>{t('language.preview')}</div>
          <div style={{ fontFamily: v.previewFont, fontSize: v.previewSize, lineHeight: "1.1" }}>{v.preview}</div>
        </div>
        {v.draftNote && <div className="rise d3" style={{ fontSize: "12.5px", lineHeight: "1.4", color: "var(--muted)" }}>{v.draftNote}</div>}
        <div className="rise d4" style={{ display: "flex", flexDirection: "column" }} role="radiogroup" aria-label={t('language.appLanguage')}>
          {v.collapsed && (
            <>
              {((v.langs ?? []) as any[]).map((l: any, lIndex: number) => (
                <Fragment key={l?.key ?? lIndex}>
                  <button className="tap" onClick={l.pick} role="radio" aria-checked={l.checked} style={{ display: "flex", alignItems: "center", gap: "14px", padding: "14px 4px", border: "none", borderBottom: "1px solid var(--line)", background: "transparent", textAlign: "start", cursor: "pointer", fontFamily: "var(--font-body)", color: "var(--ink)" }}>
                    <div style={{ flex: "1", display: "flex", flexDirection: "column", gap: "1px" }}>
                      <div style={{ fontFamily: "'Mukta', 'Mukta Vaani', var(--font-body)", fontSize: "18px", fontWeight: "600" }}>{l.native}</div>
                      <div style={{ fontSize: "12.5px", color: "var(--muted)" }}>{l.english}</div>
                    </div>
                    <span className="radio" style={{ width: "22px", height: "22px", borderRadius: "11px", boxSizing: "border-box", border: l.ring, background: "var(--surface)" }} />
                  </button>
                </Fragment>
              ))}
            </>
          )}
          {v.expanded && (
            <>
              <div style={{ fontSize: "12.5px", color: "var(--muted)", padding: "4px 0 0" }}>{v.moreNote}</div>
              <div className="swap" style={{ display: "flex", flexWrap: "wrap", gap: "6px", padding: "4px 0 8px" }}>
                {((v.allLangs ?? []) as any[]).map((a: any, aIndex: number) => (
                  <Fragment key={a?.key ?? aIndex}>
                    <button className="tap" onClick={a.pick} disabled={a.disabled} aria-pressed={a.pressed} style={{ height: "34px", padding: "0 12px", borderRadius: "17px", border: `1px solid ${a.bd}`, background: a.bg, color: a.fg, fontFamily: "var(--font-body)", fontSize: "12.5px", fontWeight: "600", cursor: a.disabled ? "default" : "pointer", opacity: a.disabled ? 0.5 : 1 }}>{a.label}</button>
                  </Fragment>
                ))}
              </div>
            </>
          )}
          <button className="tap" onClick={v.toggleMore} aria-expanded={v.expandedAttr} style={{ display: "flex", alignItems: "center", gap: "14px", padding: "14px 4px", border: "none", background: "transparent", textAlign: "start", cursor: "pointer", fontFamily: "var(--font-body)", color: "var(--primary)" }}>
            <div style={{ flex: "1", fontSize: "14.5px", fontWeight: "600" }}>{v.moreLabel}</div>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" style={{ transform: `rotate(${v.chevron})`, transition: "transform .35s" }}>
              <path d="M9 6l6 6-6 6" />
            </svg>
          </button>
        </div>
        <div className="rise d5" style={{ display: "flex", alignItems: "center", gap: "14px" }}>
          <div style={{ flex: "1", display: "flex", flexDirection: "column", gap: "2px" }}>
            <div style={{ fontSize: "14.5px", fontWeight: "600" }}>{t('language.matchState')}</div>
            <div style={{ fontSize: "12.5px", color: "var(--muted)" }}>{t('language.matchStateSub')}</div>
          </div>
          <button onClick={v.toggleAuto} aria-label={t('language.matchState')} aria-pressed={v.autoPressed} style={{ position: "relative", width: "52px", height: "32px", border: "none", padding: "0", background: "transparent", cursor: "pointer", flexShrink: "0" }}>
            <span className="track" style={{ position: "absolute", inset: "0", borderRadius: "16px", background: v.autoTrack }} />
            <span className="knob" style={{ position: "absolute", top: "4px", insetInlineStart: v.autoKnob, width: "24px", height: "24px", borderRadius: "12px", background: "var(--surface)", boxShadow: "0 2px 6px rgba(0,0,0,0.25)" }} />
          </button>
        </div>
        {v.marathiNamesRow}
        <Link to="/settings" className="rise d6 cta" style={{ marginTop: "auto", height: "56px", borderRadius: "28px", background: "var(--primary)", color: "var(--bg)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "15px", fontWeight: "600", textDecoration: "none" }}>{t('language.use', { name: v.chosen })}</Link>
      </div>
    </div>
  );
}
