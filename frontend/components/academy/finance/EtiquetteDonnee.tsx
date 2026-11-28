import { LIBELLE_CATEGORIE, type Chiffre } from '@/lib/academy/cas/chiffre';
import './finance.css';

/** Nature d'un chiffre (publié, calculé, exemple), écrite en toutes lettres : jamais la seule couleur. */
export default function EtiquetteDonnee({ chiffre }: { chiffre: Pick<Chiffre, 'categorie' | 'exercice' | 'perimetre'> }) {
  const details = [chiffre.exercice ? `exercice ${chiffre.exercice}` : null, chiffre.perimetre ?? null]
    .filter(Boolean)
    .join(' · ');
  return (
    <span className={`fin-etiquette fin-etiquette--${chiffre.categorie}`}>
      <span className="fin-etiquette-categorie">{LIBELLE_CATEGORIE[chiffre.categorie]}</span>
      {details && <span className="fin-etiquette-details">{details}</span>}
    </span>
  );
}
