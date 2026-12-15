import { Composition } from 'remotion';
import Main from './landing-video';
import FilConducteurVideo, { TOTAL as FIL_TOTAL } from './fil-conducteur';
import Showreel, { TOTAL as SHOWREEL_TOTAL } from './showreel';
import Seance, { calculerSeance } from './seance';
import SeanceSite, { calculerSeanceSite } from './seance-site';
import Ecosysteme, { calculerEcosysteme } from './ecosysteme';
import Canaux, { calculerCanaux } from './canaux';
import AcademyLecon, { calculerLecon } from './academy-lecon';
import AcademyAvatar, { calculerAvatar } from './academy-avatar';
import AcademyPresentateur, { calculerPresentateur } from './academy-presentateur';
import Etudiants, { calculerEtudiants } from './etudiants';
import Fondations, { calculerFondations } from './fondations/Fondations';

// 16 s × 30 fps = 480 frames (intro 75 + 4 écrans × 83 + outro 72 = 479 ≤ 480)
export function RemotionRoot() {
  return (
    <>
      <Composition
        id="landing"
        component={Main}
        durationInFrames={480}
        fps={30}
        width={1920}
        height={1080}
      />
      {/* Carré 1080 : le seul format qui passe sur Telegram, LinkedIn et
          Instagram sans recadrage. La durée est DÉRIVÉE du découpage
          (intro + 7 scènes + sortie) et non saisie ici — une constante en
          double finirait par mentir d'une scène. */}
      <Composition
        id="fil-conducteur"
        component={FilConducteurVideo}
        durationInFrames={FIL_TOTAL}
        fps={30}
        width={1080}
        height={1080}
      />
      {/* Showreel de présentation avec voix off, 70 s en 16:9. Durée dérivée
          de showreel-plan.json, jamais saisie ici. */}
      <Composition
        id="showreel"
        component={Showreel}
        durationInFrames={SHOWREEL_TOTAL}
        fps={30}
        width={1920}
        height={1080}
      />
      {/* Vidéo de séance animée, verticale. Durée = voix du jour + 1,5 s + signature 2,2 s,
          lue dans public/seance/seance.json (écrit par video/genere.mjs). */}
      <Composition
        id="seance"
        component={Seance}
        durationInFrames={300}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={{ fiche: null }}
        calculateMetadata={calculerSeance}
      />
      {/* Même séance, version 16:9 du site (habillage verre). Même seance.json,
          même voix, même plan : elle ne peut pas dire autre chose que la verticale. */}
      <Composition
        id="seance-site"
        component={SeanceSite}
        durationInFrames={300}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={{ fiche: null }}
        calculateMetadata={calculerSeanceSite}
      />
      {/* « Qui fait quoi sur le marché financier de l'UMOA » — pédagogique,
          vertical, voix off. Durée dérivée des pistes de voix. */}
      <Composition
        id="ecosysteme"
        component={Ecosysteme}
        durationInFrames={300}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={{ durees: null }}
        calculateMetadata={calculerEcosysteme}
      />
      {/* « WESTBOURSE sur WhatsApp et Telegram » — vertical, voix off. Durée
          dérivée des pistes de voix ; chiffres lus en base par canaux-prep.mjs. */}
      <Composition
        id="canaux"
        component={Canaux}
        durationInFrames={300}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={{ durees: null, donnees: null }}
        calculateMetadata={calculerCanaux}
      />
      {/* Leçon « Fondations de l'investisseur » (L1, L5, L8…), 16:9 : chaque temps
          calé sur le mot prononcé, bande-son (musique, bruitages, voix) de
          fondations/audio.py. --props='{"lecon":"fond-l8","debut":0,"fin":70}'
          pour un extrait. Préparer d'abord : node fondations/prep.mjs fond-l8. */}
      <Composition
        id="fondations"
        component={Fondations}
        durationInFrames={300}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={{ lecon: 'fond-l8', debut: null, fin: null, tl: null }}
        calculateMetadata={calculerFondations}
      />
      {/* Une leçon Academy en motion design, 16:9, voix off. Leçon choisie
          par --props='{"lecon":"n1-l1"}' ; ajouter "section":3 pour ne rendre
          qu'une section. Durée dérivée des pistes de voix
          (public/academy/<lecon>/plan.json). */}
      <Composition
        id="academy-lecon"
        component={AcademyLecon}
        durationInFrames={300}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={{ lecon: 'n1-l1', section: null, plan: null }}
        calculateMetadata={calculerLecon}
      />
      {/* Leçon Academy 16:9 avec Avatar vidéo IA (OmniHuman 1.5) + panneaux BRVM. */}
      <Composition
        id="academy-avatar"
        component={AcademyAvatar}
        durationInFrames={300}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={{ id: '_modele', plan: null }}
        calculateMetadata={calculerAvatar}
      />
      {/* Leçon Academy présentée : présentatrice dans un coin carré, micro de
          studio, halo qui suit la voix réelle. --props='{"lecon":"n2-l1"}'. */}
      <Composition
        id="academy-presentateur"
        component={AcademyPresentateur}
        durationInFrames={300}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={{ lecon: 'n2-l1', plan: null, extraits: null, avatars: null }}
        calculateMetadata={calculerPresentateur}
      />
      {/* Deux présentations pour les étudiants (2026-11-18), verticales, voix off
          et sous-titres mot à mot. Durée dérivée des pistes de voix
          (public/etudiants/<video>/durees.json, etudiants-voix.mjs). */}
      <Composition
        id="etudiants-gratuit"
        component={Etudiants}
        durationInFrames={300}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={{ video: 'gratuit' as const, durees: null, mots: null }}
        calculateMetadata={calculerEtudiants}
      />
      <Composition
        id="etudiants-academy"
        component={Etudiants}
        durationInFrames={300}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={{ video: 'academy' as const, durees: null, mots: null }}
        calculateMetadata={calculerEtudiants}
      />
      {/* Tutoriel : se connecter par e-mail, relier Telegram et WhatsApp, la partie Actions. */}
      <Composition
        id="tuto-connexion"
        component={Etudiants}
        durationInFrames={300}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={{ video: 'tuto' as const, durees: null, mots: null }}
        calculateMetadata={calculerEtudiants}
      />
    </>
  );
}
