'use client';

import { useEffect, useMemo, type ReactNode } from 'react';
import type { Lesson, Section } from '@/lib/academy/types';
import type { DonneesSection } from '@/lib/academy/donneesServer';
import QcmBlock from '../../QcmBlock';
import SectionLecon, { type SlotsSection } from '../SectionLecon';
import { Texte } from '../Blocs';
import LessonHero from '../../premium/LessonHero';
import LessonStepper, { type EtapeNav } from '../../premium/LessonStepper';
import LearningObjectives from '../../premium/LearningObjectives';
import LearningTimeline from '../../premium/LearningTimeline';
import ResourceLibrary from '../../premium/ResourceLibrary';
import FinancialDocumentCard from '../../finance/FinancialDocumentCard';
import FinancialDocumentViewer from '../../finance/FinancialDocumentViewer';
import { useEtapesVisitees } from '../../premium/useEtapesVisitees';
import { reperesLecon } from '@/lib/academy/premium/reperes';
import { extrait, SOURCE_SONATEL_2025 } from '@/lib/academy/cas/documents';
import { ancreDe, ancresManquantes, indexAncre, PIECES, type IdAncre } from './ancres';
import {
  ANNOTATION_HERO,
  CAS,
  LIBELLE_LIEN_CARTE,
  LIBELLE_SOURCE,
  LIENS_CAS,
  OBJECTIFS,
  RESSOURCE_OFFICIELLE,
  RESSOURCES_WESTBOURSE,
  TITRE_RESSOURCES,
  VISIONNEUSES,
} from './editorial';
import '../lecon.css';
import './rapport-annuel.css';

/**
 * Leçon 1 du Niveau 2 « Lire un rapport annuel » — expérience premium.
 * Spec : docs/superpowers/specs/2026-11-28-academy-lecon1-premium-design.md
 * Le texte de la base est rendu EN ENTIER et dans l'ordre (SectionLecon) ; les
 * composants premium passent par les emplacements de la section, sans jamais
 * remplacer de texte. Une section dont le titre a changé garde le rendu standard.
 */
const PREFIXE = 'ra-etape-';
const SOURCE = { href: SOURCE_SONATEL_2025.url, libelle: LIBELLE_SOURCE };

function slotsPour(id: IdAncre | undefined, s: Section): SlotsSection | undefined {
  switch (id) {
    case 'pieces':
      return {
        points: (
          <div className="lp-bloc lp-large">
            <div className="fin-cartes">
              {s.points.map((p) => {
                const piece = PIECES.find((x) => x.motif.test(p.titre));
                const doc = piece ? extrait(piece.extrait) : null;
                return (
                  <FinancialDocumentCard
                    key={p.titre}
                    titre={p.titre}
                    detail={p.detail}
                    verifier={p.verifier}
                    vignette={doc?.vignette ? { src: doc.vignette, alt: `Aperçu : ${doc.alt}` } : null}
                    lien={piece ? { href: `#${PREFIXE}s${indexAncre(piece.section)}`, libelle: LIBELLE_LIEN_CARTE } : null}
                  />
                );
              })}
            </div>
          </div>
        ),
      };
    case 'ordre':
      return {
        etapes: (
          <div className="lp-bloc lp-col">
            <LearningTimeline etapes={s.etapes} />
          </div>
        ),
      };
    case 'resultat':
    case 'bilan':
    case 'tresorerie':
    case 'attestation': {
      const v = VISIONNEUSES[id];
      if (!v) return undefined;
      return {
        avantBlocs: (
          <div className="lp-bloc lp-large">
            <FinancialDocumentViewer titre={v.titre} extraits={v.extraits.map((e) => extrait(e))} source={SOURCE} />
          </div>
        ),
      };
    }
    case 'sources':
      return {
        apresBlocs: (
          <div className="lp-bloc lp-large">
            <ResourceLibrary
              titre={TITRE_RESSOURCES}
              idTitre="ra-ressources-titre"
              ressources={[
                { ...RESSOURCE_OFFICIELLE, href: SOURCE_SONATEL_2025.url, externe: true },
                ...RESSOURCES_WESTBOURSE,
              ]}
            />
          </div>
        ),
      };
    default:
      return undefined;
  }
}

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

  const hero = extrait('compte-de-resultat');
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
          lien: SOURCE,
          zone: hero.annotations.find((a) => a.id === 'cr-net'),
          annotation: ANNOTATION_HERO,
        }}
      />

      <LessonStepper libelle="Plan de la leçon" prefixe={PREFIXE} etapes={etapes} active={active} visitees={visitees} />

      {/* Le résumé sort du bandeau : il l'allongeait au point de repousser le document sous la ligne de flottaison. */}
      <div className="ra-intro lp-col">
        <Texte contenu={lesson.resume} />
      </div>

      <LearningObjectives objectifs={OBJECTIFS} />

      {lesson.sections.map((s, i) => (
        <div key={i} id={`${PREFIXE}s${i}`} className="ra-etape">
          <SectionLecon s={s} i={i} donnees={donnees?.[i]} slots={slotsPour(ancreDe(lesson.sections, i)?.id, s)} />
        </div>
      ))}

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
