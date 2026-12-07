// Module pur : importé par un composant client (PublierTikTok). Ne jamais y
// importer lib/whatsapp/waha.ts, qui dépend de node:crypto (build cassé).
import { chatIdDepuisTelephone, estConversationPrivee } from '@/lib/whatsapp/chatId';
import type { TypeContenu } from './tiktokRegles';

export const HASHTAGS_DEFAUT_BRVM =
  '#BRVM #Bourse #UEMOA #Abidjan #Finance #Investissement #WESTBOURSE';

export const HASHTAGS_ARTICLE_BRVM =
  '#BRVM #Bourse #UEMOA #Finance #Investissement #WESTBOURSE';

const AVERTISSEMENT_MARCHE = 'Information de marché, pas un conseil en investissement.';

export const MEDIA_RELAIS_AUTORISE = /^https:\/\/(www\.)?westbourse\.com\/api\//;

/**
 * Normalise un numéro de téléphone saisi (« +225 07 12 34 56 78 », « 0033... »)
 * ou un chatId WAHA (« 33743657271@c.us », « ...@lid »). Renvoie `null` si invalide.
 */
export function normaliserDestinataireWhatsapp(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const s = raw.trim();
  if (!s) return null;
  if (estConversationPrivee(s)) return s;
  return chatIdDepuisTelephone(s);
}

/** Formate le numéro lisible à partir d'un chatId (`33743657271@c.us` → `+33743657271`). */
export function afficherDestinataireWhatsapp(chatId: string | null | undefined): string {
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
