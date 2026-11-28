'use client';

import { useRef } from 'react';
import { formaterChiffre, type Chiffre } from '@/lib/academy/cas/chiffre';
import '../finance/finance.css';

/**
 * Fiche mémo imprimable. Pas de route ni de génération PDF : le temps de
 * l'impression, une COPIE de la fiche est posée directement dans <body> et tout le
 * reste passe en display:none (finance.css). Masquer seulement (visibility) laissait
 * la page occuper sa hauteur : des dizaines de pages blanches après la fiche. La
 * copie et l'attribut disparaissent après l'impression ; les autres impressions du
 * site ne changent pas. Tout le contenu vient de la leçon et de la source vérifiée.
 */
export default function LessonSummary({
  titre,
  questions,
  ordre,
  chiffres,
  source,
  avertissement,
  titreQuestions = 'Les questions à se poser',
  titreOrdre = 'L’ordre de lecture',
}: {
  titre: string;
  questions: readonly string[];
  ordre: readonly string[];
  chiffres: readonly { libelle: string; chiffre: Chiffre }[];
  source: string;
  avertissement?: string | null;
  titreQuestions?: string;
  titreOrdre?: string;
}) {
  const fiche = useRef<HTMLElement>(null);
  const imprimer = () => {
    if (!fiche.current) return;
    const racine = document.documentElement;
    const copie = document.createElement('div');
    copie.id = 'impression-fiche-memo';
    copie.appendChild(fiche.current.cloneNode(true));
    copie.querySelectorAll('[id]').forEach((el) => el.removeAttribute('id'));
    document.body.appendChild(copie);
    racine.dataset.impression = 'fiche-memo';
    const fin = () => {
      delete racine.dataset.impression;
      copie.remove();
      window.removeEventListener('afterprint', fin);
    };
    window.addEventListener('afterprint', fin);
    window.print();
  };

  return (
    <section ref={fiche} className="fiche-memo" aria-labelledby="fiche-memo-titre">
      <div className="fiche-memo-entete">
        <h3 id="fiche-memo-titre" className="fin-graph-titre">
          {titre}
        </h3>
        <button type="button" className="fiche-memo-imprimer" onClick={imprimer}>
          Imprimer ou enregistrer en PDF
        </button>
      </div>
      <div className="fiche-memo-colonnes">
        <div>
          <p className="fiche-memo-sous-titre">{titreQuestions}</p>
          <ol>
            {questions.map((q) => (
              <li key={q}>{q}</li>
            ))}
          </ol>
        </div>
        <div>
          <p className="fiche-memo-sous-titre">{titreOrdre}</p>
          <ol>
            {ordre.map((o) => (
              <li key={o}>{o}</li>
            ))}
          </ol>
        </div>
      </div>
      {chiffres.length > 0 && (
        <>
          <p className="fiche-memo-sous-titre">Le cas étudié</p>
          <dl className="fiche-memo-chiffres">
            {chiffres.map((c) => (
              <div key={c.libelle}>
                <dt>{c.libelle}</dt>
                <dd className="tabular">{formaterChiffre(c.chiffre)}</dd>
              </div>
            ))}
          </dl>
        </>
      )}
      <p className="fin-graph-legende">{source}</p>
      {avertissement && <p className="fin-graph-legende">{avertissement}</p>}
    </section>
  );
}
