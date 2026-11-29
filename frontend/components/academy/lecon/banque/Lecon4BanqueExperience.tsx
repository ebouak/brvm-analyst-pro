'use client';

import { Fragment, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Lesson, Section } from '@/lib/academy/types';
import type { DonneesSection } from '@/lib/academy/donneesServer';
import QcmBlock from '../../QcmBlock';
import SectionLecon, { type SlotsSection } from '../SectionLecon';
import { Texte } from '../Blocs';
import LessonHero from '../../premium/LessonHero';
import LessonStepper, { type EtapeNav } from '../../premium/LessonStepper';
import LearningObjectives from '../../premium/LearningObjectives';
import LessonSummary from '../../premium/LessonSummary';
import PanneauIndicateurs, { ParcoursAteliers } from '../../premium/PanneauIndicateurs';
import BilanBancaireInteractif from '../../finance/BilanBancaireInteractif';
import CascadeBancaire from '../../finance/CascadeBancaire';
import LaboratoireBanque from '../../finance/LaboratoireBanque';
import { useEtapesVisitees } from '../../premium/useEtapesVisitees';
import { reperesLecon } from '@/lib/academy/premium/reperes';
import { remplir } from '@/lib/academy/cas/derivations';
import { ANNEES_SGBC, bilanSgbc, cascadeSgbc, comparaisonSgbc, LU_LE_SGBC, PREREGLAGES_BANQUE } from '@/lib/academy/cas/banque';
import { ancreDeBanque, ancresManquantesBanque, type IdAncreBanque } from './ancres';
import { ACCROCHE, BILAN, CAS, CASCADE, CTA, LAB, LIENS_CAS, MEMO, OBJECTIFS, PANNEAU, PARCOURS, PIEGES } from './editorial';
import '../lecon.css';
import '../rapport-annuel/rapport-annuel.css';
import '../pb-roe/pb-roe.css';
import './banque.css';

/**
 * Leçon 4 du Niveau 2 « Analyser une banque cotée » — expérience premium, phase 1.
 * Même règle que les Leçons 1 à 3 : le texte de la base est rendu EN ENTIER, les
 * composants se posent dans les emplacements des sections rattachées (ancres.ts).
 * Chiffres réels : Société Générale Côte d’Ivoire, comptes 2024 et 2025 publiés
 * (lib/academy/cas/banque.ts). Laboratoire : banque fictive, dite comme telle.
 */
const PREFIXE = 'banque-etape-';
const CLE_ATELIERS = 'ws-academy-n2-lecon4-ateliers';
type IdAtelier = (typeof PARCOURS.ateliers)[number]['id'];
const ANCRE_ATELIER: Record<IdAtelier, string> = {
  bilan: 'banque-atelier-bilan',
  cascade: 'banque-atelier-cascade',
  labo: 'banque-atelier-labo',
  pieges: 'banque-atelier-pieges',
};
const SECTION_ATELIER: Record<IdAtelier, IdAncreBanque> = { bilan: 'metier', cascade: 'resultat', labo: 'indicateurs', pieges: 'pieges' };

const dateLisible = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

/** Ateliers terminés : commodité locale (localStorage), jamais indispensable. */
function useAteliers() {
  const [termines, setTermines] = useState<ReadonlySet<string>>(new Set());
  useEffect(() => {
    try {
      const brut = window.localStorage.getItem(CLE_ATELIERS);
      if (brut) setTermines(new Set(JSON.parse(brut) as string[]));
    } catch {
      /* stockage indisponible : l'avancement reste en mémoire */
    }
  }, []);
  const marquer = useCallback((id: string) => {
    setTermines((prev) => {
      if (prev.has(id)) return prev;
      const suivant = new Set([...prev, id]);
      try {
        window.localStorage.setItem(CLE_ATELIERS, JSON.stringify([...suivant]));
      } catch {
        /* idem */
      }
      return suivant;
    });
  }, []);
  return { termines, marquer };
}

