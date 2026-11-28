import '../finance/finance.css';

export interface Ressource {
  titre: string;
  description: string;
  href: string;
  /** Nature écrite APRÈS le titre (pas de surtitre, charte du site). */
  nature: string;
  externe?: boolean;
}

/** Bibliothèque de ressources : documents officiels et pages WestBourse, liens vérifiés par test. */
export default function ResourceLibrary({
  titre,
  idTitre,
  ressources,
}: {
  titre: string;
  idTitre: string;
  ressources: readonly Ressource[];
}) {
  if (ressources.length === 0) return null;
  return (
    <section className="fin-ressources" aria-labelledby={idTitre}>
      <h3 id={idTitre} className="fin-ressources-titre">
        {titre}
      </h3>
      <ul className="fin-ressources-liste">
        {ressources.map((r) => (
          <li key={r.href}>
            <a
              className="fin-ressource"
              href={r.href}
              {...(r.externe ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
            >
              <span className="fin-ressource-titre">{r.titre}</span>
              <span className="fin-ressource-description">{r.description}</span>
              <span className="fin-ressource-nature">{r.nature}</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
