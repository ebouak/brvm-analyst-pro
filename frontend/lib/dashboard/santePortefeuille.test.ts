import { describe, it, expect } from 'vitest';
import { calculerSantePortefeuille } from './santePortefeuille';

describe('calculerSantePortefeuille', () => {
  it('retourne null si aucune position actions valorisée', () => {
    expect(
      calculerSantePortefeuille({
        positions: [{ code: 'LIQUIDITES', secteur: 'Liquidités', valeur: 500_000, quantite: 500_000, isLiquidites: true }],
        liquidite: [],
        dividendes: {},
        paysParCode: {},
      }),
    ).toBeNull();
  });

  it('pénalise un portefeuille mono-titre illiquide sans dividende', () => {
    const res = calculerSantePortefeuille({
      positions: [{ code: 'XXXX', secteur: 'Industrie', valeur: 10_000_000, quantite: 1000 }],
      liquidite: [
        { code: 'XXXX', score: 15, classe: 'D', spread_pct: 5, spread_source: 'roll', valeur_moyenne_30j: 100_000 },
      ],
      dividendes: {},
      paysParCode: { XXXX: 'CI' },
    });
    expect(res).not.toBeNull();
    expect(res!.score).toBeLessThan(40);
    expect(['concentre', 'vigilance']).toContain(res!.niveau);
    expect(res!.recommandations.length).toBeGreaterThan(0);
  });

  it('attribue un score solide à un portefeuille diversifié, liquide et distributeur', () => {
    const res = calculerSantePortefeuille({
      positions: [
        { code: 'SNTS', secteur: 'Services Publics', valeur: 2_000_000, quantite: 100 },
        { code: 'SGBC', secteur: 'Finances', valeur: 2_000_000, quantite: 100 },
        { code: 'ORAC', secteur: 'Services Publics', valeur: 2_000_000, quantite: 150 },
        { code: 'BOAB', secteur: 'Finances', valeur: 2_000_000, quantite: 300 },
        { code: 'PALC', secteur: 'Agriculture', valeur: 2_000_000, quantite: 250 },
      ],
      liquidite: ['SNTS', 'SGBC', 'ORAC', 'BOAB', 'PALC'].map((code) => ({
        code,
        score: 85,
        classe: 'A',
        spread_pct: 0.5,
        spread_source: 'carnet',
        valeur_moyenne_30j: 50_000_000,
      })),
      dividendes: {
        SNTS: { montant: 1600 },
        SGBC: { montant: 1400 },
        ORAC: { montant: 900 },
        BOAB: { montant: 500 },
        PALC: { montant: 600 },
      },
      paysParCode: {
        SNTS: 'SN',
        SGBC: 'CI',
        ORAC: 'CI',
        BOAB: 'BJ',
        PALC: 'CI',
      },
    });
    expect(res).not.toBeNull();
    expect(res!.score).toBeGreaterThanOrEqual(75);
    expect(res!.niveau).toBe('solide');
  });
});
