'use client';

import { useEffect, useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import type { PortfolioState } from '@/lib/portfolio/derive';
import { computePortfolioXRay, type XRayPositionInput } from '@/lib/portfolio/xray';
import { fmtFcfa } from '@/lib/format';

interface Props {
  state: PortfolioState | null;
  isLoading?: boolean;
}

export default function PortfolioXRay({ state, isLoading = false }: Props) {
  const [extraLoading, setExtraLoading] = useState(true);
  const [meta, setMeta] = useState<{
    pays: Map<string, string | null>;
    beta: Map<string, number | null>;
    liq: Map<string, number | null>;
    sig: Map<string, number | null>;
  }>({ pays: new Map(), beta: new Map(), liq: new Map(), sig: new Map() });

  const codes = useMemo(
    () => (state?.positions ?? []).filter((p) => !p.isLiquidites).map((p) => p.code),
    [state],
  );

  useEffect(() => {
    if (codes.length === 0) {
      setExtraLoading(false);
      return;
    }
    const sb = createClient();
    let cancelled = false;
    (async () => {
      setExtraLoading(true);
      const [instrRes, actRes, liqRes, sigRes] = await Promise.all([
        sb.from('brvm_instruments').select('code, pays').in('code', codes),
        sb.from('brvm_actions_daily').select('code, beta_1an, date_marche').in('code', codes).order('date_marche', { ascending: false }).limit(200),
        sb.from('liquidity_daily').select('code, valeur_moyenne_30j, date_marche').in('code', codes).order('date_marche', { ascending: false }).limit(200),
        sb.from('signals_daily').select('code, score_total, date_marche').in('code', codes).order('date_marche', { ascending: false }).limit(200),
      ]);

      const pays = new Map<string, string | null>();
      for (const r of (instrRes.data ?? []) as Array<{ code: string; pays: string | null }>) {
        pays.set(r.code, r.pays);
      }
      const beta = new Map<string, number | null>();
      for (const r of (actRes.data ?? []) as Array<{ code: string; beta_1an: number | null }>) {
        if (!beta.has(r.code)) beta.set(r.code, r.beta_1an);
      }
      const liq = new Map<string, number | null>();
      for (const r of (liqRes.data ?? []) as Array<{ code: string; valeur_moyenne_30j: number | null }>) {
        if (!liq.has(r.code)) liq.set(r.code, r.valeur_moyenne_30j);
      }
      const sig = new Map<string, number | null>();
      for (const r of (sigRes.data ?? []) as Array<{ code: string; score_total: number | null }>) {
        if (!sig.has(r.code)) sig.set(r.code, r.score_total);
      }

      if (!cancelled) {
        setMeta({ pays, beta, liq, sig });
        setExtraLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [codes]);

  const xray = useMemo(() => {
    if (!state) return null;
    const inputs: XRayPositionInput[] = state.positions.map((p) => ({
      code: p.code,
      quantite: p.quantite,
      pru: p.pru,
      cours: p.cours,
      valeur: p.valeur,
      secteur: p.secteur,
      pays: meta.pays.get(p.code) ?? null,
      beta1an: meta.beta.get(p.code) ?? null,
      valeurMoyenne30j: meta.liq.get(p.code) ?? null,
      signalScore: meta.sig.get(p.code) ?? null,
      isLiquidites: p.isLiquidites,
    }));
    return computePortfolioXRay(inputs);
  }, [state, meta]);

  if (isLoading || extraLoading) {
    return <div className="h-64 bg-elevated rounded-md animate-pulse" />;
  }
  if (!state || !xray || state.positions.length === 0) {
    return (
      <div className="border-t border-b border-border py-10 text-center text-muted text-sm">
        Ajoutez des positions pour lancer l&apos;analyse de risque et de liquidité.
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Bandeau de métriques à plat */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border-b border-border">
        <Metric label="Score de santé" value={xray.scoreSante != null ? `${xray.scoreSante} / 100` : '—'} note="Pondéré par les signaux du jour" />
        <Metric label="Concentration (HHI)" value={xray.hhi.toFixed(2)} note={xray.hhi > 0.25 ? 'Au-dessus du repère de 0,25' : 'Portefeuille diversifié'} warn={xray.hhi > 0.25} divider />
        <Metric label="Bêta pondéré" value={xray.betaPondere != null ? xray.betaPondere.toFixed(2) : '—'} note={`${xray.nbTitresBetaReel} titre(s) avec bêta calculé`} divider />
        <Metric
          label="Délai de sortie maximal"
          value={xray.seancesSortieMax != null ? `${xray.seancesSortieMax} séance${xray.seancesSortieMax > 1 ? 's' : ''}` : '—'}
          note="À 20 % des échanges moyens"
          divider
        />
      </div>

      {/* Simulation de baisse + Points d'attention */}
      <div className="grid gap-8 lg:grid-cols-2">
        <div className="overflow-x-auto">
          <div className="flex items-baseline justify-between mb-3">
            <h3 className="font-display text-xl font-medium text-ivory">Simulation de baisse du marché</h3>
            <span className="text-xs text-muted">Liquidités préservées</span>
          </div>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted font-medium">
                <th className="py-2.5 pr-3">Scénario</th>
                <th className="py-2.5 px-3 text-right">Impact estimé</th>
                <th className="py-2.5 px-3 text-right">Part</th>
                <th className="py-2.5 pl-3 text-right">Solde restant</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {xray.scenarios.map((sc) => (
                <tr key={sc.id}>
                  <td className="py-3 pr-3 text-ivory">{sc.label}</td>
                  <td className="py-3 px-3 text-right tabular text-down">{fmtFcfa(sc.perteEstimeeFcfa)}</td>
                  <td className="py-3 px-3 text-right tabular text-down">{sc.perteEstimeePct.toFixed(1)} %</td>
                  <td className="py-3 pl-3 text-right tabular">{fmtFcfa(sc.valeurApresChoc)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div>
          <h3 className="font-display text-xl font-medium text-ivory mb-3">Points d&apos;attention</h3>
          <div className="divide-y divide-border">
            {xray.priorites.map((p, i) => (
              <div key={i} className="py-3.5 first:pt-1">
                <div className="flex items-baseline justify-between gap-3 mb-1">
                  <span className="font-medium text-ivory text-sm">{p.titre}</span>
                  <span className={`text-xs font-medium ${
                    p.niveau === 'alerte' ? 'text-down' : p.niveau === 'attention' ? 'text-amber-300' : 'text-muted'
                  }`}>
                    {p.niveau === 'alerte' ? 'Alerte' : p.niveau === 'attention' ? 'Attention' : 'Note'}
                  </span>
                </div>
                <p className="text-xs text-muted leading-relaxed">{p.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Liquidité par ligne + Exposition pays */}
      <div className="grid gap-8 lg:grid-cols-2">
        <div>
          <h3 className="font-display text-xl font-medium text-ivory mb-3">Liquidité de sortie par ligne</h3>
          <div className="divide-y divide-border text-sm">
            {xray.liquiditeLignes.map((l) => (
              <div key={l.code} className="flex items-center justify-between py-2.5">
                <span>
                  <strong className="text-ivory">{l.code}</strong>
                  <span className="ml-2 text-xs text-muted tabular">{fmtFcfa(l.valeur)}</span>
                </span>
                <span className="tabular text-xs">
                  <span className="text-muted mr-3">
                    {l.seancesSortie != null ? `${l.seancesSortie} séance${l.seancesSortie > 1 ? 's' : ''}` : 'N/D'}
                  </span>
                  <span className={
                    l.statut === 'fluide' ? 'text-up'
                      : l.statut === 'modere' ? 'text-amber-300'
                        : l.statut === 'tendu' ? 'text-down'
                          : 'text-muted'
                  }>
                    {l.statut === 'modere' ? 'Modéré' : l.statut.charAt(0).toUpperCase() + l.statut.slice(1)}
                  </span>
                </span>
              </div>
            ))}
          </div>
        </div>

        <div>
          <h3 className="font-display text-xl font-medium text-ivory mb-3">Répartition par pays</h3>
          <div className="space-y-4">
            {xray.paysBreakdown.map((row) => (
              <div key={row.pays} className="space-y-1.5">
                <div className="flex items-baseline justify-between text-sm">
                  <span className="text-ivory">{row.pays}</span>
                  <span className="tabular text-xs text-muted">{row.pct.toFixed(1)} % ({fmtFcfa(row.valeur)})</span>
                </div>
                <div className="h-1.5 w-full rounded-sm bg-border overflow-hidden">
                  <div className="h-full bg-accent" style={{ width: `${Math.min(100, row.pct)}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function Metric({ label, value, note, warn, divider }: { label: string; value: string; note?: string; warn?: boolean; divider?: boolean }) {
  return (
    <div className={`py-4 pr-5 ${divider ? 'lg:pl-5 lg:border-l lg:border-border' : ''}`}>
      <p className="text-xs text-muted mb-1">{label}</p>
      <p className={`tabular text-xl font-medium ${warn ? 'text-amber-300' : 'text-ivory'}`}>{value}</p>
      {note && <p className="mt-1 text-xs text-muted">{note}</p>}
    </div>
  );
}
