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

export const HASHTAGS_DEFAUT_BRVM =
  '#BRVM #Bourse #UEMOA #Abidjan #Finance #Investissement #WESTBOURSE';
export const MEDIA_RELAIS_AUTORISE = /^https:\/\/(www\.)?westbourse\.com\/api\//;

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

/** Autorise uniquement les URLs média WESTBOURSE (`/api/...`) ou R2 public configuré. */
export function urlMediaRelaisAutorisee(url: string, r2PublicUrl?: string | null): boolean {
  if (!url) return false;
  if (MEDIA_RELAIS_AUTORISE.test(url)) return true;
  const r2 = r2PublicUrl?.trim().replace(/\/+$/, '');
  return Boolean(r2 && url.startsWith(`${r2}/`));
}

/**
 * Assemble le texte prêt à copier-coller avec hashtags pour TikTok.
 * Garantit la présence de `#BRVM` (signature anti-boucle webhook `estContenuRelais`).
 */
export function composerTexteRelais(input: {
  titre: string;
  description?: string | null;
}): string {
  const titre = input.titre.trim();
  const desc = (input.description ?? '').trim();

  let corps = '';
  if (titre && desc) {
    corps = desc.includes(titre) ? desc : `${titre}\n\n${desc}`;
  } else {
    corps = titre || desc;
  }

  if (!corps) {
    corps = HASHTAGS_DEFAUT_BRVM;
  } else if (!/#[A-Za-z0-9_À-ÿ]+/.test(corps)) {
    corps = `${corps}\n\n${HASHTAGS_DEFAUT_BRVM}`;
  } else if (!/(^|\s)#BRVM\b/i.test(corps)) {
    corps = `${corps}\n\n#BRVM #WESTBOURSE`;
  }

  return corps.slice(0, 4000);
}

/** Courte légende jointe sous la vidéo/photo envoyée sur WhatsApp (`⬇️ Enregistrez` anti-boucle). */
export function composerLegendeMedia(input: {
  cible: string;
  cibleId: string;
  type: 'video' | 'photo';
  titre: string;
}): string {
  const etiquette =
    input.cible === 'video'
      ? `🎬 Vidéo BRVM · séance du ${input.cibleId}`
      : `📰 Publication BRVM (${input.type === 'video' ? 'vidéo' : 'visuel'})`;
  const resume = input.titre.trim().replace(/\s+/g, ' ').slice(0, 120);
  return `${etiquette}${resume ? `\n${resume}` : ''}\n\n⬇️ Enregistrez ce média puis copiez le message suivant (texte + hashtags).`.slice(
    0,
    1024,
  );
}
