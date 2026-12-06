'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { MapPin } from 'lucide-react';
import { fmtFcfa, fmtNumber, fmtPctSigne } from '@/lib/format';
import { PAYS_UEMOA, normaliserPaysUemoa, type CodePaysUemoa } from '@/lib/dashboard/uemoa';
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

  const couleurPays = (st: PaysStats, estSel: boolean): string => {
    if (mode === 'portefeuille') {
      if (st.valeurPortefeuille > 0) {
        return estSel ? 'rgba(214, 178, 94, 0.55)' : 'rgba(214, 178, 94, 0.30)';
      }
      return estSel ? 'rgba(148, 163, 184, 0.18)' : 'rgba(148, 163, 184, 0.08)';
    }
    if (st.actions.length === 0) return 'rgba(148, 163, 184, 0.07)';
    if (st.perfMoyenne == null) return 'rgba(148, 163, 184, 0.16)';
    if (st.perfMoyenne > 0.05) return estSel ? 'rgba(16, 185, 129, 0.50)' : 'rgba(16, 185, 129, 0.26)';
    if (st.perfMoyenne < -0.05) return estSel ? 'rgba(239, 68, 68, 0.45)' : 'rgba(239, 68, 68, 0.24)';
    return estSel ? 'rgba(56, 189, 248, 0.35)' : 'rgba(56, 189, 248, 0.18)';
  };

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
          Cliquez sur un pays de l&apos;UEMOA pour explorer ses sociétés cotées et votre exposition.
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

      <div className="grid gap-5 lg:grid-cols-12 lg:items-center">
        {/* Carte vectorielle interactive des 8 pays */}
        <div className="rounded-xl border border-border/70 bg-bg/50 p-3 lg:col-span-7">
          <svg
            viewBox="0 0 560 340"
            className="h-auto w-full select-none"
            role="img"
            aria-label="Carte interactive des 8 pays de l'UEMOA"
          >
            {PAYS_UEMOA.map((meta) => {
              const st = parPays.get(meta.code)!;
              const estSel = selection === meta.code;
              const fill = couleurPays(st, estSel);
              return (
                <g
                  key={meta.code}
                  role="button"
                  tabIndex={0}
                  aria-label={`${meta.nom} : ${st.actions.length} valeur${st.actions.length > 1 ? 's' : ''}`}
                  onClick={() => setSelection(meta.code)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelection(meta.code);
                    }
                  }}
                  className="cursor-pointer focus:outline-none"
                >
                  <path
                    d={meta.path}
                    fill={fill}
                    stroke={estSel ? '#d6b25e' : 'rgba(255,255,255,0.18)'}
                    strokeWidth={estSel ? 2.2 : 1.1}
                    className="transition-all duration-150 hover:opacity-90"
                  />
                  <text
                    x={meta.cx}
                    y={meta.cy - 2}
                    textAnchor="middle"
                    fill="#f8fafc"
                    fontSize="11"
                    fontWeight={estSel ? '700' : '600'}
                  >
                    {meta.code}
                  </text>
                  <text
                    x={meta.cx}
                    y={meta.cy + 11}
                    textAnchor="middle"
                    fill="#94a3b8"
                    fontSize="9"
                  >
                    {mode === 'portefeuille' && st.poidsPortefeuille > 0
                      ? `${fmtNumber(st.poidsPortefeuille, 0)} %`
                      : st.actions.length > 0
                        ? `${st.actions.length} val.`
                        : '—'}
                  </text>
                </g>
              );
            })}
          </svg>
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
              <ul className="max-h-52 divide-y divide-border/40 overflow-y-auto pr-1 text-xs">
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
