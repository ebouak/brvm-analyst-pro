'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts';
import { createClient } from '@/lib/supabase/client';
import type { PortfolioState } from '@/lib/portfolio/derive';
import { projectPortfolioDividends, type DividendRecord } from '@/lib/portfolio/dividendsProjection';
import { fmtFcfa, fmtDateCourte } from '@/lib/format';
import { chartTheme } from '@/lib/chartTheme';

const GOAL_STORAGE_KEY = 'westbourse_objectif_rente_mensuelle';

interface Props {
  state: PortfolioState | null;
  isLoading?: boolean;
}

export default function PortfolioDividends({ state, isLoading = false }: Props) {
  const [dividends, setDividends] = useState<DividendRecord[]>([]);
  const [loadingDiv, setLoadingDiv] = useState(true);
  const [tauxIrvmPct, setTauxIrvmPct] = useState(12);
  const [objectifMensuel, setObjectifMensuel] = useState<number>(100_000);
  const [theme, setTheme] = useState(() => chartTheme());

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(GOAL_STORAGE_KEY);
      if (saved && Number(saved) > 0) setObjectifMensuel(Number(saved));
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    const refresh = () => setTheme(chartTheme());
    refresh();
    const obs = new MutationObserver(refresh);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] });
    return () => obs.disconnect();
  }, []);

  const codes = useMemo(
    () => (state?.positions ?? []).filter((p) => !p.isLiquidites).map((p) => p.code),
    [state],
  );

  useEffect(() => {
    if (codes.length === 0) {
      setDividends([]);
      setLoadingDiv(false);
      return;
    }
    const sb = createClient();
    let cancelled = false;
    (async () => {
      setLoadingDiv(true);
      const { data } = await sb
        .from('dividends')
        .select('code, exercice, ex_date, payment_date, montant, base_fiscale')
        .in('code', codes)
        .order('exercice', { ascending: false })
        .limit(500);
      if (!cancelled) {
        setDividends((data ?? []) as DividendRecord[]);
        setLoadingDiv(false);
      }
    })();
    return () => { cancelled = true; };
  }, [codes]);

  const projection = useMemo(() => {
    if (!state) return null;
    return projectPortfolioDividends(state.positions, dividends, { tauxIrvmPct });
  }, [state, dividends, tauxIrvmPct]);

  const exportCsvFiscal = () => {
    if (!projection) return;
    const header = ['Code', 'Quantite', 'Exercice', 'Dividende_Unitaire_FCFA', 'Base_Fiscale', 'Brut_Annuel_FCFA', 'IRVM_Retenu_FCFA', 'Net_Annuel_FCFA', 'Yield_PRU_Pct', 'Yield_Actuel_Pct'];
    const rows = projection.lignes.map((l) => [
      l.code,
      l.quantite,
      l.exerciceRef ?? '',
      Math.round(l.montantUnitaire),
      l.baseFiscale,
      Math.round(l.annuelBrut),
      Math.round(l.annuelBrut - l.annuelNet),
      Math.round(l.annuelNet),
      l.yieldOnCostPct != null ? l.yieldOnCostPct.toFixed(2) : '',
      l.yieldActuelPct != null ? l.yieldActuelPct.toFixed(2) : '',
    ]);
    const csv = '\uFEFF' + [header, ...rows].map((r) => r.join(';')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bilan-fiscal-dividendes-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const updateObjectif = (val: string) => {
    const n = Math.max(0, Number(val) || 0);
    setObjectifMensuel(n);
    try {
      window.localStorage.setItem(GOAL_STORAGE_KEY, String(n));
    } catch {
      // ignore
    }
  };

  if (isLoading || loadingDiv) {
    return <div className="h-64 bg-elevated rounded-md animate-pulse" />;
  }

  if (!state || state.positions.filter((p) => !p.isLiquidites).length === 0) {
    return (
      <div className="border-t border-b border-border py-10 text-center text-muted text-sm">
        Ajoutez des actions dans « Mon portefeuille » pour projeter vos dividendes et votre rente mensuelle.
      </div>
    );
  }

  if (!projection) return null;
  const pctObjectif = objectifMensuel > 0 ? Math.min(100, (projection.mensuelNetMoyen / objectifMensuel) * 100) : 0;

  return (
    <div className="space-y-8">
      {/* Bandeau de métriques à plat */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border-b border-border">
        <Metric label="Revenu annuel net estimé" value={fmtFcfa(projection.annuelNet)} note={`Brut publié : ${fmtFcfa(projection.annuelBrut)}`} accent />
        <Metric label="Moyenne mensuelle nette" value={fmtFcfa(projection.mensuelNetMoyen)} note={`${projection.positionsCouvertes} lignes sur ${projection.positionsActions} couvertes`} divider />
        <Metric
          label="Rendement sur PRU"
          value={projection.yieldOnCostGlobalPct != null ? `${projection.yieldOnCostGlobalPct.toFixed(2)} %` : '—'}
          note="Base nette"
          divider
        />
        <Metric
          label="Rendement au cours actuel"
          value={projection.yieldActuelGlobalPct != null ? `${projection.yieldActuelGlobalPct.toFixed(2)} %` : '—'}
          note="Base nette"
          divider
        />
      </div>

      {/* Calendrier mensuel + Objectif de rente */}
      <div className="grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h3 className="font-display text-xl font-medium text-ivory">Encaissements mensuels estimés</h3>
            <div className="inline-flex border border-border rounded-md overflow-hidden" role="group" aria-label="Hypothèse fiscale IRVM">
              {[0, 10, 12, 15].map((t) => (
                <button
                  key={t}
                  type="button"
                  aria-pressed={tauxIrvmPct === t}
                  onClick={() => setTauxIrvmPct(t)}
                  className={`px-3 py-1 text-xs font-mono border-r border-border last:border-r-0 transition-colors ${
                    tauxIrvmPct === t ? 'bg-elevated text-ivory font-semibold' : 'text-muted hover:text-ivory'
                  }`}
                >
                  {t} %
                </button>
              ))}
            </div>
          </div>
          <div className="border-b border-border pb-4" style={{ height: 220 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={projection.calendrierMensuel} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={theme.border} vertical={false} />
                <XAxis dataKey="label" tick={{ fill: theme.muted, fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: theme.muted, fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{ background: theme.surface, border: `1px solid ${theme.border}`, borderRadius: 6, color: theme.ivory, fontSize: 12 }}
                  formatter={(v: number) => [fmtFcfa(v), 'Net estimé']}
                />
                <Bar dataKey="net" fill={theme.up} radius={[2, 2, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="text-xs text-muted">
            L&apos;IRVM s&apos;applique uniquement aux dividendes publiés en brut ou de base inconnue.
          </p>
        </div>

        <div className="lg:col-span-5 space-y-6">
          <div className="space-y-3">
            <h3 className="font-display text-xl font-medium text-ivory">Objectif de rente mensuelle</h3>
            <div className="border border-border rounded-md bg-surface p-5 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs text-muted">Cible mensuelle (FCFA)</span>
                <input
                  type="number"
                  min={0}
                  step={10000}
                  value={objectifMensuel}
                  onChange={(e) => updateObjectif(e.target.value)}
                  className="tabular w-36 rounded-md border border-border bg-bg px-3 py-1.5 text-right text-sm text-ivory focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                />
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-sm bg-border">
                <div className="h-full bg-up" style={{ width: `${pctObjectif}%` }} />
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="tabular text-muted">{fmtFcfa(projection.mensuelNetMoyen)}</span>
                <span className="tabular font-medium text-up">{pctObjectif.toFixed(1)} % atteint</span>
              </div>
            </div>
          </div>

          {projection.aVenir.length > 0 && (
            <div className="space-y-2">
              <h3 className="font-display text-xl font-medium text-ivory">Prochaines échéances</h3>
              <div className="divide-y divide-border">
                {projection.aVenir.slice(0, 5).map((evt, idx) => (
                  <div key={`${evt.code}-${evt.type}-${evt.date}-${idx}`} className="flex items-center justify-between py-2.5 text-sm">
                    <span>
                      <strong className="text-ivory">{evt.code}</strong>
                      <span className="text-muted">, {evt.type.toLowerCase()} le {fmtDateCourte(evt.date)}</span>
                    </span>
                    <span className="tabular text-xs">
                      <span className="text-muted">J−{evt.joursRestants}</span>{' '}
                      <span className="text-up font-medium">({fmtFcfa(evt.montantTotalEstime)})</span>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Détail par ligne */}
      <div className="overflow-x-auto">
        <div className="flex flex-wrap items-baseline justify-between gap-3 mb-3">
          <h3 className="font-display text-xl font-medium text-ivory">Détail par ligne</h3>
          <button
            type="button"
            onClick={exportCsvFiscal}
            className="rounded-md border border-border bg-surface px-3 py-1.5 text-xs font-medium text-ivory hover:border-accent transition-colors active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            Exporter le bilan fiscal (CSV)
          </button>
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs text-muted font-medium">
              <th className="py-2.5 pr-3">Valeur</th>
              <th className="py-2.5 px-3 text-right">Quantité</th>
              <th className="py-2.5 px-3 text-right">Exercice</th>
              <th className="py-2.5 px-3 text-right">Dividende / titre</th>
              <th className="py-2.5 px-3 text-right">Net annuel</th>
              <th className="py-2.5 px-3 text-right">Rendement PRU</th>
              <th className="py-2.5 pl-3 text-right">Rendement actuel</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/70">
            {projection.lignes.map((l) => (
              <tr key={l.code}>
                <td className="py-3 pr-3 font-medium text-ivory">{l.code}</td>
                <td className="py-3 px-3 text-right tabular">{l.quantite}</td>
                <td className="py-3 px-3 text-right tabular text-muted">{l.exerciceRef ?? '—'}</td>
                <td className="py-3 px-3 text-right tabular">
                  {fmtFcfa(l.montantUnitaire)} <span className="text-xs text-muted">({l.baseFiscale})</span>
                </td>
                <td className="py-3 px-3 text-right tabular font-medium text-up">{fmtFcfa(l.annuelNet)}</td>
                <td className="py-3 px-3 text-right tabular">{l.yieldOnCostPct != null ? `${l.yieldOnCostPct.toFixed(2)} %` : '—'}</td>
                <td className="py-3 pl-3 text-right tabular">{l.yieldActuelPct != null ? `${l.yieldActuelPct.toFixed(2)} %` : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Metric({ label, value, note, accent, divider }: { label: string; value: string; note?: string; accent?: boolean; divider?: boolean }) {
  return (
    <div className={`py-4 pr-5 ${divider ? 'lg:pl-5 lg:border-l lg:border-border' : ''}`}>
      <p className="text-xs text-muted mb-1">{label}</p>
      <p className={`tabular text-xl font-medium ${accent ? 'text-up' : 'text-ivory'}`}>{value}</p>
      {note && <p className="mt-1 text-xs text-muted">{note}</p>}
    </div>
  );
}
