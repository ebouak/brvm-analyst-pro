import { formaterChiffre, type Chiffre } from '@/lib/academy/cas/chiffre';
import EtiquetteDonnee from './EtiquetteDonnee';
import './finance.css';

/** Carte du dividende : chaque ligne porte sa nature (publié par la société, ou calculé). */
export default function DividendCard({
  titre,
  idTitre,
  lignes,
  note,
}: {
  titre: string;
  idTitre: string;
  lignes: readonly { libelle: string; chiffre: Chiffre }[];
  note: string;
}) {
  return (
    <section className="fin-dividende" aria-labelledby={idTitre}>
      <h3 id={idTitre} className="fin-graph-titre">
        {titre}
      </h3>
      <dl className="fin-dividende-grille">
        {lignes.map((l) => (
          <div key={l.libelle} className="fin-dividende-ligne">
            <dt>{l.libelle}</dt>
            <dd>
              <span className="fin-dividende-valeur tabular">{formaterChiffre(l.chiffre)}</span>
              <EtiquetteDonnee chiffre={l.chiffre} />
            </dd>
          </div>
        ))}
      </dl>
      <p className="fin-graph-note">{note}</p>
    </section>
  );
}
