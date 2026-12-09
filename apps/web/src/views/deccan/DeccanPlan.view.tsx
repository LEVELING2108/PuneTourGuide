// Generated from design-reference/deccan/DeccanPlan.dc.html by scripts/convert-designs.py, then wired up by hand.
import { Link } from 'react-router';
import { Fragment } from 'react';
import { DayPacksLine } from '../../components/DayPacksLine';
import { useTranslation } from 'react-i18next';
import type { ViewProps } from '../types';

const css = `
.scr-deccan-DeccanPlan a{color:var(--primary)}
.scr-deccan-DeccanPlan a:hover{color:var(--primary-strong)}
@keyframes dDeccanPlan-rise{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
@keyframes dDeccanPlan-stamp{0%{opacity:0;transform:rotate(-14deg) scale(1.8)}60%{opacity:.9;transform:rotate(-14deg) scale(.92)}100%{opacity:.9;transform:rotate(-14deg) scale(1)}}
.scr-deccan-DeccanPlan .rise{animation:dDeccanPlan-rise .7s cubic-bezier(.2,.7,.2,1) both}
.scr-deccan-DeccanPlan .d1{animation-delay:.05s}
.scr-deccan-DeccanPlan .d2{animation-delay:.12s}
.scr-deccan-DeccanPlan .d3{animation-delay:.19s}
.scr-deccan-DeccanPlan .d4{animation-delay:.26s}
.scr-deccan-DeccanPlan .d5{animation-delay:.33s}
.scr-deccan-DeccanPlan .d6{animation-delay:.4s}
.scr-deccan-DeccanPlan .stamp{animation:dDeccanPlan-stamp .5s cubic-bezier(.2,.7,.2,1) both}
.scr-deccan-DeccanPlan .tap{transition:transform .2s cubic-bezier(.2,.7,.2,1),background-color .3s,color .3s}
.scr-deccan-DeccanPlan .tap:active{transform:scale(.97)}
.scr-deccan-DeccanPlan .ticket{transition:transform .35s cubic-bezier(.2,.7,.2,1),box-shadow .35s}
.scr-deccan-DeccanPlan .ticket:hover{transform:translateY(-2px);box-shadow:0 16px 28px -18px rgba(35,28,23,.5)}
.scr-deccan-DeccanPlan .seg{transition:transform .45s cubic-bezier(.3,.8,.2,1)}
.scr-deccan-DeccanPlan .segtxt{transition:color .35s}
.scr-deccan-DeccanPlan .knob{transition:left .35s cubic-bezier(.3,.8,.2,1)}
.scr-deccan-DeccanPlan .track{transition:background-color .35s}
.scr-deccan-DeccanPlan .navi:hover{color:var(--bg)}
@keyframes dDeccanPlan-toast{0%{opacity:0;transform:translateY(16px)}12%{opacity:1;transform:none}85%{opacity:1;transform:none}100%{opacity:0;transform:translateY(8px)}}
.scr-deccan-DeccanPlan .toast{animation:dDeccanPlan-toast 3s ease both}
@media (prefers-reduced-motion:reduce){.scr-deccan-DeccanPlan *,.scr-deccan-DeccanPlan *::after{animation:none!important;transition:none!important}}
`;

