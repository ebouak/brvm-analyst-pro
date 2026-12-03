/**
 * Le parcours des leçons GRATUITES de l'Academy, dans l'ordre où les suivre :
 * qui fait quoi (Leçon 0) → la BRVM (Leçon 1, Niveau 1) → choisir sa SGI
 * (guide vidéo) → lire un rapport annuel (cas Sonatel, Niveau 2).
 *
 * Sert au précédent/suivant des pages, à /llms.txt et au sitemap. PUR (testé).
 *
 * Seule source des titres et accès : lecon0.ts, guideSgi.ts, leconsOffertes.ts.
 * `chemin` est l'URL CANONIQUE à citer : la Leçon 1 du Niveau 1 est la leçon
 * affichée par défaut sur la page du cours (sans `?lecon=`), donc sa page
 * canonique est celle du cours. Le cas Sonatel exige un compte gratuit : il
 * figure dans le parcours (lien honnête, « avec un compte gratuit ») mais n'est
 * jamais proposé comme page publique (llms.txt, sitemap).
 */
import { LECON0 } from './lecon0';
import { GUIDE_SGI } from './guideSgi';
import { LECONS_OFFERTES, lienOffre, type AccesOffert, type LeconOfferte } from './leconsOffertes';

export interface EtapeGratuite {
  /** Identifiant stable de l'étape. */
  cle: string;
  /** URL relative à suivre (peut porter `?lecon=`). */
  href: string;
  /** URL canonique à citer, ou null si la page n'est pas publique. */
  canonique: string | null;
  /** Étiquette courte (« Leçon 0 », « Niveau 1 · Leçon 1 »…). */
  etiquette: string;
  titre: string;
  resume: string;
  acces: AccesOffert;
}

function depuisOffre(o: LeconOfferte): EtapeGratuite {
  const parDefaut = o.numero === 1;
  return {
    cle: `${o.slug}#${o.numero}`,
    href: parDefaut ? `/formations/academy/${o.slug}` : lienOffre(o),
    canonique: o.acces === 'public' && parDefaut ? `/formations/academy/${o.slug}` : null,
    etiquette: `${o.niveau} · ${o.debutTitre.replace(/\s*—.*$/, '').trim()}`,
    titre: o.titre,
    resume: o.resume,
    acces: o.acces,
  };
}

export function parcoursGratuit(): EtapeGratuite[] {
  const offres = LECONS_OFFERTES.map(depuisOffre);
  const niveau1 = offres.filter((e) => e.cle.startsWith('academy-niveau-1-'));
  const autres = offres.filter((e) => !e.cle.startsWith('academy-niveau-1-'));
  return [
    {
      cle: 'lecon-0',
      href: LECON0.chemin,
      canonique: LECON0.chemin,
      etiquette: 'Leçon 0',
      titre: LECON0.titre,
      resume: LECON0.resume,
      acces: 'public',
    },
    ...niveau1,
    {
      cle: 'simulateur-sgi',
      href: GUIDE_SGI.chemin,
      canonique: GUIDE_SGI.chemin,
      etiquette: 'Guide vidéo',
      titre: GUIDE_SGI.titre,
      resume: GUIDE_SGI.resume,
      acces: 'public',
    },
    ...autres,
  ];
}

/** Étapes voisines d'une clé, ou null aux extrémités / clé inconnue. */
export function voisins(cle: string): { precedente: EtapeGratuite | null; suivante: EtapeGratuite | null } {
  const p = parcoursGratuit();
  const i = p.findIndex((e) => e.cle === cle);
  if (i < 0) return { precedente: null, suivante: null };
  return { precedente: p[i - 1] ?? null, suivante: p[i + 1] ?? null };
}

/** Clé d'étape d'une leçon offerte (slug du cours + numéro de leçon), ou null. */
export function cleOffre(slug: string, numero: number): string | null {
  return LECONS_OFFERTES.some((o) => o.slug === slug && o.numero === numero) ? `${slug}#${numero}` : null;
}
