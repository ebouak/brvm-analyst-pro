import { describe, it, expect } from 'vitest';
import { montantNetDividende, projectPortfolioDividends } from './dividendsProjection';

describe('montantNetDividende', () => {
  it('ne retaxe jamais un dividende déjà net', () => {
    expect(montantNetDividende(1000, 'net', 12)).toBe(1000);
  });

  it('applique le taux IRVM sur un dividende brut ou inconnu', () => {
    expect(montantNetDividende(1000, 'brut', 12)).toBeCloseTo(880);
    expect(montantNetDividende(1000, 'inconnu', 10)).toBeCloseTo(900);
  });
});

describe('projectPortfolioDividends', () => {
  it('calcule le revenu annuel, yield on cost et les alertes à venir', () => {
    const res = projectPortfolioDividends(
      [
        { code: 'SNTS', quantite: 10, pru: 15000, cours: 20000 },
        { code: 'BOAC', quantite: 20, pru: 5000, cours: 6000 },
        { code: 'LIQUIDITES', quantite: 1, pru: 100000, cours: 100000, isLiquidites: true },
      ],
      [
        { code: 'SNTS', exercice: 2025, ex_date: '2026-05-10', payment_date: '2026-05-20', montant: 1500, base_fiscale: 'net' },
        { code: 'SNTS', exercice: 2024, ex_date: '2025-05-10', payment_date: '2025-05-20', montant: 1200, base_fiscale: 'net' },
        { code: 'BOAC', exercice: 2025, ex_date: '2027-01-15', payment_date: '2027-01-25', montant: 500, base_fiscale: 'brut' },
      ],
      { tauxIrvmPct: 12, todayIso: '2026-12-22' },
    );

    expect(res.positionsActions).toBe(2);
    expect(res.positionsCouvertes).toBe(2);
    expect(res.annuelBrut).toBe(15000 + 10000);
    expect(res.annuelNet).toBeCloseTo(15000 + 8800);
    expect(res.mensuelNetMoyen).toBeCloseTo(23800 / 12);
    expect(res.yieldOnCostGlobalPct).toBeCloseTo((23800 / 250000) * 100);
    expect(res.calendrierMensuel[4]!.net).toBe(15000); // Mai
    expect(res.calendrierMensuel[0]!.net).toBeCloseTo(8800); // Janvier
    expect(res.aVenir.length).toBe(2);
    expect(res.aVenir[0]!.code).toBe('BOAC');
    expect(res.aVenir[0]!.type).toBe('Détachement');
  });
});
