import { describe, it, expect } from 'vitest';
import { computePortfolioXRay } from './xray';

describe('computePortfolioXRay', () => {
  it('calcule crash-test, liquidité, HHI et priorités', () => {
    const res = computePortfolioXRay([
      {
        code: 'SNTS', quantite: 50, pru: 15000, cours: 20000, valeur: 1_000_000,
        secteur: 'Télécoms', pays: 'Sénégal', beta1an: 1.2, valeurMoyenne30j: 50_000_000, signalScore: 72,
      },
      {
        code: 'ABJC', quantite: 100, pru: 1500, cours: 2000, valeur: 200_000,
        secteur: 'Services', pays: 'Côte d’Ivoire', beta1an: 0.8, valeurMoyenne30j: 50_000, signalScore: 52,
      },
    ]);

    expect(res.valeurTotale).toBe(1_200_000);
    expect(res.hhi).toBeGreaterThan(0.7);
    expect(res.nbTitresBetaReel).toBe(2);
    expect(res.scenarios).toHaveLength(3);
    // Choc -10% : SNTS perd 1M * 0.1 * 1.2 = 120k, ABJC perd 200k * 0.1 * 0.8 = 16k
    expect(res.scenarios[0]!.perteEstimeeFcfa).toBeCloseTo(-136_000);
    expect(res.liquiditeLignes[0]!.code).toBe('ABJC');
    expect(res.liquiditeLignes[0]!.statut).toBe('tendu');
    expect(res.scoreSante).toBe(69);
    expect(res.priorites.length).toBeGreaterThan(0);
  });
});
