/**
 * Identifiants de conversation WhatsApp (WAHA) — fonctions PURES, sans
 * dépendance serveur : importables depuis un composant client. `waha.ts`
 * (qui dépend de `node:crypto`) les réexporte pour ses appelants existants.
 */

/**
 * Conversation privée avec une personne : numéro (`@c.us`, `@s.whatsapp.net`)
 * ou identifiant anonyme (`@lid`), que WhatsApp substitue parfois au numéro.
 * Groupes, statuts et Chaînes sont ignorés : on ne répond jamais à un groupe.
 */
export function estConversationPrivee(chatId: string): boolean {
  return /^[0-9]+@(c\.us|s\.whatsapp\.net|lid)$/.test(chatId);
}

/** « +33 7 43 65 72 71 » ou « 0033743657271 » → « 33743657271@c.us » ; null si illisible. */
export function chatIdDepuisTelephone(telephone: string): string | null {
  const chiffres = telephone.replace(/[^\d]/g, '').replace(/^00/, '');
  return chiffres.length >= 8 && chiffres.length <= 15 ? `${chiffres}@c.us` : null;
}
