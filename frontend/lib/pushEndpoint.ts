/**
 * Validation d'un endpoint Web Push avant de l'enregistrer ou d'y envoyer.
 *
 * Le serveur POSTe vers l'endpoint fourni par le navigateur. Sans contrôle,
 * un compte pouvait y mettre n'importe quelle URL et faire émettre au serveur
 * des requêtes vers une cible de son choix (audit run-2). Seuls les services
 * de push des navigateurs sont acceptés, en https, sans identifiants ni port.
 */

/** Hôtes exacts des services de push. */
const HOTES_EXACTS = new Set([
  'fcm.googleapis.com', // Chrome, Opera, Samsung Internet
  'android.googleapis.com', // anciens abonnements Chrome
  'updates.push.services.mozilla.com', // Firefox
  'web.push.apple.com', // Safari
]);

/** Suffixes de domaines (un sous-domaine quelconque). */
const SUFFIXES = ['.notify.windows.com', '.push.apple.com'];

export const LONGUEUR_MAX_ENDPOINT = 1024;

export function endpointPushValide(endpoint: unknown): boolean {
  if (typeof endpoint !== 'string' || endpoint.length === 0 || endpoint.length > LONGUEUR_MAX_ENDPOINT) {
    return false;
  }
  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    return false;
  }
  if (url.protocol !== 'https:' || url.username || url.password || url.port) return false;
  const hote = url.hostname.toLowerCase();
  return HOTES_EXACTS.has(hote) || SUFFIXES.some((s) => hote.endsWith(s) && hote.length > s.length);
}

/** Clés d'abonnement : base64url, longueurs bornées (p256dh ≈ 87, auth ≈ 22). */
export function clePushValide(cle: unknown): boolean {
  return typeof cle === 'string' && /^[A-Za-z0-9_-]{16,200}={0,2}$/.test(cle);
}

/** Plafond d'envois par test : un compte n'a pas besoin de plus. */
export const MAX_ENVOIS_TEST = 10;
