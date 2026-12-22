/**
 * Comparaison du portefeuille face au benchmark BRVM Composite (Base 100) — pur.
 */

export interface SeriesPoint {
  date: string;
  value: number;
}

export interface BenchmarkPoint {
  date: string;
  label: string;
  portefeuille: number; // Base 100
  brvmc: number | null; // Base 100
  sansRisque: number; // Base 100 (taux obligataire annualisé)
}

export interface BenchmarkSummary {
  series: BenchmarkPoint[];
  perfPortefeuillePct: number | null;
  perfBrvmcPct: number | null;
  perfSansRisquePct: number | null;
  alphaVsBrvmcPct: number | null;
  tauxSansRisqueAnnuelPct: number;
}

function asOf(series: SeriesPoint[], date: string): number | null {
  let val: number | null = null;
  for (const p of series) {
    if (p.date <= date) val = p.value;
    else break;
  }
  return val;
}

export function buildBenchmarkComparison(
  portfolioCurve: Array<{ date: string; value: number; invested: number }>,
  brvmcSeries: SeriesPoint[],
  tauxSansRisqueAnnuelPct = 6.0,
): BenchmarkSummary {
  if (portfolioCurve.length < 2) {
    return {
      series: [],
      perfPortefeuillePct: null,
      perfBrvmcPct: null,
      perfSansRisquePct: null,
      alphaVsBrvmcPct: null,
      tauxSansRisqueAnnuelPct,
    };
  }

  const first = portfolioCurve[0]!;
  const pBaseRatio = first.invested > 0 ? first.value / first.invested : 1;
  const idxBase = asOf(brvmcSeries, first.date) ?? brvmcSeries[0]?.value ?? null;
  const t0 = Date.parse(`${first.date.slice(0, 10)}T00:00:00Z`);

  const series: BenchmarkPoint[] = portfolioCurve.map((pt) => {
    const ratio = pt.invested > 0 ? pt.value / pt.invested : 1;
    const portefeuille = pBaseRatio > 0 ? +((ratio / pBaseRatio) * 100).toFixed(2) : 100;
    const idxVal = idxBase != null && idxBase > 0 ? asOf(brvmcSeries, pt.date) : null;
    const brvmc = idxBase != null && idxBase > 0 && idxVal != null ? +((idxVal / idxBase) * 100).toFixed(2) : null;
    const days = Math.max(0, (Date.parse(`${pt.date.slice(0, 10)}T00:00:00Z`) - t0) / 86_400_000);
    const sansRisque = +(100 * Math.pow(1 + tauxSansRisqueAnnuelPct / 100, days / 365.25)).toFixed(2);
    return {
      date: pt.date,
      label: new Date(`${pt.date.slice(0, 10)}T00:00:00Z`).toLocaleDateString('fr-FR', { month: 'short', year: '2-digit', timeZone: 'UTC' }),
      portefeuille,
      brvmc,
      sansRisque,
    };
  });

  const last = series[series.length - 1]!;
  const perfPortefeuillePct = +(last.portefeuille - 100).toFixed(2);
  const perfBrvmcPct = last.brvmc != null ? +(last.brvmc - 100).toFixed(2) : null;
  const perfSansRisquePct = +(last.sansRisque - 100).toFixed(2);
  const alphaVsBrvmcPct = perfBrvmcPct != null ? +(perfPortefeuillePct - perfBrvmcPct).toFixed(2) : null;

  return {
    series,
    perfPortefeuillePct,
    perfBrvmcPct,
    perfSansRisquePct,
    alphaVsBrvmcPct,
    tauxSansRisqueAnnuelPct,
  };
}
