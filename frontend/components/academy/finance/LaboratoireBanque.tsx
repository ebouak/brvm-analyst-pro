'use client';

import { useId, useState } from 'react';
import {
  calculerPerformance,
  expliquerChangementBanque,
  TEXTE_RAISON_BANQUE,
  type EntreesBanque,
  type IdEntreeBanque,
  type IdSortieBanque,
  type PrereglageBanque,
} from '@/lib/academy/cas/banque';
import './finance.css';

export interface TextesLaboBanque {
  titre: string;
  intro: string;
  badge: string;
  prereglages: string;
  noms: Record<PrereglageBanque['id'], string>;
  unite: string;
  groupes: { bilan: string; risque: string; resultat: string };
  libelles: Record<IdEntreeBanque, string>;
  sorties: Record<IdSortieBanque, string>;
  nonInterpretable: string;
  dernierChangement: string;
  attente: string;
  note: string;
}

/** Entrées en % (taux) ou en montants ; bornes du curseur par entrée. */
const POURCENT: ReadonlySet<IdEntreeBanque> = new Set(['tauxSouffrance', 'couverture', 'tauxImpot']);
const GROUPES: readonly { id: 'bilan' | 'risque' | 'resultat'; entrees: IdEntreeBanque[]; sorties: IdSortieBanque[] }[] = [
  { id: 'bilan', entrees: ['depots', 'credits'], sorties: ['creditsDepots'] },
  { id: 'risque', entrees: ['tauxSouffrance', 'couverture'], sorties: ['encoursSouffrance', 'provisions', 'coutRisqueCredits'] },
  { id: 'resultat', entrees: ['pnb', 'frais', 'coutRisque', 'tauxImpot'], sorties: ['coefficient', 'rbe', 'resultatAvantImpot', 'impot', 'resultatNet'] },
];
const SORTIE_POURCENT: ReadonlySet<IdSortieBanque> = new Set(['creditsDepots', 'coefficient', 'coutRisqueCredits']);

const lire = (s: string) => Number(s.replace(/[\s  ]/g, '').replace(',', '.').replace('%', ''));
const ecrire = (v: number) => v.toLocaleString('fr-FR', { maximumFractionDigits: 2 });
/** Signe moins typographique (−), lisible et insécable : jamais un trait d'union. */
const fmt = (v: number, d: number) => `${v < 0 ? '−' : ''}${Math.abs(v).toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d })}`;
const textes = (e: EntreesBanque) => Object.fromEntries(Object.entries(e).map(([k, v]) => [k, ecrire(v)])) as Record<IdEntreeBanque, string>;

function bornes(k: IdEntreeBanque, depart: number) {
  if (POURCENT.has(k)) return { min: 0, max: 100, pas: 0.5 };
  const a = Math.abs(depart) || 10;
  const pas = 10 ** Math.floor(Math.log10(a / 50));
  return { min: k === 'pnb' ? -Math.round(a * 0.5) : 0, max: Math.round(a * 2.5), pas };
}

function valeur(id: IdSortieBanque, v: number | null, unite: string): string | null {
  if (v === null) return null;
  return SORTIE_POURCENT.has(id) ? `${fmt(v, 1)} %` : `${fmt(v, 1)} ${unite}`;
}

/**
 * Laboratoire de performance bancaire, sur une banque FICTIVE : huit entrées, neuf
 * indicateurs recalculés, et une phrase qui explique le DERNIER changement. Un
 * indicateur sans objet (PNB nul, dépôts nuls…) est dit « non interprétable »,
 * avec sa raison, jamais affiché comme un chiffre.
 */
