// Generated from design-reference/classic/Otp.dc.html by scripts/convert-designs.py, then wired up by hand.
import { Link } from 'react-router';
import { Fragment } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import type { ViewProps } from '../types';

const css = `
.scr-classic-Otp a{color:var(--primary)}
.scr-classic-Otp a:hover{color:var(--primary-strong)}
@keyframes cOtp-rise{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
@keyframes cOtp-up{from{opacity:0;transform:translateY(40px)}to{opacity:1;transform:none}}
@keyframes cOtp-spin{to{transform:rotate(360deg)}}
@keyframes cOtp-blink{50%{opacity:0}}
@keyframes cOtp-pop{0%{transform:scale(.9)}60%{transform:scale(1.06)}100%{transform:none}}
.scr-classic-Otp .rise{animation:cOtp-rise .7s cubic-bezier(.2,.7,.2,1) both}
.scr-classic-Otp .up{animation:cOtp-up .8s cubic-bezier(.2,.7,.2,1) .1s both}
.scr-classic-Otp .d1{animation-delay:.05s}
.scr-classic-Otp .d2{animation-delay:.12s}
.scr-classic-Otp .d3{animation-delay:.25s}
.scr-classic-Otp .d4{animation-delay:.32s}
.scr-classic-Otp .d5{animation-delay:.39s}
.scr-classic-Otp .d6{animation-delay:.46s}
.scr-classic-Otp .rings{animation:cOtp-spin 90s linear infinite;transform-origin:50% 50%}
.scr-classic-Otp .cell{transition:border-color .25s,box-shadow .25s,background-color .25s}
.scr-classic-Otp .caret{animation:cOtp-blink 1s step-end infinite}
.scr-classic-Otp .digit{animation:cOtp-pop .3s cubic-bezier(.2,.7,.2,1)}
.scr-classic-Otp .tap{transition:transform .2s cubic-bezier(.2,.7,.2,1),background-color .3s,color .3s}
.scr-classic-Otp .tap:active{transform:scale(.97)}
.scr-classic-Otp .cta{transition:transform .25s cubic-bezier(.2,.7,.2,1),box-shadow .35s,background-color .35s}
.scr-classic-Otp .cta:hover{transform:translateY(-2px);box-shadow:0 16px 30px -14px rgba(15,76,66,.7)}
.scr-classic-Otp .cta:active{transform:scale(.97)}
@media (prefers-reduced-motion:reduce){.scr-classic-Otp *,.scr-classic-Otp *::after{animation:none!important;transition:none!important}}
`;

