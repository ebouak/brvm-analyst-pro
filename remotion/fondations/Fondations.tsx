import React from 'react';
import { AbsoluteFill, Audio, staticFile, useCurrentFrame, type CalculateMetadataFunction } from 'remotion';
import { C, FPS, useGeist } from './theme';
import { Entete, Fond, Grain, Iris, Mention, texte } from './ui';
import { MirageMensuel } from './scenes/MirageMensuel';
import { VraisReperes } from './scenes/VraisReperes';
import { HabillagesModernes, IccMmm, SeptDrapeaux } from './scenes/l8';
import { CascadeAwa, FuiteInvisible, OrdreFondations, RealitesUemoa, SyntheseL1, TroisMethodes } from './scenes/l1';
import { BalancierEmotion, CoutCerveau, CycleBrvm, NewtonNasdaq, SecousseNovembre, SyntheseL5 } from './scenes/l5';
import { CombienMois, CoteIvoire2011, Inflation, OuGarder, PasAPas, ReserveImprevus } from './scenes/l2';
import { AndhraPradesh, BonneMauvaise, CoutCredit, OrdreRemboursement, RendementGaranti, TauxUsure } from './scenes/l3';
import { AnneesBrvm, Eventail, HorizonSupport, Objectif, PretAInvestir, Pyramide } from './scenes/l4';
import { AversionPertes, Dejouer, DispositionConfiance, Ltcm, Raccourci, Recence } from './scenes/l6';
import { AvantOrdre, Depuis2016, Diversifier, Journal, PlanEcrit, PrixMoyen } from './scenes/l7';
import { CheminOfficiel, CinqMinutes, DejaVerse, FauxAgrements, ReglesOr, SecuriteNumerique } from './scenes/l9';
import { Conservation, Gendarme, Litige, Recuperer, SixDroits, SourcesFiables } from './scenes/l10';

/**
 * Une leçon « Fondations de l'investisseur » en motion design, 16:9.
 *
 * Source unique : public/fondations/<lecon>/timeline.json, écrit par prep.mjs à partir
 * du plan (chiffres de la leçon publiée), de la chorégraphie (lecons/<lecon>.json) et de
 * l'alignement mot à mot de la voix. Chaque temps de l'image apparaît quand la voix
 * prononce son mot ; la bande-son (audio.py) pose ses bruitages sur ces MÊMES instants.
 *
 * `debut` / `fin` (secondes) ne rendent qu'un extrait, pour valider avant le rendu complet.
 */
export type Mot = { m: string; a: number; b: number };
export type SceneTL = {
  id: string;
  debut: number;
  fin: number;
  voix: { debut: number; duree: number; src: string };
  temps: Record<string, number>;
  mots: Mot[];
};
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type ScenePlan = { id: string; [k: string]: any };
export type Timeline = {
  id: string;
  fps: number;
  duree: number;
  scenes: SceneTL[];
  plan: { numero: number; titre: string; scenes: ScenePlan[] };
};
export type SceneProps = { s: number; sc: SceneTL; p: ScenePlan };
export type PropsFondations = { lecon: string; debut: number | null; fin: number | null; tl: Timeline | null };

