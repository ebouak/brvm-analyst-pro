'use client';

import { useId, useState } from 'react';
import {
  calculerRatios,
  expliquerVariation,
  lecturePosition,
  TEXTE_RAISON,
  type EntreesValorisation,
  type IdEntree,
  type IdRatio,
  type Ratios,
} from '@/lib/academy/cas/valorisation';
import './finance.css';

export interface PrereglageLab {
  id: string;
  libelle: string;
  /** Réel (comptes publiés) ou exemple fictif : dit en toutes lettres. */
  reel: boolean;
  badge: string;
  entrees: EntreesValorisation;
}

export interface TextesLab {
  titre: string;
  intro: string;
  unite: string;
  libelles: Record<IdEntree, string>;
  aides: Record<IdEntree, string>;
  sorties: Record<IdRatio, string>;
  identite: string;
  nonInterpretable: string;
  badgeModifie: string;
  prereglages: string;
  dernierChangement: string;
  attente: string;
  lecture: string;
  lectures: { prime: string; decote: string; pair: string; perte: string };
  note: string;
}

const ORDRE: readonly IdEntree[] = ['resultat', 'fondsPropres', 'capitalisation'];
const lire = (s: string) => Number(s.replace(/[\s  ]/g, '').replace(',', '.'));
const ecrire = (v: number) => v.toLocaleString('fr-FR', { maximumFractionDigits: 1 });
const fmt = (v: number, d: number) => v.toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d });
const textes = (e: EntreesValorisation) => ({ resultat: ecrire(e.resultat), fondsPropres: ecrire(e.fondsPropres), capitalisation: ecrire(e.capitalisation) });

/** Bornes du curseur autour de la valeur de départ ; résultat et fonds propres peuvent devenir négatifs. */
function bornes(depart: number, entree: IdEntree) {
  const a = Math.abs(depart) || 1;
  const pas = 10 ** Math.floor(Math.log10(a / 50));
  const arrondi = (v: number) => Math.round(v / pas) * pas;
  return { min: entree === 'capitalisation' ? 0 : arrondi(-a * 0.5), max: arrondi(a * 2.5), pas };
}

function valeur(r: Ratios, id: IdRatio): string | null {
  const v = r[id];
  if (v === null) return null;
  return id === 'roe' ? `${fmt(v * 100, 1)} %` : `${fmt(v, id === 'pb' ? 2 : 1)} fois`;
}

/**
 * Laboratoire de valorisation : trois montants réglables, trois ratios recalculés,
 * l'identité P/B = PER × ROE vérifiée en direct, et une phrase qui explique le
 * DERNIER changement. Préréglage réel modifié : il est dit que ce ne sont plus les
 * comptes publiés.
 */
