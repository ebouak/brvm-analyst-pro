/**
 * Lexique public de la bourse BRVM (plan SEO du 2026-12-04).
 *
 * SOURCES : les glossaires des cours publiés. Ceux des cours dont le contenu est
 * versionné (lib/academy/contenus/autres) sont lus tels quels ; ceux des quatre
 * niveaux, qui n'existent qu'en base (`academy_courses`, fermée à la clé
 * publique), sont exportés dans `glossairesNiveaux.json` — publication décidée
 * par l'exploitant le 2026-12-05. Seules les DÉFINITIONS sont publiées, jamais
 * les leçons. Réexporter ce fichier quand un glossaire de niveau change.
 *
 * PUR : testé dans seo.test.ts.
 */
import fondations from '@/lib/academy/contenus/autres/fondations-de-l-investisseur.json';
import per from '@/lib/academy/contenus/autres/comprendre-le-per-et-la-valorisation-a-la-brvm.json';
import cas from '@/lib/academy/contenus/autres/etudes-de-cas-reels-brvm.json';
import ipo from '@/lib/academy/contenus/autres/introduction-en-bourse-ipo-brvm.json';
import niveaux from './glossairesNiveaux.json';

export interface CoursGlossaire {
  slug: string;
  titre: string;
  glossaire: { terme: string; definition: string }[];
}

export const SOURCES_LEXIQUE: readonly CoursGlossaire[] = [
  { slug: 'fondations-de-l-investisseur', titre: fondations.titre, glossaire: fondations.glossaire },
  { slug: 'comprendre-le-per-et-la-valorisation-a-la-brvm', titre: per.titre, glossaire: per.glossaire },
  { slug: 'introduction-en-bourse-ipo-brvm', titre: ipo.titre, glossaire: ipo.glossaire },
  { slug: 'etudes-de-cas-reels-brvm', titre: cas.titre, glossaire: cas.glossaire },
  // Niveaux certifiants, après les cours ouverts : un terme déjà défini par un
  // cours gratuit garde la définition de ce cours (lien vers un contenu ouvert).
  ...(niveaux as CoursGlossaire[]),
];

export interface EntreeLexique {
  terme: string;
  definition: string;
  /** Ancre de la définition sur la page. */
  ancre: string;
  cours: { slug: string; titre: string };
}

/** Clé de dédoublonnage : casse, accents et ponctuation ignorés. */
export const cleTerme = (t: string) =>
  t
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** Lettre de rangement (A-Z), « # » pour un terme qui commence par un chiffre. */
export const lettre = (t: string) => {
  const c = cleTerme(t)[0] ?? '#';
  return /[a-z]/.test(c) ? c.toUpperCase() : '#';
};

/**
 * Fusionne les glossaires : un terme présent dans plusieurs cours garde la
 * définition du PREMIER cours de `sources` (ordre du parcours). Tri alphabétique
 * français ; ancres uniques.
 */
export function construireLexique(sources: readonly CoursGlossaire[] = SOURCES_LEXIQUE): EntreeLexique[] {
  const vus = new Map<string, EntreeLexique>();
  for (const s of sources) {
    for (const g of s.glossaire) {
      const cle = cleTerme(g.terme);
      if (!cle || vus.has(cle)) continue;
      vus.set(cle, {
        terme: g.terme.trim(),
        definition: g.definition.trim(),
        ancre: cle.replace(/ /g, '-'),
        cours: { slug: s.slug, titre: s.titre },
      });
    }
  }
  return [...vus.values()].sort((a, b) => a.terme.localeCompare(b.terme, 'fr', { sensitivity: 'base' }));
}
