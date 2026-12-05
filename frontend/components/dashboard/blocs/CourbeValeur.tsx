'use client';

import { useMemo, useState } from 'react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { useJetons } from '@/lib/theme/jetons';
import { fmtFcfa, fmtDateFR, fmtNumber } from '@/lib/format';
import type { EquityPoint } from '@/lib/portfolio/derive';

const JETONS = ['accent', 'muted', 'border', 'surface', 'ivory', 'gold'] as const;
type Horizon = '1M' | '3M' | '6M' | 'YTD' | '1A';
const JOURS: Record<Exclude<Horizon, 'YTD' | '1A'>, number> = { '1M': 31, '3M': 92, '6M': 183 };

/** Valeur du portefeuille et capital investi, avec option de comparaison base 100 au BRVM Composite. */
export default function CourbeValeur({
  points,
  brvmc = [],
}: {
  points: EquityPoint[];
  brvmc?: { date: string; valeur: number }[];
}) {
  const c = useJetons(JETONS);
  const [horizon, setHorizon] = useState<Horizon>('1A');
  const [vsBrvm, setVsBrvm] = useState(false);

  const visibles = useMemo(() => {
    if (points.length < 2 || horizon === '1A') return points;
    const derniereDate = points[points.length - 1]!.date;
    const seuil =
      horizon === 'YTD'
        ? `${derniereDate.slice(0, 4)}-01-01`
        : new Date(Date.parse(`${derniereDate}T00:00:00Z`) - JOURS[horizon] * 86_400_000).toISOString().slice(0, 10);
    const filtres = points.filter((p) => p.date >= seuil);
    return filtres.length >= 2 ? filtres : points;
  }, [points, horizon]);

  const peutComparer = brvmc.length >= 2 && visibles.length >= 2 && visibles[0]!.value > 0;

  const donnees = useMemo(() => {
    if (!vsBrvm || !peutComparer) return visibles;
    const baseVal = visibles[0]!.value;
    let j = 0;
    const valeurAu = (date: string): number | null => {
      while (j + 1 < brvmc.length && brvmc[j + 1]!.date <= date) j++;
      return brvmc[j]!.date <= date ? brvmc[j]!.valeur : brvmc[0]!.valeur;
    };
    const baseIdx = valeurAu(visibles[0]!.date);
    if (!baseIdx || baseIdx <= 0) return visibles;
    j = 0;
    return visibles.map((p) => {
      const idx = valeurAu(p.date);
      return {
        ...p,
        basePortefeuille: (p.value / baseVal) * 100,
        baseBrvm: idx != null ? (idx / baseIdx) * 100 : null,
      };
    });
  }, [visibles, brvmc, vsBrvm, peutComparer]);

  if (points.length < 2) {
    return <p className="py-8 text-center text-sm text-muted">Historique insuffisant pour tracer la courbe (positions trop récentes).</p>;
  }
  const premier = visibles[0]!;
  const dernier = visibles[visibles.length - 1]!;
  const resume = `Valeur du portefeuille (${horizon}) : ${fmtFcfa(premier.value)} FCFA au ${fmtDateFR(premier.date)}, ${fmtFcfa(dernier.value)} FCFA au ${fmtDateFR(dernier.date)} ; capital investi : ${fmtFcfa(dernier.invested)} FCFA.`;
  const enBase100 = vsBrvm && peutComparer;

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        {brvmc.length >= 2 ? (
          <button
            type="button"
            onClick={() => setVsBrvm((v) => !v)}
            aria-pressed={enBase100}
            className={`rounded px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
              enBase100
                ? 'border border-gold/40 bg-gold/10 text-gold'
                : 'border border-border text-muted hover:text-ivory'
            }`}
          >
            {enBase100 ? '✓ Base 100 vs BRVM Composite' : 'Comparer au BRVM Composite'}
          </button>
        ) : <span />}
        <div className="flex items-center gap-1" role="group" aria-label="Horizon de la courbe">
          {(['1M', '3M', '6M', 'YTD', '1A'] as const).map((h) => (
            <button
              key={h}
              type="button"
              onClick={() => setHorizon(h)}
              aria-pressed={horizon === h}
              className={`rounded px-2 py-0.5 text-[11px] font-medium transition-colors ${
                horizon === h
                  ? 'bg-accent/15 text-accent-ink border border-accent/40'
                  : 'text-faint hover:text-ivory border border-transparent'
              }`}
            >
              {h}
            </button>
          ))}
        </div>
      </div>
      <div className="h-56 w-full" role="img" aria-label={resume}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={donnees} margin={{ top: 6, right: 12, left: 0, bottom: 4 }}>
            <CartesianGrid stroke={c.border} strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="date" tickFormatter={(d: string) => fmtDateFR(d).slice(0, 5)} stroke={c.muted} style={{ fontSize: 11 }} minTickGap={28} />
            <YAxis
              tickFormatter={(v: number) => (enBase100 ? fmtNumber(v, 0) : fmtFcfa(v))}
              stroke={c.muted}
              style={{ fontSize: 11 }}
              width={enBase100 ? 44 : 72}
              domain={['auto', 'auto']}
            />
            <Tooltip
              contentStyle={{ background: c.surface, border: `1px solid ${c.border}`, borderRadius: 8, color: c.ivory }}
              labelFormatter={(d) => fmtDateFR(String(d))}
              formatter={(v, nom) => {
                const n = Number(v);
                if (enBase100) {
                  const pct = n - 100;
                  return [`${fmtNumber(n, 1)} (${pct >= 0 ? '+' : ''}${fmtNumber(pct, 1)} %)`, nom];
                }
                return [`${fmtFcfa(n)} FCFA`, nom];
              }}
            />
            {enBase100 ? (
              <>
                <Line type="monotone" dataKey="baseBrvm" name="BRVM Composite (base 100)" stroke={c.gold} strokeDasharray="4 4" strokeWidth={1.5} dot={false} isAnimationActive={false} />
                <Line type="monotone" dataKey="basePortefeuille" name="Portefeuille (base 100)" stroke={c.accent} strokeWidth={2} dot={false} isAnimationActive={false} />
              </>
            ) : (
              <>
                <Line type="monotone" dataKey="invested" name="Capital investi" stroke={c.muted} strokeDasharray="4 4" strokeWidth={1.5} dot={false} isAnimationActive={false} />
                <Line type="monotone" dataKey="value" name="Valeur" stroke={c.accent} strokeWidth={2} dot={false} isAnimationActive={false} />
              </>
            )}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
