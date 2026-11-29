'use client';

import { useId, useState } from 'react';
import type { Cascade } from '@/lib/academy/cas/derivations';
import type { ComparaisonSgbc, IdPosteResultat } from '@/lib/academy/cas/banque';
import FinancialWaterfallChart from './FinancialWaterfallChart';
import FinancialKpiCard from './FinancialKpiCard';
import './finance.css';

export interface TextesCascadeBancaire {
  titre: string;
  /** {annee} : l'exercice affiché. */
  titreExercice: string;
  intro: string;
  choisir: string;
  noteArrondi: string;
  legende: string;
  libellesPostes: Record<IdPosteResultat, string>;
  variationsTitre: string;
  diagnostic: { titre: string; puces: readonly string[]; texte: string };
}

/**
 * Compte de résultat d'une banque sur deux exercices : la cascade de l'exercice
 * choisi, les variations poste par poste, puis le diagnostic. Les deux cascades sont
 * calculées en amont (lib/academy/cas/banque.ts) : ce composant ne calcule rien.
 */
export default function CascadeBancaire({
  id,
  exercices,
  cascades,
  comparaison,
  t,
  onExplore,
}: {
  id: string;
  exercices: readonly [string, string];
  cascades: Record<string, Cascade>;
  comparaison: ComparaisonSgbc;
  t: TextesCascadeBancaire;
  onExplore?: () => void;
}) {
  const base = useId();
  const [annee, setAnnee] = useState(exercices[1]);
  const postes: IdPosteResultat[] = ['pnb', 'fraisGeneraux', 'rbe', 'coutRisque', 'resultatNet'];
  return (
    <section id={id} className="fin-cascade-banque" aria-labelledby={`${base}-titre`}>
      <h3 id={`${base}-titre`} className="fin-graph-titre">
        {t.titre}
      </h3>
      <p className="fin-graph-note">{t.intro}</p>
      <div className="fin-onglets" role="group" aria-label={t.choisir}>
        {exercices.map((a) => (
          <button
            key={a}
            type="button"
            className="fin-onglet"
            aria-pressed={a === annee}
            onClick={() => {
              setAnnee(a);
              onExplore?.();
            }}
          >
            {a}
          </button>
        ))}
      </div>
      <FinancialWaterfallChart titre={t.titreExercice.replace('{annee}', annee)} cascade={cascades[annee]} noteArrondi={t.noteArrondi} legende={t.legende} />

      <p className="fin-bilan-detail-sous">{t.variationsTitre}</p>
      <div className="fin-kpis">
        {postes.map((p) => (
          <FinancialKpiCard key={p} libelle={t.libellesPostes[p]} chiffre={comparaison.apres[p]} variation={comparaison.variations[p]} />
        ))}
      </div>

      <div className="fin-diagnostic">
        <p className="fin-diagnostic-titre">{t.diagnostic.titre}</p>
        <ul className="fin-diagnostic-puces">
          {t.diagnostic.puces.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
        <p className="fin-diagnostic-texte">{t.diagnostic.texte}</p>
      </div>
    </section>
  );
}
