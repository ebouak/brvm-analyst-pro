/**
 * Extraits authentiques du communiqué Sonatel (produits par
 * scripts/academy/extraits_sonatel_2025.py). Zones d'annotation en % de l'extrait.
 * Ce n'est PAS le rapport annuel complet : pas de notes annexes.
 */
export const SOURCE_SONATEL_2025 = {
  document: 'Groupe Sonatel : Résultats financiers 2025',
  publieLe: '2026-02-16',
  url: 'https://sonatel.sn/wp-content/uploads/2026/03/BRVM-FY-2025-FR-VF.pdf',
  sha256: '7adcc2719664c8a1c2294e991fb568b1f23b9fffe0ca7afdb98496cf863306ca',
} as const;

export interface ZoneAnnotee {
  id: string;
  x: number;
  y: number;
  largeur: number;
  hauteur: number;
}

export interface Extrait {
  id: string;
  fichier: string;
  largeur: number;
  hauteur: number;
  alt: string;
  legende: string;
  pagePdf: number;
  annotations: readonly ZoneAnnotee[];
}

export const EXTRAITS = {
  compteDeResultat: {
    id: 'compte-de-resultat',
    fichier: '/academy/documents/sonatel-2025/compte-de-resultat.webp',
    largeur: 1737,
    hauteur: 966,
    alt: 'Compte de résultat consolidé de Sonatel pour 2025 et 2024, en millions de FCFA, tel que publié par la société.',
    legende:
      'Extrait du communiqué « Groupe Sonatel : Résultats financiers 2025 », publié le 16 février 2026, page 20 du PDF.',
    pagePdf: 20,
    // Ligne mesurée dans le PDF (PyMuPDF search_for) : 87,7 % → 91,3 % de la hauteur de l'extrait.
    annotations: [{ id: 'resultat-net', x: 0, y: 87.5, largeur: 100, hauteur: 4 }],
  },
} as const satisfies Record<string, Extrait>;
