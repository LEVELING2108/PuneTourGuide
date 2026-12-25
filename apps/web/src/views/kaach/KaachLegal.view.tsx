import { Link, useNavigate } from 'react-router';
import { Icon } from '../../components/kaach';
import type { LegalDoc } from '../../content/legal';
import { KaachScreen } from './shell';

/**
 * Kaach Terms and Privacy (design-kit/kaach reference 5-10): one glass page with a Terms / Privacy switch.
 * The documents are in English in every theme (content/legal.ts), so this page is too.
 */
export default function KaachLegalView({ doc, d, updated }: { doc: 'terms' | 'privacy'; d: LegalDoc; updated: string }) {
  const navigate = useNavigate();
  return (
    <KaachScreen name="Legal" photo="wada" tabs={false}>
      <div className="k-app__top k-legal__top">
        <button type="button" className="k-tile k-glass" aria-label="Back" onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/'))}>
          <Icon name="back" size={20} />
        </button>
        <b>{doc === 'terms' ? 'Terms' : 'Privacy'}</b>
      </div>
      <article className="k-glass k-card k-legal" lang="en" dir="ltr">
        <nav className="k-seg k-glass k-smoke" aria-label="Legal documents">
          <Link to="/terms" replace aria-current={doc === 'terms' ? 'page' : undefined}>
            Terms
          </Link>
          <Link to="/privacy" replace aria-current={doc === 'privacy' ? 'page' : undefined}>
            Privacy
          </Link>
        </nav>
        <h1 className="k-title k-title--sm">{d.title}</h1>
        <p className="k-small k-muted">Last updated {updated}</p>
        <p>{d.intro}</p>
        {d.sections.map((s) => (
          <section key={s.heading}>
            <h2>{s.heading}</h2>
            {s.body.map((p) => (
              <p key={p.slice(0, 40)}>{p}</p>
            ))}
          </section>
        ))}
      </article>
    </KaachScreen>
  );
}
