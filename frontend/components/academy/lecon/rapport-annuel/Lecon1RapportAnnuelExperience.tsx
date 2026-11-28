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
import FinancialKpiCard from '../../finance/FinancialKpiCard';
import FinancialWaterfallChart from '../../finance/FinancialWaterfallChart';
import BalanceSheetVisualization from '../../finance/BalanceSheetVisualization';
import DividendCard from '../../finance/DividendCard';
import DividendSimulator from '../../finance/DividendSimulator';
import PracticalExercise from '../../premium/PracticalExercise';
import LessonSummary from '../../premium/LessonSummary';
import { useEtapesVisitees } from '../../premium/useEtapesVisitees';
import { reperesLecon } from '@/lib/academy/premium/reperes';
import { extrait, SOURCE_SONATEL_2025 } from '@/lib/academy/cas/documents';
import {
  blocsBilan,
  carteDividende,
  cascadeFlux,
  cascadeResultat,
  indicateursBilan,
  indicateursResultat,
  remplir,
  valeursExercices,
  type Indicateur,
} from '@/lib/academy/cas/derivations';
import { ancreDe, ancresManquantes, indexAncre, PIECES, type IdAncre } from './ancres';
import {
  ANNOTATION_HERO,
  CAS,
  EXERCICES,
  MEMO,
  SIMULATEUR,
  TITRE_EXERCICES,
  GRAPHIQUES,
  LEGENDE_GRAPHIQUES,
  LIBELLES_DIVIDENDE,
  NOTE_ARRONDI,
  NOTE_DIVIDENDE,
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

function Reperes({ titre, indicateurs }: { titre: string; indicateurs: readonly Indicateur[] }) {
  return (
    <section className="fin-reperes" aria-label={titre}>
      <p className="fin-graph-titre">{titre}</p>
      <div className="fin-kpis">
        {indicateurs.map((i) => (
          <FinancialKpiCard key={i.id} libelle={i.libelle} chiffre={i.chiffre} variation={i.variation} />
        ))}
      </div>
    </section>
  );
}

/** Graphiques de la phase 3, placés après le document authentique de la section. */
function graphiquesPour(id: IdAncre): ReactNode {
  if (id === 'resultat') {
    return (
      <>
        <div className="lp-bloc lp-large">
          <Reperes titre={GRAPHIQUES.reperesResultat} indicateurs={indicateursResultat()} />
        </div>
        <div className="lp-bloc lp-large">
          <FinancialWaterfallChart
            titre={GRAPHIQUES.cascadeResultat}
            cascade={cascadeResultat()}
            noteArrondi={NOTE_ARRONDI}
            legende={LEGENDE_GRAPHIQUES}
          />
        </div>
      </>
    );
  }
  if (id === 'bilan') {
    const b = blocsBilan();
    return (
      <>
        <div className="lp-bloc lp-large">
          <Reperes titre={GRAPHIQUES.reperesBilan} indicateurs={indicateursBilan()} />
        </div>
        <div className="lp-bloc lp-large">
          <BalanceSheetVisualization
            titre={GRAPHIQUES.bilan}
            actif={b.actif}
            passif={b.passif}
            ecartPassifM={b.ecartPassifM}
            noteArrondi={NOTE_ARRONDI}
            legende={LEGENDE_GRAPHIQUES}
          />
        </div>
      </>
    );
  }
  if (id === 'tresorerie') {
    const d = carteDividende();
    const L = LIBELLES_DIVIDENDE;
    return (
      <>
        <div className="lp-bloc lp-large">
          <FinancialWaterfallChart
            titre={GRAPHIQUES.cascadeFlux}
            cascade={cascadeFlux()}
            noteArrondi={NOTE_ARRONDI}
            legende={LEGENDE_GRAPHIQUES}
          />
        </div>
        <div className="lp-bloc lp-large">
          <DividendCard
            titre={GRAPHIQUES.dividende}
            idTitre="ra-dividende-titre"
            note={NOTE_DIVIDENDE}
            lignes={[
              { libelle: L.brut, chiffre: d.brut },
              { libelle: L.retenue, chiffre: d.retenue },
              { libelle: L.net, chiffre: d.net },
              { libelle: L.brutApres, chiffre: d.brutApresFractionnement },
              { libelle: L.netApres, chiffre: d.netApresFractionnement },
              { libelle: L.total, chiffre: d.montantTotal },
              { libelle: L.taux, chiffre: d.tauxDistribution },
              { libelle: L.reliquat, chiffre: d.reliquat },
            ]}
          />
        </div>
        <div className="lp-bloc lp-large">
          <DividendSimulator titre={SIMULATEUR.titre} consigne={SIMULATEUR.consigne} avertissement={SIMULATEUR.avertissement} />
        </div>
      </>
    );
  }
  return null;
}

/** §10 : la fiche mémo reprend les questions de l'essentiel, l'ordre de lecture et les chiffres du cas. */
function ficheMemo(s: Section, lesson: Lesson): ReactNode {
  const ordre = lesson.sections.find((x, i) => ancreDe(lesson.sections, i)?.id === 'ordre')?.etapes.map((e) => e.titre) ?? [];
  const r = indicateursResultat();
  const b = indicateursBilan();
  const d = carteDividende();
  const pick = (liste: readonly Indicateur[], id: string) => liste.find((i) => i.id === id)!;
  return (
    <div className="lp-bloc lp-large">
      <LessonSummary
        titre={MEMO.titre}
        questions={s.points.map((p) => p.titre)}
        ordre={ordre}
        chiffres={[
          { libelle: 'Chiffre d’affaires', chiffre: pick(r, 'ca').chiffre },
          { libelle: 'Résultat d’exploitation', chiffre: pick(r, 're').chiffre },
          { libelle: 'Résultat net consolidé', chiffre: pick(r, 'rn').chiffre },
          { libelle: 'Capitaux propres', chiffre: pick(b, 'cp').chiffre },
          { libelle: 'Dettes financières', chiffre: pick(b, 'dettes').chiffre },
          { libelle: 'Disponibilités', chiffre: pick(b, 'dispo').chiffre },
          { libelle: 'Dividende brut par action d’avant le fractionnement', chiffre: d.brut },
        ]}
        source={MEMO.source}
        avertissement={lesson.avertissement}
      />
    </div>
  );
}

function slotsPour(id: IdAncre | undefined, s: Section, lesson: Lesson): SlotsSection | undefined {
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
          <>
            <div className="lp-bloc lp-large">
              <FinancialDocumentViewer titre={v.titre} extraits={v.extraits.map((e) => extrait(e))} source={SOURCE} />
            </div>
            {graphiquesPour(id)}
          </>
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
    case 'pieges': {
      const valeurs = valeursExercices();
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
    case 'essentiel':
      return { apresBlocs: ficheMemo(s, lesson) };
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
          <SectionLecon s={s} i={i} donnees={donnees?.[i]} slots={slotsPour(ancreDe(lesson.sections, i)?.id, s, lesson)} />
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
