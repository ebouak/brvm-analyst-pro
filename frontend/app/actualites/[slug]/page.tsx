import type { Metadata } from 'next';
import { urlSure } from '@/lib/urlSure';
import Link from 'next/link';
import { fmtDateCourte } from '@/lib/format';
import { notFound } from 'next/navigation';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { createPublicClient } from '@/lib/supabase/public';
import { jsonLdScript } from '@/lib/jsonLd';
import { COLONNES_ARTICLE, LIBELLE_TYPE, type Article } from '@/lib/articles/types';
import type { DecryptageDonnees } from '@/lib/articles/decryptage';
import DecryptageVue from '@/components/decryptage/DecryptageVue';
import { BoutonsWhatsapp } from '@/components/canaux/BoutonsWhatsapp';

/*
 * Article de presse généré depuis la donnée BRVM (spec 2026-10-28). Public, ISR.
 * PAS de loading.tsx au-dessus de cette route : notFound() doit rendre un vrai
 * 404, pas un 200 diffusé en flux (CLAUDE.md, soft-404 du 2026-09-17).
 */
export const revalidate = 300;

/**
 * Liste VIDE, volontairement (2026-11-18, quota CPU Vercel). Sans
 * `generateStaticParams`, Next rend une route à segment dynamique À CHAQUE
 * requête : le `revalidate` ci-dessus n'avait aucun effet. Avec une liste vide,
 * rien n'est construit au build ; chaque page est rendue à sa première visite
 * puis servie depuis le cache ISR. Une clé inconnue répond toujours 404.
 */
export async function generateStaticParams() {
  return [];
}
const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.westbourse.com';

async function charger(slug: string): Promise<Article | null> {
  const { data } = await createPublicClient().from('articles').select(COLONNES_ARTICLE).eq('slug', slug).maybeSingle();
  return (data as Article | null) ?? null;
}

export async function generateMetadata(props: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const params = await props.params;
  const a = await charger(params.slug);
  if (!a) return { title: 'Article introuvable', robots: { index: false } };
  const image = `${SITE}/api/articles/${a.slug}/image`;
  return {
    title: a.titre,
    description: a.chapo,
    alternates: { canonical: `${SITE}/actualites/${a.slug}` },
    openGraph: {
      type: 'article',
      url: `${SITE}/actualites/${a.slug}`,
      siteName: 'WESTBOURSE',
      locale: 'fr_FR',
      title: a.titre,
      description: a.chapo,
      images: [image],
      publishedTime: a.publie_le ?? undefined,
    },
    twitter: { card: 'summary_large_image', title: a.titre, description: a.chapo, images: [image] },
  };
}

export default async function ArticlePage(props: { params: Promise<{ slug: string }> }) {
  const params = await props.params;
  const a = await charger(params.slug);
  if (!a) notFound();

  const date = fmtDateCourte(a.publie_le ?? a.date_fait);
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    headline: a.titre,
    description: a.chapo,
    image: [`${SITE}/api/articles/${a.slug}/image`],
    datePublished: a.publie_le,
    author: { '@type': 'Organization', name: 'WESTBOURSE' },
    publisher: { '@type': 'Organization', name: 'WESTBOURSE' },
    mainEntityOfPage: `${SITE}/actualites/${a.slug}`,
  };

  // Décryptage au gabarit structuré : rendu par composants depuis ses données.
  const decryptage = (a.chiffres.decryptage as DecryptageDonnees | undefined) ?? null;
  const nav = (
      <nav className="text-xs text-faint">
        <Link href="/actualites" className="hover:text-accent-ink">
          Actualités
        </Link>
        {' · '}
        {LIBELLE_TYPE[a.type] ?? 'Article'}
        {a.code ? (
          <>
            {' · '}
            <Link href={`/societes/${a.code}`} className="font-mono font-medium text-ivory hover:text-accent-ink">
              {a.code}
            </Link>
          </>
        ) : null}
      </nav>
  );

  // Fin de lecture : suivre la séance chaque soir, sans compte (liens de suivi, src=article).
  const suivre = (
    <aside className="space-y-3 rounded-xl border border-border bg-surface p-4" aria-labelledby="suivre-titre">
      <p id="suivre-titre" className="text-sm text-ivory">Suivez la séance sur WhatsApp : la vidéo du soir sur la Chaîne, les cours à la demande, vos alertes avec un compte gratuit.</p>
      <BoutonsWhatsapp src="article" variante="pleine" avecTelegram />
    </aside>
  );

  if (a.type === 'decryptage' && decryptage?.version === 1) {
    return (
      <article className="mx-auto max-w-5xl space-y-8 px-4 py-8">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(ld) }} />
        {nav}
        <DecryptageVue d={decryptage} />
        <p className="text-xs text-faint">{date} · La rédaction WESTBOURSE</p>
        {suivre}
      </article>
    );
  }

  return (
    <article className="mx-auto max-w-3xl space-y-6 px-4 py-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(ld) }} />
      {nav}

      <header className="space-y-3">
        <h1 className="font-display text-3xl md:text-4xl font-medium tracking-tight text-ivory">{a.titre}</h1>
        <p className="text-[15px] leading-relaxed text-ivory">{a.chapo}</p>
        <p className="text-xs text-faint">{date} · La rédaction WESTBOURSE</p>
      </header>

      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`/api/articles/${a.slug}/image`}
        alt={a.titre}
        width={1200}
        height={630}
        className="w-full rounded-xl border border-border"
      />

      <div className="space-y-3 text-sm leading-relaxed text-muted [&_a]:text-accent-ink [&_a]:underline [&_em]:text-faint [&_h2]:pt-2 [&_h2]:font-display [&_h2]:text-lg [&_h2]:text-white [&_strong]:text-ivory [&_table]:w-full [&_table]:text-xs [&_td]:border-b [&_td]:border-border/40 [&_td]:px-2 [&_td]:py-1.5 [&_th]:px-2 [&_th]:py-1.5 [&_th]:text-left [&_th]:text-faint [&_ul]:list-disc [&_ul]:pl-5">
        <ReactMarkdown remarkPlugins={[remarkGfm]}>{a.corps_md}</ReactMarkdown>
      </div>

      {Array.isArray(a.chiffres.liens) && a.chiffres.liens.length > 0 ? (
        <aside className="space-y-2 rounded-xl border border-border bg-surface p-4">
          <p className="text-[11px] text-faint">À lire aussi</p>
          <ul className="space-y-1.5">
            {(a.chiffres.liens as { slug: string; titre: string }[]).map((l) => (
              <li key={l.slug}>
                <Link href={`/actualites/${l.slug}`} className="text-sm text-ivory hover:text-accent-ink">
                  {l.titre}
                </Link>
              </li>
            ))}
          </ul>
        </aside>
      ) : null}

      {suivre}

      {a.sources.length > 0 ? (
        <footer className="border-t border-border/60 pt-4 text-xs text-faint">
          Sources :{' '}
          {a.sources.map((s, i) => (
            <span key={s.url}>
              {i > 0 ? ' ; ' : ''}
              {urlSure(s.url) ? (
                <a href={urlSure(s.url) ?? undefined} className="hover:text-accent-ink" rel="noopener noreferrer" target="_blank">
                  {s.label}
                </a>
              ) : (
                <span>{s.label}</span>
              )}
            </span>
          ))}
        </footer>
      ) : null}
    </article>
  );
}
