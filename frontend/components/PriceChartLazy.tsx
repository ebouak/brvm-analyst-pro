'use client';

import dynamic from 'next/dynamic';

/**
 * Wrapper lazy de `PriceChart` (lightweight-charts) : évite d'embarquer la
 * librairie graphique dans l'onglet Synthèse par défaut et les autres rubriques
 * de `/actions/[code]`.
 */
const PriceChartLazy = dynamic(() => import('./PriceChart'), {
  ssr: false,
  loading: () => <div className="h-[360px] w-full animate-pulse rounded-xl bg-elevated" />,
});

export default PriceChartLazy;
