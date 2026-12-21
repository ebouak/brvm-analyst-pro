'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { MapPin } from 'lucide-react';
import { fmtFcfa, fmtNumber, fmtPctSigne } from '@/lib/format';
import {
  AFRIQUE_FOND,
  PAYS_UEMOA,
  UEMOA_VIEWBOX,
  normaliserPaysUemoa,
  type CodePaysUemoa,
} from '@/lib/dashboard/uemoa';
import { CadreBloc } from './Cadre';

export interface ActionPays {
  code: string;
  designation: string | null;
  cours_jour: number | null;
  variation_pct: number | null;
  pays: string | null;
}

export interface PositionPays {
  code: string;
  valeur: number;
}

interface PaysStats {
  code: CodePaysUemoa;
  nom: string;
  actions: ActionPays[];
  perfMoyenne: number | null;
  valeurPortefeuille: number;
  poidsPortefeuille: number;
}

export default function BlocCarteUemoa({
  dateSeance,
  actions,
  positions,
}: {
  dateSeance: string;
  actions: ActionPays[];
  positions: PositionPays[];
}) {
  const aPortefeuille = positions.some((p) => p.valeur > 0);
  const [mode, setMode] = useState<'marche' | 'portefeuille'>(aPortefeuille ? 'portefeuille' : 'marche');
  const [survol, setSurvol] = useState<CodePaysUemoa | null>(null);

  const parPays = useMemo(() => {
    const posMap = new Map<string, number>();
    let totalPortefeuille = 0;
    for (const p of positions) {
      const code = p.code.trim().toUpperCase();
      posMap.set(code, (posMap.get(code) ?? 0) + p.valeur);
      totalPortefeuille += p.valeur;
    }

    const groupes = new Map<CodePaysUemoa, ActionPays[]>();
    for (const p of PAYS_UEMOA) groupes.set(p.code, []);
    for (const a of actions) {
      const codePays = normaliserPaysUemoa(a.pays);
      if (codePays) groupes.get(codePays)!.push(a);
    }

    const map = new Map<CodePaysUemoa, PaysStats>();
    for (const meta of PAYS_UEMOA) {
      const liste = (groupes.get(meta.code) ?? []).sort((x, y) => (y.variation_pct ?? -999) - (x.variation_pct ?? -999));
      const vars = liste.map((x) => x.variation_pct).filter((v): v is number => v != null && Number.isFinite(v));
      const perfMoyenne = vars.length > 0 ? vars.reduce((s, v) => s + v, 0) / vars.length : null;
      const valeurPortefeuille = liste.reduce((s, a) => s + (posMap.get(a.code.trim().toUpperCase()) ?? 0), 0);
      const poidsPortefeuille = totalPortefeuille > 0 ? (valeurPortefeuille / totalPortefeuille) * 100 : 0;
      map.set(meta.code, {
        code: meta.code,
        nom: meta.nom,
        actions: liste,
        perfMoyenne,
        valeurPortefeuille,
        poidsPortefeuille,
      });
    }
    return map;
  }, [actions, positions]);

  const defautSelection = useMemo<CodePaysUemoa>(() => {
    if (aPortefeuille) {
      const meilleur = [...parPays.values()].sort((a, b) => b.valeurPortefeuille - a.valeurPortefeuille)[0];
      if (meilleur && meilleur.valeurPortefeuille > 0) return meilleur.code;
    }
    return 'CI';
  }, [aPortefeuille, parPays]);

  const [selection, setSelection] = useState<CodePaysUemoa>(defautSelection);
  const actif = parPays.get(selection) ?? parPays.get('CI')!;

  const couleurPays = (st: PaysStats, estSel: boolean, estSurv: boolean): string => {
    if (mode === 'portefeuille') {
      if (st.valeurPortefeuille > 0) {
        const intensite = Math.min(1, 0.35 + st.poidsPortefeuille / 130);
        const alpha = estSel ? Math.min(0.68, intensite + 0.16) : estSurv ? intensite + 0.08 : intensite;
        return `rgba(214, 178, 94, ${alpha.toFixed(2)})`;
      }
      if (estSel) return 'rgba(42, 78, 64, 0.88)';
      if (estSurv) return 'rgba(35, 68, 55, 0.82)';
      return 'rgba(26, 52, 42, 0.72)';
    }
    if (st.actions.length === 0) {
      return estSel ? 'rgba(42, 78, 64, 0.72)' : 'rgba(22, 42, 34, 0.62)';
    }
    if (st.perfMoyenne == null) {
      return estSel ? 'rgba(148, 163, 184, 0.30)' : 'rgba(148, 163, 184, 0.18)';
    }
    if (st.perfMoyenne > 0.05) {
      return estSel ? 'rgba(16, 185, 129, 0.56)' : estSurv ? 'rgba(16, 185, 129, 0.42)' : 'rgba(16, 185, 129, 0.30)';
    }
    if (st.perfMoyenne < -0.05) {
      return estSel ? 'rgba(239, 68, 68, 0.50)' : estSurv ? 'rgba(239, 68, 68, 0.36)' : 'rgba(239, 68, 68, 0.26)';
    }
    return estSel ? 'rgba(56, 189, 248, 0.40)' : estSurv ? 'rgba(56, 189, 248, 0.30)' : 'rgba(56, 189, 248, 0.20)';
  };

  // Dessine les pays non sélectionnés en premier, puis le sélectionné au-dessus pour un contour net
  const paysOrdonnes = useMemo(
    () => [...PAYS_UEMOA].sort((a, b) => (a.code === selection ? 1 : b.code === selection ? -1 : 0)),
    [selection],
  );

  return (
    <CadreBloc
      id="bloc-uemoa"
      titre="Carte UEMOA · Où travaille le capital"
      dateReference={dateSeance}
      legendeDate="Séance du"
      lien={{ href: '/actions', label: 'Toutes les valeurs' }}
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted">
          8 pays, 1 marché boursier régional — cliquez sur un État membre pour explorer ses sociétés cotées.
        </p>
        {aPortefeuille && (
          <div className="inline-flex rounded-xl border border-border bg-bg p-0.5" role="tablist">
            {(
              [
                { id: 'portefeuille', label: 'Mon portefeuille' },
                { id: 'marche', label: 'Marché BRVM' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={mode === t.id}
                onClick={() => setMode(t.id)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                  mode === t.id ? 'bg-surface text-ivory' : 'text-faint hover:text-muted'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="grid gap-5 lg:grid-cols-12 lg:items-stretch">
        {/* Carte géographique sur fond du continent africain */}
        <div className="flex flex-col justify-between rounded-xl border border-border/80 bg-gradient-to-b from-[#0d1612] via-[#09110e] to-[#070b0a] p-2.5 lg:col-span-7">
          <div className="relative overflow-hidden rounded-lg">
            <svg
              viewBox={UEMOA_VIEWBOX}
              className="h-auto w-full select-none"
              role="img"
              aria-label="Carte géographique des 8 pays de l'UEMOA sur fond du continent africain"
            >
              <defs>
                <radialGradient id="uemoa-aura" cx="44%" cy="54%" r="55%">
                  <stop offset="0%" stopColor="rgba(214, 178, 94, 0.14)" />
                  <stop offset="55%" stopColor="rgba(26, 62, 48, 0.10)" />
                  <stop offset="100%" stopColor="rgba(7, 11, 10, 0)" />
                </radialGradient>
                <filter id="uemoa-sel-glow" x="-15%" y="-15%" width="130%" height="130%">
                  <feDropShadow dx="0" dy="0" stdDeviation="3.2" floodColor="#d6b25e" floodOpacity="0.45" />
                </filter>
              </defs>

              <rect width="640" height="420" fill="url(#uemoa-aura)" />

              {/* Calque 1 : Continent africain environnant en filigrane */}
              <g aria-hidden="true" className="pointer-events-none">
                {AFRIQUE_FOND.map((pays) => (
                  <path
                    key={pays.code}
                    d={pays.path}
                    fill="rgba(34, 54, 46, 0.25)"
                    stroke="rgba(148, 163, 184, 0.15)"
                    strokeWidth="0.7"
                    strokeLinejoin="round"
                  />
                ))}
              </g>

              {/* Calque 2 : Les 8 États membres de l'UEMOA */}
              <g>
                {paysOrdonnes.map((meta) => {
                  const st = parPays.get(meta.code)!;
                  const estSel = selection === meta.code;
                  const estSurv = survol === meta.code;
                  const fill = couleurPays(st, estSel, estSurv);
                  return (
                    <path
                      key={meta.code}
                      d={meta.path}
                      role="button"
                      tabIndex={0}
                      aria-label={`${meta.nom} : ${st.actions.length} valeur${st.actions.length > 1 ? 's' : ''}`}
                      onClick={() => setSelection(meta.code)}
                      onMouseEnter={() => setSurvol(meta.code)}
                      onMouseLeave={() => setSurvol((prev) => (prev === meta.code ? null : prev))}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelection(meta.code);
                        }
                      }}
                      fill={fill}
                      stroke={estSel ? '#f0cf7b' : estSurv ? 'rgba(229, 196, 112, 0.85)' : 'rgba(214, 178, 94, 0.52)'}
                      strokeWidth={estSel ? 1.85 : estSurv ? 1.25 : 0.9}
                      strokeLinejoin="round"
                      filter={estSel ? 'url(#uemoa-sel-glow)' : undefined}
                      className="cursor-pointer transition-colors duration-150 focus:outline-none"
                    />
                  );
                })}
              </g>

              {/* Calque 3 : Traits de rappel et étiquettes lisibles */}
              <g aria-hidden="true" className="pointer-events-none">
                {PAYS_UEMOA.map((meta) => {
                  const st = parPays.get(meta.code)!;
                  const estSel = selection === meta.code;
                  const anchor = meta.alignement ?? 'middle';

                  let sousLigne = st.actions.length > 0 ? `${st.actions.length} val.` : '—';
                  let couleurMetric = '#94a3b8';
                  if (mode === 'portefeuille' && st.poidsPortefeuille > 0) {
                    sousLigne = `${fmtNumber(st.poidsPortefeuille, 0)} %`;
                    couleurMetric = '#f0cf7b';
                  } else if (mode === 'marche' && st.perfMoyenne != null) {
                    sousLigne = fmtPctSigne(st.perfMoyenne);
                    couleurMetric =
                      st.perfMoyenne > 0.05 ? '#34d399' : st.perfMoyenne < -0.05 ? '#f87171' : '#94a3b8';
                  }

                  return (
                    <g key={`lbl-${meta.code}`}>
                      {meta.repere && (
                        <>
                          <line
                            x1={meta.cx}
                            y1={meta.cy}
                            x2={meta.labelX + (anchor === 'end' ? 4 : anchor === 'start' ? -4 : 0)}
                            y2={meta.labelY - 3}
                            stroke={estSel ? '#f0cf7b' : 'rgba(214, 178, 94, 0.55)'}
                            strokeWidth="0.85"
                          />
                          <circle
                            cx={meta.cx}
                            cy={meta.cy}
                            r="1.9"
                            fill={estSel ? '#f0cf7b' : '#d6b25e'}
                          />
                        </>
                      )}
                      <text
                        x={meta.labelX}
                        y={meta.labelY}
                        textAnchor={anchor}
                        fill={estSel ? '#ffffff' : '#f1f5f9'}
                        fontSize={meta.code === 'NE' || meta.code === 'ML' ? '9.5' : '8.2'}
                        fontWeight={estSel ? '700' : '600'}
                        letterSpacing="0.06em"
                        paintOrder="stroke"
                        stroke="#070c0a"
                        strokeWidth="2.6"
                        strokeLinejoin="round"
                      >
                        {meta.nomCourt}
                      </text>
                      <text
                        x={meta.labelX}
                        y={meta.labelY + 11}
                        textAnchor={anchor}
                        fill={couleurMetric}
                        fontSize="8"
                        fontWeight="600"
                        paintOrder="stroke"
                        stroke="#070c0a"
                        strokeWidth="2.4"
                        strokeLinejoin="round"
                      >
                        {sousLigne}
                      </text>
                    </g>
                  );
                })}
              </g>
            </svg>
          </div>

          {/* Barre de sélection rapide + légende discrète */}
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-border/50 pt-2.5">
            <div className="flex flex-wrap gap-1">
              {PAYS_UEMOA.map((meta) => {
                const st = parPays.get(meta.code)!;
                const estSel = selection === meta.code;
                return (
                  <button
                    key={meta.code}
                    type="button"
                    onClick={() => setSelection(meta.code)}
                    className={`rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors ${
                      estSel
                        ? 'border-gold/70 bg-gold/15 text-gold'
                        : st.valeurPortefeuille > 0 && mode === 'portefeuille'
                          ? 'border-gold/30 bg-bg/60 text-ivory hover:border-gold/50'
                          : 'border-border/60 bg-bg/40 text-muted hover:text-ivory'
                    }`}
                  >
                    {meta.code}
                  </button>
                );
              })}
            </div>
            <span className="text-[10.5px] text-faint">
              {mode === 'portefeuille' ? 'Or = pays investis' : 'Vert = hausse · Rouge = baisse'}
            </span>
          </div>
        </div>

        {/* Panneau détail du pays sélectionné */}
        <div className="flex flex-col justify-between rounded-xl border border-border/70 bg-bg/40 p-4 lg:col-span-5">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-2 border-b border-border/50 pb-3">
              <div>
                <p className="flex items-center gap-1.5 text-sm font-semibold text-ivory">
                  <MapPin size={14} className="text-gold" aria-hidden />
                  {actif.nom} ({actif.code})
                </p>
                <p className="mt-0.5 text-xs text-muted">
                  {actif.actions.length} société{actif.actions.length > 1 ? 's' : ''} cotée{actif.actions.length > 1 ? 's' : ''} renseignée{actif.actions.length > 1 ? 's' : ''}
                </p>
              </div>
              {actif.perfMoyenne != null && (
                <span
                  className={`tabular rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                    actif.perfMoyenne > 0
                      ? 'border-up/40 bg-up/10 text-up'
                      : actif.perfMoyenne < 0
                        ? 'border-down/40 bg-down/10 text-down'
                        : 'border-border text-muted'
                  }`}
                >
                  {fmtPctSigne(actif.perfMoyenne)}
                </span>
              )}
            </div>

            {aPortefeuille && (
              <div className="flex items-center justify-between rounded-lg border border-border/50 bg-surface/60 px-3 py-2 text-xs">
                <span className="text-muted">Votre exposition</span>
                <span className="tabular font-semibold text-gold">
                  {actif.valeurPortefeuille > 0
                    ? `${fmtFcfa(actif.valeurPortefeuille)} FCFA (${fmtNumber(actif.poidsPortefeuille, 1)} %)`
                    : 'Aucune position'}
                </span>
              </div>
            )}

            {actif.actions.length === 0 ? (
              <p className="py-4 text-xs text-muted">
                Aucune société cotée directement rattachée à ce pays dans le référentiel actif.
              </p>
            ) : (
              <ul className="max-h-56 divide-y divide-border/40 overflow-y-auto pr-1 text-xs">
                {actif.actions.slice(0, 8).map((a) => (
                  <li key={a.code} className="flex items-center justify-between gap-2 py-2 first:pt-0 last:pb-0">
                    <Link href={`/actions/${a.code}`} className="min-w-0 flex-1 hover:text-accent-ink">
                      <span className="font-semibold text-ivory">{a.code}</span>
                      {a.designation && (
                        <span className="ml-2 truncate text-[11px] text-faint">{a.designation}</span>
                      )}
                    </Link>
                    <span className="tabular text-muted">
                      {a.cours_jour != null ? fmtFcfa(a.cours_jour) : '—'}
                    </span>
                    <span
                      className={`tabular w-14 text-right font-medium ${
                        (a.variation_pct ?? 0) > 0
                          ? 'text-up'
                          : (a.variation_pct ?? 0) < 0
                            ? 'text-down'
                            : 'text-muted'
                      }`}
                    >
                      {a.variation_pct != null ? fmtPctSigne(a.variation_pct) : '—'}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </CadreBloc>
  );
}
