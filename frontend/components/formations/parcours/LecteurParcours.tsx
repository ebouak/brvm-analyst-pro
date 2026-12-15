'use client';

/**
 * Le lecteur Remotion seul, chargé à part (next/dynamic, ssr: false) par
 * ParcoursDefilant : Remotion ne pèse rien sur le premier rendu ni sur le
 * texte, qui reste servi par le serveur.
 *
 * `lecteur` reçoit la référence du Player ; `onPret` prévient le parent une
 * fois monté, pour qu'il se recale sur la position de lecture courante.
 */
import { useEffect, type RefObject } from 'react';
import { Player, type PlayerRef } from '@remotion/player';
import { DUREE_PARCOURS, FPS_PARCOURS } from '@/lib/formations/parcoursNiveaux';
import { HAUTEUR_PARCOURS, LARGEUR_PARCOURS, ScenesParcours } from './ScenesParcours';

export default function LecteurParcours({
  lecteur,
  compact,
  onPret,
}: {
  lecteur: RefObject<PlayerRef | null>;
  compact: boolean;
  onPret: () => void;
}) {
  useEffect(() => {
    onPret();
  }, [onPret]);

  return (
    <Player
      ref={lecteur}
      component={ScenesParcours}
      inputProps={{ compact }}
      durationInFrames={DUREE_PARCOURS}
      fps={FPS_PARCOURS}
      compositionWidth={LARGEUR_PARCOURS}
      compositionHeight={HAUTEUR_PARCOURS}
      controls={false}
      clickToPlay={false}
      doubleClickToFullscreen={false}
      spaceKeyToPlayOrPause={false}
      moveToBeginningWhenEnded={false}
      initialFrame={0}
      acknowledgeRemotionLicense
      style={{ width: '100%', aspectRatio: `${LARGEUR_PARCOURS} / ${HAUTEUR_PARCOURS}`, display: 'block' }}
    />
  );
}
