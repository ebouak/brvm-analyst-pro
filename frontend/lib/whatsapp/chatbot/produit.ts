import { FICHE_PRODUIT } from '@/lib/contact/ficheProduit';

/**
 * Ce que l'assistant WhatsApp sait de WESTBOURSE : la fiche produit FIXE de
 * l'email (source unique, lib/contact/ficheProduit.ts, aucune copie), plus une
 * note qui corrige ce qui ne vaut que pour l'email. Sans elle, l'assistant
 * répondait aux questions sur le produit (« c'est quoi WESTBOURSE ? », « vous
 * êtes une SGI ? », « combien ça coûte ? ») sans rien savoir.
 *
 * Aucun prix n'est écrit ici ni dans la fiche : un tarif ne vient QUE du site.
 * Le verrou des chiffres (chiffres.ts) refuse de toute façon un montant absent
 * de la fiche ou des retours d'outils.
 */
const NOTE_WHATSAPP = [
  'FICHE PRODUIT WESTBOURSE : seule source pour décrire WESTBOURSE, ses pages, ses formules et sa formation.',
  "Sur WhatsApp, AUCUN bloc fixe ne suit ta réponse (ce que la fiche en dit ne vaut que pour l'email) : n'écris pas de prix, de durée ni de condition commerciale qui ne figurent pas dans la fiche. Pour un tarif, donne https://www.westbourse.com/pricing (formules) ou https://www.westbourse.com/formations/academy (formation), sans montant. Ne cite que les liens de la fiche.",
].join('\n');

/** Texte à ajouter au prompt système de l'assistant. */
export function contexteProduitWhatsapp(): string {
  return `${NOTE_WHATSAPP}\n\n${FICHE_PRODUIT}`;
}

/** Textes dont les nombres sont licites dans une réponse (verrou des chiffres). */
export function faitsProduit(): string[] {
  return [FICHE_PRODUIT];
}
