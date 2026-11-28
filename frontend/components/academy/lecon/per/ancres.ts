/**
 * Leçon 2 « Le PER » — rattachement des composants premium aux sections de la
 * base, par index ET titre (même règle que la Leçon 1) : un titre retouché détache
 * l'ancre et la section garde son rendu standard.
 */
export type IdAncrePer = 'formules' | 'raconte' | 'telecoms' | 'sonatel' | 'trois' | 'pieges' | 'essentiel';

export interface AncrePer {
  id: IdAncrePer;
  index: number;
  motif: RegExp;
  court: string;
}

export const ANCRES_PER: readonly AncrePer[] = [
  { id: 'formules', index: 0, motif: /formules/i, court: 'Trois formules' },
  { id: 'raconte', index: 1, motif: /raconte/i, court: 'Ce que le PER raconte' },
  { id: 'telecoms', index: 2, motif: /télécoms/i, court: 'Trois opérateurs' },
  { id: 'sonatel', index: 3, motif: /sonatel/i, court: 'Sonatel pas à pas' },
  { id: 'trois', index: 4, motif: /trois per/i, court: 'Trois PER' },
  { id: 'pieges', index: 5, motif: /trompe/i, court: 'Quand le PER trompe' },
  { id: 'essentiel', index: 6, motif: /essentiel/i, court: 'L’essentiel' },
];

export function ancreDePer(sections: readonly { titre: string }[], index: number): AncrePer | null {
  const a = ANCRES_PER.find((x) => x.index === index);
  if (!a) return null;
  return a.motif.test(sections[index]?.titre ?? '') ? a : null;
}

export function ancresManquantesPer(sections: readonly { titre: string }[]): IdAncrePer[] {
  return ANCRES_PER.filter((a) => ancreDePer(sections, a.index) === null).map((a) => a.id);
}
