import { describe, expect, it } from 'vitest';
import { flecheChangeDeLecon, type EvenementTouche } from './raccourcis';

const evt = (over: Partial<EvenementTouche> & { dans?: string }): EvenementTouche => ({
  key: 'ArrowRight',
  defaultPrevented: false,
  altKey: false,
  ctrlKey: false,
  metaKey: false,
  target: { tagName: 'DIV', closest: (sel: string) => (over.dans && sel.includes(over.dans) ? {} : null) },
  ...over,
});

describe('raccourci ← / → du lecteur de cours', () => {
  it('change de leçon depuis le texte de la page', () => {
    expect(flecheChangeDeLecon(evt({}))).toBe('suivante');
    expect(flecheChangeDeLecon(evt({ key: 'ArrowLeft' }))).toBe('precedente');
  });
  it('régression du 2026-11-28 : pas depuis les onglets d’une visionneuse', () => {
    expect(flecheChangeDeLecon(evt({ dans: 'tablist' }))).toBeNull();
    expect(flecheChangeDeLecon(evt({ defaultPrevented: true }))).toBeNull();
  });
  it('pas depuis un champ, un curseur, un dialogue ouvert, ni avec un modificateur', () => {
    expect(flecheChangeDeLecon(evt({ target: { tagName: 'INPUT' } }))).toBeNull();
    expect(flecheChangeDeLecon(evt({ dans: 'slider' }))).toBeNull();
    expect(flecheChangeDeLecon(evt({ dans: 'dialog[open]' }))).toBeNull();
    expect(flecheChangeDeLecon(evt({ altKey: true }))).toBeNull();
  });
  it('les autres touches ne font rien', () => {
    expect(flecheChangeDeLecon(evt({ key: 'Enter' }))).toBeNull();
  });
});
