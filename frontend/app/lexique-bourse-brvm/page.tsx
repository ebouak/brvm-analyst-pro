import type { Metadata } from 'next';
import Link from 'next/link';
import PublicShell from '@/components/public/PublicShell';
import { construireLexique, lettre } from '@/lib/seo/lexique';
import { PILIER } from '@/lib/seo/guides';
import { jsonLdScript } from '@/lib/jsonLd';

/**
 * Lexique de la bourse BRVM : glossaires des cours publiés (voir lib/seo/lexique.ts).
 * Statique, sans lecture de base.
 */
export const dynamic = 'force-static';

const SITE = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.westbourse.com';
const TITRE = 'Lexique de la bourse BRVM : termes expliqués simplement';
const DESCRIPTION =
  'Dividende, PER, SGI, IPO, compte-titres : les termes de la bourse régionale (BRVM) définis simplement, avec le cours où chacun est expliqué.';

export const metadata: Metadata = {
  title: { absolute: `${TITRE} | WESTBOURSE` },
  description: DESCRIPTION,
  alternates: { canonical: '/lexique-bourse-brvm' },
  openGraph: { title: TITRE, description: DESCRIPTION, url: `${SITE}/lexique-bourse-brvm`, type: 'website' },
};

export default function Page() {
  const entrees = construireLexique();
  const groupes = new Map<string, typeof entrees>();
  for (const e of entrees) {
    const l = lettre(e.terme);
    groupes.set(l, [...(groupes.get(l) ?? []), e]);
  }
  const lettres = [...groupes.keys()];

  const ld = {
    '@context': 'https://schema.org',
    '@type': 'DefinedTermSet',
    name: 'Lexique de la bourse BRVM',
    url: `${SITE}/lexique-bourse-brvm`,
    hasDefinedTerm: entrees.map((e) => ({
      '@type': 'DefinedTerm',
      name: e.terme,
      description: e.definition,
      url: `${SITE}/lexique-bourse-brvm#${e.ancre}`,
    })),
  };

  return (
    <PublicShell filLibelle="Lexique de la bourse">
      <article className="mx-auto max-w-3xl space-y-10">
        <header className="space-y-4">
          <h1 className="font-display text-3xl leading-tight text-ivory md:text-4xl">Lexique de la bourse BRVM</h1>
          <p className="max-w-[62ch] text-[17px] leading-relaxed text-muted">
            Les termes rencontrés dans les cours WESTBOURSE, définis simplement. Chaque définition renvoie au cours qui
            l’explique en détail.
          </p>
          <nav aria-label="Lettres" className="flex flex-wrap gap-1.5">
            {lettres.map((l) => (
              <a
                key={l}
                href={`#lettre-${l}`}
                className="tabular inline-flex h-8 min-w-8 items-center justify-center rounded-full border border-border px-2 text-sm text-ivory hover:border-accent/60"
              >
                {l}
              </a>
            ))}
          </nav>
        </header>

        {lettres.map((l) => (
          <section key={l} id={`lettre-${l}`} className="scroll-mt-24 space-y-3">
            <h2 className="font-display text-2xl text-ivory">{l}</h2>
            <dl className="divide-y divide-border/60 rounded-[28px] border border-border bg-surface">
              {groupes.get(l)!.map((e) => (
                <div key={e.ancre} id={e.ancre} className="scroll-mt-24 p-5">
                  <dt className="font-medium text-ivory">{e.terme}</dt>
                  <dd className="mt-1.5 text-sm leading-relaxed text-muted">
                    {e.definition}{' '}
                    <Link href={`/formations/academy/${e.cours.slug}`} className="whitespace-nowrap text-accent-ink underline-offset-2 hover:underline">
                      Voir le cours
                    </Link>
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ))}

        <p className="text-sm text-muted">
          Pour apprendre dans l’ordre, suivez la{' '}
          <Link href={PILIER.chemin} className="text-accent-ink underline-offset-2 hover:underline">
            formation bourse BRVM
          </Link>
          .
        </p>
      </article>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(ld) }} />
    </PublicShell>
  );
}
