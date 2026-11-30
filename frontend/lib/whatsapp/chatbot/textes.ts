/**
 * Textes FIXES de l'assistant WhatsApp : aucun chiffre de marché, rien de
 * généré. Les quotas ne citent pas leur valeur : elle vit dans les drapeaux
 * et la changer ne doit pas rendre un texte faux.
 */

import { extraireNombres } from './chiffres';

export type Palier = 'inconnu' | 'lie' | 'premium';

const SITE = 'https://www.westbourse.com';
const LIEN_COMPTE = `${SITE}/signup?next=%2Fparametres%2Falertes`;
const ILLIMITE = 'Toujours sans limite : *COURS SNTS*, *DIV SNTS*, *PALMARES*, *AIDE*.';

/** Le modèle écrit parfois du Markdown (**gras**) : WhatsApp attend *gras*. */
export function versWhatsapp(texte: string): string {
  return texte.replace(/\*\*(.+?)\*\*/g, '*$1*').replace(/^#{1,6}\s+/gm, '').slice(0, 4096);
}

export function texteQuota(palier: Palier): string {
  if (palier === 'inconnu') {
    return [
      'Vous avez utilisé vos questions du jour à l’assistant.',
      ILLIMITE,
      '',
      `Pour davantage de questions chaque jour, créez un compte gratuit puis liez ce WhatsApp : ${LIEN_COMPTE}`,
    ].join('\n');
  }
  if (palier === 'lie') {
    return [
      'Vous avez utilisé vos questions du jour à l’assistant.',
      ILLIMITE,
      '',
      `*Premium* : davantage de questions, votre portefeuille et vos alertes ici même : ${SITE}/pricing`,
    ].join('\n');
  }
  return ['Vous avez atteint la limite quotidienne de questions à l’assistant. Elle se renouvelle demain.', ILLIMITE].join('\n');
}

export const TEXTE_PLAFOND_INCONNU = [
  'L’assistant est très sollicité aujourd’hui : réessayez demain.',
  ILLIMITE,
  '',
  `Les comptes inscrits restent prioritaires : ${LIEN_COMPTE}`,
].join('\n');

export const PIED_PREMIER =
  '\n\n_Réponse générée par IA à partir des données WESTBOURSE, pas un conseil en investissement. Tapez *EFFACER* pour effacer cet échange. Confidentialité : westbourse.com/confidentialite_';

/**
 * Offre faite à un PREMIER CONTACT sans compte lié (choix de l'exploitant,
 * 2026-11-30 : « pour les premiers contacts, chercher toujours à vendre une
 * formation et à faire s'inscrire »). Texte FIXE : ni prix, ni urgence, ni
 * promesse de gain — l'IA ne l'écrit pas, elle reste sur la question posée.
 * Une fois par conversation : la mémoire (72 h) garde le lien de la Leçon 0,
 * qui sert de marqueur.
 */
export const MARQUEUR_OFFRE = '/formations/academy/lecon-0';
export const BLOC_OFFRE_PREMIER_CONTACT = [
  '',
  '',
  '🎓 *Apprendre à investir à la BRVM, pas à pas* : la WESTBOURSE Academy (leçons vidéo, simulateurs, cas réels, certificat). Commencez par la Leçon 0, gratuite :',
  `${SITE}${MARQUEUR_OFFRE}`,
  '',
  '✍️ *Créez votre compte gratuit* pour suivre vos valeurs et recevoir vos alertes :',
  `${SITE}/signup`,
].join('\n');

/** L'offre, si la personne n'a pas de compte lié et ne l'a pas encore reçue dans cette conversation. */
export function offrePremierContact(palier: Palier, historique: readonly { role: string; content: string }[]): string {
  if (palier !== 'inconnu') return '';
  const dejaFaite = historique.some((h) => h.role === 'assistant' && h.content.includes(MARQUEUR_OFFRE));
  return dejaFaite ? '' : BLOC_OFFRE_PREMIER_CONTACT;
}

/** Avertissement court, sous toute réponse qui parle de marché ou de sociétés. */
export const PIED_AVERTISSEMENT = '\n\n_Information, pas un conseil en investissement._';

/** Fenêtre de rappel : l'avertissement est redonné au moins une fois par 24 h d'échange. */
export const FENETRE_AVERTISSEMENT_MS = 24 * 3600 * 1000;

/** Sigles de 3 à 5 capitales qui ne désignent pas une société cotée. */
const SIGLES = new Set(['FCFA', 'XOF', 'BRVM', 'UEMOA', 'AMF', 'SGI', 'PER', 'AIDE', 'EFFACER', 'HUMAIN', 'WESTBOURSE', 'DIV', 'COURS', 'PRIX', 'STOP', 'ROE', 'BPA', 'OPV', 'IRVM', 'ESG']);

/**
 * La réponse parle-t-elle de marché ? Un chiffre (hors liens), un retour d'outil
 * (cours, dividende, fiche… donc une société) ou un code de valeur en capitales.
 * Heuristique volontairement large : un avertissement en trop coûte une ligne,
 * un avertissement manquant sous un cours est le défaut à éviter.
 */
export function parleDeMarche(texte: string, sources: string[]): boolean {
  if (sources.length > 0) return true;
  if (extraireNombres(texte).length > 0) return true;
  return (texte.match(/\b[A-Z]{3,5}\b/g) ?? []).some((c) => !SIGLES.has(c));
}

/**
 * Pied de la réponse. Premier échange de la conversation : le pied complet
 * (IA, EFFACER, confidentialité). Ensuite : l'avertissement court dès que la
 * réponse parle de marché, ou si aucun échange des dernières 24 h n'a pu le porter.
 */
export function piedPour(o: { texte: string; sources: string[]; premierEchange: boolean; echangeRecent: boolean }): string {
  if (o.premierEchange) return PIED_PREMIER;
  if (parleDeMarche(o.texte, o.sources) || !o.echangeRecent) return PIED_AVERTISSEMENT;
  return '';
}

export const TEXTE_EFFACE ='C’est fait : l’historique de cette conversation est effacé.';

export const TEXTE_VOCAL_INCOMPRIS = 'Je n’ai pas pu comprendre cette note vocale. Pouvez-vous écrire votre question ?';

export const TEXTE_VOCAL_TROP_LONG = 'Cette note vocale est trop longue pour moi. Pouvez-vous la raccourcir ou écrire votre question ?';

export function texteSansChiffre(code: string | null): string {
  const lien = code ? `${SITE}/societes/${code}` : `${SITE}/actions`;
  return `Je préfère ne pas vous donner un chiffre que je ne peux pas vérifier. Les données à jour sont ici : ${lien}`;
}

export function consigneReecriture(refuses: string[]): string {
  return `[Contrôle automatique] Ta réponse contient des nombres absents des données des outils : ${refuses.join(', ')}. Réécris-la sans ces nombres et sans en ajouter d'autres.`;
}

const sansAccent = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** EFFACER / OUBLIE / SUPPRIMER (éventuellement suivi de « mes messages », « historique »). */
export function estDemandeEffacer(texte: string): boolean {
  const t = sansAccent(texte.trim().replace(/^[/!]\s*/, '')).replace(/[.!]+$/, '');
  return /^(effacer|efface|oublie|oublier|supprimer)( (mes messages|l'historique|l’historique|historique|la conversation))?$/.test(t);
}

/** Premier code de valeur cité dans les retours d'outils, pour le lien de repli. */
export function codeCite(sources: string[]): string | null {
  for (const s of sources) {
    const m = /"code":"([A-Z]{3,6})"/.exec(s);
    if (m) return m[1]!;
  }
  return null;
}
