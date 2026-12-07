// Module pur : importé par un composant client (PublierTikTok). Ne jamais y
// importer lib/whatsapp/waha.ts, qui dépend de node:crypto (build cassé).
import { estConversationPrivee } from '@/lib/whatsapp/chatId';
import type { TypeContenu } from './tiktokRegles';

export const HASHTAGS_DEFAUT_BRVM =
  '#BRVM #Bourse #UEMOA #Abidjan #Finance #Investissement #WESTBOURSE';

export const HASHTAGS_ARTICLE_BRVM =
  '#BRVM #Bourse #UEMOA #Finance #Investissement #WESTBOURSE';

const AVERTISSEMENT_MARCHE = 'Information de marché, pas un conseil en investissement.';

export const MEDIA_RELAIS_AUTORISE = /^https:\/\/(www\.)?westbourse\.com\/api\//;

export const CLE_WHATSAPP_DESTINATAIRE = 'tiktok_whatsapp_destinataire';
export const CLE_WHATSAPP_AUTO = 'tiktok_whatsapp_auto';

export interface ReglageRelaisRow {
  cle: string;
  valeur: unknown;
}

export interface ConfigRelaisResolue {
  destinataire: string | null;
  source: 'reglage' | 'env' | 'aucun';
  auto: boolean;
}

/**
 * Résout la configuration globale du relais WhatsApp exploitant :
 * - `auto` vaut `false` par défaut ;
 * - seule une conversation privée prouvée (`@c.us`, `@s.whatsapp.net`, `@lid`) est acceptée ;
 * - la présence de `tiktok_whatsapp_destinataire` à `""` désactive explicitement
 *   le relais (aucun repli vers `envChatId`).
 */
export function resoudreConfigRelaisPure(
  rows: readonly ReglageRelaisRow[],
  envChatId?: string | null,
): ConfigRelaisResolue {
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
    return {
      destinataire: destReglage,
      source: destReglage ? 'reglage' : 'aucun',
      auto: destReglage ? auto : false,
    };
  }

  const envTrim = envChatId?.trim() ?? '';
  if (envTrim && estConversationPrivee(envTrim)) {
    return { destinataire: envTrim, source: 'env', auto };
  }

  return { destinataire: null, source: 'aucun', auto: false };
}

/** Formate le libellé lisible d'une liaison prouvée. */
export function afficherDestinataireWhatsapp(
  chatId: string | null | undefined,
  telephone?: string | null,
): string {
  if (telephone?.trim()) return telephone.trim();
  if (!chatId) return '';
  if (chatId.endsWith('@c.us') || chatId.endsWith('@s.whatsapp.net')) {
    return `+${chatId.replace(/@.*$/, '')}`;
  }
  return chatId;
}

/** Assemble le texte d'accompagnement prêt à copier-coller avec hashtags pour TikTok. */
export function composerTextePublicationManuel(input: {
  titre: string;
  description?: string | null;
  type?: TypeContenu;
}): string {
  const titre = input.titre.trim();
  const desc = (input.description ?? '').trim();

  let corps = '';
  if (titre && desc) {
    corps = desc.includes(titre) ? desc : `${titre}\n\n${desc}`;
  } else {
    corps = titre || desc;
  }

  if (corps && !/#[A-Za-z0-9_À-ÿ]+/.test(corps)) {
    corps = `${corps}\n\n${HASHTAGS_DEFAUT_BRVM}`;
  } else if (!corps) {
    corps = HASHTAGS_DEFAUT_BRVM;
  }

  return corps.slice(0, 4000);
}

/** Courte légende d'identification jointe directement sous la vidéo/photo envoyée sur WhatsApp. */
export function composerLegendeMedia(input: {
  cible: string;
  cibleId: string;
  type: TypeContenu;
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

/** Texte + hashtags prêt à copier-coller pour partager un article manuellement depuis WhatsApp. */
export function composerTexteArticleWhatsapp(input: {
  titre: string;
  chapo: string | null;
  slug: string;
  site: string;
}): string {
  const base = input.site.replace(/\/+$/, '');
  const lien = `${base}/actualites/${input.slug}`;
  const parties = [
    input.titre.trim(),
    input.chapo?.trim() || '',
    `Lire l'analyse complète : ${lien}`,
    AVERTISSEMENT_MARCHE,
    HASHTAGS_ARTICLE_BRVM,
  ].filter(Boolean);
  return parties.join('\n\n').slice(0, 4000);
}

export function urlMediaRelaisAutorisee(url: string, r2PublicUrl?: string | null): boolean {
  if (MEDIA_RELAIS_AUTORISE.test(url)) return true;
  const r2 = r2PublicUrl?.trim().replace(/\/+$/, '');
  return Boolean(r2 && url.startsWith(`${r2}/`));
}
