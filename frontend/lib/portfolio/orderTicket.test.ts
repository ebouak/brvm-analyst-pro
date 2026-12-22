import { describe, it, expect } from 'vitest';
import { calculerTicketOrdre, planifierDcaMensuel } from './orderTicket';

describe('calculerTicketOrdre', () => {
  it('calcule frais courtage + BRVM/DC-BR + TVA et nouveau PRU', () => {
    const t = calculerTicketOrdre({
      code: 'SNTS',
      side: 'achat',
      cours: 20000,
      quantite: 5,
      courtagePct: 1.0,
      tvaPct: 18,
      detenuQuantite: 5,
      detenuPru: 18000,
      valeurPortefeuilleTotale: 200000,
    });
    expect(t.montantBrut).toBe(100000);
    expect(t.courtage).toBeCloseTo(1000);
    expect(t.fraisReglementaires).toBeCloseTo(300);
    expect(t.tvaCourtage).toBeCloseTo(180);
    expect(t.totalFrais).toBeCloseTo(1480);
    expect(t.montantNet).toBeCloseTo(101480);
    expect(t.nouvelleQuantite).toBe(10);
    expect(t.nouveauPru).toBeCloseTo((90000 + 101480) / 10);
  });
});

describe('planifierDcaMensuel', () => {
  it('répartit le budget en nombres entiers de titres avec frais', () => {
    const plan = planifierDcaMensuel(200000, [
      { code: 'SNTS', cours: 20000, poidsCiblePct: 50 },
      { code: 'BOAC', cours: 5000, poidsCiblePct: 50 },
    ], 1.0, 18);

    expect(plan.lignes).toHaveLength(2);
    expect(plan.lignes[0]!.quantite).toBe(4);
    expect(plan.lignes[1]!.quantite).toBe(19);
    expect(plan.totalInvesti + plan.totalFrais).toBeLessThanOrEqual(200000);
  });
});
