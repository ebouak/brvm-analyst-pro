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
import PracticalExercise from '../../premium/PracticalExercise';
import LessonSummary from '../../premium/LessonSummary';
import FinancialDocumentViewer from '../../finance/FinancialDocumentViewer';
import PerCalculator from '../../finance/PerCalculator';
import CalculPasAPas from '../../finance/CalculPasAPas';
import PerRuler from '../../finance/PerRuler';
import { useEtapesVisitees } from '../../premium/useEtapesVisitees';
import { reperesLecon } from '@/lib/academy/premium/reperes';
import { extrait, SOURCE_SONATEL_2025 } from '@/lib/academy/cas/documents';
import { calculerPer, perSonatelPasAPas, valeursExercicesPer, zonesPer } from '@/lib/academy/cas/per';
import { remplir } from '@/lib/academy/cas/derivations';
import { ancreDePer, ancresManquantesPer, type IdAncrePer } from './ancres';
import {
  ANNOTATION_HERO,
  CALCULATEUR,
  CAS,
  DOCUMENT,
  EXERCICES,
  LIENS_CAS,
  MEMO,
  OBJECTIFS,
  PAS_A_PAS,
  REGLE,
  TITRE_EXERCICES,
} from './editorial';
import '../lecon.css';
import '../rapport-annuel/rapport-annuel.css';

/**
 * Leçon 2 du Niveau 2 « Le PER » — expérience premium, sur le modèle de la Leçon 1
 * (mêmes composants, même règle : texte de la base rendu EN ENTIER, composants dans
 * les emplacements de section, jamais de texte remplacé). Le PER dépend du cours :
 * le pas à pas est figé à la séance de référence et le dit ; le PER du jour reste
 * dans les blocs « données réelles » existants.
 */
const PREFIXE = 'per-etape-';
const SOURCE = { href: SOURCE_SONATEL_2025.url, libelle: 'Consulter le document original' };

/** Exemple fictif de la leçon (§1) comme point de départ du calculateur, lu dans le contenu. */
function departCalculateur(s: Section): { resultat: number; actions: number; cours: number } {
  const ex = s.formules.map((f) => f.exemple ?? '');
  const nombres = (t: string) => [...t.matchAll(/\d[\d\s  ]*(?:,\d+)?/g)].map((m) => Number(m[0].replace(/[\s  ]/g, '').replace(',', '.')));
  const [resultat, actions] = nombres(ex[0] ?? '');
  const [cours] = nombres(ex[1] ?? '');
  if (resultat > 0 && actions > 0 && cours > 0 && calculerPer(resultat, actions, cours).per !== null) return { resultat, actions, cours };
  return { resultat: 0, actions: 1, cours: 0 };
}