export default function LaboratoireBanque({
  id,
  prereglages,
  t,
  onManipule,
}: {
  id: string;
  prereglages: readonly PrereglageBanque[];
  t: TextesLaboBanque;
  onManipule?: () => void;
}) {
  const base = useId();
  const [pre, setPre] = useState(prereglages[0]);
  const [entrees, setEntrees] = useState(prereglages[0].entrees);
  const [saisies, setSaisies] = useState(() => textes(prereglages[0].entrees));
  const [explication, setExplication] = useState('');
  const r = calculerPerformance(entrees);

  const appliquer = (nouvelles: EntreesBanque) => {
    const phrase = expliquerChangementBanque(entrees, nouvelles);
    if (phrase) setExplication(phrase);
    setEntrees(nouvelles);
    onManipule?.();
  };
  const saisir = (k: IdEntreeBanque, texte: string) => {
    setSaisies((s) => ({ ...s, [k]: texte }));
    const v = lire(texte);
    if (texte.trim() !== '' && Number.isFinite(v)) appliquer({ ...entrees, [k]: v });
  };
  const glisser = (k: IdEntreeBanque, v: number) => {
    setSaisies((s) => ({ ...s, [k]: ecrire(v) }));
    appliquer({ ...entrees, [k]: v });
  };
  const charger = (p: PrereglageBanque) => {
    setExplication(expliquerChangementBanque(entrees, p.entrees));
    setPre(p);
    setEntrees(p.entrees);
    setSaisies(textes(p.entrees));
  };

  return (
    <section id={id} className="fin-lab fin-lab-banque" aria-labelledby={`${base}-titre`}>
      <div className="fin-lab-entete">
        <h3 id={`${base}-titre`} className="fin-lab-titre">
          {t.titre}
        </h3>
        <p className="fin-lab-badge">{t.badge}</p>
      </div>
      <p className="fin-lab-intro">{t.intro}</p>
      <div className="fin-lab-prereglages" role="group" aria-label={t.prereglages}>
        {prereglages.map((p) => (
          <button key={p.id} type="button" className="fin-lab-prereglage" aria-pressed={p.id === pre.id} onClick={() => charger(p)}>
            {t.noms[p.id]}
          </button>
        ))}
      </div>

      <div className="fin-lab-groupes">
        {GROUPES.map((g) => (
          <fieldset key={g.id} className="fin-lab-groupe">
            <legend className="fin-lab-groupe-titre">{t.groupes[g.id]}</legend>
            <div className="fin-lab-grille">
              <div className="fin-lab-entrees">
                {g.entrees.map((k) => {
                  const b = bornes(k, pre.entrees[k]);
                  const invalide = saisies[k].trim() === '' || !Number.isFinite(lire(saisies[k]));
                  const unite = POURCENT.has(k) ? '%' : t.unite;
                  return (
                    <div key={k} className="fin-lab-entree">
                      <label htmlFor={`${base}-${k}`} className="fin-lab-libelle">
                        {t.libelles[k]}
                      </label>
                      <div className="fin-lab-saisie">
                        <input
                          id={`${base}-${k}`}
                          inputMode="decimal"
                          value={saisies[k]}
                          aria-invalid={invalide}
                          onChange={(e) => saisir(k, e.target.value)}
                        />
                        <span className="fin-lab-unite">{unite}</span>
                      </div>
                      <input
                        type="range"
                        className="fin-lab-curseur"
                        min={b.min}
                        max={b.max}
                        step={b.pas}
                        value={Math.min(b.max, Math.max(b.min, Number.isFinite(entrees[k]) ? entrees[k] : b.min))}
                        aria-label={`${t.libelles[k]} (${unite})`}
                        onChange={(e) => glisser(k, Number(e.target.value))}
                      />
                    </div>
                  );
                })}
              </div>
              <dl className="fin-lab-sorties">
                {g.sorties.map((s) => {
                  const v = valeur(s, r[s], t.unite);
                  const raison = r.raisons[s];
                  return (
                    <div key={s} className={`fin-lab-sortie${v === null ? ' is-vide' : ''}`}>
                      <dt>
                        <span className="fin-lab-nom">{t.sorties[s]}</span>
                      </dt>
                      <dd>
                        {v !== null ? <span className="fin-lab-valeur tabular">{v}</span> : <span className="fin-lab-valeur">{t.nonInterpretable}</span>}
                        {v === null && raison && <span className="fin-lab-raison">{TEXTE_RAISON_BANQUE[raison]}</span>}
                      </dd>
                    </div>
                  );
                })}
              </dl>
            </div>
          </fieldset>
        ))}
      </div>

      <div className="fin-lab-explication" aria-live="polite">
        <p className="fin-lab-explication-titre">{t.dernierChangement}</p>
        <p className="fin-lab-explication-texte">{explication || t.attente}</p>
      </div>
      <p className="fin-lab-note">{t.note}</p>
    </section>
  );
}