export default function DeccanPlanView({ v }: ViewProps) {
  const { t } = useTranslation();
  return (
    <div className="scr scr-deccan-DeccanPlan" style={{ width: "100%", height: "100%", boxSizing: "border-box", position: "relative", overflow: "hidden", background: "var(--bg)", fontFamily: "var(--font-body)", color: "var(--ink)" }}>
      <style href="scr-deccan-DeccanPlan" precedence="screens">{css}</style>
      <div data-scroll="" style={{ position: "absolute", inset: "0", overflowY: "auto", overflowX: "hidden", paddingBottom: "calc(var(--sab) + 112px)" }}>
        <div style={{ padding: "calc(var(--sb) + 12px) 22px 0", display: "flex", flexDirection: "column", gap: "16px" }}>
          <div className="rise d1" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
            <div>
              <div style={{ fontFamily: "var(--font-accent)", fontSize: "20px", color: "#A4462B", lineHeight: "1.2" }}>{t('deccan.journeyToday')}</div>
              <h1 style={{ margin: "0", fontFamily: "var(--font-display)", fontSize: "38px", fontWeight: "400", lineHeight: "1" }}>
                {v.dayName}{" "}
                <span style={{ fontStyle: "italic", color: "var(--primary)" }}>{t('plan.journey')}</span>
              </h1>
            </div>
            <div style={{ textAlign: "end" }}>
              <div style={{ fontFamily: "var(--font-display)", fontSize: "22px", color: "#86611F" }}>{v.xp}</div>
              <div style={{ fontSize: "11px", letterSpacing: "0.14em", color: "var(--muted)" }}>{t('plan.xpToday')}</div>
            </div>
          </div>
          <div className="rise d2" style={{ position: "relative", height: "44px", borderRadius: "22px", background: "#E7DAC4", padding: "4px", boxSizing: "border-box", display: "flex" }}>
            <div className="seg" style={{ position: "absolute", top: "4px", insetInlineStart: "4px", width: "calc(50% - 4px)", height: "36px", borderRadius: "18px", background: "var(--ink)", transform: `translateX(${v.segX})` }} />
            <button className="segtxt" onClick={v.pickDay1} aria-pressed={v.day1Pressed} style={{ position: "relative", flex: "1", border: "none", background: "transparent", fontFamily: "var(--font-body)", fontSize: "14.5px", fontWeight: "600", color: v.c1, cursor: "pointer" }}>{v.day1Label}</button>
            <button className="segtxt" onClick={v.pickDay2} aria-pressed={v.day2Pressed} style={{ position: "relative", flex: "1", border: "none", background: "transparent", fontFamily: "var(--font-body)", fontSize: "14.5px", fontWeight: "600", color: v.c2, cursor: "pointer" }}>{v.day2Label}</button>
          </div>
          <div className="rise d2" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", minHeight: "36px" }}>
            <div style={{ fontSize: "12px", letterSpacing: "0.14em", color: "var(--muted)" }}>{v.countText}</div>
            <button className="tap" onClick={v.optimise} aria-busy={v.optBusy} style={{ height: "36px", padding: "0 14px", borderRadius: "18px", border: "1px solid var(--line)", background: "var(--surface)", fontFamily: "var(--font-body)", fontSize: "13.5px", fontWeight: "600", color: "var(--ink)", display: "flex", alignItems: "center", gap: "8px", cursor: "pointer" }}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="var(--primary)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 17l6-6 4 4 6-8" />
                <path d="M15 7h5v5" />
              </svg>
              {v.optLabel}
            </button>
          </div>
          <div className="rise d3" style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            {((v.stops ?? []) as any[]).map((s: any, sIndex: number) => (
              <Fragment key={s?.key ?? sIndex}>
                <div className="ticket" style={{ position: "relative", height: "96px", display: "flex", borderRadius: "16px", overflow: "hidden", background: "var(--surface)", border: "1px solid var(--line)" }}>
                  <div style={{ width: "84px", background: s.tone, color: "var(--surface)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "2px" }}>
                    <div style={{ fontSize: "10px", letterSpacing: "0.16em", opacity: "0.85" }}>{`${t('plan.stop')} `}{s.no}</div>
                    <div style={{ fontFamily: "var(--font-display)", fontSize: "24px", lineHeight: "1" }}>{s.time}</div>
                    <div style={{ fontSize: "11px", opacity: "0.85" }}>{s.ampm}</div>
                  </div>
                  <div style={{ width: "0", borderInlineStart: "2px dashed #D8C6A6" }} />
                  <div style={{ flex: "1", minWidth: "0", padding: "12px 14px", display: "flex", flexDirection: "column", justifyContent: "center", gap: "2px" }}>
                    <div style={{ fontFamily: "var(--font-display)", fontSize: "19px", lineHeight: "1.1" }}>{s.name}</div>
                    <div style={{ fontSize: "13px", color: s.helpColor }}>{s.help}</div>
                    <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                      <div style={{ fontSize: "12.5px", fontWeight: "600", color: "#86611F" }}>+{s.xp}{" XP"}</div>
                      {s.moveLabel && (
                        <button className="tap" onClick={s.move} aria-label={s.moveAria} style={{ position: "relative", zIndex: "1", padding: "0", minHeight: "24px", border: "none", background: "transparent", fontFamily: "var(--font-body)", fontSize: "12.5px", fontWeight: "600", color: "var(--primary)", textDecoration: "underline", textUnderlineOffset: "3px", cursor: "pointer" }}>{s.moveLabel}</button>
                      )}
                    </div>
                  </div>
                  <button className="tap" onClick={s.toggle} aria-label={s.tickLabel} aria-pressed={s.pressed} style={{ alignSelf: "center", marginInlineEnd: "12px", width: "40px", height: "40px", borderRadius: "20px", border: `1.5px solid ${s.ring}`, background: s.fill, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: "0" }}>
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke={s.tick} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M5 12l5 5 9-10" />
                    </svg>
                  </button>
                  <span style={{ position: "absolute", insetInlineStart: "76px", top: "-9px", width: "18px", height: "18px", borderRadius: "9px", background: "var(--bg)", border: "1px solid var(--line)", boxSizing: "border-box" }} />
                  <span style={{ position: "absolute", insetInlineStart: "76px", bottom: "-9px", width: "18px", height: "18px", borderRadius: "9px", background: "var(--bg)", border: "1px solid var(--line)", boxSizing: "border-box" }} />
                  {s.done && (
                    <>
                      <div className="stamp" aria-hidden="true" style={{ position: "absolute", insetInlineEnd: "60px", top: "18px", width: "64px", height: "64px", borderRadius: "32px", border: "2px solid var(--primary)", color: "var(--primary)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", fontSize: "9.5px", fontWeight: "700", letterSpacing: "0.12em", lineHeight: "1.2", pointerEvents: "none" }}>
                        <span>{t('deccan.stampPune')}</span>
                        <span style={{ fontFamily: "var(--font-accent)", fontSize: "13px", letterSpacing: "0" }}>{t('deccan.stampSeen')}</span>
                        <span>{t('deccan.stampVisited')}</span>
                      </div>
                    </>
                  )}
                </div>
              </Fragment>
            ))}
          </div>
          {v.empty && (
            <>
              <div className="rise d3" style={{ position: "relative", background: "var(--surface)", border: "1.5px dashed #D8C6A6", borderRadius: "16px", padding: "18px", display: "flex", flexDirection: "column", gap: "4px" }}>
                <div style={{ fontFamily: "var(--font-display)", fontSize: "21px", lineHeight: "1.1" }}>{v.emptyTitle}</div>
                <div style={{ fontSize: "13px", color: "var(--muted)" }}>{v.emptyText}</div>
                <Link to="/explore" style={{ marginTop: "6px", fontSize: "13.5px", fontWeight: "600", textDecoration: "none" }}>{t('plan.openExplore')}</Link>
              </div>
            </>
          )}
          {v.showStart && (
            <>
              {v.dayPacks && <DayPacksLine packs={v.dayPacks} radius="6px" onSave={v.saveDayPacks} />}
              <button className="rise d4 tap" onClick={v.startDay} aria-busy={v.startBusy} style={{ height: "60px", borderRadius: "18px", border: "none", background: "var(--primary)", color: "var(--surface)", fontFamily: "var(--font-body)", display: "flex", alignItems: "center", gap: "12px", paddingBlock: "0", paddingInline: "22px 20px", cursor: "pointer", boxShadow: "0 16px 30px -18px var(--primary)", borderBottom: "3px solid var(--gold)" }}>
                <span style={{ flex: "1", display: "flex", flexDirection: "column", alignItems: "flex-start", gap: "2px" }}>
                  <span style={{ fontSize: "16px", fontWeight: "600" }}>{v.startLabel}</span>
                  <span style={{ fontSize: "12.5px", opacity: "0.8" }}>{v.startMeta}</span>
                </span>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </button>
            </>
          )}
          <div className="rise d4" style={{ background: "var(--ink)", color: "var(--bg)", borderRadius: "18px", padding: "14px 16px", display: "flex", alignItems: "center", gap: "14px", borderTop: "3px solid var(--gold)" }}>
            <div style={{ flex: "1" }}>
              <div style={{ fontSize: "15px", fontWeight: "600" }}>{t('plan.shareLive')}</div>
              <div style={{ fontSize: "13px", color: "#B5A795" }}>{v.shareText}</div>
            </div>
            <button onClick={v.toggleShare} aria-label={t('plan.shareLive')} aria-pressed={v.sharePressed} style={{ position: "relative", width: "52px", height: "32px", border: "none", padding: "0", background: "transparent", cursor: "pointer", flexShrink: "0" }}>
              <span className="track" style={{ position: "absolute", inset: "0", borderRadius: "16px", background: v.trackBg }} />
              <span className="knob" style={{ position: "absolute", top: "4px", insetInlineStart: v.knob, width: "24px", height: "24px", borderRadius: "12px", background: "var(--surface)", boxShadow: "0 2px 6px rgba(0,0,0,0.3)" }} />
            </button>
          </div>
        </div>
      </div>
      {v.showToast && (
        <>
          <div className="toast" role="status" style={{ position: "absolute", insetInlineStart: "22px", insetInlineEnd: "22px", bottom: "calc(var(--sab) + 100px)", padding: "13px 16px", borderRadius: "16px", background: "var(--ink)", color: "var(--bg)", fontSize: "13.5px", display: "flex", alignItems: "center", gap: "10px", boxShadow: "0 16px 30px -14px rgba(35,28,23,0.6)", borderTop: "2px solid var(--gold)", zIndex: "3" }}>
            <span style={{ width: "8px", height: "8px", borderRadius: "4px", background: "var(--gold)", flexShrink: "0" }} />
            {v.toastText}
          </div>
        </>
      )}
      <nav className="rise d6" aria-label={t('nav.main')} style={{ position: "absolute", insetInlineStart: "16px", insetInlineEnd: "16px", bottom: "calc(var(--sab) + 20px)", height: "64px", borderRadius: "32px", background: "var(--ink)", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 8px", boxSizing: "border-box", boxShadow: "0 20px 40px -18px rgba(35,28,23,0.6)", borderTop: "2px solid var(--gold)" }}>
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
        <Link to="/map" className="tap navi" aria-label={t('nav.map')} style={{ width: "48px", height: "48px", borderRadius: "24px", color: "#B5A795", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14" />
          </svg>
        </Link>
        <Link to="/plan" className="tap" style={{ height: "48px", padding: "0 18px", borderRadius: "24px", background: "var(--bg)", color: "var(--ink)", display: "flex", alignItems: "center", gap: "8px", fontSize: "14px", fontWeight: "600", textDecoration: "none" }}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="5" width="18" height="16" rx="2" />
            <path d="M3 10h18M8 3v4M16 3v4" />
          </svg>
          {t('nav.plan')}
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
