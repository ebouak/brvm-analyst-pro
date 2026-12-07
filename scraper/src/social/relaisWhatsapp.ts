/**
 * DUPLICATION ASSUMÉE ENTRE 3 PAQUETS :
 *   1. `frontend/lib/server/whatsappExploitant.ts` (+ `frontend/lib/social/relaisWhatsapp.ts`)
 *   2. `scraper/src/social/relaisWhatsapp.ts` (ici)
 *   3. `video/publie.mjs` (section 5b)
 * Règles identiques sur les 3 copies :
 * - `auto` vaut `false` par défaut ;
 * - `tiktok_whatsapp_destinataire` présent à `""` désactive explicitement (pas de repli env) ;
 * - seule une conversation privée (`@c.us`, `@s.whatsapp.net`, `@lid`) est acceptée ;
 * - si la publication TikTok est coupée par l'exploitant (`coupe === true`), aucun relais.
 */

export const CLE_WHATSAPP_DESTINATAIRE = 'tiktok_whatsapp_destinataire';
export const CLE_WHATSAPP_AUTO = 'tiktok_whatsapp_auto';

export interface ReglageRelaisRow {
  cle: string;
  valeur: unknown;
}

export interface ConfigRelaisScraper {
  destinataire: string | null;
  auto: boolean;
}

export function estConversationPrivee(chatId: string): boolean {
  return /^[0-9]+@(c\.us|s\.whatsapp\.net|lid)$/.test(chatId);
}

export function resoudreConfigRelais(
  rows: readonly ReglageRelaisRow[],
  envChatId?: string | null,
): ConfigRelaisScraper {
  let destPresente = false;
  let destReglage: string | null = null;
  let auto = false;

  for (const row of rows) {
    if (row.cle === CLE_WHATSAPP_DESTINATAIRE) {
      destPresente = true;
      if (typeof row.valeur === 'string') {
        const s = row.valeur.trim();
        destReglage = s && estConversationPrivee(s) ? s : null;
      } else {
        destReglage = null;
      }
    }
    if (row.cle === CLE_WHATSAPP_AUTO && typeof row.valeur === 'boolean') {
      auto = row.valeur;
    }
  }

  if (destPresente) {
    return { destinataire: destReglage, auto: destReglage ? auto : false };
  }

  const envTrim = envChatId?.trim() ?? '';
  if (envTrim && estConversationPrivee(envTrim)) {
    return { destinataire: envTrim, auto };
  }

  return { destinataire: null, auto: false };
}

export function peutRelayerTiktok(input: {
  coupe?: boolean;
  auto: boolean;
  destinataire: string | null;
  wahaPrete: boolean;
}): boolean {
  if (input.coupe) return false;
  return Boolean(input.auto && input.destinataire && estConversationPrivee(input.destinataire) && input.wahaPrete);
}
