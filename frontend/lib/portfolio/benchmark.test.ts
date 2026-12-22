import { describe, it, expect } from 'vitest';
import { buildBenchmarkComparison } from './benchmark';

describe('buildBenchmarkComparison', () => {
  it('normalise portefeuille, BRVM Composite et taux sans risque en base 100', () => {
    const res = buildBenchmarkComparison(
      [
        { date: '2026-01-01', value: 1_000_000, invested: 1_000_000 },
        { date: '2026-07-01', value: 1_120_000, invested: 1_000_000 },
      ],
      [
        { date: '2026-01-01', value: 250 },
        { date: '2026-07-01', value: 270 },
      ],
      6.0,
    );

    expect(res.perfPortefeuillePct).toBeCloseTo(12.0, 1);
    expect(res.perfBrvmcPct).toBeCloseTo(8.0, 1);
    expect(res.alphaVsBrvmcPct).toBeCloseTo(4.0, 1);
    expect(res.perfSansRisquePct).toBeGreaterThan(2.5);
  });
});
