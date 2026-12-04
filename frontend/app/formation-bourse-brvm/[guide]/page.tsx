import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import PublicShell from '@/components/public/PublicShell';
import SignupCta from '@/components/public/SignupCta';
import NewsletterForm from '@/components/NewsletterForm';
import BoutonImprimer from '@/components/revue/BoutonImprimer';
import { GuideCorps, faqLd } from '@/components/seo/GuideVue';
import { GUIDES, PILIER, cheminGuide, guide as trouverGuide, type Guide } from '@/lib/seo/guides';
import { donneesSeo } from '@/lib/seo/donnees';
import { jsonLdScript } from '@/lib/jsonLd';

/**
 * Guides d'appui du pilier « formation bourse BRVM ». Les blocs chiffrés lisent
 * la base à la clé publique : ISR d'une heure. Liste de paramètres VIDE, comme
 * /analyses/[slug] : rien n'interroge la base au build, chaque guide est rendu à
 * sa première visite. Un slug inconnu répond 404 (aucun loading.tsx au-dessus).
 *
 * `cours-brvm-pdf` rassemble tous les guides sur une page imprimable. Il reste
 * public (c'est ce qui le fait référencer) ; l'inscription à la lettre est
 * proposée, jamais exigée.
 */
export const revalidate = 3600;

export async function generateStaticParams() {
  return [];
}

const SITE = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.westbourse.com';
const PDF = 'cours-brvm-pdf';

export async function generateMetadata(props: { params: Promise<{ guide: string }> }): Promise<Metadata> {
  const { guide: slug } = await props.params;
  const g = trouverGuide(slug);
  if (!g) return { title: 'Guide introuvable' };
  const url = cheminGuide(g.slug);
  return {
    title: { absolute: `${g.title} | WESTBOURSE` },
    description: g.description,
    alternates: { canonical: url },
    openGraph: { title: g.title, description: g.description, url: `${SITE}${url}`, type: 'article' },
  };
}

export default async function Page(props: { params: Promise<{ guide: string }> }) {
  const { guide: slug } = await props.params;
  const g = trouverGuide(slug);
  if (!g) notFound();

  const d = await donneesSeo();
  const compile = g.slug === PDF;
  const contenus: Guide[] = compile ? GUIDES.filter((x) => x.slug !== PDF) : [g];
  const faq = contenus.flatMap((x) => x.faq);

  const ld = [
    {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: g.h1,
      description: g.description,
      inLanguage: 'fr',
      url: `${SITE}${cheminGuide(g.slug)}`,
      author: { '@type': 'Organization', name: 'WESTBOURSE', url: SITE },
      publisher: { '@id': `${SITE}/#organization` },
      isPartOf: { '@type': 'WebPage', url: `${SITE}${PILIER.chemin}` },
    },
    ...(faq.length > 0 ? [faqLd(faq)] : []),
  ];

  const autres = GUIDES.filter((x) => x.slug !== g.slug && x.slug !== PDF);

  return (
    <PublicShell filLibelle={g.h1}>
      <article className="mx-auto max-w-3xl space-y-10">
        <header className="space-y-4">
          <h1 className="font-display text-3xl leading-tight text-ivory md:text-4xl">{g.h1}</h1>
          <p className="max-w-[62ch] text-[17px] leading-relaxed text-muted">{g.chapo}</p>
          {compile && <BoutonImprimer />}
        </header>

        {compile ? (
          contenus.map((x) => (
            <section key={x.slug} className="space-y-6 border-t border-border/60 pt-8 print:break-before-page">
              <h2 className="font-display text-2xl text-ivory">{x.h1}</h2>
              <p className="max-w-[62ch] text-[15px] leading-relaxed text-muted">{x.chapo}</p>
              <GuideCorps guide={x} d={d} compile />
            </section>
          ))
        ) : (
          <GuideCorps guide={g} d={d} />
        )}

        {compile && (
          <section className="space-y-3 rounded-[28px] border border-border bg-surface p-6 print:hidden">
            <h2 className="font-display text-xl text-ivory">Recevoir les mises à jour du guide</h2>
            <p className="text-sm leading-relaxed text-muted">
              Le guide évolue avec les données du marché. Laissez votre adresse pour recevoir la lettre WESTBOURSE ; un
              lien de confirmation vous sera envoyé, et chaque envoi permet de vous désinscrire.
            </p>
            <NewsletterForm source="guide-pdf" compact />
          </section>
        )}

        <nav aria-label="Autres guides" className="space-y-3 print:hidden">
          <h2 className="font-display text-xl text-ivory">Continuer la formation</h2>
          <ul className="flex flex-wrap gap-2">
            <li>
              <Link href={PILIER.chemin} className="inline-flex rounded-full border border-accent/50 px-3.5 py-1.5 text-sm text-ivory hover:border-accent">
                Toute la formation bourse BRVM
              </Link>
            </li>
            {autres.map((x) => (
              <li key={x.slug}>
                <Link href={cheminGuide(x.slug)} className="inline-flex rounded-full border border-border px-3.5 py-1.5 text-sm text-ivory hover:border-accent/60">
                  {x.h1}
                </Link>
              </li>
            ))}
            {!compile && (
              <li>
                <Link href={cheminGuide(PDF)} className="inline-flex rounded-full border border-border px-3.5 py-1.5 text-sm text-ivory hover:border-accent/60">
                  Tous les guides en PDF
                </Link>
              </li>
            )}
          </ul>
        </nav>

        <div className="print:hidden">
          <SignupCta
            titre="Passez à la pratique"
            sousTitre="Le compte gratuit enregistre votre progression dans les cours et ouvre les fiches complètes des sociétés cotées."
          />
        </div>

        <p className="border-t border-border/60 pt-4 text-[11px] text-faint">
          Contenu pédagogique : ne constitue pas un conseil en investissement. WESTBOURSE n’est pas une SGI et n’exécute
          aucun ordre. Les performances passées ne préjugent pas des performances futures.
        </p>
      </article>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(ld) }} />
    </PublicShell>
  );
}
