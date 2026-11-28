import { formaterChiffre, formaterSigne, LIBELLE_CATEGORIE } from '@/lib/academy/cas/chiffre';
import { geometrieCascade, type Cascade } from '@/lib/academy/cas/derivations';
import './finance.css';

/**
 * Cascade (« waterfall ») en lignes : chaque étape est un élément de liste lisible
 * (libellé, valeur signée, nature), la barre n'en est que le doublon visuel. Un
 * écart d'arrondi du document est dit sous le graphique, jamais réparti en silence.
 */
export default function FinancialWaterfallChart({
  titre,
  cascade,
  noteArrondi,
  legende,
}: {
  titre: string;
  cascade: Cascade;
  noteArrondi: string;
  legende: string;
}) {
  const geo = geometrieCascade(cascade.etapes);
  return (
    <figure className="fin-cascade">
      <p className="fin-graph-titre">{titre}</p>
      <ol className="fin-cascade-lignes">
        {cascade.etapes.map((e, i) => (
          <li
            key={e.id}
            className={`fin-cascade-ligne fin-cascade-ligne--${e.nature}${e.valeurM < 0 ? ' is-negatif' : ''}`}
          >
            <span className="fin-cascade-libelle">{e.libelle}</span>
            <span className="fin-cascade-piste" aria-hidden="true">
              <span
                className="fin-cascade-barre"
                style={{ left: `${geo[i].gauche}%`, width: `${Math.max(geo[i].largeur, 0.6)}%` }}
              />
            </span>
            <span className="fin-cascade-valeur">
              <span className="tabular">{e.nature === 'total' ? formaterChiffre(e.chiffre) : formaterSigne(e.chiffre)}</span>
              <span className={`fin-cascade-nature fin-cascade-nature--${e.chiffre.categorie}`}>
                {LIBELLE_CATEGORIE[e.chiffre.categorie]}
              </span>
            </span>
          </li>
        ))}
      </ol>
      {cascade.ecartM !== 0 && (
        <p className="fin-graph-note">
          {noteArrondi} <span className="tabular">{formaterSigne({ valeur: cascade.ecartM, unite: 'M FCFA' })}</span>.
        </p>
      )}
      <figcaption className="fin-graph-legende">{legende}</figcaption>
    </figure>
  );
}
