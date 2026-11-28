export default function LearningObjectives({
  titre = 'Ce que vous saurez faire',
  objectifs,
}: {
  titre?: string;
  objectifs: readonly string[];
}) {
  if (objectifs.length === 0) return null;
  return (
    <section className="ra-objectifs" aria-labelledby="ra-objectifs-titre">
      <h2 id="ra-objectifs-titre" className="ra-objectifs-titre">
        {titre}
      </h2>
      <ol className="ra-objectifs-liste">
        {objectifs.map((o) => (
          <li key={o}>{o}</li>
        ))}
      </ol>
    </section>
  );
}
