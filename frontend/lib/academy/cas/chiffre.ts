import { fmtNumber } from '@/lib/format';

/**
 * Un chiffre affiché dans une leçon, avec sa nature. Spec Leçon 1 premium §5.4 :
 * publié (tel que le document le donne), calculé par WestBourse, ou exemple fictif.
 */
export type CategorieChiffre = 'publie' | 'calcule' | 'exemple';

export const LIBELLE_CATEGORIE: Record<CategorieChiffre, string> = {
  publie: 'Publié',
  calcule: 'Calculé par WestBourse',
  exemple: 'Exemple',
};

export interface Chiffre {
  valeur: number;
  unite: string;
  categorie: CategorieChiffre;
  exercice?: string;
  perimetre?: string;
  /** Décimales affichées (0 par défaut). */
  decimales?: number;
}

/** « 1 923 122 M FCFA », « 10 % » : espaces insécables, jamais de retour à la ligne dans le chiffre. */
export function formaterChiffre(c: Pick<Chiffre, 'valeur' | 'unite' | 'decimales'>): string {
  return `${fmtNumber(c.valeur, c.decimales ?? 0)} ${c.unite}`;
}

/** Même chose avec le signe toujours écrit (« +8,3 % », « −273,5 Md FCFA ») : le sens ne repose pas sur la couleur. */
export function formaterSigne(c: Pick<Chiffre, 'valeur' | 'unite' | 'decimales'>): string {
  const signe = c.valeur > 0 ? '+' : c.valeur < 0 ? '−' : '';
  return `${signe}${formaterChiffre({ ...c, valeur: Math.abs(c.valeur) })}`;
}
