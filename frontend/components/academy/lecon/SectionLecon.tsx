'use client';

import type { ReactNode } from 'react';
import type { Section } from '@/lib/academy/types';
import { libelleSection } from '@/lib/academy/types';
import type { DonneesSection } from '@/lib/academy/donneesServer';
import LessonChart from '../LessonChart';
import { ChiffresCles, Encadres, Flux, Formules, Frise, Points, Tableau, Texte } from './Blocs';
import SimulationLecon from './Simulations';
import DonneesReelles from './DonneesReelles';
import Illustration from './Illustration';

/**
 * Rendu éditorial standard d'une section de leçon. Partagé par `LessonContent`
 * et par les expériences dédiées, qui l'emploient pour toute section qu'elles
 * n'enrichissent pas (le texte de la base n'est jamais perdu).
 */
function role(s: Section): string | null {
  if (s.type === 'piege' || s.type === 'retenir' || (s.type === 'cas' && s.reel)) return libelleSection(s);
  return null;
}

/**
 * Emplacements optionnels d'une expérience dédiée : remplacer le rendu des points
 * ou des étapes (même contenu, autre présentation), insérer avant ou après les blocs.
 * Sans eux, le rendu est exactement le rendu standard.
 */
export interface SlotsSection {
  points?: ReactNode;
  etapes?: ReactNode;
  avantBlocs?: ReactNode;
  apresBlocs?: ReactNode;
}

export default function SectionLecon({
  s,
  i,
  donnees,
  slots,
}: {
  s: Section;
  i: number;
  donnees?: DonneesSection | null;
  slots?: SlotsSection;
}) {
  const largeFrise = s.etapes.length > 0 && s.etapes_style === 'frise';
  return (
    <section className={`lp-section lp-large lp-section--${s.type}`} aria-labelledby={`lp-s${i}`}>
      <div className="lp-col">
        <h2 id={`lp-s${i}`} className="lp-h2">
          {s.titre}
          {role(s) && <span className="lp-role">{role(s)}</span>}
        </h2>
      </div>
      <div className="lp-col lp-corps">
        <Texte contenu={s.contenu} />
      </div>
      {slots?.avantBlocs}

      {s.flux.length > 0 && (
        <div className="lp-bloc">
          <Flux etapes={s.flux} titre={s.titre} />
        </div>
      )}
      {s.illustration && (
        <div className="lp-bloc lp-large">
          <Illustration illustration={s.illustration} />
        </div>
      )}
      {s.formules.length > 0 && (
        <div className="lp-bloc lp-col">
          <Formules formules={s.formules} />
        </div>
      )}
      {s.stats.length > 0 && (
        <div className="lp-bloc lp-col">
          <ChiffresCles stats={s.stats} />
        </div>
      )}
      {s.simulation && (
        <div className="lp-bloc">
          <SimulationLecon sim={s.simulation} />
        </div>
      )}
      {s.simulations.map((sm, k) => (
        <div key={k} className="lp-bloc">
          <SimulationLecon sim={sm} />
        </div>
      ))}
      {s.donnees_reelles && (
        <div className="lp-bloc">
          <DonneesReelles donnees={donnees} />
        </div>
      )}
      {s.tableau && (
        <div className="lp-bloc lp-col">
          <Tableau tableau={s.tableau} />
        </div>
      )}
      {s.tableaux.map((t, k) => (
        <div key={`t${k}`} className="lp-bloc lp-col">
          <Tableau tableau={t} />
        </div>
      ))}
      {s.graphiques.map((g, k) => (
        <div key={`g${k}`} className="lp-bloc">
          <LessonChart chart={g} variant="slide" />
        </div>
      ))}
      {s.etapes.length > 0 &&
        (slots?.etapes ?? (
          <div className={`lp-bloc ${largeFrise ? 'lp-large' : 'lp-col'}`}>
            <Frise etapes={s.etapes} style={s.etapes_style} />
          </div>
        ))}
      {s.points.length > 0 &&
        (slots?.points ?? (
          <div className="lp-bloc lp-col lp-corps">
            <Points points={s.points} />
          </div>
        ))}
      {s.encadres.length > 0 && (
        <div className="lp-bloc lp-col">
          <Encadres encadres={s.encadres} />
        </div>
      )}
      {slots?.apresBlocs}
    </section>
  );
}
