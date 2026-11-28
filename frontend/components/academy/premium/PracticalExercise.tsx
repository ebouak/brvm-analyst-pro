'use client';

import { useId, useState } from 'react';
import '../finance/finance.css';

/** Mise en situation : un choix, une vérification, une explication. Rien n'est noté. */
export default function PracticalExercise({
  numero,
  titre,
  question,
  choix,
  correct,
  explication,
}: {
  numero: number;
  titre: string;
  question: string;
  choix: readonly string[];
  correct: number;
  explication: string;
}) {
  const id = useId();
  const [choisi, setChoisi] = useState<number | null>(null);
  const [verifie, setVerifie] = useState(false);
  const juste = verifie && choisi === correct;

  return (
    <div className="fin-exercice">
      <fieldset>
        <legend>
          <span className="fin-exercice-num tabular" aria-hidden="true">
            {numero}
          </span>{' '}
          <span className="fin-exercice-titre">{titre}</span>
        </legend>
        <p className="fin-exercice-question">{question}</p>
        {choix.map((c, i) => (
          <label key={i} className={`fin-exercice-choix${verifie && i === correct ? ' is-juste' : ''}`}>
            <input
              type="radio"
              name={`${id}-choix`}
              checked={choisi === i}
              onChange={() => {
                setChoisi(i);
                setVerifie(false);
              }}
            />{' '}
            {c}
          </label>
        ))}
      </fieldset>
      <button type="button" className="fin-exercice-verifier" disabled={choisi === null} onClick={() => setVerifie(true)}>
        Vérifier
      </button>
      <div role="status" aria-live="polite">
        {verifie && (
          <p className={`fin-exercice-retour${juste ? ' is-juste' : ''}`}>
            <b>{juste ? 'Juste.' : 'Pas tout à fait.'}</b> {explication}
          </p>
        )}
      </div>
    </div>
  );
}
