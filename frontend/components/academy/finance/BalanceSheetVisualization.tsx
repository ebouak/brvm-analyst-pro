import { formaterChiffre, formaterSigne, LIBELLE_CATEGORIE } from '@/lib/academy/cas/chiffre';
import type { BlocBilan } from '@/lib/academy/cas/derivations';
import './finance.css';

/**
 * Bilan à l'échelle : deux piles de même hauteur (actif = passif), chaque bloc
 * proportionnel à son montant. Chaque bloc est un élément de liste lisible.
 */
export default function BalanceSheetVisualization({
  titre,
  actif,
  passif,
  ecartPassifM,
  noteArrondi,
  legende,
}: {
  titre: string;
  actif: readonly BlocBilan[];
  passif: readonly BlocBilan[];
  ecartPassifM: number;
  noteArrondi: string;
  legende: string;
}) {
  const total = Math.max(1, actif.reduce((s, b) => s + b.valeurM, 0));
  const colonnes = [
    { nom: 'Actif', sousTitre: 'ce que le groupe possède', blocs: actif },
    { nom: 'Passif', sousTitre: 'qui le finance', blocs: passif },
  ];
  return (
    <figure className="fin-bilan">
      <p className="fin-graph-titre">{titre}</p>
      <div className="fin-bilan-colonnes">
        {colonnes.map((c) => (
          <div key={c.nom} className="fin-bilan-colonne">
            <p className="fin-bilan-entete">
              {c.nom} <span>· {c.sousTitre}</span>
            </p>
            <ol className="fin-bilan-pile">
              {c.blocs.map((b) => (
                <li
                  key={b.id}
                  className={`fin-bilan-bloc fin-bilan-bloc--${b.id}`}
                  style={{ flexGrow: b.valeurM, ['--part' as string]: b.valeurM / total }}
                >
                  <span className="fin-bilan-libelle">{b.libelle}</span>
                  <span className="fin-bilan-valeur">
                    <span className="tabular">{formaterChiffre(b.chiffre)}</span> · {LIBELLE_CATEGORIE[b.chiffre.categorie]}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        ))}
      </div>
      {ecartPassifM !== 0 && (
        <p className="fin-graph-note">
          {noteArrondi} <span className="tabular">{formaterSigne({ valeur: ecartPassifM, unite: 'M FCFA' })}</span>.
        </p>
      )}
      <figcaption className="fin-graph-legende">{legende}</figcaption>
    </figure>
  );
}
