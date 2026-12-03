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
 * Les trois cours « fondations » (2026-12-03) sont publics : budget,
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
    slug: 'epargne-et-budget-les-fondations-avant-d-investir',
    acces: 'public',
    titre: 'Épargne et budget — les fondations avant d’investir',
    resume: 'Budget, épargne de précaution, dettes et horizon de placement, avec des cas documentés et des simulateurs.',
  },
  {
    slug: 'psychologie-de-l-investisseur',
    acces: 'public',
    titre: 'Psychologie de l’investisseur',
    resume: 'Peur, cupidité et biais cognitifs, illustrés par des cas documentés et l’historique réel de la BRVM.',
  },
  {
    slug: 'securite-financiere-et-arnaques',
    acces: 'public',
    titre: 'Sécurité financière et arnaques',
    resume: 'Reconnaître un schéma de Ponzi, vérifier un agrément auprès de l’AMF-UMOA et connaître ses recours.',
  },
];

/** Régime d'accès gratuit d'un cours entier, ou `null` s'il n'est pas offert. */
export function accesCoursGratuit(slug: string): AccesOffert | null {
  return COURS_GRATUITS.find((c) => c.slug === slug)?.acces ?? null;
}

/** Le cours s'ouvre-t-il en entier sans achat ? Le régime `compte` exige une session. */
export function coursOuvert(slug: string, connecte: boolean): boolean {
  const acces = accesCoursGratuit(slug);
  return acces === 'public' || (acces === 'compte' && connecte);
}

/** Cours gratuits ouverts sans compte, à référencer. */
export function coursGratuitsPublics(): CoursOffert[] {
  return COURS_GRATUITS.filter((c) => c.acces === 'public');
}
