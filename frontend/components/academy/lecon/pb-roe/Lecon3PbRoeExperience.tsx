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
import TroisRatios, { IdentiteRatios } from '../../finance/TroisRatios';
import LaboratoireValorisation, { type PrereglageLab } from '../../finance/LaboratoireValorisation';
import MissionDocument from '../../finance/MissionDocument';
import EnqueteAnalyste from '../../finance/EnqueteAnalyste';
import { useEtapesVisitees } from '../../premium/useEtapesVisitees';
import { reperesLecon } from '@/lib/academy/premium/reperes';
import { extrait, SOURCE_SONATEL_2025 } from '@/lib/academy/cas/documents';
import { remplir } from '@/lib/academy/cas/derivations';
import { EXERCICE_SONATEL } from '@/lib/academy/cas/sonatel2025';
import { casSonatelValorisation, etapesEnquete, missionsSonatel, type EntreesValorisation } from '@/lib/academy/cas/valorisation';
import { ancreDePbRoe, ancresManquantesPbRoe, type IdAncrePbRoe } from './ancres';
import { ACCROCHE, ATELIER, CAS, CTA, ENQUETE, IDENTITE, LAB, LIENS_CAS, MEMO, MISSIONS, OBJECTIFS, PANNEAU, PARCOURS, TRIO } from './editorial';
import '../lecon.css';
import '../rapport-annuel/rapport-annuel.css';
import './pb-roe.css';

/**
 * Leçon 3 du Niveau 2 « P/B, ROE et rendement » — « Financial Lab », phase 1
 * (spec docs/superpowers/specs/2026-11-28-academy-lecon3-premium-design.md). Même
 * règle que les Leçons 1 et 2 : texte de la base rendu EN ENTIER, composants dans
 * les emplacements de section. L'atelier de lecture et l'enquête viennent AVANT le
 * cas corrigé (§3) : l'apprenant construit la réponse, puis lit la correction.
 */
const PREFIXE = 'pbroe-etape-';
const CLE_ATELIERS = 'ws-academy-n2-lecon3-ateliers';
const SOURCE = { href: SOURCE_SONATEL_2025.url, libelle: ATELIER.source };
const ANCRE_ATELIER: Record<(typeof PARCOURS.ateliers)[number]['id'], string> = {
  ratios: 'pbroe-atelier-ratios',
  labo: 'pbroe-atelier-labo',
  comptes: 'pbroe-atelier-comptes',
  enquete: 'pbroe-atelier-enquete',
};

const dateLisible = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

/** Exemple fictif de la leçon (§0 : « 60 Md ÷ 40 Md », « 8 Md ÷ 40 Md »), lu dans le contenu ; incohérent : null. */
function exempleDeLaLecon(s: Section | undefined): EntreesValorisation | null {
  if (!s) return null;
  const nombres = (t: string) => [...t.matchAll(/\d[\d\s  ]*(?:,\d+)?/g)].map((m) => Number(m[0].replace(/[\s  ]/g, '').replace(',', '.')));
  const [capitalisation, fondsPropres] = nombres(s.formules[0]?.exemple ?? '');
  const [resultat, fondsPropres2] = nombres(s.formules[1]?.exemple ?? '');
  if (!(capitalisation > 0 && fondsPropres > 0 && resultat > 0) || fondsPropres !== fondsPropres2) return null;
  return { resultat, fondsPropres, capitalisation };
}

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