function slotsPour(id: IdAncrePer | undefined, s: Section, lesson: Lesson): SlotsSection | undefined {
  switch (id) {
    case 'formules':
      return {
        apresBlocs: (
          <div className="lp-bloc lp-large">
            <PerCalculator titre={CALCULATEUR.titre} depart={departCalculateur(s)} notePerte={CALCULATEUR.notePerte} />
          </div>
        ),
      };
    case 'sonatel': {
      const pas = perSonatelPasAPas();
      const raconte = lesson.sections.find((x, i) => ancreDePer(lesson.sections, i)?.id === 'raconte');
      const zones = raconte ? zonesPer(raconte.stats) : null;
      const libelles = raconte?.stats.map((x) => x.label) ?? [];
      const perG = pas.etapes.find((e) => e.id === 'per-groupe')!.chiffre;
      const perC = pas.etapes.find((e) => e.id === 'per-conso')!.chiffre;
      return {
        avantBlocs: (
          <>
            <div className="lp-bloc lp-large">
              <FinancialDocumentViewer titre={DOCUMENT.titre} extraits={[extrait('compte-de-resultat')]} source={SOURCE} />
            </div>
            <div className="lp-bloc lp-large">
              <CalculPasAPas titre={PAS_A_PAS.titre} etapes={pas.etapes} note={PAS_A_PAS.note} />
            </div>
            {zones && libelles.length === 3 && (
              <div className="lp-bloc lp-large">
                <PerRuler
                  titre={REGLE.titre}
                  zones={zones}
                  libelles={[libelles[0], libelles[1], libelles[2]]}
                  reperes={[
                    { libelle: REGLE.reperes[0], chiffre: perG },
                    { libelle: REGLE.reperes[1], chiffre: perC },
                  ]}
                  note={REGLE.note}
                />
              </div>
            )}
          </>
        ),
      };
    }
    case 'pieges': {
      const valeurs = valeursExercicesPer();
      return {
        apresBlocs: (
          <div className="lp-bloc lp-large">
            <section className="fin-exercices" aria-label={TITRE_EXERCICES}>
              <p className="fin-graph-titre">{TITRE_EXERCICES}</p>
              {EXERCICES.map((e, i) => (
                <PracticalExercise
                  key={e.id}
                  numero={i + 1}
                  titre={e.titre}
                  question={remplir(e.question, valeurs)}
                  choix={e.choix.map((c) => remplir(c, valeurs))}
                  correct={e.correct}
                  explication={remplir(e.explication, valeurs)}
                />
              ))}
            </section>
          </div>
        ),
      };
    }
    case 'essentiel': {
      const formules = lesson.sections.find((x, i) => ancreDePer(lesson.sections, i)?.id === 'formules')?.formules ?? [];
      const pas = perSonatelPasAPas().etapes;
      const v = (cle: string) => pas.find((e) => e.id === cle)!.chiffre;
      return {
        apresBlocs: (
          <div className="lp-bloc lp-large">
            <LessonSummary
              titre={MEMO.titre}
              titreQuestions={MEMO.titreQuestions}
              titreOrdre={MEMO.titreOrdre}
              questions={s.points.map((p) => p.titre)}
              ordre={formules.map((f) => `${f.nom} = ${f.expression}`)}
              chiffres={[
                { libelle: 'Cours de clôture de référence', chiffre: v('cours') },
                { libelle: 'Bénéfice par action, part du groupe', chiffre: v('bpa-groupe') },
                { libelle: 'PER sur la part du groupe', chiffre: v('per-groupe') },
                { libelle: 'PER sur le résultat consolidé', chiffre: v('per-conso') },
              ]}
              source={MEMO.source}
              avertissement={lesson.avertissement}
            />
          </div>
        ),
      };
    }
    default:
      return undefined;
  }
}

export default function Lecon2PerExperience({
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
    const liste = lesson.sections.map((s, i) => ({ id: `s${i}`, court: ancreDePer(lesson.sections, i)?.court ?? s.titre }));
    return questions.length > 0 ? [...liste, { id: 'quiz', court: 'Quiz' }] : liste;
  }, [lesson.sections, questions.length]);
  const { active, visitees } = useEtapesVisitees(
    etapes.map((e) => e.id),
    PREFIXE,
  );

  useEffect(() => {
    const manquantes = ancresManquantesPer(lesson.sections);
    if (manquantes.length > 0) console.warn('[Leçon 2 premium] sections non rattachées, rendu standard :', manquantes.join(', '));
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
          zone: hero.annotations.find((a) => a.id === 'cr-groupe'),
          annotation: ANNOTATION_HERO,
        }}
      />

      <LessonStepper libelle="Plan de la leçon" prefixe={PREFIXE} etapes={etapes} active={active} visitees={visitees} />

      <div className="ra-intro lp-col">
        <Texte contenu={lesson.resume} />
      </div>

      <LearningObjectives objectifs={OBJECTIFS} />

      {lesson.sections.map((s, i) => (
        <div key={i} id={`${PREFIXE}s${i}`} className="ra-etape">
          <SectionLecon s={s} i={i} donnees={donnees?.[i]} slots={slotsPour(ancreDePer(lesson.sections, i)?.id, s, lesson)} />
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
