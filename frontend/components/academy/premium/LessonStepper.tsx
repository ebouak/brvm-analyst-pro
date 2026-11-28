export interface EtapeNav {
  id: string;
  court: string;
}

/** Barre de navigation collante : étape active, étapes lues, progression. */
export default function LessonStepper({
  libelle,
  prefixe,
  etapes,
  active,
  visitees,
}: {
  libelle: string;
  prefixe: string;
  etapes: readonly EtapeNav[];
  active: string | null;
  visitees: ReadonlySet<string>;
}) {
  const lues = etapes.filter((e) => visitees.has(e.id)).length;
  const pct = etapes.length ? Math.round((lues / etapes.length) * 100) : 0;
  return (
    <nav aria-label={libelle} className="ra-stepper">
      <div className="ra-stepper-progression">
        <span className="ra-stepper-compte tabular">
          {lues} sur {etapes.length}
        </span>
        <span className="ra-stepper-barre" aria-hidden="true">
          <span style={{ width: `${pct}%` }} />
        </span>
      </div>
      <ol className="ra-stepper-liste">
        {etapes.map((e, i) => (
          <li key={e.id}>
            <a
              href={`#${prefixe}${e.id}`}
              aria-current={active === e.id ? 'step' : undefined}
              className={`ra-etape-lien${visitees.has(e.id) ? ' is-lue' : ''}`}
            >
              <span className="ra-etape-num tabular" aria-hidden="true">
                {String(i + 1).padStart(2, '0')}
              </span>
              <span>{e.court}</span>
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
