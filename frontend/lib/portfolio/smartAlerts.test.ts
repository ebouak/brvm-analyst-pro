import { describe, it, expect } from 'vitest';
import { evaluateSmartAlert } from './smartAlerts';

describe('evaluateSmartAlert', () => {
  it('déclenche uniquement si toutes les conditions sont réunies', () => {
    const ok = evaluateSmartAlert(
      { code: 'SNTS', cours: 20000, rsi14: 32, yieldPct: 7.5, signalScore: 76, joursAvantExDate: 4 },
      { rsiMax: 35, yieldMinPct: 7, scoreMin: 70, joursExDateMax: 5 },
    );
    expect(ok.declenchee).toBe(true);
    expect(ok.raisons).toHaveLength(4);

    const ko = evaluateSmartAlert(
      { code: 'SNTS', cours: 20000, rsi14: 48, yieldPct: 7.5, signalScore: 76, joursAvantExDate: 4 },
      { rsiMax: 35, yieldMinPct: 7 },
    );
    expect(ko.declenchee).toBe(false);
  });

  it('ne déclenche pas si aucune condition n’est définie', () => {
    const empty = evaluateSmartAlert(
      { code: 'BOAC', cours: 6000, rsi14: 30, yieldPct: 8, signalScore: 70, joursAvantExDate: 2 },
      {},
    );
    expect(empty.declenchee).toBe(false);
  });
});