export default function Lecon3PbRoeExperience({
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
  const cas = useMemo(() => casSonatelValorisation(), []);
  const missions = useMemo(() => missionsSonatel(), []);
  const calculs = useMemo(() => etapesEnquete(), []);
  const dates = { exercice: EXERCICE_SONATEL, publication: dateLisible(SOURCE_SONATEL_2025.publieLe), seance: cas.dateLisible };
  const indexSonatel = lesson.sections.findIndex((_, i) => ancreDePbRoe(lesson.sections, i)?.id === 'sonatel');

  const questions = lesson.quiz?.length ? lesson.quiz : lesson.qcm ? [lesson.qcm] : [];
  const etapes = useMemo<EtapeNav[]>(() => {
    const liste: EtapeNav[] = [];
    lesson.sections.forEach((s, i) => {
      if (i === indexSonatel) liste.push({ id: 'enquete', court: 'Atelier Sonatel' });
      liste.push({ id: `s${i}`, court: ancreDePbRoe(lesson.sections, i)?.court ?? s.titre });
    });
    return questions.length > 0 ? [...liste, { id: 'quiz', court: 'Quiz' }] : liste;
  }, [lesson.sections, indexSonatel, questions.length]);
  const { active, visitees } = useEtapesVisitees(
    etapes.map((e) => e.id),
    PREFIXE,
  );
  const { termines, marquer } = useAteliers();
  const [missionsReussies, setMissionsReussies] = useState<ReadonlySet<string>>(new Set());

  useEffect(() => {
    if (visitees.has('s1')) marquer('ratios');
  }, [visitees, marquer]);
  useEffect(() => {
    if (missions.every((m) => missionsReussies.has(m.id))) marquer('comptes');
  }, [missions, missionsReussies, marquer]);
  useEffect(() => {
    const manquantes = ancresManquantesPbRoe(lesson.sections);
    if (manquantes.length > 0) console.warn('[Leçon 3 premium] sections non rattachées, rendu standard :', manquantes.join(', '));
  }, [lesson.sections]);

  const exemple = exempleDeLaLecon(lesson.sections.find((_, i) => ancreDePbRoe(lesson.sections, i)?.id === 'ratios'));
  const prereglages: PrereglageLab[] = [
    ...(exemple ? [{ id: 'exemple', libelle: LAB.prereglageExemple, reel: false, badge: LAB.badgeExemple, entrees: exemple }] : []),
    { id: 'sonatel', libelle: LAB.prereglageSonatel, reel: true, badge: remplir(LAB.badgeSonatel, dates), entrees: cas.entrees },
  ];

  const slotsPour = (id: IdAncrePbRoe | undefined, s: Section): SlotsSection | undefined => {
    switch (id) {
      case 'ratios':
        return {
          apresBlocs: (
            <div className="lp-bloc lp-large">
              <TroisRatios
                id={ANCRE_ATELIER.ratios}
                titre={TRIO.titre}
                mentionExemple={TRIO.mentionExemple}
                ratios={TRIO.ratios.map((r, i) => ({ ...r, formule: s.formules[i]?.expression ?? null, exemple: s.formules[i]?.exemple ?? null }))}
              />
            </div>
          ),
        };
      case 'lien':
        return {
          apresBlocs: (
            <>
              <div className="lp-bloc lp-large">
                <IdentiteRatios
                  titre={IDENTITE.titre}
                  facteurs={[
                    { libelle: IDENTITE.libelles.per, chiffre: cas.per },
                    { libelle: IDENTITE.libelles.roe, chiffre: cas.roe },
                  ]}
                  resultat={{ libelle: IDENTITE.libelles.pb, chiffre: cas.identite }}
                  note={IDENTITE.note}
                />
              </div>
              <div className="lp-bloc lp-large">
                <LaboratoireValorisation
                  id={ANCRE_ATELIER.labo}
                  prereglages={prereglages}
                  t={{
                    titre: LAB.titre,
                    intro: LAB.intro,
                    unite: LAB.unite,
                    libelles: LAB.libelles,
                    aides: LAB.aides,
                    sorties: LAB.sorties,
                    identite: LAB.identite,
                    nonInterpretable: LAB.nonInterpretable,
                    badgeModifie: LAB.badgeModifie,
                    prereglages: LAB.prereglages,
                    dernierChangement: LAB.dernierChangement,
                    attente: LAB.attente,
                    lecture: LAB.lecture,
                    lectures: LAB.lectures,
                    note: LAB.note,
                  }}
                  onManipule={() => marquer('labo')}
                />
              </div>
            </>
          ),
        };
      case 'essentiel': {
        const ratios = lesson.sections.find((_, i) => ancreDePbRoe(lesson.sections, i)?.id === 'ratios');
        const lien = lesson.sections.find((_, i) => ancreDePbRoe(lesson.sections, i)?.id === 'lien');
        const formules = [...(ratios?.formules ?? []), ...(lien?.formules ?? [])];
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
                  { libelle: MEMO.libelles.pb, chiffre: cas.pb },
                  { libelle: MEMO.libelles.roe, chiffre: cas.roe },
                  { libelle: MEMO.libelles.per, chiffre: cas.per },
                  { libelle: MEMO.libelles.rendement, chiffre: cas.rendementBrut },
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
  };

  const atelier = (
    <section id={`${PREFIXE}enquete`} className="lp-section lp-large pr-atelier" aria-labelledby="pr-atelier-titre">
      <div className="lp-col">
        <h2 id="pr-atelier-titre" className="lp-h2">
          {ATELIER.titre}
        </h2>
      </div>
      <div className="lp-col lp-corps">
        <Texte contenu={ATELIER.intro} />
      </div>
      <div id={ANCRE_ATELIER.comptes} className="lp-bloc lp-large pr-missions">
        {missions.map((m, i) => (
          <MissionDocument
            key={m.id}
            id={`pbroe-mission-${m.id}`}
            numero={i + 1}
            titre={MISSIONS[m.id].titre}
            consigne={MISSIONS[m.id].consigne}
            extrait={extrait(m.extrait)}
            choix={m.choix.map((c) => ({ ...c, explication: MISSIONS[m.id].explications[c.zone] ?? '' }))}
            correct={m.correct}
            source={SOURCE}
            verifier={ATELIER.verifier}
            onReussite={() => setMissionsReussies((prev) => new Set([...prev, m.id]))}
          />
        ))}
      </div>
      <div className="lp-bloc lp-large">
        <EnqueteAnalyste
          id={ANCRE_ATELIER.enquete}
          t={{
            titre: ENQUETE.titre,
            intro: ENQUETE.intro,
            feuille: ENQUETE.feuille,
            saisie: ENQUETE.saisie,
            verifier: ENQUETE.verifier,
            voir: ENQUETE.voir,
            juste: ENQUETE.juste,
            faux: ENQUETE.faux,
            illisible: ENQUETE.illisible,
            progression: ENQUETE.progression,
            note: remplir(ENQUETE.note, dates),
          }}
          feuille={[
            { libelle: ENQUETE.lignes.cours, chiffre: cas.cours },
            { libelle: ENQUETE.lignes.actions, chiffre: cas.actions },
            { libelle: ENQUETE.lignes.capitalisation, chiffre: cas.capitalisation },
            { libelle: ENQUETE.lignes.fondsPropres, chiffre: cas.fondsPropresGroupe },
            { libelle: ENQUETE.lignes.resultat, chiffre: cas.resultatGroupe },
            { libelle: ENQUETE.lignes.dividende, chiffre: cas.dividendeBrut },
          ]}
          etapes={calculs.map((e) => ({ ...e, titre: ENQUETE.etapes[e.id].titre, question: ENQUETE.etapes[e.id].question }))}
          controle={{
            titre: ENQUETE.controle.titre,
            texte: ENQUETE.controle.texte,
            facteurs: [
              { libelle: IDENTITE.libelles.per, chiffre: cas.per },
              { libelle: IDENTITE.libelles.roe, chiffre: cas.roe },
            ],
            resultat: { libelle: IDENTITE.libelles.pb, chiffre: cas.identite },
          }}
          diagnostic={ENQUETE.diagnostic}
          onTermine={() => marquer('enquete')}
        />
      </div>
    </section>
  );

  const liens = [...(lesson.liens ?? []), ...LIENS_CAS];
  // Un atelier n'est proposé que si sa section est rattachée : jamais de lien vers une ancre absente.
  const presentes = new Set(lesson.sections.map((_, i) => ancreDePbRoe(lesson.sections, i)?.id));
  const SECTION_ATELIER = { ratios: 'ratios', labo: 'lien', comptes: 'sonatel', enquete: 'sonatel' } as const;
  const ateliers = PARCOURS.ateliers.filter((a) => presentes.has(SECTION_ATELIER[a.id]));
  const faits = ateliers.filter((a) => termines.has(a.id)).length;

  return (
    <article className="lp ra pr">
      <LessonHero
        titre={lesson.titre}
        sousTitre={lesson.sous_titre}
        reperes={reperesLecon(lesson, { cas: CAS, extraitAuthentique: true })}
        panneau={
          <PanneauIndicateurs
            titre={PANNEAU.titre}
            indicateurs={[
              { sigle: 'P/B', libelle: PANNEAU.libelles.pb, chiffre: cas.pb },
              { sigle: 'ROE', libelle: PANNEAU.libelles.roe, chiffre: cas.roe },
              { sigle: 'PER', libelle: PANNEAU.libelles.per, chiffre: cas.per },
            ]}
            note={remplir(PANNEAU.note, dates)}
          >
            <ParcoursAteliers
              titre={PARCOURS.titre}
              progression={remplir(PARCOURS.progression, { faits: String(faits), total: String(ateliers.length) })}
              ateliers={ateliers.map((a) => ({ id: a.id, titre: a.titre, href: `#${ANCRE_ATELIER[a.id]}` }))}
              termines={termines}
            />
          </PanneauIndicateurs>
        }
      >
        <p className="pr-accroche">{ACCROCHE}</p>
        <a className="pr-cta" href={`#${ANCRE_ATELIER.ratios}`}>
          {CTA}
          <span aria-hidden="true"> →</span>
        </a>
      </LessonHero>

      <LessonStepper libelle="Plan de la leçon" prefixe={PREFIXE} etapes={etapes} active={active} visitees={visitees} />

      <div className="ra-intro lp-col">
        <Texte contenu={lesson.resume} />
      </div>

      <LearningObjectives objectifs={OBJECTIFS} />

      {lesson.sections.map((s, i) => (
        <Fragment key={i}>
          {i === indexSonatel && atelier}
          <div id={`${PREFIXE}s${i}`} className="ra-etape">
            <SectionLecon s={s} i={i} donnees={donnees?.[i]} slots={slotsPour(ancreDePbRoe(lesson.sections, i)?.id, s)} />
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
