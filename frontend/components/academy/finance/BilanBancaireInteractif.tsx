'use client';

import { useId, useState } from 'react';
import { formaterChiffre, LIBELLE_CATEGORIE } from '@/lib/academy/cas/chiffre';
import type { BilanBancaire, BlocBancaire, IdBloc } from '@/lib/academy/cas/banque';
import FinancialKpiCard from './FinancialKpiCard';
import './finance.css';

export interface TextesBilanBancaire {
  titre: string;
  intro: string;
  ressources: string;
  ressourcesSous: string;
  emplois: string;
  emploisSous: string;
  total: string;
  choisir: string;
  contient: string;
  sansMontant: string;
  blocs: Record<IdBloc, { libelle: string; texte: string; lignes: readonly string[] }>;
  ratios: { titre: string; creditsDepots: string; souffrance: string; couverture: string };
  legende: string;
}

/**
 * Bilan d'une banque à l'échelle : ressources (qui la finance) et emplois (ce
 * qu'elle en fait), chaque bloc proportionnel à son montant et CLIQUABLE. Le bloc
 * choisi affiche son explication et ses lignes, sans montant quand la source ne les
 * détaille pas. Un montant obtenu par différence le dit (catégorie « calculé »).
 */
export default function BilanBancaireInteractif({
  id,
  bilan,
  t,
  onExplore,
}: {
  id: string;
  bilan: BilanBancaire;
  t: TextesBilanBancaire;
  onExplore?: () => void;
}) {
  const base = useId();
  const [choisi, setChoisi] = useState<IdBloc | null>(null);
  const total = Math.max(1, bilan.total.valeur);
  const colonnes = [
    { nom: t.ressources, sous: t.ressourcesSous, blocs: bilan.ressources },
    { nom: t.emplois, sous: t.emploisSous, blocs: bilan.emplois },
  ];
  const bloc = choisi ? [...bilan.ressources, ...bilan.emplois].find((b) => b.id === choisi) : undefined;
  const choisir = (b: BlocBancaire) => {
    setChoisi(b.id);
    onExplore?.();
  };

  return (
    <section id={id} className="fin-bilan fin-bilan-banque" aria-labelledby={`${base}-titre`}>
      <h3 id={`${base}-titre`} className="fin-graph-titre">
        {t.titre}
      </h3>
      <p className="fin-graph-note fin-bilan-banque-intro">{t.intro}</p>
      <p className="fin-bilan-banque-total">
        {t.total} <span className="tabular">{formaterChiffre(bilan.total)}</span>{' '}
        <span className="fin-bilan-banque-nature">· {LIBELLE_CATEGORIE[bilan.total.categorie]}</span>
      </p>
      <div className="fin-bilan-colonnes">
        {colonnes.map((c) => (
          <div key={c.nom} className="fin-bilan-colonne">
            <p className="fin-bilan-entete">
              {c.nom} <span>· {c.sous}</span>
            </p>
            <ol className="fin-bilan-pile">
              {c.blocs.map((b) => (
                <li
                  key={b.id}
                  className={`fin-bilan-bloc fin-bilan-bloc--bq-${b.id}${choisi === b.id ? ' is-choisi' : ''}`}
                  style={{ flexGrow: b.chiffre.valeur, ['--part' as string]: b.chiffre.valeur / total }}
                >
                  <button
                    type="button"
                    className="fin-bilan-bouton"
                    aria-pressed={choisi === b.id}
                    aria-controls={`${base}-detail`}
                    onClick={() => choisir(b)}
                  >
                    <span className="fin-bilan-libelle">{t.blocs[b.id].libelle}</span>
                    <span className="fin-bilan-valeur">
                      <span className="tabular">{formaterChiffre(b.chiffre)}</span> · {LIBELLE_CATEGORIE[b.chiffre.categorie]}
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          </div>
        ))}
      </div>

      <div id={`${base}-detail`} className="fin-bilan-detail" aria-live="polite">
        {bloc ? (
          <>
            <p className="fin-bilan-detail-titre">
              {t.blocs[bloc.id].libelle} · <span className="tabular">{formaterChiffre(bloc.chiffre)}</span>
            </p>
            <p className="fin-bilan-detail-texte">{t.blocs[bloc.id].texte}</p>
            <p className="fin-bilan-detail-sous">{t.contient}</p>
            <ul className="fin-bilan-detail-lignes">
              {t.blocs[bloc.id].lignes.map((l) => (
                <li key={l}>{l}</li>
              ))}
            </ul>
            <p className="fin-graph-legende">{t.sansMontant}</p>
          </>
        ) : (
          <p className="fin-bilan-detail-texte">{t.choisir}</p>
        )}
      </div>

      <p className="fin-bilan-detail-sous">{t.ratios.titre}</p>
      <div className="fin-kpis">
        <FinancialKpiCard libelle={t.ratios.creditsDepots} chiffre={bilan.creditsSurDepots} />
        <FinancialKpiCard libelle={t.ratios.souffrance} chiffre={bilan.tauxSouffrance} />
        <FinancialKpiCard libelle={t.ratios.couverture} chiffre={bilan.couverture} />
      </div>
      <p className="fin-graph-legende">{t.legende}</p>
    </section>
  );
}
