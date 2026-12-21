/**
 * Porte e-mail des vidéos offertes de l'Academy (spec
 * docs/superpowers/specs/2026-11-30-academy-porte-email-design.md).
 *
 * Logique pure, sans navigateur ni Supabase : le composant
 * `components/academy/PorteEmailVideo.tsx` ne fait que l'appliquer.
 *
 * Règle : l'introduction reste libre. Passé SEUIL_PORTE_S secondes de lecture
 * réelle — ou dès que la tête de lecture dépasse ce point, sinon il suffirait
 * d'avancer la barre pour contourner la porte — la vidéo s'arrête et une
 * adresse e-mail est demandée. Jamais pour une personne connectée, jamais
 * deux fois sur le même navigateur une fois l'adresse donnée.
 */

/** Secondes de lecture offertes avant la demande d'adresse. */
export const SEUIL_PORTE_S = 45;

/** Drapeau localStorage : une adresse a été donnée sur ce navigateur. */
export const CLE_EMAIL_DONNE = 'wb_academy_porte_email';

/**
 * Au-delà de cet écart entre deux `timeupdate`, c'est un saut (barre de
 * progression), pas de la lecture. Les navigateurs émettent l'événement
 * toutes les 250 ms environ ; 1,5 s laisse de la marge à un onglet ralenti.
 */
const SAUT_MAX_S = 1.5;

/**
 * Ajoute au cumul la lecture écoulée entre deux positions. Un recul ou un saut
 * en avant ne compte pas comme lecture.
 */
export function cumulerLecture(cumul: number, precedente: number, actuelle: number): number {
  const delta = actuelle - precedente;
  if (!Number.isFinite(delta) || delta <= 0 || delta > SAUT_MAX_S) return cumul;
  return cumul + delta;
}

export interface EtatPorte {
  /** Secondes de lecture réelle cumulées. */
  cumul: number;
  /** Position de la tête de lecture, en secondes. */
  position: number;
  /** Une session Supabase existe sur ce navigateur. */
  connecte: boolean;
  /** Une adresse a déjà été donnée sur ce navigateur (drapeau localStorage). */
  emailDonne: boolean;
  /** La porte s'applique à cette vidéo (leçon offerte, visiteur sans session côté serveur). */
  active: boolean;
}

/** La lecture doit-elle s'arrêter pour demander une adresse ? */
export function doitBloquer(e: EtatPorte): boolean {
  if (!e.active || e.connecte || e.emailDonne) return false;
  return e.cumul >= SEUIL_PORTE_S || e.position >= SEUIL_PORTE_S;
}

/** Forme d'adresse acceptable (le serveur d'authentification reste juge). */
export function emailValide(email: string): boolean {
  const e = email.trim();
  return e.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);
}

export function normaliserEmail(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * Destination du lien reçu par e-mail : le retour d'authentification, qui
 * échange le code puis renvoie vers la leçon. Chemin interne seulement.
 */
export function lienRetour(origine: string, chemin: string): string {
  const sur = /^\/(?![/\\])/.test(chemin) && !/[\u0000-\u001f\u007f\\]/.test(chemin) ? chemin : '/formations';
  return `${origine}/auth/callback?next=${encodeURIComponent(sur)}`;
}

/**
 * Message lisible pour une erreur de `signInWithOtp`. Jamais avalée : un
 * message inconnu est rendu tel quel plutôt que remplacé par un texte vague.
 */
export function messageErreurEnvoi(err: { message?: string; status?: number; code?: string } | null): string {
  if (!err) return '';
  const m = (err.message ?? '').toLowerCase();
  const code = (err.code ?? '').toLowerCase();
  if (err.status === 429 || code.includes('rate_limit') || m.includes('rate limit') || m.includes('security purposes')) {
    return 'Trop de demandes pour cette adresse. Patientez une minute puis réessayez.';
  }
  if (code === 'email_address_invalid' || (m.includes('invalid') && m.includes('email'))) {
    return 'Cette adresse e-mail n’est pas valide.';
  }
  if (code.includes('captcha') || m.includes('captcha')) {
    return 'La vérification anti-robot a échoué. Réessayez dans quelques instants.';
  }
  return err.message ? `L’envoi a échoué : ${err.message}` : 'L’envoi a échoué. Réessayez.';
}
