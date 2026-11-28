import { formaterChiffre, type Chiffre } from '@/lib/academy/cas/chiffre';
import './finance.css';

/**
 * Règle graduée du PER : trois zones (seuils LUS dans la leçon) et des repères.
 * Elle montre une POSITION, pas un verdict : un PER se lit dans son secteur et dans
 * le temps. Les repères sont aussi listés en texte (la règle est décorative).
 */
export default function PerRuler({
  titre,
  zones,
  libelles,
  reperes,
  note,
}: {
  titre: string;
  zones: { bas: number; haut: number };
  libelles: readonly [string, string, string];
  reperes: readonly { libelle: string; chiffre: Chiffre }[];
  note: string;
}) {
  const max = Math.max(zones.haut * 1.5, ...reperes.map((r) => r.chiffre.valeur * 1.15));
  const pct = (v: number) => `${Math.min(100, (v / max) * 100)}%`;
  return (
    <figure className="fin-cascade">
      <p className="fin-graph-titre">{titre}</p>
      <div className="fin-regle" aria-hidden="true">
        <div className="fin-regle-zone fin-regle-zone--bas" style={{ left: 0, width: pct(zones.bas) }}>
          <span>{libelles[0]}</span>
        </div>
        <div className="fin-regle-zone fin-regle-zone--milieu" style={{ left: pct(zones.bas), width: `calc(${pct(zones.haut)} - ${pct(zones.bas)})` }}>
          <span>{libelles[1]}</span>
        </div>
        <div className="fin-regle-zone fin-regle-zone--haut" style={{ left: pct(zones.haut), right: 0 }}>
          <span>{libelles[2]}</span>
        </div>
        {reperes.map((r, i) => (
          <div key={r.libelle} className={`fin-regle-repere${i % 2 ? ' fin-regle-repere--bas' : ''}`} style={{ left: pct(r.chiffre.valeur) }}>
            <span className="tabular">{formaterChiffre(r.chiffre)}</span>
          </div>
        ))}
      </div>
      <ul className="fin-regle-liste">
        {reperes.map((r) => (
          <li key={r.libelle}>
            {r.libelle} : <span className="tabular">{formaterChiffre(r.chiffre)}</span>
          </li>
        ))}
      </ul>
      <figcaption className="fin-graph-legende">{note}</figcaption>
    </figure>
  );
}
