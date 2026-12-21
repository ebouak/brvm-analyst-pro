/**
 * Envoi des vidéos de l'Academy dans le bucket R2 PRIVÉ (R2_BUCKET_PRIVE).
 *
 * Depuis le 2026-12-05, les vidéos payantes ne sont plus chez Supabase : la
 * route /api/academy/video/[slug]/[fichier] signe une URL de courte durée sur
 * ce bucket, sous la clé `academy-videos/<slug>/lecon-<n>.(mp4|jpg)`.
 *
 * Trois règles, chacune contre un défaut précis :
 *  - aucun repli vers Supabase : un repli silencieux remplirait de nouveau le
 *    stockage qui a fait restreindre le projet (402) ;
 *  - refus si le bucket privé est le bucket public : une erreur de variable
 *    rendrait une vidéo payante lisible par son adresse sur media.westbourse.com ;
 *  - la taille est relue après l'envoi : « R2 a répondu 200 » ne prouve pas
 *    que le fichier entier y est.
 *
 * Partagé par remotion/academy-publie.mjs, remotion/avatar-publie.mjs et
 * video/capsule-module/publie.mjs.
 */
import { envoyerR2, tailleR2 } from './r2.mjs';

export const PREFIXE_ACADEMY = 'academy-videos';
const CACHE_PRIVE = 'private, max-age=3600';

/**
 * Configuration du bucket privé, lue par `lire(nom)` (variables d'environnement
 * puis .env.local). Renvoie `{ config }` ou `{ erreur }`, jamais une valeur.
 */
export function configAcademyR2(lire) {
  const valeurs = {
    R2_ACCOUNT_ID: lire('R2_ACCOUNT_ID'),
    R2_ACCESS_KEY_ID: lire('R2_ACCESS_KEY_ID'),
    R2_SECRET_ACCESS_KEY: lire('R2_SECRET_ACCESS_KEY'),
    R2_BUCKET_PRIVE: lire('R2_BUCKET_PRIVE'),
  };
  const manquantes = Object.entries(valeurs).filter(([, v]) => !v).map(([k]) => k);
  if (manquantes.length) {
    return { erreur: `Variables R2 manquantes : ${manquantes.join(', ')} (video/.env.local ou environnement).` };
  }
  const bucketPublic = lire('R2_BUCKET');
  if (bucketPublic && bucketPublic === valeurs.R2_BUCKET_PRIVE) {
    return { erreur: 'R2_BUCKET_PRIVE désigne le bucket public : refus, les vidéos payantes y seraient lisibles par tous.' };
  }
  return {
    config: {
      compte: valeurs.R2_ACCOUNT_ID,
      cleAcces: valeurs.R2_ACCESS_KEY_ID,
      secret: valeurs.R2_SECRET_ACCESS_KEY,
      bucket: valeurs.R2_BUCKET_PRIVE,
      urlPublique: '',
    },
  };
}

/** Clé R2 d'un fichier de leçon (`<slug>/lecon-<n>.mp4`), celle que lit la route. */
export const cleAcademy = (chemin) => `${PREFIXE_ACADEMY}/${chemin}`;

/** Envoie puis vérifie la taille. Lève sur tout refus ou écart. */
export async function envoyerAcademy(c, chemin, octets, type, fetchImpl = fetch) {
  const cle = cleAcademy(chemin);
  await envoyerR2(c, cle, octets, type, CACHE_PRIVE, fetchImpl);
  const taille = await tailleR2(c, cle, fetchImpl);
  if (taille !== octets.length) {
    throw new Error(`${chemin} : ${octets.length} octets envoyés, ${taille ?? 'aucun'} relus sur R2`);
  }
}
