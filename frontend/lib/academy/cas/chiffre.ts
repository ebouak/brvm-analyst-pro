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
}

/** « 1 923 122 M FCFA », « 10 % » : espaces insécables, jamais de retour à la ligne dans le chiffre. */
export function formaterChiffre(c: Pick<Chiffre, 'valeur' | 'unite'>): string {
  return `${fmtNumber(c.valeur)} ${c.unite}`;
}
