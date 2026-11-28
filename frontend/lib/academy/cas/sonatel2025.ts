import donnees from '@/lib/academy/contenus/niveau2/sources/sonatel-2025.json';

/**
 * Lecture typée de la source vérifiée Sonatel 2025 (chiffres recoupés avec le PDF
 * officiel). Les comptes 2025 sont figés : rien ici ne vient du marché.
 */
export const EXERCICE_SONATEL = '2025';

type Bloc = Record<string, unknown>;

/** Valeur d'une ligne (colonne 0 = 2025 pour les tableaux), ou null si absente : jamais devinée. */
export function valeurSonatel2025(tableau: string, ligne: string, colonne = 0): number | null {
  const bloc = (donnees as unknown as Record<string, Bloc | undefined>)[tableau];
  const v = bloc?.[ligne];
  if (Array.isArray(v)) {
    const n = v[colonne];
    return typeof n === 'number' ? n : null;
  }
  return typeof v === 'number' ? v : null;
}