export default function OtpView({ v }: ViewProps) {
  const { t } = useTranslation();
  return (
    <div className="scr scr-classic-Otp" style={{ width: "100%", height: "100%", boxSizing: "border-box", position: "relative", overflow: "hidden", background: "var(--primary)", fontFamily: "var(--font-body)", color: "var(--ink)" }}>
      <style href="scr-classic-Otp" precedence="screens">{css}</style>
      <div data-scroll="" style={{ position: "absolute", inset: "0", overflowY: "auto", overflowX: "hidden" }}>
        <svg className="rings" width="440" height="440" viewBox="0 0 440 440" aria-hidden="true" style={{ position: "absolute", insetInlineEnd: "-170px", top: "-150px", opacity: "0.16" }}>
          <circle cx="220" cy="220" r="80" fill="none" stroke="var(--bg)" />
          <circle cx="220" cy="220" r="130" fill="none" stroke="var(--bg)" strokeDasharray="2 6" />
          <circle cx="220" cy="220" r="180" fill="none" stroke="var(--bg)" />
          <circle cx="220" cy="220" r="215" fill="none" stroke="var(--bg)" strokeDasharray="1 9" />
        </svg>
        <div style={{ position: "absolute", top: "calc(var(--sb) + 12px)", insetInlineStart: "24px", insetInlineEnd: "24px", display: "flex", flexDirection: "column", gap: "24px", color: "var(--bg)" }}>
          <Link to="/login" className="rise d1 tap" aria-label={t('common.back')} style={{ width: "40px", height: "40px", borderRadius: "20px", border: "1px solid rgba(246,246,243,0.3)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="var(--bg)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M15 5l-7 7 7 7" />
            </svg>
          </Link>
          <div className="rise d2" style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            <h1 style={{ margin: "0", fontFamily: "var(--font-display)", fontSize: "46px", fontWeight: "400", lineHeight: "0.95" }}>
              {t('otp.title1')}
              <br />
              <span style={{ fontStyle: "italic", color: "#A9CFC6" }}>{t('otp.title2')}</span>
            </h1>
            <div style={{ fontSize: "14px", color: "#CFE3DE" }}>
              <Trans i18nKey="otp.sentTo" values={{ phone: v.phoneMasked }} components={{ b: <b style={{ color: "var(--bg)", fontWeight: "600" }} /> }} />
            </div>
          </div>
        </div>
      </div>
      <div className="up" style={{ position: "absolute", insetInlineStart: "0", insetInlineEnd: "0", top: "calc(var(--sb) + 224px)", bottom: "0", background: "var(--bg)", borderRadius: "30px 30px 0 0", padding: "30px 24px 28px", boxSizing: "border-box", display: "flex", flexDirection: "column", gap: "22px" }}>
        <label className="rise d3" style={{ position: "relative", display: "block" }}>
          <span style={{ display: "block", fontSize: "11px", fontWeight: "600", letterSpacing: "0.14em", color: "var(--muted)", marginBottom: "10px" }}>{t('otp.enterCode')}</span>
          <span dir="ltr" style={{ position: "relative", display: "grid", gridTemplateColumns: "repeat(6, minmax(0, 1fr))", gap: "8px" }}>
            {((v.cells ?? []) as any[]).map((c: any, cIndex: number) => (
              <Fragment key={c?.key ?? cIndex}>
                <span className="cell" style={{ height: "60px", borderRadius: "16px", border: `1.5px solid ${c.bd}`, background: "var(--surface)", boxShadow: c.shadow, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "var(--font-display)", fontSize: "30px", color: "var(--ink)" }}>
                  {c.filled && (
                    <>
                      <span className="digit">{c.d}</span>
                    </>
                  )}
                  {c.caret && (
                    <>
                      <span className="caret" style={{ width: "1.5px", height: "26px", background: "var(--primary)" }} />
                    </>
                  )}
                </span>
              </Fragment>
            ))}
            <input aria-label={t('otp.codeAria')} type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} autoFocus value={v.code} onChange={v.onCode} style={{ position: "absolute", inset: "0", width: "100%", height: "100%", opacity: "0", border: "none", fontSize: "16px", color: "transparent", background: "transparent", caretColor: "transparent", cursor: "text" }} />
          </span>
        </label>
        <div className="rise d4" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "13.5px" }}>
          <span style={{ color: "var(--muted)" }}>{t('otp.didntGet')}</span>
          {v.waiting && (
            <>
              <span style={{ color: "var(--muted)" }}>
                <Trans i18nKey="otp.resendIn" values={{ secs: v.secs }} components={{ b: <b style={{ color: "var(--ink)", fontWeight: "600", fontVariantNumeric: "tabular-nums" }} /> }} />
              </span>
            </>
          )}
          {v.canResend && (
            <>
              <span style={{ display: "flex", gap: "16px" }}>
                <button className="tap" onClick={v.resendSms} style={{ border: "none", background: "transparent", padding: "0", fontFamily: "var(--font-body)", fontSize: "13.5px", fontWeight: "600", color: "var(--primary)", cursor: "pointer" }}>{t('otp.resendSms')}</button>
                <button className="tap" onClick={v.callMe} style={{ border: "none", background: "transparent", padding: "0", fontFamily: "var(--font-body)", fontSize: "13.5px", fontWeight: "600", color: "var(--primary)", cursor: "pointer" }}>{t('otp.callMe')}</button>
              </span>
            </>
          )}
        </div>
        {v.error && <div role="alert" style={{ fontSize: "13px", color: "#A3281A", lineHeight: "1.4" }}>{v.error}</div>}
{v.devCode && <div style={{ fontSize: "12.5px", color: "var(--muted)" }}>{t('otp.devCode', { code: v.devCode })}</div>}
        <Link to="/almost-there" onClick={v.verify} className="rise d5 cta" aria-disabled={v.ctaDisabled} style={{ height: "56px", borderRadius: "28px", background: v.ctaBg, color: "var(--bg)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "15px", fontWeight: "600", textDecoration: "none" }}>{t('otp.verify')}</Link>
        <div className="rise d6" style={{ marginTop: "auto", display: "flex", flexDirection: "column", alignItems: "center", gap: "10px", fontSize: "13px", color: "var(--muted)", textAlign: "center" }}>
          <div>
            {t('otp.wrongNumber')}{" "}
            <Link to="/login" style={{ fontWeight: "600", textDecoration: "none" }}>{t('otp.changeIt')}</Link>
          </div>
          <div style={{ fontSize: "12px" }}>{t('otp.autoFill')}</div>
        </div>
      </div>
    </div>
  );
}
