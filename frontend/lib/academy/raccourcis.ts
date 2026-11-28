/**
 * Raccourci clavier ← / → du lecteur de cours : quelle leçon ouvrir, ou aucune.
 * Une flèche tapée dans un champ, ou déjà traitée par un composant (onglets d'une
 * visionneuse, curseur, liste, dialogue ouvert), ne change PAS de leçon : l'audit
 * clavier de la Leçon 1 (2026-11-28) passait à la leçon suivante depuis un onglet.
 */
export interface EvenementTouche {
  key: string;
  defaultPrevented: boolean;
  altKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  target: { tagName?: string; isContentEditable?: boolean; closest?: (sel: string) => unknown } | null;
}

const ZONES_QUI_GARDENT_LES_FLECHES =
  '[role="tablist"], [role="slider"], [role="listbox"], [role="menu"], [role="radiogroup"], select, dialog[open]';

export function flecheChangeDeLecon(e: EvenementTouche): 'suivante' | 'precedente' | null {
  if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return null;
  if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return null;
  const t = e.target;
  if (t) {
    if (t.tagName === 'TEXTAREA' || t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.isContentEditable) return null;
    if (t.closest?.(ZONES_QUI_GARDENT_LES_FLECHES)) return null;
  }
  return e.key === 'ArrowRight' ? 'suivante' : 'precedente';
}
