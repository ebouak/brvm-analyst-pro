import type { IdExtrait } from '@/lib/academy/cas/documents';
import type { IdAncre } from './ancres';

/**
 * Leçon 1 « Lire un rapport annuel » — textes ajoutés par l'expérience premium.
 * AUCUN chiffre ici (test) : les chiffres viennent du document ou des données.
 */
export const OBJECTIFS: readonly string[] = [
  'Reconnaître les quatre pièces d’un rapport annuel et ce que chacune dit.',
  'Suivre le chemin du chiffre d’affaires jusqu’au dividende.',
  'Lire des comptes dans le bon ordre, en commençant par les commissaires aux comptes.',
  'Retrouver chaque étape dans les vrais comptes de Sonatel pour l’exercice 2025.',
  'Éviter les pièges de lecture les plus fréquents.',
];

export const CAS = 'Sonatel, exercice 2025';

export const ANNOTATION_HERO =
  'La ligne à lire en premier : le résultat net de l’ensemble consolidé, surligné par la société elle-même.';

export const LIENS_CAS: readonly { label: string; href: string }[] = [
  { label: 'La fiche Sonatel sur WestBourse', href: '/societes/SNTS' },
];

/** Visionneuses des sections « cas réel » : titre et extraits authentiques, dans l'ordre de lecture. */
export const VISIONNEUSES: Partial<Record<IdAncre, { titre: string; extraits: readonly IdExtrait[] }>> = {
  resultat: { titre: 'Le document : le compte de résultat consolidé', extraits: ['compte-de-resultat'] },
  bilan: { titre: 'Le document : le bilan consolidé', extraits: ['bilan-actif', 'bilan-passif'] },
  tresorerie: {
    titre: 'Les documents : les flux de trésorerie, puis l’affectation du résultat',
    extraits: ['flux-activite', 'flux-financement', 'affectation'],
  },
  attestation: {
    titre: 'Le document : l’attestation des commissaires aux comptes',
    extraits: ['attestation-titre', 'attestation-perimetre', 'attestation-chiffres', 'attestation-conclusion'],
  },
};

export const LIBELLE_LIEN_CARTE = 'Voir le document annoté';
export const LIBELLE_SOURCE = 'Consulter le document original';
export const TITRE_RESSOURCES = 'Où lire ces documents';

export const RESSOURCE_OFFICIELLE = {
  titre: 'Le communiqué de résultats de Sonatel',
  description: 'Le document complet dont viennent tous les extraits de cette leçon.',
  nature: 'Document officiel, PDF publié par la société',
};

export const RESSOURCES_WESTBOURSE: readonly { titre: string; description: string; href: string; nature: string }[] = [
  {
    titre: 'La fiche Sonatel',
    description: 'Ses comptes publiés, ses publications et ses dividendes, au même endroit.',
    href: '/societes/SNTS',
    nature: 'Sur WestBourse',
  },
  {
    titre: 'Le calendrier',
    description: 'Les assemblées générales et les dates de dividende à venir.',
    href: '/calendrier',
    nature: 'Sur WestBourse',
  },
  {
    titre: 'Les fondamentaux',
    description: 'Les comptes de toutes les sociétés cotées, à comparer entre eux.',
    href: '/fondamentaux',
    nature: 'Sur WestBourse',
  },
];
