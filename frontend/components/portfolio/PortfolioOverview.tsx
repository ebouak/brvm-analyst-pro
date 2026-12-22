'use client';

import { useEffect, useId, useMemo, useState } from 'react';
import {
  AreaChart, Area, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine,
} from 'recharts';
import { createClient } from '@/lib/supabase/client';
import type { PortfolioState } from '@/lib/portfolio/derive';
import { buildBenchmarkComparison, type SeriesPoint } from '@/lib/portfolio/benchmark';
import { fmtFcfa } from '@/lib/format';
import { AnimatedValue } from '@/components/AnimatedValue';
import { chartTheme } from '@/lib/chartTheme';
import PortfolioDigestCard from './PortfolioDigestCard';
import type { ReactNode } from 'react';

function pct(v: number | null): string {
  if (v == null) return '—';
  return `${v >= 0 ? '+' : ''}${(v * 100).toFixed(1)}%`;
}
function pnlClass(v: number): string {
  return v > 0 ? 'text-up' : v < 0 ? 'text-down' : 'text-muted';
}

interface Props {
  state: PortfolioState | null;
  isLoading?: boolean;
}

/**
 * Vue d'ensemble du portefeuille — entièrement DÉRIVÉE des positions réelles.
 * KPIs, courbe d'équité (base 100), répartition sectorielle et détail par
 * position partagent une seule et même source de vérité (derivePortfolio).
 */
