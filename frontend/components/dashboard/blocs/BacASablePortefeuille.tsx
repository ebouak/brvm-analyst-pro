'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { Coins, Compass, Layers, Sparkles } from 'lucide-react';
import { fmtFcfa, fmtFcfaSigne, fmtNumber, fmtPctSigne } from '@/lib/format';
import {
  PROFILS_MODELES,
  construireSimulationModele,
  type IdProfilModele,
  type TitreModeleInput,
} from '@/lib/dashboard/bacASable';
import { CadreBloc } from './Cadre';

const MONTANTS_PRESETS = [
  { label: '1 M', valeur: 1_000_000 },
  { label: '5 M', valeur: 5_000_000 },
  { label: '10 M', valeur: 10_000_000 },
  { label: '25 M', valeur: 25_000_000 },
] as const;

export default function BacASablePortefeuille({
  titres,
  dateSeance,
}: {
  titres: TitreModeleInput[];
  dateSeance: string;
}) {
  const [profil, setProfil] = useState<IdProfilModele>('dividende');
  const [capital, setCapital] = useState<number>(5_000_000);

  const sim = useMemo(
    () => construireSimulationModele(titres, profil, capital),
    [titres, profil, capital],
  );

  return (
    <CadreBloc
      id="bloc-portefeuille"
      titre="Mon portefeuille · Bac à sable interactif"
      dateReference={dateSeance}
      legendeDate="Simulation aux cours du"
      lien={{ href: '/portefeuille', label: 'Créer le mien' }}
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gold/30 bg-gold/[0.06] px-4 py-3">
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-gold">
            <Sparkles size={13} aria-hidden />
            Vous ne suivez encore aucune position — explorez un portefeuille modèle en direct
          </p>
          <p className="mt-0.5 text-xs text-muted">{sim.description}</p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/portefeuille"
            className="rounded-full bg-accent px-3 py-1.5 text-xs font-semibold text-bg transition-opacity hover:opacity-90"
          >
            Créer mon portefeuille
          </Link>
          <Link
            href="/portefeuille/import"
            className="rounded-full border border-border bg-bg/60 px-3 py-1.5 text-xs font-medium text-ivory hover:border-accent/40"
          >
            Importer un relevé
          </Link>
          <Link
            href="/premium/paper-trading"
            className="rounded-full border border-border bg-bg/60 px-3 py-1.5 text-xs font-medium text-muted hover:text-ivory"
          >
            Paper Trading
          </Link>
        </div>
      </div>

      {/* Sélecteurs profil + capital */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap rounded-xl border border-border bg-bg p-0.5" role="tablist">
          {(['dividende', 'banques', 'equilibre'] as const).map((id) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={profil === id}
              onClick={() => setProfil(id)}
              className={`rounded-lg px-3 py-1 text-xs font-medium transition-colors ${
                profil === id ? 'bg-surface text-ivory' : 'text-faint hover:text-muted'
              }`}
            >
              {PROFILS_MODELES[id].titre}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <span className="text-[11px] text-faint">Capital :</span>
          {MONTANTS_PRESETS.map((m) => (
            <button
              key={m.valeur}
              type="button"
              onClick={() => setCapital(m.valeur)}
              className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                capital === m.valeur
                  ? 'border-gold/60 bg-gold/15 text-gold'
                  : 'border-border bg-bg/50 text-muted hover:text-ivory'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {/* 4 KPIs de simulation */}
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-border bg-bg/50 p-3">
          <p className="text-[11px] text-muted">Capital alloué</p>
          <p className="tabular mt-1 text-base font-bold text-ivory">
            {fmtFcfa(sim.capitalInvesti)} FCFA
          </p>
          <p className="tabular mt-0.5 text-[11px] text-faint">
            Reliquat espèces : {fmtFcfa(sim.liquiditesReliquat)} F
          </p>
        </div>

        <div className="rounded-xl border border-border bg-bg/50 p-3">
          <p className="flex items-center gap-1 text-[11px] text-muted">
            <Coins size={11} className="text-gold" aria-hidden />
            Rente annuelle estimée
          </p>
          <p className="tabular mt-1 text-base font-bold text-gold">
            {fmtFcfa(sim.dividendeAnnuelEstime)} FCFA
          </p>
          <p className="tabular mt-0.5 text-[11px] text-muted">
            Rendement moyen {fmtNumber(sim.rendementMoyenPct, 1)} %
          </p>
        </div>

        <div className="rounded-xl border border-border bg-bg/50 p-3">
          <p className="text-[11px] text-muted">Impact séance du jour</p>
          <p
            className={`tabular mt-1 text-base font-bold ${
              sim.variationJourFcfa > 0 ? 'text-up' : sim.variationJourFcfa < 0 ? 'text-down' : 'text-ivory'
            }`}
          >
            {fmtFcfaSigne(sim.variationJourFcfa)} FCFA
          </p>
          <p className="tabular mt-0.5 text-[11px] text-muted">
            {fmtPctSigne(sim.variationJourPct)}
          </p>
        </div>

        <div className="rounded-xl border border-border bg-bg/50 p-3">
          <p className="flex items-center gap-1 text-[11px] text-muted">
            <Layers size={11} className="text-accent-ink" aria-hidden />
            Diversification
          </p>
          <p className="tabular mt-1 text-base font-bold text-ivory">
            {sim.nbSecteurs} secteur{sim.nbSecteurs > 1 ? 's' : ''}
          </p>
          <p className="mt-0.5 flex items-center gap-1 text-[11px] text-muted">
            <Compass size={10} aria-hidden />
            {sim.nbPays > 0 ? `${sim.nbPays} pays UEMOA` : `${sim.lignes.length} titres`}
          </p>
        </div>
      </div>

      {/* Allocation modèle */}
      {sim.lignes.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-border/70 bg-bg/35">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border/60 text-[11px] text-faint">
              <tr>
                <th className="px-3 py-2 font-medium">Valeur</th>
                <th className="px-3 py-2 font-medium">Secteur</th>
                <th className="px-3 py-2 text-right font-medium">Qté</th>
                <th className="px-3 py-2 text-right font-medium">Montant</th>
                <th className="px-3 py-2 text-right font-medium">Poids</th>
                <th className="px-3 py-2 text-right font-medium">Rdt est.</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {sim.lignes.map((l) => (
                <tr key={l.code} className="hover:bg-surface/40">
                  <td className="px-3 py-2">
                    <Link href={`/actions/${l.code}`} className="font-semibold text-ivory hover:text-accent-ink">
                      {l.code}
                    </Link>
                  </td>
                  <td className="px-3 py-2 text-muted">{l.secteur}</td>
                  <td className="tabular px-3 py-2 text-right text-ivory">{fmtNumber(l.quantite, 0)}</td>
                  <td className="tabular px-3 py-2 text-right text-ivory">{fmtFcfa(l.montant)} F</td>
                  <td className="tabular px-3 py-2 text-right text-muted">{fmtNumber(l.poidsPct, 0)} %</td>
                  <td className="tabular px-3 py-2 text-right text-gold">
                    {l.rendementPct != null ? `${fmtNumber(l.rendementPct, 1)} %` : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="mt-3 text-[11px] text-faint">
        Simulation pédagogique sur la base des derniers cours et dividendes annuels connus — ne constitue pas un conseil d’investissement.
      </p>
    </CadreBloc>
  );
}
