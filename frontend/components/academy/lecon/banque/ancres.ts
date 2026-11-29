/**
 * Leçon 4 « Analyser une banque cotée » — rattachement des composants premium aux
 * sections de la base, par index ET titre (même règle que les Leçons 1 à 3) : un
 * titre retouché détache l'ancre et la section garde son rendu standard.
 */
export type IdAncreBanque =
  | 'metier'
  | 'depots'
  | 'credit'
  | 'qualite'
  | 'resultat'
  | 'indicateurs'
  | 'reglementation'
  | 'sib'
  | 'brvm'
  | 'inadaptes'
  | 'pieges'
  | 'essentiel';

export interface AncreBanque {
  id: IdAncreBanque;
  index: number;
  motif: RegExp;
  court: string;
}

export const ANCRES_BANQUE: readonly AncreBanque[] = [
  { id: 'metier', index: 0, motif: /métier/i, court: 'Le métier' },
  { id: 'depots', index: 1, motif: /dépôts/i, court: 'Les dépôts' },
  { id: 'credit', index: 2, motif: /crédit/i, court: 'Le crédit' },
  { id: 'qualite', index: 3, motif: /qualité du portefeuille/i, court: 'Le risque' },
  { id: 'resultat', index: 4, motif: /compte de résultat/i, court: 'Le résultat' },
  { id: 'indicateurs', index: 5, motif: /quatre indicateurs/i, court: 'Quatre indicateurs' },
  { id: 'reglementation', index: 6, motif: /réglementation/i, court: 'La réglementation' },
  { id: 'sib', index: 7, motif: /SIB/, court: 'Exemple SIB' },
  { id: 'brvm', index: 8, motif: /quatre banques/i, court: 'Valoriser, comparer' },
  { id: 'inadaptes', index: 9, motif: /ne faut pas appliquer/i, court: 'Outils inadaptés' },
  { id: 'pieges', index: 10, motif: /huit pièges/i, court: 'Huit pièges' },
  { id: 'essentiel', index: 11, motif: /essentiel/i, court: 'L’essentiel' },
];

export function ancreDeBanque(sections: readonly { titre: string }[], index: number): AncreBanque | null {
  const a = ANCRES_BANQUE.find((x) => x.index === index);
  if (!a) return null;
  return a.motif.test(sections[index]?.titre ?? '') ? a : null;
}

export function ancresManquantesBanque(sections: readonly { titre: string }[]): IdAncreBanque[] {
  return ANCRES_BANQUE.filter((a) => ancreDeBanque(sections, a.index) === null).map((a) => a.id);
}
