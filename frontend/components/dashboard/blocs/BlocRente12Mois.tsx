'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Coins, Sparkles } from 'lucide-react';
import { useJetons } from '@/lib/theme/jetons';
import { fmtFcfa, fmtNumber } from '@/lib/format';
import type { DividendeConnu } from '@/lib/dashboard/chargement';
import { CadreBloc } from './Cadre';

export interface PositionRente {
  code: string;
  quantite: number;
  pru: number;
  valeur: number;
}

export interface TopRendementItem {
  code: string;
  cours: number;
  montant: number;
  mois: number;
  rendementPct: number;
}

const MOIS_COURTS = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sep', 'Oct', 'Nov', 'Déc'];
const JETONS = ['gold', 'accent', 'border', 'surface', 'ivory', 'muted'] as const;

export default function BlocRente12Mois({
  dateSeance,
  positions,
  dividendes,
  topRendements,
}: {
  dateSeance: string;
  positions: PositionRente[];
  dividendes: Record<string, DividendeConnu>;
  topRendements: TopRendementItem[];
}) {
  const c = useJetons(JETONS);
  const aPositions = positions.length > 0;
  const [modeDemo, setModeDemo] = useState(false);
  const [apportExtra, setApportExtra] = useState(0);

  const projection = useMemo(() => {
    const buckets = MOIS_COURTS.map((label, idx) => ({
      mois: label,
      idx,
      montant: 0,
      sources: [] as string[],
    }));

    let capitalBase = 0;
    let renteAnnuelle = 0;

    if (aPositions) {
      for (const p of positions) {
        const code = p.code.trim().toUpperCase();
        capitalBase += p.pru > 0 ? p.quantite * p.pru : p.valeur;
        const div = dividendes[code];
        if (!div || div.montant <= 0) continue;
        const cash = p.quantite * div.montant;
        renteAnnuelle += cash;
        const b = buckets[div.mois]!;
        b.montant += Math.round(cash);
        b.sources.push(`${code} (${fmtFcfa(cash)})`);
      }
    } else if (modeDemo && topRendements.length > 0) {
      const budgetParTitre = 5_000_000 / topRendements.length;
      for (const item of topRendements) {
        const qte = Math.floor(budgetParTitre / item.cours);
        if (qte <= 0) continue;
        capitalBase += qte * item.cours;
        const cash = qte * item.montant;
        renteAnnuelle += cash;
        const b = buckets[item.mois]!;
        b.montant += Math.round(cash);
        b.sources.push(`${item.code} (${fmtFcfa(cash)})`);
      }
    }

    const yieldPct = capitalBase > 0 ? (renteAnnuelle / capitalBase) * 100 : 0;
    const renteAvecApport = renteAnnuelle + (apportExtra * yieldPct) / 100;

    return {
      buckets,
      capitalBase,
      renteAnnuelle,
      renteAvecApport,
      moyenneMensuelle: renteAvecApport / 12,
      yieldPct,
      sourcesCount: buckets.reduce((n, b) => n + b.sources.length, 0),
    };
  }, [aPositions, positions, dividendes, modeDemo, topRendements, apportExtra]);

  return (
    <CadreBloc
      id="bloc-rente"
      titre="Rente & Cash-Flow · 12 mois"
      dateReference={dateSeance}
      legendeDate="Derniers dividendes connus au"
      lien={{ href: '/dividendes', label: 'Calendrier dividendes' }}
    >
      {!aPositions && !modeDemo ? (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-gold/30 bg-gold/[0.05] p-4">
          <div className="space-y-1">
            <p className="flex items-center gap-2 text-sm font-semibold text-ivory">
              <Sparkles size={15} className="text-gold" aria-hidden />
              Visualisez votre rente mensuelle BRVM avant même d&apos;investir
            </p>
            <p className="text-xs text-muted">
              Simulez instantanément 5 000 000 FCFA répartis sur les 5 meilleurs rendements dividendes actuels, sans rien enregistrer.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {topRendements.length > 0 && (
              <button
                type="button"
                onClick={() => setModeDemo(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gold px-4 py-2 text-xs font-semibold text-bg transition-opacity hover:opacity-90"
              >
                <Coins size={14} aria-hidden />
                Simuler un portefeuille 5 M FCFA
              </button>
            )}
            <Link
              href="/portefeuille"
              className="rounded-xl border border-border px-3.5 py-2 text-xs text-ivory hover:border-accent/40 hover:text-accent-ink"
            >
              Créer mon portefeuille
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {!aPositions && modeDemo && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-gold/30 bg-gold/[0.06] px-3 py-2 text-xs text-gold">
              <span>
                Mode simulation 5 M FCFA ({topRendements.map((t) => t.code).join(', ')}) — lecture seule
              </span>
              <button
                type="button"
                onClick={() => {
                  setModeDemo(false);
                  setApportExtra(0);
                }}
                className="underline hover:text-ivory"
              >
                Quitter la simulation
              </button>
            </div>
          )}

          {/* 3 KPIs rente */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-border/60 bg-bg/40 p-3">
              <p className="text-[11px] text-faint">Rente annuelle estimée</p>
              <p className="tabular mt-1 text-xl font-semibold text-gold">
                {fmtFcfa(projection.renteAvecApport)} FCFA
              </p>
              {apportExtra > 0 && (
                <p className="mt-0.5 text-[11px] text-up">
                  dont +{fmtFcfa(projection.renteAvecApport - projection.renteAnnuelle)} FCFA d&apos;apport simulé
                </p>
              )}
            </div>
            <div className="rounded-xl border border-border/60 bg-bg/40 p-3">
              <p className="text-[11px] text-faint">Moyenne mensuelle</p>
              <p className="tabular mt-1 text-xl font-semibold text-ivory">
                {fmtFcfa(projection.moyenneMensuelle)} FCFA
              </p>
              <p className="mt-0.5 text-[11px] text-muted">
                {projection.sourcesCount} versement{projection.sourcesCount > 1 ? 's' : ''} projeté{projection.sourcesCount > 1 ? 's' : ''}
              </p>
            </div>
            <div className="rounded-xl border border-border/60 bg-bg/40 p-3">
              <p className="text-[11px] text-faint">{aPositions ? 'Yield on Cost (sur PRU)' : 'Rendement brut moyen'}</p>
              <p className="tabular mt-1 text-xl font-semibold text-up">
                {fmtNumber(projection.yieldPct, 2)} %
              </p>
              <p className="mt-0.5 text-[11px] text-muted">
                Base : {fmtFcfa(projection.capitalBase)} FCFA
              </p>
            </div>
          </div>

          {/* Graphique 12 mois */}
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={projection.buckets} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid stroke={c.border} strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="mois" stroke={c.muted} style={{ fontSize: 11 }} />
                <YAxis tickFormatter={(v: number) => fmtFcfa(v)} stroke={c.muted} style={{ fontSize: 11 }} width={64} />
                <Tooltip
                  contentStyle={{
                    background: c.surface,
                    border: `1px solid ${c.border}`,
                    borderRadius: 8,
                    color: c.ivory,
                    fontSize: 12,
                  }}
                  formatter={(v, _name, item) => {
                    const srcs = (item?.payload as { sources?: string[] } | undefined)?.sources ?? [];
                    return [
                      `${fmtFcfa(Number(v))} FCFA${srcs.length > 0 ? ` — ${srcs.join(', ')}` : ''}`,
                      'Dividendes projetés',
                    ];
                  }}
                />
                <Bar dataKey="montant" fill={c.gold} radius={[4, 4, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Curseur d'apport supplémentaire */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/60 bg-bg/40 px-4 py-3 text-xs">
            <label htmlFor="rente-apport-slider" className="text-muted">
              Et si j&apos;investis en plus : <span className="tabular font-semibold text-ivory">{fmtFcfa(apportExtra)} FCFA</span>
            </label>
            <input
              id="rente-apport-slider"
              type="range"
              min={0}
              max={10_000_000}
              step={250_000}
              value={apportExtra}
              onChange={(e) => setApportExtra(Number(e.target.value))}
              className="w-full max-w-xs accent-gold"
            />
          </div>
        </div>
      )}
    </CadreBloc>
  );
}
