import type { ReactNode } from 'react';
import { formaterChiffre, type Chiffre } from '@/lib/academy/cas/chiffre';

/**
 * Panneau d'indicateurs du bandeau d'ouverture (à la place de l'extrait). Tous les
 * chiffres portent sur UNE seule base, écrite dans la note : jamais un mélange de
 * dates ou d'exercices.
 */
export default function PanneauIndicateurs({
  titre,
  indicateurs,
  note,
  children,
}: {
  titre: string;
  indicateurs: readonly { sigle: string; libelle: string; chiffre: Chiffre }[];
  note: string;
  children?: ReactNode;
}) {
  return (
    <aside className="ra-panneau" aria-label={titre}>
      <p className="ra-panneau-titre">{titre}</p>
      <dl className="ra-panneau-kpis">
        {indicateurs.map((i) => (
          <div key={i.sigle} className="ra-panneau-kpi">
            <dt>
              <span className="ra-panneau-sigle">{i.sigle}</span>
              <span className="ra-panneau-libelle">{i.libelle}</span>
            </dt>
            <dd className="ra-panneau-valeur tabular">{formaterChiffre(i.chiffre)}</dd>
          </div>
        ))}
      </dl>
      <p className="ra-panneau-note">{note}</p>
      {children}
    </aside>
  );
}

/** Parcours d'ateliers et leur avancement (liens vers chaque atelier). */
export function ParcoursAteliers({
  titre,
  progression,
  ateliers,
  termines,
}: {
  titre: string;
  progression: string;
  ateliers: readonly { id: string; titre: string; href: string }[];
  termines: ReadonlySet<string>;
}) {
  const fait = ateliers.filter((a) => termines.has(a.id)).length;
  return (
    <nav className="ra-parcours" aria-label={titre}>
      <p className="ra-parcours-titre">
        {titre} <span className="ra-parcours-compte">{progression}</span>
      </p>
      <div className="ra-parcours-barre" aria-hidden="true">
        <span style={{ width: `${(fait / Math.max(1, ateliers.length)) * 100}%` }} />
      </div>
      <ol className="ra-parcours-liste">
        {ateliers.map((a, i) => (
          <li key={a.id} className={termines.has(a.id) ? 'is-termine' : undefined}>
            <a href={a.href}>
              <span className="ra-parcours-num tabular" aria-hidden="true">
                {String(i + 1).padStart(2, '0')}
              </span>
              <span>{a.titre}</span>
              {termines.has(a.id) && <span className="sr-only"> (terminé)</span>}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
