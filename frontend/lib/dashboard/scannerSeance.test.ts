import { describe, expect, it } from 'vitest';
import { calculerScannerSeance } from './scannerSeance';

describe('scannerSeance', () => {
  const baseActions = [
    { code: 'SNTS', designation: 'Sonatel', cours_jour: 22000, variation_pct: 2.5, volume: 1200, valeur_echangee: 26_400_000 },
    { code: 'SGBC', designation: 'Société Générale CI', cours_jour: 19500, variation_pct: -2.1, volume: 400, valeur_echangee: 7_800_000 },
    { code: 'ORAC', designation: 'Orange CI', cours_jour: 15000, variation_pct: 0.5, volume: 0, valeur_echangee: 0 },
  ];

  it('détecte volumes inhabituels, prochains ex-dividendes et extrêmes 20 jours', () => {
    const res = calculerScannerSeance({
      aujourdhui: '2026-12-06',
      actions: baseActions,
      secteursParCode: { SNTS: 'Télécoms', SGBC: 'Finance', ORAC: 'Télécoms' },
      sparklines: {
        SNTS: [20000, 20400, 20800, 21200, 21500, 22000],
        SGBC: [21000, 20600, 20200, 20000, 19800, 19500],
        ORAC: [14800, 14900, 15000, 15000, 15000],
      },
      liquidite: [
        { code: 'SNTS', score: 92, classe: 'A', spread_pct: 0.1, spread_source: 'carnet', valeur_moyenne_30j: 8_000_000 },
        { code: 'SGBC', score: 85, classe: 'A', spread_pct: 0.2, spread_source: 'carnet', valeur_moyenne_30j: 6_000_000 },
      ],
      dividendes30j: [
        { code: 'SGBC', montant: 1500, ex_date: '2026-12-20', payment_date: '2026-12-28', base_fiscale: null, source: null },
        { code: 'ORAC', montant: 900, ex_date: '2027-02-10', payment_date: null, base_fiscale: null, source: null },
      ],
      derniersDividendes: {
        SNTS: { montant: 1650, mois: 4, date: '2026-05-15' },
        SGBC: { montant: 1500, mois: 5, date: '2026-06-10' },
      },
      brvmcValeur: 280.4,
      brvmcVariation: 0.85,
      brvmcSerie: [275, 277, 278, 280.4],
      valeurTransactions: 850_000_000,
      valeurTransactionsVeille: 600_000_000,
    });

    expect(res.comptes.volume).toBe(1);
    expect(res.observations.find((o) => o.categorie === 'volume')?.code).toBe('SNTS');

    expect(res.comptes.dividende).toBe(1);
    const divObs = res.observations.find((o) => o.categorie === 'dividende');
    expect(divObs?.code).toBe('SGBC');
    expect(divObs?.badge).toBe('Ex-div J-14');

    expect(res.comptes.mouvement).toBe(2);
    expect(res.observations.find((o) => o.categorie === 'mouvement' && o.code === 'SNTS')?.badge).toBe('Plus haut 20 j');
    expect(res.observations.find((o) => o.categorie === 'mouvement' && o.code === 'SGBC')?.badge).toBe('Plus bas 20 j');

    expect(res.kpis.nbActives).toBe(2);
    expect(res.kpis.totalCotees).toBe(3);
    expect(res.kpis.nbPayeursDividende).toBe(2);
    expect(res.kpis.rendementMedianPct).toBeCloseTo((7.5 + 7.6923) / 2, 2);
  });

  it('gère proprement une séance sans anomalies ni dividendes proches', () => {
    const res = calculerScannerSeance({
      aujourdhui: '2026-12-06',
      actions: [{ code: 'ORAC', designation: 'Orange CI', cours_jour: 15000, variation_pct: 0, volume: 10, valeur_echangee: 150_000 }],
      secteursParCode: {},
      sparklines: { ORAC: [15000, 15000] },
      liquidite: [],
      dividendes30j: [],
      derniersDividendes: {},
      brvmcValeur: null,
      brvmcVariation: null,
      brvmcSerie: [],
      valeurTransactions: null,
      valeurTransactionsVeille: null,
    });

    expect(res.observations).toEqual([]);
    expect(res.kpis.nbObservations).toBe(0);
    expect(res.kpis.rendementMedianPct).toBeNull();
  });
});
