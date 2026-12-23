import { describe, expect, it } from 'vitest';
import {
  SCENARIOS_AVEUGLES,
  calculerBilanCalibration,
  parseEtatScenarios,
} from './scenarios';

describe('SCENARIOS_AVEUGLES', () => {
  it('contient des scénarios uniques dont la bonne option existe', () => {
    const ids = new Set<string>();
    for (const s of SCENARIOS_AVEUGLES) {
      expect(ids.has(s.id)).toBe(false);
      ids.add(s.id);
      expect(s.options.length).toBeGreaterThanOrEqual(2);
      expect(s.options.some((o) => o.id === s.bonneOptionId)).toBe(true);
      expect(s.revelation.code.length).toBeGreaterThanOrEqual(3);
      expect(s.revelation.source.length).toBeGreaterThan(5);
    }
  });
});

describe('calculerBilanCalibration', () => {
  it('calcule correctement le taux de réussite, la confiance moyenne et l’écart', () => {
    const bilan = calculerBilanCalibration(SCENARIOS_AVEUGLES, {
      'fractionnement-snts': {
        optionId: 'verifier-ost',
        confiance: 90,
        correct: true,
        reponduLe: '2026-12-22T12:00:00Z',
      },
      'rsi-fige-semc': {
        optionId: 'equilibre',
        confiance: 70,
        correct: false,
        reponduLe: '2026-12-22T12:05:00Z',
      },
    });

    expect(bilan.repondus).toBe(2);
    expect(bilan.total).toBe(SCENARIOS_AVEUGLES.length);
    expect(bilan.reussis).toBe(1);
    expect(bilan.tauxReussitePct).toBe(50);
    expect(bilan.confianceMoyennePct).toBe(80);
    expect(bilan.ecartCalibration).toBe(30);
  });

  it('gère un état vide sans division par zéro', () => {
    expect(calculerBilanCalibration(SCENARIOS_AVEUGLES, {})).toEqual({
      repondus: 0,
      total: SCENARIOS_AVEUGLES.length,
      reussis: 0,
      tauxReussitePct: 0,
      confianceMoyennePct: 0,
      ecartCalibration: 0,
    });
  });
});

describe('parseEtatScenarios', () => {
  it('ignore un JSON invalide et sécurise le niveau de confiance', () => {
    expect(parseEtatScenarios(null)).toEqual({});
    expect(parseEtatScenarios('invalide')).toEqual({});
    expect(
      parseEtatScenarios(
        JSON.stringify({
          a: { optionId: 'x', confiance: 99, correct: true, reponduLe: '2026-12-22T00:00:00Z' },
          b: { optionId: 123 },
        }),
      ),
    ).toEqual({
      a: { optionId: 'x', confiance: 70, correct: true, reponduLe: '2026-12-22T00:00:00Z' },
    });
  });
});
