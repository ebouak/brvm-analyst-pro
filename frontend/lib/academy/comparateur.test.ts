import { describe, expect, it } from 'vitest';
import {
  validerParametresComparateur,
  normaliserCodeComparateur,
  etatVideComparateur,
} from './comparateur';

describe('validerParametresComparateur', () => {
  it('normalise et accepte seulement les vues connues', () => {
    expect(validerParametresComparateur('  snts  ', ' RATIOS ')).toEqual({
      code: 'SNTS',
      vue: 'ratios',
    });
  });

  it('refuse un code non BRVM et une vue inconnue', () => {
    expect(validerParametresComparateur('SNTS!', 'cours')).toBeNull();
    expect(validerParametresComparateur('SNTS', 'conseil')).toBeNull();
  });
});

describe('normaliserCodeComparateur', () => {
  it('supprime les espaces externes et met le code en majuscules', () => {
    expect(normaliserCodeComparateur('  onTbf ')).toBe('ONTBF');
  });
});

describe('etatVideComparateur', () => {
  it('déclare une donnée absente sans fabriquer de ligne', () => {
    expect(etatVideComparateur('cours')).toEqual({
      vue: 'cours',
      date: null,
      ligne: null,
      manquant: true,
    });
  });
});
