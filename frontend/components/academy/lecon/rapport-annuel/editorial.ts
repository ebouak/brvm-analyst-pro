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

/** Phase 3 — graphiques. Aucun chiffre : les valeurs viennent de lib/academy/cas/derivations.ts. */
export const GRAPHIQUES = {
  reperesResultat: 'Les repères du compte de résultat',
  cascadeResultat: 'Du chiffre d’affaires au résultat net',
  reperesBilan: 'Les repères du bilan',
  bilan: 'Le bilan à l’échelle : ce que le groupe possède, et qui le finance',
  cascadeFlux: 'De la trésorerie d’ouverture à celle de clôture',
  dividende: 'Le dividende proposé au titre de l’exercice 2025',
};

export const NOTE_ARRONDI =
  'Le communiqué arrondit chaque ligne au million de FCFA : la somme des lignes s’écarte du total publié de';

export const LEGENDE_GRAPHIQUES =
  'Chiffres du communiqué de résultats de Sonatel, en milliards de FCFA. Les lignes « Calculé par WestBourse » sont déduites des lignes publiées.';

export const NOTE_DIVIDENDE =
  'Le dividende se vote sur les comptes de Sonatel SA. Le taux de distribution le rapporte ici au résultat part du groupe consolidé : c’est un repère de lecture, pas le calcul de l’assemblée.';

export const LIBELLES_DIVIDENDE = {
  brut: 'Dividende brut par action d’avant le fractionnement',
  retenue: 'Retenue à la source',
  net: 'Dividende net par action d’avant le fractionnement',
  brutApres: 'Brut, par action d’après le fractionnement',
  netApres: 'Net, par action d’après le fractionnement',
  total: 'Montant total distribué',
  taux: 'Taux de distribution',
  reliquat: 'Report en réserves',
};
