'use client';

import { useEffect, useMemo, type ReactNode } from 'react';
import type { Lesson } from '@/lib/academy/types';
import type { DonneesSection } from '@/lib/academy/donneesServer';
import QcmBlock from '../../QcmBlock';
import SectionLecon from '../SectionLecon';
import { Texte } from '../Blocs';
import LessonHero from '../../premium/LessonHero';
import LessonStepper, { type EtapeNav } from '../../premium/LessonStepper';
import LearningObjectives from '../../premium/LearningObjectives';
import LearningTimeline from '../../premium/LearningTimeline';
import { useEtapesVisitees } from '../../premium/useEtapesVisitees';
import { reperesLecon } from '@/lib/academy/premium/reperes';
import { EXTRAITS, SOURCE_SONATEL_2025 } from '@/lib/academy/cas/documents';
import { ancreDe, ancresManquantes } from './ancres';
import { ANNOTATION_HERO, CAS, LIENS_CAS, OBJECTIFS } from './editorial';
import '../lecon.css';
import './rapport-annuel.css';

/**
 * Leçon 1 du Niveau 2 « Lire un rapport annuel » — expérience premium.
 * Spec : docs/superpowers/specs/2026-11-28-academy-lecon1-premium-design.md
 * Le texte de la base est rendu EN ENTIER et dans l'ordre ; les composants
 * premium s'ajoutent à leur section (ancres.ts), sans jamais remplacer de texte.
 */
const PREFIXE = 'ra-etape-';

export default function Lecon1RapportAnnuelExperience({
  lesson,
  quizPassed,
  onQuizAnswer,
  exerciseSlot,
  donnees,
}: {
  lesson: Lesson;
  quizPassed: boolean | null;
  onQuizAnswer: (correct: boolean) => void;
  exerciseSlot?: ReactNode;
  donnees?: Record<number, DonneesSection | null>;
}) {
  const questions = lesson.quiz?.length ? lesson.quiz : lesson.qcm ? [lesson.qcm] : [];
  const etapes = useMemo<EtapeNav[]>(() => {
    const liste = lesson.sections.map((s, i) => ({
      id: `s${i}`,
      court: ancreDe(lesson.sections, i)?.court ?? s.titre,
    }));
    return questions.length > 0 ? [...liste, { id: 'quiz', court: 'Quiz' }] : liste;
  }, [lesson.sections, questions.length]);
  const { active, visitees } = useEtapesVisitees(
    etapes.map((e) => e.id),
    PREFIXE,
  );

  useEffect(() => {
    const manquantes = ancresManquantes(lesson.sections);
    if (manquantes.length > 0) {
      console.warn('[Leçon 1 premium] sections non rattachées, rendu standard :', manquantes.join(', '));
    }
  }, [lesson.sections]);

  const hero = EXTRAITS.compteDeResultat;
  const liens = [...(lesson.liens ?? []), ...LIENS_CAS];

  return (
    <article className="lp ra">
      <LessonHero
        titre={lesson.titre}
        sousTitre={lesson.sous_titre}
        reperes={reperesLecon(lesson, { cas: CAS, extraitAuthentique: true })}
        visuel={{
          src: hero.fichier,
          largeur: hero.largeur,
          hauteur: hero.hauteur,
          alt: hero.alt,
          legende: hero.legende,
          lien: { href: SOURCE_SONATEL_2025.url, libelle: 'Consulter le document original' },
          zone: hero.annotations[0],
          annotation: ANNOTATION_HERO,
        }}
      />

      <LessonStepper libelle="Plan de la leçon" prefixe={PREFIXE} etapes={etapes} active={active} visitees={visitees} />

      {/* Le résumé sort du bandeau : il l'allongeait au point de repousser le document sous la ligne de flottaison. */}
      <div className="ra-intro lp-col">
        <Texte contenu={lesson.resume} />
      </div>

      <LearningObjectives objectifs={OBJECTIFS} />

      {lesson.sections.map((s, i) => {
        const ancre = ancreDe(lesson.sections, i);
        if (ancre?.id === 'ordre' && s.etapes.length > 0) {
          return (
            <section
              key={i}
              id={`${PREFIXE}s${i}`}
              className="lp-section lp-large ra-section"
              aria-labelledby={`lp-s${i}`}
            >
              <div className="lp-col">
                <h2 id={`lp-s${i}`} className="lp-h2">
                  {s.titre}
                </h2>
              </div>
              <div className="lp-col lp-corps">
                <Texte contenu={s.contenu} />
              </div>
              <div className="lp-bloc lp-col">
                <LearningTimeline etapes={s.etapes} />
              </div>
            </section>
          );
        }
        return (
          <div key={i} id={`${PREFIXE}s${i}`} className="ra-etape">
            <SectionLecon s={s} i={i} donnees={donnees?.[i]} />
          </div>
        );
      })}

      {exerciseSlot && <div className="lp-exercice lp-col">{exerciseSlot}</div>}

      {questions.length > 0 && (
        <div id={`${PREFIXE}quiz`}>
          <QcmBlock questions={questions} alreadyPassed={quizPassed} onAnswer={onQuizAnswer} />
        </div>
      )}

      <footer className="ra-conclusion lp-large">
        {liens.length > 0 && (
          <>
            <h2 className="ra-conclusion-titre">Pratiquer sur WestBourse</h2>
            <ul className="ra-conclusion-liens">
              {liens.map((l) => (
                <li key={l.href}>
                  <a href={l.href}>{l.label}</a>
                </li>
              ))}
            </ul>
          </>
        )}
        {lesson.avertissement && (
          <p className="ra-avertissement" role="note">
            {lesson.avertissement}
          </p>
        )}
      </footer>
    </article>
  );
}