export default function PortfolioOverview({ state, isLoading = false }: Props) {
  const uid = useId().replace(/:/g, '');
  const [theme, setTheme] = useState(() => chartTheme());
  const [brvmcSeries, setBrvmcSeries] = useState<SeriesPoint[]>([]);

  useEffect(() => {
    const refresh = () => setTheme(chartTheme());
    refresh();
    const obs = new MutationObserver(refresh);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] });
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    if (!state?.firstDate) { setBrvmcSeries([]); return; }
    const sb = createClient();
    let cancelled = false;
    (async () => {
      const { data } = await sb
        .from('brvm_indices_daily')
        .select('date_marche, valeur')
        .eq('code', 'BRVMC')
        .gte('date_marche', state.firstDate!)
        .not('valeur', 'is', null)
        .order('date_marche', { ascending: true })
        .limit(1000);
      if (!cancelled) {
        setBrvmcSeries(
          ((data ?? []) as Array<{ date_marche: string; valeur: number }>).map((r) => ({
            date: r.date_marche,
            value: r.valeur,
          })),
        );
      }
    })();
    return () => { cancelled = true; };
  }, [state?.firstDate]);

  const benchmark = useMemo(
    () => buildBenchmarkComparison(state?.equityCurve ?? [], brvmcSeries, 6.0),
    [state?.equityCurve, brvmcSeries],
  );
  const curve = benchmark.series;

  if (isLoading) {
    return <div className="h-64 bg-elevated rounded-xl animate-pulse" />;
  }

  if (!state || state.positions.length === 0) {
    return (
      <div className="bg-surface border border-border rounded-xl p-10 text-center">
        <p className="text-muted text-sm">Aucune position. Ajoutez des titres dans « Mon portefeuille » pour voir l’analyse.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* KPIs dérivés */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <Kpi label="Valorisation" unit="FCFA"
          value={<AnimatedValue value={state.currentValue} format={{ maximumFractionDigits: 0 }} />} />
        <Kpi label="Capital investi" unit="FCFA"
          value={<AnimatedValue value={state.investedCapital} format={{ maximumFractionDigits: 0 }} />} />
        <Kpi label="P&L latent" unit="FCFA" cls={pnlClass(state.latentPnl)}
          value={<AnimatedValue value={state.latentPnl} format={{ maximumFractionDigits: 0 }} signed />} />
        <Kpi label="Rendement total" cls={pnlClass(state.totalReturn)}
          value={<AnimatedValue value={state.totalReturn * 100} format={{ minimumFractionDigits: 1, maximumFractionDigits: 1 }} suffix="%" signed />} />
        <Kpi label="Max drawdown" cls="text-down"
          value={<AnimatedValue value={-state.maxDrawdown * 100} format={{ minimumFractionDigits: 1, maximumFractionDigits: 1 }} suffix="%" />} />
      </div>

      {/* Courbe d'équité (base 100) vs BRVM Composite & taux sans risque */}
      <div className="rounded-2xl border border-border bg-surface p-5 shadow-card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-semibold tracking-tight text-ivory">
              Évolution vs BRVM Composite (base 100)
            </h3>
            <p className="text-[11px] text-muted">
              Comparaison à un taux obligataire sans risque de {benchmark.tauxSansRisqueAnnuelPct.toFixed(1)} % / an.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs tabular">
            {benchmark.perfBrvmcPct != null && (
              <span className="text-muted">
                BRVMC : <strong className={pnlClass(benchmark.perfBrvmcPct)}>{benchmark.perfBrvmcPct >= 0 ? '+' : ''}{benchmark.perfBrvmcPct.toFixed(1)} %</strong>
              </span>
            )}
            {benchmark.alphaVsBrvmcPct != null && (
              <span className="rounded-full border border-border bg-bg px-2.5 py-0.5">
                Alpha : <strong className={pnlClass(benchmark.alphaVsBrvmcPct)}>{benchmark.alphaVsBrvmcPct >= 0 ? '+' : ''}{benchmark.alphaVsBrvmcPct.toFixed(1)} pts</strong>
              </span>
            )}
            {state.annualizedReturn != null && (
              <span className={`font-semibold ${pnlClass(state.annualizedReturn)}`}>{pct(state.annualizedReturn)}/an</span>
            )}
          </div>
        </div>
        {curve.length < 2 ? (
          <div className="h-56 flex items-center justify-center text-muted text-sm">
            Historique insuffisant pour tracer la courbe (positions trop récentes).
          </div>
        ) : (
          <div className="rounded-xl border border-border/70 bg-sunken/25 px-2 pt-3 pb-1" style={{ height: 268 }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={curve} margin={{ top: 6, right: 20, left: 0, bottom: 4 }}>
                <defs>
                  <linearGradient id={`po-eq-${uid}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={theme.up} stopOpacity={0.22} />
                    <stop offset="95%" stopColor={theme.up} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={theme.border} opacity={0.75} vertical={false} />
                <XAxis dataKey="label" tick={{ fill: theme.muted, fontSize: 11, fontFamily: 'var(--font-mono)' }} axisLine={{ stroke: theme.border }} tickLine={false} minTickGap={28} />
                <YAxis tick={{ fill: theme.muted, fontSize: 11, fontFamily: 'var(--font-mono)' }} axisLine={false} tickLine={false} domain={['dataMin - 5', 'dataMax + 5']} />
                <Tooltip
                  contentStyle={{ backgroundColor: theme.surface, border: `1px solid ${theme.border}`, borderRadius: 12, color: theme.ivory, fontSize: 12 }}
                  formatter={(v: number, name: string) => [
                    v.toFixed(2),
                    name === 'portefeuille' ? 'Portefeuille' : name === 'brvmc' ? 'BRVM Composite' : 'Sans risque (6 %)',
                  ]}
                />
                <ReferenceLine y={100} stroke={theme.muted} strokeDasharray="5 5" />
                <Area type="monotone" dataKey="portefeuille" stroke={theme.up} strokeWidth={2.25} fill={`url(#po-eq-${uid})`} isAnimationActive={false} />
                <Line type="monotone" dataKey="brvmc" stroke={theme.accent} strokeWidth={1.75} dot={false} connectNulls isAnimationActive={false} />
                <Line type="monotone" dataKey="sansRisque" stroke={theme.muted} strokeWidth={1.25} strokeDasharray="4 4" dot={false} isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Brief du soir personnalisé */}
      <PortfolioDigestCard />

      {/* Répartition sectorielle + positions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-border bg-surface p-5 shadow-card">
          <h3 className="font-display text-base font-semibold tracking-tight text-ivory mb-3">Répartition sectorielle</h3>
          <ul className="space-y-2">
            {state.sectors.map((s) => (
              <li key={s.secteur} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-muted">{s.secteur}</span>
                  <span className="tabular text-ivory">{(s.poids * 100).toFixed(1)}%</span>
                </div>
                <div className="h-1.5 rounded-full bg-border overflow-hidden">
                  <div className="h-full bg-up/60 rounded-full" style={{ width: `${(s.poids * 100).toFixed(1)}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div tabIndex={0} role="region" aria-label="Tableau, défilement horizontal" className="bg-surface border border-border rounded-xl p-4 overflow-x-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
          <h3 className="text-sm font-semibold text-white mb-3">Positions ({state.positions.length})</h3>
          <table className="w-full text-sm">
            <thead className="text-xs text-muted border-b border-border">
              <tr>
                <th className="text-left py-2">Titre</th>
                <th className="text-right py-2">Valeur</th>
                <th className="text-right py-2">Poids</th>
                <th className="text-right py-2">P&L</th>
              </tr>
            </thead>
            <tbody>
              {state.positions.map((p) => (
                <tr key={p.code} className="border-b border-border/40">
                  <td className="py-2 font-medium text-white">{p.code}</td>
                  <td className="py-2 text-right tabular text-ivory">{fmtFcfa(p.valeur)}</td>
                  <td className="py-2 text-right tabular text-muted">{(p.poids * 100).toFixed(1)}%</td>
                  <td className={`py-2 text-right tabular font-medium ${pnlClass(p.pnl)}`}>{pct(p.pnlPct)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function Kpi({ label, value, unit, cls }: { label: string; value: ReactNode; unit?: string; cls?: string }) {
  return (
    <div className="bg-bg/40 border border-border/60 rounded-xl p-4">
      <div className="text-xs text-muted mb-1">{label}</div>
      <div className={`tabular text-lg font-mono font-semibold ${cls ?? 'text-white'}`}>
        {value}{unit ? <span className="text-xs text-faint ml-1">{unit}</span> : null}
      </div>
    </div>
  );
}