export default function LaboratoireValorisation({
  id,
  prereglages,
  t,
  onManipule,
}: {
  id: string;
  prereglages: readonly PrereglageLab[];
  t: TextesLab;
  onManipule?: () => void;
}) {
  const base = useId();
  const [pre, setPre] = useState(prereglages[0]);
  const [entrees, setEntrees] = useState(prereglages[0].entrees);
  const [saisies, setSaisies] = useState(() => textes(prereglages[0].entrees));
  const [modifie, setModifie] = useState(false);
  const [explication, setExplication] = useState('');
  const r = calculerRatios(entrees);
  const position = lecturePosition(r);

  const appliquer = (nouvelles: EntreesValorisation) => {
    const e = expliquerVariation(entrees, nouvelles, calculerRatios(entrees), calculerRatios(nouvelles));
    if (e.phrase) setExplication(e.phrase);
    setEntrees(nouvelles);
    setModifie(true);
    onManipule?.();
  };
  const saisir = (k: IdEntree, texte: string) => {
    setSaisies((s) => ({ ...s, [k]: texte }));
    const v = lire(texte);
    if (texte.trim() !== '' && Number.isFinite(v)) appliquer({ ...entrees, [k]: v });
  };
  const glisser = (k: IdEntree, v: number) => {
    setSaisies((s) => ({ ...s, [k]: ecrire(v) }));
    appliquer({ ...entrees, [k]: v });
  };
  const charger = (p: PrereglageLab) => {
    const e = expliquerVariation(entrees, p.entrees, calculerRatios(entrees), calculerRatios(p.entrees));
    setPre(p);
    setEntrees(p.entrees);
    setSaisies(textes(p.entrees));
    setModifie(false);
    setExplication(e.phrase);
  };

  const badge = pre.reel && modifie ? t.badgeModifie : pre.badge;
  const lectures = [
    position.prix ? t.lectures[position.prix] : null,
    position.perte ? t.lectures.perte : null,
  ].filter((x): x is string => !!x);

  return (
    <section id={id} className="fin-lab" aria-labelledby={`${base}-titre`}>
      <div className="fin-lab-entete">
        <h3 id={`${base}-titre`} className="fin-lab-titre">
          {t.titre}
        </h3>
        <p className={`fin-lab-badge${pre.reel && !modifie ? ' is-reel' : ''}`}>{badge}</p>
      </div>
      <p className="fin-lab-intro">{t.intro}</p>

      <div className="fin-lab-prereglages" role="group" aria-label={t.prereglages}>
        {prereglages.map((p) => (
          <button key={p.id} type="button" className="fin-lab-prereglage" aria-pressed={p.id === pre.id && !modifie} onClick={() => charger(p)}>
            {p.libelle}
          </button>
        ))}
      </div>

      <div className="fin-lab-grille">
        <div className="fin-lab-entrees">
          {ORDRE.map((k) => {
            const b = bornes(pre.entrees[k], k);
            const invalide = saisies[k].trim() === '' || !Number.isFinite(lire(saisies[k]));
            const curseur = Math.min(b.max, Math.max(b.min, entrees[k]));
            return (
              <div key={k} className="fin-lab-entree">
                <label htmlFor={`${base}-${k}`} className="fin-lab-libelle">
                  {t.libelles[k]}
                  <span className="fin-lab-aide">{t.aides[k]}</span>
                </label>
                <div className="fin-lab-saisie">
                  <input
                    id={`${base}-${k}`}
                    inputMode="decimal"
                    value={saisies[k]}
                    aria-invalid={invalide}
                    onChange={(e) => saisir(k, e.target.value)}
                  />
                  <span className="fin-lab-unite">{t.unite}</span>
                </div>
                <input
                  type="range"
                  className="fin-lab-curseur"
                  min={b.min}
                  max={b.max}
                  step={b.pas}
                  value={curseur}
                  aria-label={`${t.libelles[k]} (${t.unite})`}
                  onChange={(e) => glisser(k, Number(e.target.value))}
                />
              </div>
            );
          })}
        </div>

        <div className="fin-lab-resultats">
          <dl className="fin-lab-sorties">
            {(['pb', 'roe', 'per'] as const).map((idR) => {
              const v = valeur(r, idR);
              const raison = r.raisons[idR];
              return (
                <div key={idR} className={`fin-lab-sortie${v === null ? ' is-vide' : ''}`}>
                  <dt>
                    <span className="fin-lab-sigle">{idR === 'pb' ? 'P/B' : idR === 'roe' ? 'ROE' : 'PER'}</span>
                    <span className="fin-lab-nom">{t.sorties[idR]}</span>
                  </dt>
                  <dd>
                    {v !== null ? <span className="fin-lab-valeur tabular">{v}</span> : <span className="fin-lab-valeur">{t.nonInterpretable}</span>}
                    {v === null && raison && <span className="fin-lab-raison">{TEXTE_RAISON[raison]}</span>}
                  </dd>
                </div>
              );
            })}
          </dl>
          <p className="fin-lab-identite">
            <span>{t.identite}</span>{' '}
            {r.identite !== null ? <span className="tabular">{`${fmt(r.identite, 2)} fois`}</span> : <span>{t.nonInterpretable}</span>}
          </p>
          <div className="fin-lab-explication" aria-live="polite">
            <p className="fin-lab-explication-titre">{t.dernierChangement}</p>
            <p className="fin-lab-explication-texte">{explication || t.attente}</p>
          </div>
          {lectures.length > 0 && (
            <div className="fin-lab-lecture">
              <p className="fin-lab-explication-titre">{t.lecture}</p>
              {lectures.map((l) => (
                <p key={l} className="fin-lab-explication-texte">
                  {l}
                </p>
              ))}
            </div>
          )}
        </div>
      </div>
      <p className="fin-lab-note">{t.note}</p>
    </section>
  );
}
