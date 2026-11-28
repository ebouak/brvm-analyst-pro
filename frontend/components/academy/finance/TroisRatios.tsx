import { formaterChiffre, type Chiffre } from '@/lib/academy/cas/chiffre';
import EtiquetteDonnee from './EtiquetteDonnee';
import './finance.css';

export interface RatioTrio {
  sigle: string;
  nom: string;
  question: string;
  /** Formule et exemple LUS dans la leçon (bloc « formules ») ; absents : rien n'est inventé. */
  formule?: string | null;
  exemple?: string | null;
}

/**
 * Les trois ratios côte à côte : la question que chacun pose, sa formule, l'exemple
 * fictif de la leçon. Une seule logique : prix, rentabilité, revenu.
 */
export default function TroisRatios({
  id,
  titre,
  ratios,
  mentionExemple,
}: {
  id: string;
  titre: string;
  ratios: readonly RatioTrio[];
  mentionExemple: string;
}) {
  return (
    <section id={id} className="fin-trio" aria-labelledby={`${id}-titre`}>
      <h3 id={`${id}-titre`} className="fin-graph-titre">
        {titre}
      </h3>
      <div className="fin-trio-grille">
        {ratios.map((r) => (
          <article key={r.sigle} className="fin-trio-ratio">
            <p className="fin-trio-sigle">{r.sigle}</p>
            <p className="fin-trio-nom">{r.nom}</p>
            <p className="fin-trio-question">{r.question}</p>
            {r.formule && <p className="fin-trio-formule">{r.formule}</p>}
            {r.exemple && (
              <p className="fin-trio-exemple">
                <span className="fin-trio-mention">{mentionExemple}</span> {r.exemple}
              </p>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}

/** Une identité entre ratios, vérifiée sur des chiffres réels : facteurs × facteurs = résultat. */
export function IdentiteRatios({
  titre,
  facteurs,
  resultat,
  note,
}: {
  titre: string;
  facteurs: readonly { libelle: string; chiffre: Chiffre }[];
  resultat: { libelle: string; chiffre: Chiffre };
  note: string;
}) {
  return (
    <figure className="fin-identite">
      <figcaption className="fin-graph-titre">{titre}</figcaption>
      <p className="fin-identite-equation">
        {facteurs.map((f, i) => (
          <span key={f.libelle} className="fin-identite-groupe">
            {i > 0 && <span className="fin-identite-operateur">×</span>}
            <span className="fin-identite-terme">
              <span className="fin-identite-valeur tabular">{formaterChiffre(f.chiffre)}</span>
              <span className="fin-identite-libelle">{f.libelle}</span>
            </span>
          </span>
        ))}
        <span className="fin-identite-groupe">
          <span className="fin-identite-operateur">=</span>
          <span className="fin-identite-terme fin-identite-terme--resultat">
            <span className="fin-identite-valeur tabular">{formaterChiffre(resultat.chiffre)}</span>
            <span className="fin-identite-libelle">{resultat.libelle}</span>
          </span>
        </span>
      </p>
      <EtiquetteDonnee chiffre={resultat.chiffre} />
      <p className="fin-graph-legende">{note}</p>
    </figure>
  );
}
