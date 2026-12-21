/**
 * JSON-LD de la Leçon 0 gratuite (`Course` + `VideoObject`), via lib/academy/seoGratuit.ts.
 *
 * La durée est DÉRIVÉE du libellé affiché (`LECON0.duree`). La date de mise en
 * ligne est celle du fichier vidéo servi, lue dans l'en-tête `Last-Modified`
 * du stockage le 2026-12-03 — à mettre à jour si la vidéo est re-rendue.
 */
import { LECON0, TRANSCRIPTION } from './lecon0';
import { coursGratuitLd, dureeIso } from './seoGratuit';

export { dureeIso };

/** `Last-Modified` de lecon0-acteurs-umoa-16x9-v2.mp4 (bucket academy-lecon0), relevé le 2026-12-03. */
export const LECON0_VIDEO_MISE_EN_LIGNE = '2026-11-24T23:54:44Z';

export function lecon0JsonLd(site: string) {
  const duree = dureeIso(LECON0.duree);
  return coursGratuitLd({
    site,
    chemin: LECON0.chemin,
    nom: `Formation BRVM gratuite — Leçon 0 · ${LECON0.titre}`,
    description: LECON0.resume,
    teaches:
      'Le rôle de chaque acteur du marché financier régional de l’UMOA : AMF-UMOA, BRVM, DC/BR, SGI, SGO, émetteurs et investisseurs.',
    duree,
    video: {
      url: LECON0.video,
      vignette: LECON0.vignette,
      duree,
      miseEnLigne: LECON0_VIDEO_MISE_EN_LIGNE,
      transcription: TRANSCRIPTION.join(' '),
    },
  });
}
