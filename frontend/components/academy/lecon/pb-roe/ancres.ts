/**
 * Leçon 3 « P/B, ROE et rendement » — rattachement des composants premium aux
 * sections de la base, par index ET titre (même règle que les Leçons 1 et 2) : un
 * titre retouché détache l'ancre et la section garde son rendu standard.
 */
export type IdAncrePbRoe = 'ratios' | 'lien' | 'brvm' | 'sonatel' | 'dupont' | 'croisee' | 'pieges' | 'essentiel';

export interface AncrePbRoe {
  id: IdAncrePbRoe;
  index: number;
  motif: RegExp;
  court: string;
}

export const ANCRES_PB_ROE: readonly AncrePbRoe[] = [
  { id: 'ratios', index: 0, motif: /trois ratios/i, court: 'Trois ratios' },
  { id: 'lien', index: 1, motif: /lien/i, court: 'Le lien' },
  { id: 'brvm', index: 2, motif: /brvm/i, court: 'Quatre profils' },
  { id: 'sonatel', index: 3, motif: /rendement de sonatel/i, court: 'Cas Sonatel' },
  { id: 'dupont', index: 4, motif: /roe de sonatel/i, court: 'D’où vient le ROE' },
  { id: 'croisee', index: 5, motif: /lecture croisée/i, court: 'Lecture croisée' },
  { id: 'pieges', index: 6, motif: /erreurs/i, court: 'Erreurs fréquentes' },
  { id: 'essentiel', index: 7, motif: /essentiel/i, court: 'L’essentiel' },
];

export function ancreDePbRoe(sections: readonly { titre: string }[], index: number): AncrePbRoe | null {
  const a = ANCRES_PB_ROE.find((x) => x.index === index);
  if (!a) return null;
  return a.motif.test(sections[index]?.titre ?? '') ? a : null;
}

export function ancresManquantesPbRoe(sections: readonly { titre: string }[]): IdAncrePbRoe[] {
  return ANCRES_PB_ROE.filter((a) => ancreDePbRoe(sections, a.index) === null).map((a) => a.id);
}
