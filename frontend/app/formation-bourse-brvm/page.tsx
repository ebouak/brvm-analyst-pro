import type { Metadata } from 'next';
import Link from 'next/link';
import PublicShell from '@/components/public/PublicShell';
import SignupCta from '@/components/public/SignupCta';
import { FaqListe, faqLd } from '@/components/seo/GuideVue';
import { FAQ_PILIER, PARCOURS, PILIER } from '@/lib/seo/guides';
import { PAGES_PAYS } from '@/lib/seo/paysBrvm';
import { jsonLdScript } from '@/lib/jsonLd';

/**
 * Page pilier du plan SEO « formation bourse BRVM » (2026-12-04). Elle oriente
 * vers les pages existantes (cours gratuit, /debutant, annuaire des SGI, cours
 * IPO) et vers ses guides, sans les recopier. Texte fixe : aucun chiffre.
 */
export const revalidate = 86400;

const SITE = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.westbourse.com';

export const metadata: Metadata = {
  title: { absolute: `${PILIER.title} | WESTBOURSE` },
  description: PILIER.description,
  alternates: { canonical: PILIER.chemin },
  openGraph: { title: PILIER.title, description: PILIER.description, url: `${SITE}${PILIER.chemin}`, type: 'website' },
};

export default function Page() {
  const ld = [
    {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: 'Parcours de formation à la bourse BRVM',
      itemListElement: PARCOURS.map((p, i) => ({ '@type': 'ListItem', position: i + 1, name: p.label, url: `${SITE}${p.href}` })),
    },
    faqLd(FAQ_PILIER),
  ];

  return (
    <PublicShell filLibelle="Formation bourse BRVM">
      <article className="mx-auto max-w-3xl space-y-12">
        <header className="space-y-4">
          <h1 className="font-display text-3xl leading-tight text-ivory md:text-4xl">{PILIER.h1}</h1>
          <p className="max-w-[62ch] text-[17px] leading-relaxed text-muted">
            Un parcours gratuit, dans l’ordre où les questions se posent : préparer son budget, ouvrir un compte-titres,
            choisir une SGI, comprendre les dividendes, lire une action, puis les obligations. Chaque étape renvoie aux
            données réelles de la BRVM.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/formations/academy/fondations-de-l-investisseur"
              className="inline-flex rounded-full bg-accent px-5 py-2.5 text-sm font-medium text-bg hover:bg-accent/90"
            >
              Commencer le cours gratuit
            </Link>
            <Link
              href="/formation-bourse-brvm/cours-brvm-pdf"
              className="inline-flex rounded-full border border-border px-5 py-2.5 text-sm text-ivory hover:border-accent/60"
            >
              Le guide en PDF
            </Link>
          </div>
        </header>

        <section className="space-y-4">
          <h2 className="font-display text-2xl text-ivory">Le parcours, étape par étape</h2>
          <ol className="space-y-3">
            {PARCOURS.map((p, i) => (
              <li key={p.href}>
                <Link
                  href={p.href}
                  className="group flex gap-4 rounded-[28px] border border-border bg-surface p-5 transition-colors hover:border-accent/50"
                >
                  <span className="tabular pt-0.5 text-sm text-faint">{String(i + 1).padStart(2, '0')}</span>
                  <span>
                    <span className="block font-medium text-ivory group-hover:text-accent-ink">{p.label}</span>
                    <span className="mt-1 block text-sm leading-relaxed text-muted">{p.resume}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        </section>

        <section className="space-y-4">
          <h2 className="font-display text-2xl text-ivory">Aller plus loin : l’Academy certifiante</h2>
          <p className="max-w-[62ch] text-[15px] leading-relaxed text-muted">
            Après le parcours gratuit, l’Academy WESTBOURSE propose quatre niveaux, de Débutant à Expert,
            avec des quiz, des simulateurs et un examen par niveau qui délivre un certificat vérifiable en ligne.
          </p>
          <Link href="/formations/academy" className="inline-flex rounded-full border border-border px-4 py-2 text-sm text-ivory hover:border-accent/60">
            Découvrir l’Academy
          </Link>
        </section>

        <section className="space-y-4">
          <h2 className="font-display text-2xl text-ivory">Investir depuis votre pays</h2>
          <p className="max-w-[62ch] text-[15px] leading-relaxed text-muted">
            La BRVM est commune aux huit pays de l’UEMOA. Ce qui change d’un pays à l’autre : les SGI installées près de
            chez vous, les sociétés locales cotées et l’impôt sur les dividendes.
          </p>
          <ul className="flex flex-wrap gap-2">
            {PAGES_PAYS.map((p) => (
              <li key={p.slug}>
                <Link
                  href={`/investir-bourse/${p.slug}`}
                  hrefLang={p.langue}
                  className="inline-flex rounded-full border border-border px-3.5 py-1.5 text-sm text-ivory hover:border-accent/60"
                >
                  {p.pays ? p.libelle : 'Depuis l’étranger'}
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <FaqListe faq={FAQ_PILIER} />

        <SignupCta
          titre="Suivez votre progression"
          sousTitre="Le cours est ouvert sans compte. Un compte gratuit enregistre votre avancement et vos résultats aux quiz."
        />

        <p className="border-t border-border/60 pt-4 text-[11px] text-faint">
          Contenu pédagogique : ne constitue pas un conseil en investissement. WESTBOURSE n’est pas une SGI et n’exécute
          aucun ordre.
        </p>
      </article>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(ld) }} />
    </PublicShell>
  );
}
