'use client';

import { useMemo, useState } from 'react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { useJetons } from '@/lib/theme/jetons';
import { fmtFcfa, fmtDateFR } from '@/lib/format';
import type { EquityPoint } from '@/lib/portfolio/derive';

const JETONS = ['accent', 'muted', 'border', 'surface', 'ivory'] as const;
type Horizon = '1M' | '3M' | '6M' | '1A';
const JOURS: Record<Horizon, number> = { '1M': 31, '3M': 92, '6M': 183, '1A': 366 };

/** Valeur du portefeuille et capital investi. Pas d'indice superposé (spec §4.5). */
export default function CourbeValeur({ points }: { points: EquityPoint[] }) {
  const c = useJetons(JETONS);
  const [horizon, setHorizon] = useState<Horizon>('1A');

  const visibles = useMemo(() => {
    if (points.length < 2 || horizon === '1A') return points;
    const fin = Date.parse(`${points[points.length - 1]!.date}T00:00:00Z`);
    const seuil = new Date(fin - JOURS[horizon] * 86_400_000).toISOString().slice(0, 10);
    const filtres = points.filter((p) => p.date >= seuil);
    return filtres.length >= 2 ? filtres : points;
  }, [points, horizon]);

  if (points.length < 2) {
    return <p className="py-8 text-center text-sm text-muted">Historique insuffisant pour tracer la courbe (positions trop récentes).</p>;
  }
  const premier = visibles[0]!;
  const dernier = visibles[visibles.length - 1]!;
  const resume = `Valeur du portefeuille (${horizon}) : ${fmtFcfa(premier.value)} FCFA au ${fmtDateFR(premier.date)}, ${fmtFcfa(dernier.value)} FCFA au ${fmtDateFR(dernier.date)} ; capital investi : ${fmtFcfa(dernier.invested)} FCFA.`;
  return (
    <div>
      <div className="mb-2 flex items-center justify-end gap-1" role="group" aria-label="Horizon de la courbe">
        {(['1M', '3M', '6M', '1A'] as const).map((h) => (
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
      <div className="h-56 w-full" role="img" aria-label={resume}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={visibles} margin={{ top: 6, right: 12, left: 0, bottom: 4 }}>
          <CartesianGrid stroke={c.border} strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="date" tickFormatter={(d: string) => fmtDateFR(d).slice(0, 5)} stroke={c.muted} style={{ fontSize: 11 }} minTickGap={28} />
          <YAxis tickFormatter={(v: number) => fmtFcfa(v)} stroke={c.muted} style={{ fontSize: 11 }} width={72} domain={['auto', 'auto']} />
          <Tooltip
            contentStyle={{ background: c.surface, border: `1px solid ${c.border}`, borderRadius: 8, color: c.ivory }}
            labelFormatter={(d) => fmtDateFR(String(d))}
            formatter={(v, nom) => [`${fmtFcfa(Number(v))} FCFA`, nom]}
          />
          <Line type="monotone" dataKey="invested" name="Capital investi" stroke={c.muted} strokeDasharray="4 4" strokeWidth={1.5} dot={false} isAnimationActive={false} />
          <Line type="monotone" dataKey="value" name="Valeur" stroke={c.accent} strokeWidth={2} dot={false} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
      </div>
    </div>
  );
}
