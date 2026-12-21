/**
 * JSON-LD du cours vidéo gratuit « Simulateur & Comparateur SGI » (`Course` +
 * `VideoObject`), via lib/academy/seoGratuit.ts.
 *
 * La durée est DÉRIVÉE du libellé affiché (`GUIDE_SGI.duree`, « 4 min 15 » ;
 * fichier mesuré à 254,8 s par ffprobe le 2026-12-03). La date est l'en-tête
 * `Last-Modified` de sgi-simulateur.mp4, relevé le même jour — à mettre à jour
 * si la vidéo est remplacée.
 */
import { GUIDE_SGI, TRANSCRIPTION_SGI } from './guideSgi';
import { coursGratuitLd, dureeIso } from './seoGratuit';

/** `Last-Modified` de sgi-simulateur.mp4 (bucket academy-lecon0), relevé le 2026-12-03. */
export const GUIDE_SGI_VIDEO_MISE_EN_LIGNE = '2026-11-27T12:54:45Z';

export function guideSgiJsonLd(site: string) {
  const duree = dureeIso(GUIDE_SGI.duree);
  return coursGratuitLd({
    site,
    chemin: GUIDE_SGI.chemin,
    nom: `Choisir sa SGI à la BRVM — cours vidéo gratuit : ${GUIDE_SGI.titre}`,
    description: GUIDE_SGI.resume,
    teaches:
      'Comparer les frais des SGI agréées à la BRVM (courtage, tenue de compte, droits de garde) et en déduire le coût réel d’un placement, TVA, TAF et IRVM compris.',
    duree,
    video: {
      url: GUIDE_SGI.video,
      vignette: GUIDE_SGI.vignette,
      duree,
      miseEnLigne: GUIDE_SGI_VIDEO_MISE_EN_LIGNE,
      transcription: TRANSCRIPTION_SGI.join(' '),
    },
  });
}
