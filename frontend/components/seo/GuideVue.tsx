import Link from 'next/link';
import BlocsDonnees from '@/components/seo/BlocsDonnees';
import type { Faq, Guide } from '@/lib/seo/guides';
import type { DonneesSeo } from '@/lib/seo/donnees';

/**
 * Corps d'un guide du pilier « formation bourse BRVM ». `compile` : rendu dans
 * la page PDF qui rassemble tous les guides (titres un cran plus bas, sans FAQ
 * répétée en données structurées). Charte : un seul accent, chiffres en
 * `.tabular`, aucun chiffre écrit à la main (blocs calculés).
 */
export function GuideCorps({ guide, d, compile = false }: { guide: Guide; d: DonneesSeo; compile?: boolean }) {
  const H2 = compile ? 'h3' : 'h2';
  return (
    <div className="space-y-8">
      {guide.sections.map((s) => (
        <section key={s.titre} className="space-y-3">
          <H2 className="font-display text-xl text-ivory">{s.titre}</H2>
          {s.paragraphes.map((p) => (
            <p key={p.slice(0, 40)} className="max-w-[68ch] text-[15px] leading-relaxed text-muted">{p}</p>
          ))}
          {s.points && (
            <ol className="max-w-[68ch] list-decimal space-y-1.5 pl-5 text-[15px] leading-relaxed text-muted marker:text-faint">
              {s.points.map((pt) => <li key={pt}>{pt}</li>)}
            </ol>
          )}
          {s.bloc && <BlocsDonnees bloc={s.bloc} d={d} />}
          {s.liens && s.liens.length > 0 && (
            <ul className="flex flex-wrap gap-2 print:hidden">
              {s.liens.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="inline-flex rounded-full border border-border px-3.5 py-1.5 text-sm text-ivory hover:border-accent/60">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
      {guide.faq.length > 0 && <FaqListe faq={guide.faq} titre={compile ? null : 'Questions fréquentes'} />}
    </div>
  );
}

export function FaqListe({ faq, titre = 'Questions fréquentes' }: { faq: readonly Faq[]; titre?: string | null }) {
  return (
    <section className="space-y-3">
      {titre && <h2 className="font-display text-xl text-ivory">{titre}</h2>}
      <dl className="space-y-3">
        {faq.map((f) => (
          <div key={f.q} className="rounded-[28px] border border-border bg-surface p-5">
            <dt className="text-sm font-medium text-ivory">{f.q}</dt>
            <dd className="mt-1.5 text-sm leading-relaxed text-muted">{f.a}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/** Données structurées FAQPage, à n'émettre qu'une fois par page. */
export function faqLd(faq: readonly Faq[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
  };
}