export default function Lecon4BanqueExperience({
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
  const bilan = useMemo(() => bilanSgbc('2025'), []);
  const comparaison = useMemo(() => comparaisonSgbc(), []);
  const cascades = useMemo(
    () => Object.fromEntries(ANNEES_SGBC.map((a) => [a, cascadeSgbc(a, CASCADE.libelles)])),
    [],
  );
  const dates = { exercice: ANNEES_SGBC[1], avant: ANNEES_SGBC[0], apres: ANNEES_SGBC[1], luLe: dateLisible(LU_LE_SGBC) };
  const e25 = comparaison.apres;

  const questions = lesson.quiz?.length ? lesson.quiz : lesson.qcm ? [lesson.qcm] : [];
  const etapes = useMemo<EtapeNav[]>(() => {
    const liste: EtapeNav[] = lesson.sections.map((s, i) => ({ id: `s${i}`, court: ancreDeBanque(lesson.sections, i)?.court ?? s.titre }));
    return questions.length > 0 ? [...liste, { id: 'quiz', court: 'Quiz' }] : liste;
  }, [lesson.sections, questions.length]);
  const { active, visitees } = useEtapesVisitees(
    etapes.map((e) => e.id),
    PREFIXE,
  );
  const { termines, marquer } = useAteliers();
  const indexDe = (id: IdAncreBanque) => lesson.sections.findIndex((_, i) => ancreDeBanque(lesson.sections, i)?.id === id);
  const indexPieges = indexDe('pieges');

  useEffect(() => {
    if (indexPieges >= 0 && visitees.has(`s${indexPieges}`)) marquer('pieges');
  }, [visitees, indexPieges, marquer]);
  useEffect(() => {
    const manquantes = ancresManquantesBanque(lesson.sections);
    if (manquantes.length > 0) console.warn('[Leçon 4 premium] sections non rattachées, rendu standard :', manquantes.join(', '));
  }, [lesson.sections]);

  const slotsPour = (id: IdAncreBanque | undefined, s: Section): SlotsSection | undefined => {
    switch (id) {
      case 'metier':
        return {
          apresBlocs: (
            <div className="lp-bloc lp-large">
              <BilanBancaireInteractif
                id={ANCRE_ATELIER.bilan}
                bilan={bilan}
                t={{ ...BILAN, intro: remplir(BILAN.intro, dates), legende: remplir(BILAN.legende, dates) }}
                onExplore={() => marquer('bilan')}
              />
            </div>
          ),
        };
      case 'resultat':
        return {
          apresBlocs: (
            <div className="lp-bloc lp-large">
              <CascadeBancaire
                id={ANCRE_ATELIER.cascade}
                exercices={ANNEES_SGBC}
                cascades={cascades}
                comparaison={comparaison}
                t={{
                  titre: CASCADE.titre,
                  titreExercice: CASCADE.titreExercice,
                  intro: CASCADE.intro,
                  choisir: CASCADE.choisir,
                  noteArrondi: CASCADE.noteArrondi,
                  legende: remplir(CASCADE.legende, dates),
                  libellesPostes: {
                    pnb: CASCADE.libelles.pnb,
                    fraisGeneraux: CASCADE.libelles.frais,
                    rbe: CASCADE.libelles.rbe,
                    coutRisque: CASCADE.libelles.risque,
                    resultatNet: CASCADE.libelles.rn,
                  },
                  variationsTitre: CASCADE.variations.titre,
                  diagnostic: CASCADE.diagnostic,
                }}
                onExplore={() => marquer('cascade')}
              />
            </div>
          ),
        };
      case 'indicateurs':
        return {
          apresBlocs: (
            <div className="lp-bloc lp-large">
              <LaboratoireBanque id={ANCRE_ATELIER.labo} prereglages={PREREGLAGES_BANQUE} t={LAB} onManipule={() => marquer('labo')} />
            </div>
          ),
        };
      case 'pieges':
        return {
          points: (
            <div id={ANCRE_ATELIER.pieges} className="lp-bloc lp-large">
              <ol className="fin-pieges">
                {s.points.map((p, k) => (
                  <li key={p.titre} className="fin-piege">
                    <span className="fin-piege-num tabular" aria-hidden="true">
                      {String(k + 1).padStart(2, '0')}
                    </span>
                    <p className="fin-piege-titre">{p.titre}</p>
                    {p.detail && <p className="fin-piege-detail">{p.detail}</p>}
                    {p.verifier && (
                      <p className="fin-piege-verifier">
                        <strong>{PIEGES.verifier} :</strong> {p.verifier}
                      </p>
                    )}
                  </li>
                ))}
              </ol>
            </div>
          ),
        };
      case 'essentiel': {
        // Une formule présente dans deux sections n'apparaît qu'une fois sur la fiche.
        const formules = lesson.sections.flatMap((x) => x.formules).filter((f, k, tout) => tout.findIndex((g) => g.nom === f.nom) === k);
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
                  { libelle: MEMO.libelles.pnb, chiffre: e25.pnb },
                  { libelle: MEMO.libelles.rn, chiffre: e25.resultatNet },
                  { libelle: MEMO.libelles.coef, chiffre: e25.coefficient },
                  { libelle: MEMO.libelles.roe, chiffre: e25.roe },
                  { libelle: MEMO.libelles.risqueCredits, chiffre: bilan.coutRisqueSurCredits },
                  { libelle: MEMO.libelles.souffrance, chiffre: bilan.tauxSouffrance },
                  { libelle: MEMO.libelles.couverture, chiffre: bilan.couverture },
                ]}
                source={remplir(MEMO.source, dates)}
                avertissement={lesson.avertissement}
              />
            </div>
          ),
        };
      }
      default:
        return undefined;
    }
  };

  const liens = [...(lesson.liens ?? []), ...LIENS_CAS];
  // Un atelier n'est proposé que si sa section est rattachée : jamais de lien vers une ancre absente.
  const presentes = new Set(lesson.sections.map((_, i) => ancreDeBanque(lesson.sections, i)?.id));
  const ateliers = PARCOURS.ateliers.filter((a) => presentes.has(SECTION_ATELIER[a.id]));
  const faits = ateliers.filter((a) => termines.has(a.id)).length;
  const premier = ateliers[0];

  return (
    <article className="lp ra pr bq">
      <LessonHero
        titre={lesson.titre}
        sousTitre={lesson.sous_titre}
        reperes={reperesLecon(lesson, { cas: CAS })}
        panneau={
          <PanneauIndicateurs
            titre={PANNEAU.titre}
            indicateurs={[
              { sigle: 'PNB', libelle: PANNEAU.libelles.pnb, chiffre: e25.pnb },
              { sigle: 'RN', libelle: PANNEAU.libelles.rn, chiffre: e25.resultatNet },
              { sigle: 'CE', libelle: PANNEAU.libelles.coef, chiffre: e25.coefficient },
              { sigle: 'C/D', libelle: PANNEAU.libelles.creditsDepots, chiffre: bilan.creditsSurDepots },
            ]}
            note={remplir(PANNEAU.note, dates)}
          >
            {ateliers.length > 0 && (
              <ParcoursAteliers
                titre={PARCOURS.titre}
                progression={remplir(PARCOURS.progression, { faits: String(faits), total: String(ateliers.length) })}
                ateliers={ateliers.map((a) => ({ id: a.id, titre: a.titre, href: `#${ANCRE_ATELIER[a.id]}` }))}
                termines={termines}
              />
            )}
          </PanneauIndicateurs>
        }
      >
        <p className="pr-accroche">{ACCROCHE}</p>
        {premier && (
          <a className="pr-cta" href={`#${ANCRE_ATELIER[premier.id]}`}>
            {CTA}
            <span aria-hidden="true"> →</span>
          </a>
        )}
      </LessonHero>

      <LessonStepper libelle="Plan de la leçon" prefixe={PREFIXE} etapes={etapes} active={active} visitees={visitees} />

      <div className="ra-intro lp-col">
        <Texte contenu={lesson.resume} />
      </div>

      <LearningObjectives objectifs={OBJECTIFS} />

      {lesson.sections.map((s, i) => (
        <Fragment key={i}>
          <div id={`${PREFIXE}s${i}`} className="ra-etape">
            <SectionLecon s={s} i={i} donnees={donnees?.[i]} slots={slotsPour(ancreDeBanque(lesson.sections, i)?.id, s)} />
          </div>
        </Fragment>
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
