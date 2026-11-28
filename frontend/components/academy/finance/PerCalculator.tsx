'use client';

import { useId, useState } from 'react';
import { calculerPer, formaterBpa } from '@/lib/academy/cas/per';
import './finance.css';

const lire = (s: string) => Number(s.replace(/[\s  ]/g, '').replace(',', '.'));
const fmt = (v: number, d = 0) => v.toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d });

/**
 * Chaîne de calcul du PER : résultat ÷ actions = BPA, cours ÷ BPA = PER, 1 ÷ PER =
 * rendement bénéficiaire. Valeurs de départ = l'exemple fictif de la leçon ; tout
 * ce que le lecteur saisit est un exemple. Une perte ne donne pas de PER : on le dit.
 */
export default function PerCalculator({
  titre,
  depart,
  notePerte,
}: {
  titre: string;
  depart: { resultat: number; actions: number; cours: number };
  notePerte: string;
}) {
  const id = useId();
  const [resultat, setResultat] = useState(fmt(depart.resultat));
  const [actions, setActions] = useState(fmt(depart.actions));
  const [cours, setCours] = useState(fmt(depart.cours));
  const r = calculerPer(lire(resultat), lire(actions), lire(cours));
  const champ = (cle: string, libelle: string, valeur: string, maj: (v: string) => void) => (
    <label className="fin-per-champ" htmlFor={`${id}-${cle}`}>
      <span>{libelle}</span>
      <input id={`${id}-${cle}`} inputMode="decimal" value={valeur} onChange={(e) => maj(e.target.value)} />
    </label>
  );
  return (
    <section className="fin-simulateur" aria-labelledby={`${id}-titre`}>
      <h3 id={`${id}-titre`} className="fin-graph-titre">
        {titre}
      </h3>
      <div className="fin-per-champs">
        {champ('resultat', 'Résultat net (FCFA)', resultat, setResultat)}
        {champ('actions', 'Nombre d’actions', actions, setActions)}
        {champ('cours', 'Cours de l’action (FCFA)', cours, setCours)}
      </div>
      <ol className="fin-per-chaine" aria-live="polite">
        <li>
          <span className="fin-per-etape">Bénéfice par action</span>
          <span className="fin-per-formule">résultat ÷ actions</span>
          <span className="fin-per-valeur tabular">{r.bpa === null ? '—' : `${formaterBpa(r.bpa)} FCFA`}</span>
        </li>
        <li>
          <span className="fin-per-etape">PER</span>
          <span className="fin-per-formule">cours ÷ bénéfice par action</span>
          <span className="fin-per-valeur tabular">{r.per === null ? '—' : `${fmt(r.per, 1)} fois`}</span>
        </li>
        <li>
          <span className="fin-per-etape">Rendement bénéficiaire</span>
          <span className="fin-per-formule">1 ÷ PER</span>
          <span className="fin-per-valeur tabular">{r.rendementPct === null ? '—' : `${fmt(r.rendementPct, 1)} %`}</span>
        </li>
      </ol>
      {/* Le texte parle d'un bénéfice NÉGATIF : un bénéfice nul n'a pas de PER non plus, mais pas cette explication. */}
      {r.bpa !== null && r.bpa < 0 && <p className="fin-exercice-retour">{notePerte}</p>}
      <p className="fin-graph-legende">Exemple de calcul : les valeurs saisies ne décrivent aucune société.</p>
    </section>
  );
}
