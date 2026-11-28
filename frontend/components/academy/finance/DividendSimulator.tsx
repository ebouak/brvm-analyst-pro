'use client';

import { useId, useState } from 'react';
import { formaterChiffre } from '@/lib/academy/cas/chiffre';
import { simulerDividende, type BaseActions } from '@/lib/academy/cas/derivations';
import EtiquetteDonnee from './EtiquetteDonnee';
import './finance.css';

/**
 * Simulateur sur le VRAI dividende Sonatel : le lecteur saisit un nombre d'actions
 * (un exemple, étiqueté comme tel), les montants par action viennent de la source.
 * Descriptif : ce qu'aurait rapporté ce dividende, jamais une prévision.
 */
export default function DividendSimulator({
  titre,
  consigne,
  avertissement,
}: {
  titre: string;
  consigne: string;
  avertissement: string;
}) {
  const id = useId();
  const [saisie, setSaisie] = useState('100');
  const [base, setBase] = useState<BaseActions>('apres');
  const nombre = Number.parseInt(saisie.replace(/\s/g, ''), 10);
  const valide = Number.isFinite(nombre) && nombre >= 0 && nombre <= 10_000_000;
  const r = simulerDividende(valide ? nombre : 0, base);

  return (
    <section className="fin-simulateur" aria-labelledby={`${id}-titre`}>
      <h3 id={`${id}-titre`} className="fin-graph-titre">
        {titre}
      </h3>
      <p className="fin-graph-note">{consigne}</p>
      <div className="fin-simulateur-saisie">
        <label htmlFor={`${id}-nombre`}>Nombre d’actions</label>
        <input
          id={`${id}-nombre`}
          inputMode="numeric"
          value={saisie}
          onChange={(e) => setSaisie(e.target.value)}
          aria-invalid={!valide}
          aria-describedby={`${id}-aide`}
        />
        <fieldset className="fin-simulateur-base">
          <legend>Ces actions sont comptées</legend>
          <label>
            <input type="radio" name={`${id}-base`} checked={base === 'apres'} onChange={() => setBase('apres')} /> après le
            fractionnement
          </label>
          <label>
            <input type="radio" name={`${id}-base`} checked={base === 'avant'} onChange={() => setBase('avant')} /> avant le
            fractionnement
          </label>
        </fieldset>
        <p id={`${id}-aide`} className="fin-graph-legende">
          {valide ? 'Un nombre entier d’actions, saisi à titre d’exemple.' : 'Saisissez un nombre entier d’actions.'}
        </p>
      </div>
      <dl className="fin-simulateur-resultat" aria-live="polite">
        {[
          ['Dividende brut', r.brut],
          ['Retenue à la source', r.retenue],
          ['Dividende net reçu', r.net],
        ].map(([libelle, c]) => (
          <div key={libelle as string} className="fin-dividende-ligne">
            <dt>{libelle as string}</dt>
            <dd>
              <span className="fin-dividende-valeur tabular">{formaterChiffre(c as ReturnType<typeof simulerDividende>['net'])}</span>
              <EtiquetteDonnee chiffre={c as ReturnType<typeof simulerDividende>['net']} />
            </dd>
          </div>
        ))}
      </dl>
      <p className="fin-graph-legende">{avertissement}</p>
    </section>
  );
}
