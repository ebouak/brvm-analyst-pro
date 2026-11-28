import { formaterChiffre, formaterSigne, type Chiffre } from '@/lib/academy/cas/chiffre';
import EtiquetteDonnee from './EtiquetteDonnee';
import './finance.css';

/** Un indicateur : sa valeur, son évolution sur un an (signe écrit), sa nature et sa source. */
export default function FinancialKpiCard({
  libelle,
  chiffre,
  variation,
}: {
  libelle: string;
  chiffre: Chiffre;
  variation?: Chiffre;
}) {
  return (
    <div className="fin-kpi">
      <p className="fin-kpi-libelle">{libelle}</p>
      <p className="fin-kpi-valeur tabular">{formaterChiffre(chiffre)}</p>
      {variation && (
        <p className="fin-kpi-variation">
          <span className="tabular">{formaterSigne(variation)}</span> sur un an
        </p>
      )}
      <EtiquetteDonnee chiffre={chiffre} />
    </div>
  );
}
