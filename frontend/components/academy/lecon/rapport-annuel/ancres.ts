/**
 * Leçon 1 « Lire un rapport annuel » — rattachement des composants premium aux
 * sections de la base. Index ET titre : si le titre ne correspond plus (contenu
 * retouché), l'ancre est détachée et la section garde son rendu standard.
 */
export type IdAncre =
  | 'pieces'
  | 'mecanisme'
  | 'ordre'
  | 'resultat'
  | 'bilan'
  | 'tresorerie'
  | 'attestation'
  | 'sources'
  | 'pieges'
  | 'essentiel';

export interface Ancre {
  id: IdAncre;
  index: number;
  motif: RegExp;
  /** Libellé court de la barre de navigation. */
  court: string;
}

export const ANCRES: readonly Ancre[] = [
  { id: 'pieces', index: 0, motif: /quatre pièces/i, court: 'Les quatre pièces' },
  { id: 'mecanisme', index: 1, motif: /chiffre d.affaires au dividende/i, court: 'Du chiffre d’affaires au dividende' },
  { id: 'ordre', index: 2, motif: /ordre de lecture/i, court: 'Ordre de lecture' },
  { id: 'resultat', index: 3, motif: /compte de résultat/i, court: 'Compte de résultat' },
  { id: 'bilan', index: 4, motif: /bilan/i, court: 'Bilan' },
  { id: 'tresorerie', index: 5, motif: /trésorerie/i, court: 'Trésorerie et dividende' },
  { id: 'attestation', index: 6, motif: /attestation/i, court: 'Attestation' },
  { id: 'sources', index: 7, motif: /où trouver/i, court: 'Où trouver les comptes' },
  { id: 'pieges', index: 8, motif: /pièges/i, court: 'Pièges de lecture' },
  { id: 'essentiel', index: 9, motif: /essentiel/i, court: 'L’essentiel' },
];

export function ancreDe(sections: readonly { titre: string }[], index: number): Ancre | null {
  const a = ANCRES.find((x) => x.index === index);
  if (!a) return null;
  return a.motif.test(sections[index]?.titre ?? '') ? a : null;
}

export function ancresManquantes(sections: readonly { titre: string }[]): IdAncre[] {
  return ANCRES.filter((a) => ancreDe(sections, a.index) === null).map((a) => a.id);
}
