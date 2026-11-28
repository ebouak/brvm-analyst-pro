import { formaterChiffre } from '@/lib/academy/cas/chiffre';
import type { EtapePer } from '@/lib/academy/cas/per';
import EtiquetteDonnee from './EtiquetteDonnee';
import './finance.css';

/** Un calcul écrit en toutes lettres : chaque étape, sa formule, sa valeur et sa nature. */
export default function CalculPasAPas({ titre, etapes, note }: { titre: string; etapes: readonly EtapePer[]; note: string }) {
  return (
    <figure className="fin-cascade">
      <p className="fin-graph-titre">{titre}</p>
      <ol className="fin-pas">
        {etapes.map((e, i) => (
          <li key={e.id} className="fin-pas-ligne">
            <span className="fin-exercice-num tabular" aria-hidden="true">
              {i + 1}
            </span>
            <span className="fin-pas-texte">
              <span className="fin-pas-libelle">{e.libelle}</span>
              <span className="fin-pas-formule tabular">{e.formule}</span>
            </span>
            <span className="fin-pas-valeur">
              <span className="tabular">{formaterChiffre(e.chiffre)}</span>
              <EtiquetteDonnee chiffre={{ categorie: e.chiffre.categorie }} />
            </span>
          </li>
        ))}
      </ol>
      <figcaption className="fin-graph-legende">{note}</figcaption>
    </figure>
  );
}
