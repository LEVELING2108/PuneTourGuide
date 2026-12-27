import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Icon } from '../../components/kaach';
import type { ViewProps } from '../types';
import { sentence } from './text';

/**
 * Kaach SOS (design-kit/kaach references 4-1 and 4-2): flat red, no photo, no blur, and nothing moves except the number.
 *
 * "I'm safe" and "Call 112 now" sit in a fixed footer, in the same place while counting and while calling. If they
 * moved when the countdown ends, a tap aimed at "Call 112 now" could land on "I'm safe" and cancel the SOS.
 * "Text my contacts" appears later, so it is added above them.
 */
export default function KaachSOSView({ v }: ViewProps) {
  const { t } = useTranslation();
  // Plain "SOS" says nothing the red screen doesn't; "Shake detected", "Live location on" and "SOS active" do
  const kicker = v.kicker === t('sos.kicker.sos') ? '' : sentence(v.kicker).replace(/^Sos\b/, 'SOS');
  const line1 = (
    <span className="k-help__text">
      {v.line1Pre}
      <b>{v.line1Bold}</b>
      {v.line1Post}
    </span>
  );

  return (
    <div className="scr scr-kaach-SOS">
      <div data-scroll="" className="k-help__body">
        <div aria-live="assertive" className={`k-help__head${v.calling ? ' k-help__head--calling' : ''}`}>
          {kicker && (
            <span className="k-help__kicker">
              <Icon name="shield" size={15} />
              {kicker}
            </span>
          )}
          <h1 className="k-help__title">{v.headline}</h1>
        </div>
        {v.counting && <div className="k-help__count">{v.count}</div>}

        <div className="k-help__rows">
          {v.line1Href ? (
            <a className="k-help__row" href={v.line1Href}>
              <Icon name="user" />
              {line1}
            </a>
          ) : (
            <div className="k-help__row">
              <Icon name="user" />
              {line1}
            </div>
          )}
          {v.calling && v.medicalText && (
            <div className="k-help__row">
              <Icon name="heart" />
              <span className="k-help__text">{v.medicalText}</span>
            </div>
          )}
          <div className="k-help__row">
            <Icon name="hosp" />
            <span className="k-help__text">
              {v.hospitalPre}
              <b>{v.hospitalBold}</b>
            </span>
          </div>
          <div className="k-help__dials">
            <a className="k-help__dial" href="tel:108">
              <b>108</b>
              <span>{v.ambulanceLabel}</span>
            </a>
            <a className="k-help__dial" href="tel:100">
              <b>100</b>
              <span>{v.policeLabel}</span>
            </a>
            <a className="k-help__dial" href="tel:1091">
              <b>1091</b>
              <span>{v.womenLabel}</span>
            </a>
          </div>
        </div>
      </div>

      <div className="k-help__foot">
        {v.textHref && (
          <a className="k-btn k-help__btn k-help__btn--text" href={v.textHref} onClick={v.openText}>
            <Icon name="msg" size={18} />
            {v.textLabel}
          </a>
        )}
        <Link to="/" onClick={v.cancel} className="k-btn k-help__btn k-help__btn--safe">
          {v.cancelLabel}
        </Link>
        <a className="k-btn k-help__btn" href="tel:112" onClick={v.callNow}>
          <Icon name="phone" size={18} />
          {v.callNowLabel}
        </a>
      </div>
    </div>
  );
}
