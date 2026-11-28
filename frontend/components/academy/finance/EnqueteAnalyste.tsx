'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { formaterChiffre, type Chiffre } from '@/lib/academy/cas/chiffre';
import { verifierSaisie, type Verdict } from '@/lib/academy/cas/valorisation';
import EtiquetteDonnee from './EtiquetteDonnee';
import './finance.css';

export interface EtapeAnalyste {
  id: string;
  titre: string;
  question: string;
  /** Opération écrite avec les montants de la feuille, montrée une fois l'étape résolue. */
  formule: string;
  attendu: number;
  tolerance: number;
  pourcentage: boolean;
  chiffre: Chiffre;
}

export interface TextesEnquete {
  titre: string;
  intro: string;
  feuille: string;
  saisie: string;
  verifier: string;
  voir: string;
  juste: string;
  faux: string;
  illisible: string;
  /** « {faits} calculs sur {total} » */
  progression: string;
  note: string;
}

/**
 * Enquête d'analyste : la feuille reprend les montants lus dans les documents,
 * l'apprenant refait chaque calcul (saisie vérifiée, ou « voir le calcul »). Le
 * contrôle de cohérence et le diagnostic n'apparaissent qu'une fois tout résolu.
 */
export default function EnqueteAnalyste({
  id,
  t,
  feuille,
  etapes,
  controle,
  diagnostic,
  onTermine,
}: {
  id: string;
  t: TextesEnquete;
  feuille: readonly { libelle: string; chiffre: Chiffre }[];
  etapes: readonly EtapeAnalyste[];
  controle: { titre: string; texte: string; facteurs: readonly { libelle: string; chiffre: Chiffre }[]; resultat: { libelle: string; chiffre: Chiffre } };
  diagnostic: { titre: string; texte: string };
  onTermine?: () => void;
}) {
  const base = useId();
  const [saisies, setSaisies] = useState<Record<string, string>>({});
  const [verdicts, setVerdicts] = useState<Record<string, Verdict>>({});
  const [reveles, setReveles] = useState<ReadonlySet<string>>(new Set());
  const resolu = (e: EtapeAnalyste) => verdicts[e.id] === 'juste' || reveles.has(e.id);
  const faits = etapes.filter(resolu).length;
  const termine = faits === etapes.length;
  const signale = useRef(false);

  useEffect(() => {
    if (termine && !signale.current) {
      signale.current = true;
      onTermine?.();
    }
  }, [termine, onTermine]);

  const verifier = (e: EtapeAnalyste) =>
    setVerdicts((v) => ({ ...v, [e.id]: verifierSaisie(saisies[e.id] ?? '', e.attendu, e) }));

  return (
    <section id={id} className="fin-enquete" aria-labelledby={`${base}-titre`}>
      <h3 id={`${base}-titre`} className="fin-enquete-titre-principal">
        {t.titre}
      </h3>
      <p className="fin-enquete-intro">{t.intro}</p>
      <div className="fin-enquete-grille">
        <aside className="fin-enquete-feuille" aria-label={t.feuille}>
          <p className="fin-enquete-feuille-titre">{t.feuille}</p>
          <dl>
            {feuille.map((l) => (
              <div key={l.libelle} className="fin-enquete-ligne">
                <dt>{l.libelle}</dt>
                <dd className="tabular">{formaterChiffre(l.chiffre)}</dd>
              </div>
            ))}
          </dl>
        </aside>
        <div className="fin-enquete-calculs">
          <p className="fin-enquete-progression" aria-live="polite">
            {t.progression.replace('{faits}', String(faits)).replace('{total}', String(etapes.length))}
          </p>
          <ol className="fin-enquete-etapes">
            {etapes.map((e) => {
              const v = verdicts[e.id];
              const ok = resolu(e);
              const champ = `${base}-${e.id}`;
              return (
                <li key={e.id} className={`fin-enquete-etape${ok ? ' is-resolue' : ''}`}>
                  <p className="fin-enquete-etape-titre">{e.titre}</p>
                  <p className="fin-enquete-question">{e.question}</p>
                  {!ok && (
                    <div className="fin-enquete-saisie">
                      <label htmlFor={champ}>{t.saisie}</label>
                      <span className="fin-enquete-champ">
                        <input
                          id={champ}
                          inputMode="decimal"
                          value={saisies[e.id] ?? ''}
                          aria-invalid={v === 'faux' || v === 'illisible'}
                          aria-describedby={`${champ}-retour`}
                          onChange={(ev) => setSaisies((s) => ({ ...s, [e.id]: ev.target.value }))}
                          onKeyDown={(ev) => {
                            if (ev.key === 'Enter') verifier(e);
                          }}
                        />
                        <span className="fin-enquete-unite">{e.chiffre.unite}</span>
                      </span>
                      <button type="button" className="fin-exercice-verifier" onClick={() => verifier(e)}>
                        {t.verifier}
                      </button>
                      <button type="button" className="fin-enquete-voir" onClick={() => setReveles((s) => new Set([...s, e.id]))}>
                        {t.voir}
                      </button>
                    </div>
                  )}
                  <div id={`${champ}-retour`} aria-live="polite">
                    {!ok && v === 'faux' && <p className="fin-exercice-retour">{t.faux}</p>}
                    {!ok && v === 'illisible' && <p className="fin-exercice-retour">{t.illisible}</p>}
                    {ok && (
                      <div className="fin-enquete-solution">
                        {v === 'juste' && <p className="fin-enquete-bravo">{t.juste}</p>}
                        <p className="fin-enquete-operation">
                          <span className="tabular">{e.formule}</span> = <span className="fin-enquete-resultat tabular">{formaterChiffre(e.chiffre)}</span>
                        </p>
                        <EtiquetteDonnee chiffre={e.chiffre} />
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      </div>

      {termine && (
        <div className="fin-enquete-fin">
          <div className="fin-enquete-controle">
            <p className="fin-enquete-etape-titre">{controle.titre}</p>
            <p className="fin-enquete-operation">
              {controle.facteurs.map((f, i) => (
                <span key={f.libelle}>
                  {i > 0 && ' × '}
                  <span className="tabular">{formaterChiffre(f.chiffre)}</span> <span className="fin-enquete-libelle">{f.libelle}</span>
                </span>
              ))}{' '}
              = <span className="fin-enquete-resultat tabular">{formaterChiffre(controle.resultat.chiffre)}</span>{' '}
              <span className="fin-enquete-libelle">{controle.resultat.libelle}</span>
            </p>
            <p className="fin-enquete-question">{controle.texte}</p>
          </div>
          <div className="fin-enquete-diagnostic">
            <p className="fin-enquete-etape-titre">{diagnostic.titre}</p>
            <p>{diagnostic.texte}</p>
          </div>
        </div>
      )}
      <p className="fin-graph-legende">{t.note}</p>
    </section>
  );
}
