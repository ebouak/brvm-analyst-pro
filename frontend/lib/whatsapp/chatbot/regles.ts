/**
 * Règles pures de l'assistant WhatsApp, isolées des entrées-sorties pour être
 * testées. Aucun import serveur.
 */

/** Valeur de repli : une question par jour pour un numéro inconnu (valeur d'origine). */
export const QUOTA_INCONNU_DEFAUT = 1;

/**
 * Nombre de questions IA par jour d'un numéro NON lié, lu dans le drapeau
 * `whatsapp_chatbot.quota_free` (modifiable depuis /admin/features sans
 * redéploiement). Drapeau absent, nul ou invalide : repli à 1 ; un compteur à 0
 * refuserait tout le monde en silence.
 */
export function quotaInconnu(quotaFree: unknown): number {
  const n = typeof quotaFree === 'string' ? Number(quotaFree) : quotaFree;
  return typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= 1000 ? n : QUOTA_INCONNU_DEFAUT;
}
