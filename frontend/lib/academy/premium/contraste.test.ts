import { describe, expect, it } from 'vitest';
import { contraste, PAIRES_TEXTE, PALETTE_RA } from './contraste';

describe('palette .ra', () => {
  it('bornes du calcul', () => {
    expect(contraste('#FFFFFF', '#FFFFFF')).toBeCloseTo(1, 5);
    expect(contraste('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
  });
  it.each(PAIRES_TEXTE)('%s sur %s atteint AA (4,5:1)', (texte, fond) => {
    expect(contraste(PALETTE_RA[texte], PALETTE_RA[fond])).toBeGreaterThanOrEqual(4.5);
  });
  it('turquoise et doré restent interdits en texte sur fond clair', () => {
    expect(contraste(PALETTE_RA.turquoise, PALETTE_RA.fond)).toBeLessThan(4.5);
    expect(contraste(PALETTE_RA.dore, PALETTE_RA.fond)).toBeLessThan(4.5);
  });
});
