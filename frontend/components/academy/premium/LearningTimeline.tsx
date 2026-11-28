import type { SectionEtape } from '@/lib/academy/types';

/** Ordre de lecture en frise ; la PREMIÈRE étape clé porte une mention en texte. */
export default function LearningTimeline({ etapes }: { etapes: readonly SectionEtape[] }) {
  const premiereCle = etapes.findIndex((e) => e.cle);
  return (
    <ol className="ra-frise">
      {etapes.map((e, i) => (
        <li key={e.titre} className={e.cle ? 'is-cle' : undefined}>
          <span className="ra-frise-num tabular" aria-hidden="true">
            {i + 1}
          </span>
          <div>
            <p className="ra-frise-titre">
              {e.titre}
              {i === premiereCle && <span className="ra-frise-cle">À lire en premier</span>}
            </p>
            {e.detail && <p className="ra-frise-detail">{e.detail}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}
