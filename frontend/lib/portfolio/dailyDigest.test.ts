import { describe, it, expect } from 'vitest';
import { buildPortfolioDailyDigest } from './dailyDigest';

describe('buildPortfolioDailyDigest', () => {
  it('produit un résumé exact et un message WhatsApp', () => {
    const digest = buildPortfolioDailyDigest({
      dateSeance: '2026-12-22',
      positions: [
        { code: 'SNTS', quantite: 10, coursJour: 20500, coursPrecedent: 20000, variationPct: 2.5 },
        { code: 'BOAC', quantite: 10, coursJour: 5900, coursPrecedent: 6000, variationPct: -1.67 },
      ],
      signaux: [{ code: 'SNTS', signal: 'BUY', scoreTotal: 78 }],
      evenements: [{ code: 'SNTS', title: 'Dividende annoncé', date: '2026-12-22' }],
    });

    expect(digest.valeurTotale).toBe(264000);
    expect(digest.variationJourFcfa).toBe(4000);
    expect(digest.topLigne?.code).toBe('SNTS');
    expect(digest.pireLigne?.code).toBe('BOAC');
    expect(digest.texteWhatsapp).toContain('Brief portefeuille');
    expect(digest.texteWhatsapp).toContain('SNTS');
  });

  it('utilise "Ligne du jour" quand il n’y a qu’une seule position', () => {
    const digest = buildPortfolioDailyDigest({
      dateSeance: '2026-12-22',
      positions: [
        { code: 'ETIT', quantite: 10, coursJour: 14, coursPrecedent: 15, variationPct: -2.04 },
      ],
      signaux: [],
      evenements: [],
    });

    expect(digest.texteWhatsapp).toContain('Ligne du jour : *ETIT*');
    expect(digest.texteWhatsapp).not.toContain('Meilleure ligne');
  });
});
