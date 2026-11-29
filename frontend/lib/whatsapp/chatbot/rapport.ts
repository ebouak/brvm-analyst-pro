import { masquerDonneesPersonnelles } from './chiffres';
import type { Palier } from './textes';

/**
 * Compte rendu Telegram à l'exploitant : un message par réponse IA réellement
 * envoyée, et une alerte courte quand l'assistant renonce. Modules PURS.
 *
 * Confidentialité : le texte de l'utilisateur et celui de l'IA passent par le
 * masquage existant (adresse e-mail, numéro de téléphone) ET par un second
 * balayage des identifiants WhatsApp et des longues suites de chiffres. Ni numéro
 * ni identifiant de conversation n'est JAMAIS passé à ce module.
 */

export const LIMITE_MESSAGE = 3500;
const LIMITE_TEXTE = 1300;
const LIMITE_OUTILS = 300;

const PALIERS: Record<Palier, string> = { inconnu: 'inconnu (non lié)', lie: 'lié', premium: 'Premium' };

export interface RapportIA {
  palier: Palier;
  question: string;
  reponse: string;
  fournisseur: string | null;
  outils: string[];
}

export type MotifRepli = 'plafond_global' | 'budget_indisponible' | 'llm_echec' | 'envoi_echec' | 'erreur_interne';

const MOTIFS: Record<MotifRepli, string> = {
  plafond_global: 'plafond global quotidien d’appels IA atteint',
  budget_indisponible: 'compteur de budget IA illisible',
  llm_echec: 'aucun fournisseur IA n’a répondu (panne, crédit, limite ou réponse tronquée)',
  envoi_echec: 'la passerelle WhatsApp a refusé l’envoi de la réponse',
  erreur_interne: 'erreur interne de l’assistant',
};

/** Identifiants WhatsApp (…@c.us, …@lid) et suites de 9 chiffres ou plus. */
const IDENTIFIANT_WA = /\b\d[\d.:-]*@(?:c\.us|lid|g\.us|s\.whatsapp\.net|newsletter)\b/gi;
const SUITE_LONGUE = /\d{9,}/g;

function propre(texte: string): string {
  // Les identifiants WhatsApp d'abord : le masquage de numéro les laisserait à demi lisibles.
  return masquerDonneesPersonnelles(texte.replace(IDENTIFIANT_WA, '[identifiant masqué]'))
    .replace(SUITE_LONGUE, '[numéro masqué]')
    .trim();
}

function couper(texte: string, max: number): string {
  const t = propre(texte);
  return t.length <= max ? t : `${t.slice(0, max - 1).trimEnd()}…`;
}

export function formaterRapportIA(r: RapportIA): string {
  const outils = r.outils.length ? couper([...new Set(r.outils)].join(', '), LIMITE_OUTILS) : 'aucun';
  const texte = [
    'Réponse IA envoyée, canal WhatsApp',
    `Utilisateur : ${PALIERS[r.palier]}`,
    `Fournisseur IA : ${r.fournisseur ?? 'inconnu'}`,
    `Outils appelés : ${outils}`,
    '',
    `Question : ${couper(r.question, LIMITE_TEXTE)}`,
    '',
    `Réponse : ${couper(r.reponse, LIMITE_TEXTE)}`,
  ].join('\n');
  return texte.slice(0, LIMITE_MESSAGE);
}

export function formaterAlerteRepli(motif: MotifRepli, palier?: Palier): string {
  return `L’assistant WhatsApp n’a pas répondu${palier ? ` (${PALIERS[palier]})` : ''} : ${MOTIFS[motif]}. Le message est transmis à la console /admin/contact.`;
}
