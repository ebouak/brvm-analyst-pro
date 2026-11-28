'use client';

import { useId, useState } from 'react';
import { formaterChiffre, type Chiffre } from '@/lib/academy/cas/chiffre';
import type { ExtraitDocument } from '@/lib/academy/cas/documents';
import './finance.css';

export interface ChoixDocument {
  /** Zone annotée de l'extrait : la ligne surlignée quand ce choix est sélectionné. */
  zone: string;
  ligne: string;
  chiffre: Chiffre;
  explication: string;
}

/**
 * Mission de lecture sur un extrait AUTHENTIQUE : chaque choix est une ligne du
 * document, surlignée sur la page dès qu'on la sélectionne ; la vérification
 * explique CE choix (pourquoi il convient, ou pourquoi pas). On peut réessayer.
 */
export default function MissionDocument({
  id,
  numero,
  titre,
  consigne,
  extrait,
  choix,
  correct,
  source,
  verifier,
  onReussite,
}: {
  id: string;
  numero: number;
  titre: string;
  consigne: string;
  extrait: ExtraitDocument;
  choix: readonly ChoixDocument[];
  correct: string;
  source: { href: string; libelle: string };
  verifier: string;
  onReussite?: () => void;
}) {
  const base = useId();
  const [choisi, setChoisi] = useState<string | null>(null);
  const [verifie, setVerifie] = useState(false);
  const juste = verifie && choisi === correct;
  const zone = choisi ? extrait.annotations.find((a) => a.id === choisi) : undefined;
  const retenu = choix.find((c) => c.zone === choisi);

  return (
    <section id={id} className="fin-mission" aria-labelledby={`${base}-titre`}>
      <h3 id={`${base}-titre`} className="fin-mission-titre">
        <span className="fin-exercice-num tabular" aria-hidden="true">
          {numero}
        </span>{' '}
        {titre}
      </h3>
      <div className="fin-mission-grille">
        <figure className="fin-mission-document">
          <div className="fin-mission-page">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={extrait.fichier} width={extrait.largeur} height={extrait.hauteur} alt={extrait.alt} loading="lazy" decoding="async" />
            {zone && (
              <span
                className={`fin-mission-zone${verifie ? (juste ? ' is-juste' : ' is-faux') : ''}`}
                aria-hidden="true"
                style={{ left: `${zone.x}%`, top: `${zone.y}%`, width: `${zone.largeur}%`, height: `${zone.hauteur}%` }}
              />
            )}
          </div>
          <figcaption className="fin-graph-legende">
            {extrait.legende}{' '}
            <a href={source.href} target="_blank" rel="noopener noreferrer">
              {source.libelle}
            </a>
          </figcaption>
        </figure>
        <fieldset className="fin-mission-choix">
          <legend className="fin-mission-consigne">{consigne}</legend>
          {choix.map((c) => (
            <label
              key={c.zone}
              className={`fin-mission-option${choisi === c.zone ? ' is-choisi' : ''}${verifie && c.zone === choisi ? (juste ? ' is-juste' : ' is-faux') : ''}`}
            >
              <input
                type="radio"
                name={`${base}-choix`}
                value={c.zone}
                checked={choisi === c.zone}
                onChange={() => {
                  setChoisi(c.zone);
                  setVerifie(false);
                }}
              />
              <span className="fin-mission-ligne">{c.ligne}</span>
              <span className="fin-mission-valeur tabular">{formaterChiffre(c.chiffre)}</span>
            </label>
          ))}
          <button
            type="button"
            className="fin-exercice-verifier"
            disabled={!choisi || juste}
            onClick={() => {
              setVerifie(true);
              if (choisi === correct) onReussite?.();
            }}
          >
            {verifier}
          </button>
          <div aria-live="polite">
            {verifie && retenu && <p className={`fin-exercice-retour${juste ? ' is-juste' : ''}`}>{retenu.explication}</p>}
          </div>
        </fieldset>
      </div>
    </section>
  );
}
