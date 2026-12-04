/**
 * Cours de l'Academy offerts EN ENTIER, toutes leçons ouvertes, sans achat.
 *
 * À ne pas confondre avec `leconsOffertes.ts`, qui ouvre UNE leçon d'un cours
 * payant (essai). Ici, le cours complet est gratuit : quiz et simulateurs
 * compris (la progression n'est enregistrée qu'avec un compte).
 *
 * Régimes (mêmes mots que `leconsOffertes.ts`) :
 *  - `public` : ouvert à tous, sans compte, et référencé (sitemap, llms.txt) ;
 *  - `compte` : ouvert à toute personne connectée.
 *
 * Le cours « fondations » (trois modules, 2026-12-04) est public : budget,
 * comportement et protection contre les arnaques se lisent avant tout achat.
 * Repérés par leur slug, qui ne change pas.
 *
 * PUR (testé dans coursGratuits.test.ts).
 */
import type { AccesOffert } from './leconsOffertes';

export interface CoursOffert {
  slug: string;
  acces: AccesOffert;
  /** Titre tel qu'en base (academy_courses.titre). */
  titre: string;
  /** Une phrase pour le catalogue et llms.txt. */
  resume: string;
}

export const COURS_GRATUITS: readonly CoursOffert[] = [
  {
    slug: 'fondations-de-l-investisseur',
    acces: 'public',
    titre: 'Les fondations de l’investisseur',
    resume:
      'Trois modules gratuits : budget, épargne et dettes ; psychologie de l’investisseur ; arnaques, agrément AMF-UMOA et recours. Chaque leçon s’appuie sur un cas documenté.',
  },
];

/**
 * Les trois cours d'origine (2026-12-03), réunis le 2026-12-04 en un seul cours
 * à trois modules. Leurs adresses redirigent (308, next.config.js) vers ce cours ;
 * leurs lignes restent en base, dépubliées (migration 0294).
 */
export const ANCIENS_COURS_FONDATIONS = [
  'epargne-et-budget-les-fondations-avant-d-investir',
  'psychologie-de-l-investisseur',
  'securite-financiere-et-arnaques',
] as const;

/** Régime d'accès gratuit d'un cours entier, ou `null` s'il n'est pas offert. */
export function accesCoursGratuit(slug: string): AccesOffert | null {
  return COURS_GRATUITS.find((c) => c.slug === slug)?.acces ?? null;
}

/** Le cours s'ouvre-t-il en entier sans achat ? Le régime `compte` exige une session. */
export function coursOuvert(slug: string, connecte: boolean): boolean {
  const acces = accesCoursGratuit(slug);
  return acces === 'public' || (acces === 'compte' && connecte);
}

/**
 * L'utilisateur a-t-il un accès ACQUIS (abonnement ou niveau acheté), hors cours
 * offerts à tous ? Un cours gratuit figure dans les slugs accessibles de TOUT
 * visiteur : le compter ferait croire que chacun a déjà un accès (régression de
 * #457 : bandeau d'essai masqué et onglets « En cours (0) » affichés aux visiteurs).
 */
export function aUnAccesPayant(slugsAccessibles: Iterable<string>): boolean {
  for (const slug of slugsAccessibles) if (!accesCoursGratuit(slug)) return true;
  return false;
}

/** Cours gratuits ouverts sans compte, à référencer. */
export function coursGratuitsPublics(): CoursOffert[] {
  return COURS_GRATUITS.filter((c) => c.acces === 'public');
}
