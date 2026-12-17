// Bannière « À la une » de la page d'accueil : composition PURE, testée.
// Elle remplace l'encart fixe de l'avant-première Coris par une bannière qui défile
// entre trois sources : nos analyses, nos articles publiés et les campagnes
// publicitaires de /admin/landing. Le composant `components/vitrine/BanniereUne.tsx`
// ne fait que rendre ce que cette composition décide.

import type { Slide } from '@/lib/landing/slides';
import { LIBELLE_TYPE } from '@/lib/articles/types';

export type TypeVue = 'analyse' | 'actualite' | 'publicite';

export interface FaitVue { valeur: string; libelle: string }

export interface VueBanniere {
  id: string;
  type: TypeVue;
  /** Ligne au-dessus du titre. Pour une publicité, commence TOUJOURS par « Publicité ». */
  surtitre: string;
  titre: string;
  texte?: string | null;
  faits?: FaitVue[];
  /** Visuel ; absent = panneau typographique dessiné par le composant. */
  image?: { src: string; alt: string; fit?: 'cover' | 'contain' } | null;
  lien: string;
  libelleLien: string;
  /** Lien vers un annonceur : nouvel onglet, `rel="sponsored"`. */
  externe?: boolean;
  /** Mot affiché dans le panneau typographique (type d'article). */
  etiquette?: string;
}

/**
 * Plafonds. Même raison que `MAX_SLIDES` (lib/landing/slides.ts) : au-delà de cinq
 * vues, presque personne ne voit la dernière. Une seule publicité, jamais en
 * première position : la bannière reste éditoriale, la publicité y est visible
 * sans en prendre la place.
 */
export const MAX_VUES = 5;
export const MAX_ACTUALITES = 3;
export const MAX_PUBLICITES = 1;
/** Un article plus ancien n'est plus une actualité. */
export const FRAICHEUR_JOURS = 30;
/** Durée d'affichage d'une vue en défilement automatique (ms). */
export const DUREE_VUE_MS = 7000;

/** L'avant-première Coris, reprise telle quelle de l'ancien encart. */
export const VUE_CORIS: VueBanniere = {
  id: 'analyse-coris',
  type: 'analyse',
  surtitre: 'Avant-première · Recherche WESTBOURSE · 20 novembre 2026',
  titre: 'OPV CBI CI : 20 % du capital à 7 720 FCFA.',
  texte: 'Opération, comptes, plan d’affaires, valorisation, dividendes projetés, risques et effet sur la liquidité BRVM, d’après la note d’information.',
  faits: [
    { valeur: '62,7 Md', libelle: 'offerts' },
    { valeur: '12,8×', libelle: 'le résultat 2025' },
    { valeur: '6,7 %', libelle: 'de rendement visé 2026' },
  ],
  image: { src: '/analyses/coris-bank-ipo-2027/opengraph-image', alt: 'Étude WESTBOURSE de l’OPV Coris Bank International Côte d’Ivoire' },
  lien: '/analyses/coris-bank-ipo-2027',
  libelleLien: 'Lire l’analyse',
};

/** Ligne de `articles` lue à la clé publique (la RLS ne laisse voir que les publiés). */
export interface ArticleBanniere {
  slug: string;
  type: string;
  titre: string;
  chapo: string | null;
  publie_le: string | null;
}

const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

/** « 17 décembre 2026 » depuis une date ISO ; null si illisible. */
export function dateLongueFr(iso: string | null | undefined): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso ?? '');
  if (!m) return null;
  const mois = MOIS[Number(m[2]) - 1];
  if (!mois) return null;
  return `${Number(m[3])} ${mois} ${m[1]}`;
}

export function vueArticle(a: ArticleBanniere): VueBanniere {
  const libelle = LIBELLE_TYPE[a.type] ?? 'Actualité';
  const date = dateLongueFr(a.publie_le);
  return {
    id: `article-${a.slug}`,
    type: 'actualite',
    surtitre: ['Actualité', libelle, date].filter(Boolean).join(' · '),
    titre: a.titre,
    texte: a.chapo,
    image: { src: `/api/articles/${encodeURIComponent(a.slug)}/image`, alt: '' },
    lien: `/actualites/${encodeURIComponent(a.slug)}`,
    libelleLien: 'Lire l’article',
    etiquette: libelle,
  };
}

/** Campagne de `landing_slides` → vue. Sans image ou sans lien, elle n'entre pas dans la bannière. */
export function vuePublicite(s: Slide): VueBanniere | null {
  if (s.kind !== 'ad' || !s.imageUrl || !s.linkUrl) return null;
  return {
    id: `pub-${s.id}`,
    type: 'publicite',
    surtitre: ['Publicité', s.sponsorName].filter(Boolean).join(' · '),
    titre: s.title,
    texte: s.subtitle ?? null,
    image: { src: s.imageUrl, alt: '', fit: s.imageFit ?? 'cover' },
    lien: s.linkUrl,
    libelleLien: s.ctaLabel ?? 'En savoir plus',
    externe: /^https?:\/\//.test(s.linkUrl),
  };
}

const ageJours = (iso: string | null, maintenant: Date) => {
  const t = iso ? Date.parse(iso) : Number.NaN;
  return Number.isFinite(t) ? (maintenant.getTime() - t) / 86_400_000 : Number.POSITIVE_INFINITY;
};

/**
 * Ordre : les analyses d'abord, puis les actualités récentes (plus récente en
 * tête), la publicité en troisième position (ou en dernière s'il y a moins de
 * vues). Au plus MAX_VUES, une seule publicité, jamais en tête, sans doublon.
 */
export function composerBanniere(
  sources: { analyses: VueBanniere[]; articles: ArticleBanniere[]; publicites: Slide[] },
  maintenant: Date,
): VueBanniere[] {
  const actualites = sources.articles
    .filter((a) => a.slug && a.titre && ageJours(a.publie_le, maintenant) <= FRAICHEUR_JOURS && ageJours(a.publie_le, maintenant) >= -1)
    .sort((a, b) => (b.publie_le ?? '').localeCompare(a.publie_le ?? ''))
    .slice(0, MAX_ACTUALITES)
    .map(vueArticle);
  const pubs = sources.publicites.map(vuePublicite).filter((v): v is VueBanniere => v != null).slice(0, MAX_PUBLICITES);

  const editoriales: VueBanniere[] = [];
  const vus = new Set<string>();
  for (const v of [...sources.analyses, ...actualites]) {
    if (vus.has(v.id)) continue;
    vus.add(v.id);
    editoriales.push(v);
  }
  // Une bannière ne s'ouvre jamais sur une publicité : sans contenu éditorial, rien.
  if (editoriales.length === 0) return [];
  const places = Math.min(MAX_VUES, editoriales.length + pubs.length);
  const retenues = editoriales.slice(0, places - Math.min(pubs.length, places - 1));
  const pos = Math.min(2, retenues.length);
  return [...retenues.slice(0, pos), ...pubs.slice(0, places - retenues.length), ...retenues.slice(pos)];
}

/** Index suivant / précédent, en boucle. */
export function indexVoisin(i: number, n: number, sens: 1 | -1): number {
  if (n <= 0) return 0;
  return (((i + sens) % n) + n) % n;
}