const SCENES: Record<string, React.FC<SceneProps>> = {
  // Leçon 1
  fuite_invisible: FuiteInvisible,
  ordre_fondations: OrdreFondations,
  cascade_awa: CascadeAwa,
  trois_methodes: TroisMethodes,
  realites_uemoa: RealitesUemoa,
  synthese_l1: SyntheseL1,
  // Leçon 2
  reserve_imprevus: ReserveImprevus,
  combien_mois: CombienMois,
  ou_garder: OuGarder,
  cote_ivoire_2011: CoteIvoire2011,
  inflation: Inflation,
  pas_a_pas: PasAPas,
  // Leçon 3
  bonne_mauvaise: BonneMauvaise,
  taux_usure: TauxUsure,
  cout_credit: CoutCredit,
  rendement_garanti: RendementGaranti,
  ordre_remboursement: OrdreRemboursement,
  andhra_pradesh: AndhraPradesh,
  // Leçon 4
  objectif: Objectif,
  annees_brvm: AnneesBrvm,
  eventail: Eventail,
  horizon_support: HorizonSupport,
  pyramide: Pyramide,
  pret_a_investir: PretAInvestir,
  // Leçon 6
  raccourci: Raccourci,
  aversion_pertes: AversionPertes,
  disposition_confiance: DispositionConfiance,
  recence: Recence,
  ltcm: Ltcm,
  dejouer: Dejouer,
  // Leçon 7
  plan_ecrit: PlanEcrit,
  prix_moyen: PrixMoyen,
  depuis_2016: Depuis2016,
  diversifier: Diversifier,
  journal: Journal,
  avant_ordre: AvantOrdre,
  // Leçon 5
  cout_cerveau: CoutCerveau,
  cycle_brvm: CycleBrvm,
  secousse_novembre: SecousseNovembre,
  newton_nasdaq: NewtonNasdaq,
  balancier_emotion: BalancierEmotion,
  synthese_l5: SyntheseL5,
  // Leçon 8
  mirage_mensuel: MirageMensuel,
  vrais_reperes: VraisReperes,
  icc_mmm: IccMmm,
  habillages_modernes: HabillagesModernes,
  sept_drapeaux: SeptDrapeaux,
  // Leçon 9
  chemin_officiel: CheminOfficiel,
  regles_or: ReglesOr,
  cinq_minutes: CinqMinutes,
  faux_agrements: FauxAgrements,
  securite_numerique: SecuriteNumerique,
  deja_verse: DejaVerse,
  // Leçon 10
  gendarme: Gendarme,
  six_droits: SixDroits,
  conservation: Conservation,
  litige: Litige,
  recuperer: Recuperer,
  sources: SourcesFiables,
};

/** Scène pas encore chorégraphiée : son titre, pour juger le rythme d'ensemble. */
const Provisoire: React.FC<SceneProps> = ({ p }) => (
  <>
    <Fond cam={{ x: 960, y: 540, z: 1 }} />
    <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', padding: 200, textAlign: 'center' }}>
      <div style={texte(64)}>{p.titre}</div>
    </AbsoluteFill>
  </>
);

export const calculerFondations: CalculateMetadataFunction<PropsFondations> = async ({ props }) => {
  const tl = (await (await fetch(staticFile(`fondations/${props.lecon}/timeline.json`))).json()) as Timeline;
  const debut = Math.max(0, props.debut ?? 0);
  const fin = Math.min(props.fin ?? tl.duree, tl.duree);
  if (fin <= debut) throw new Error(`Extrait vide : ${debut} → ${fin}`);
  return { durationInFrames: Math.ceil((fin - debut) * FPS), props: { ...props, tl } };
};

export const Fondations: React.FC<PropsFondations> = ({ lecon, debut, tl }) => {
  useGeist();
  const frame = useCurrentFrame();
  if (!tl) throw new Error('timeline.json absent : lancer prep.mjs');
  const s = (debut ?? 0) + frame / FPS;
  let i = tl.scenes.findIndex((sc) => s >= sc.debut && s < sc.fin);
  if (i < 0) i = s < tl.scenes[0].debut ? 0 : tl.scenes.length - 1;
  const sc = tl.scenes[i];
  const p = tl.plan.scenes.find((x) => x.id === sc.id);
  if (!p) throw new Error(`Scène ${sc.id} absente du plan`);
  const Scene = SCENES[sc.id] ?? Provisoire;
  return (
    <AbsoluteFill style={{ background: C.creme, overflow: 'hidden' }}>
      <Scene s={s} sc={sc} p={p} />
      <Grain />
      <Entete s={s} numero={tl.plan.numero} titre={tl.plan.titre} index={i} total={tl.scenes.length} />
      <Mention />
      {tl.scenes.slice(1).map((x) => (
        <Iris key={x.id} s={s} coupe={x.debut} />
      ))}
      <Audio src={staticFile(`fondations/${lecon}/mix.wav`)} startFrom={Math.round((debut ?? 0) * FPS)} />
    </AbsoluteFill>
  );
};

export default Fondations;
