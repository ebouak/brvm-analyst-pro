import { masquerDonneesPersonnelles } from '@/lib/whatsapp/chatbot/chiffres';

/**
 * Ce que le fournisseur d'IA reçoit du visiteur — module PUR.
 *
 * Tous les champs saisis (prénom, page, message) sont masqués (adresses e-mail,
 * numéros de téléphone) et privés des séquences `<<<` / `>>>` : le message est
 * encadré par ces délimiteurs dans la consigne, un visiteur ne doit pas pouvoir
 * les fermer ou en fabriquer pour faire passer du texte pour une consigne.
 * Les champs mono-ligne perdent aussi leurs retours à la ligne et guillemets
 * « » (le prénom est cité entre « »).
 */

/** Retire toute suite de trois `<` ou `>` ou plus, jusqu'à stabilité (« <<>>>< » en recréerait une). */
export function sansDelimiteurs(texte: string): string {
  let t = texte;
  for (let i = 0; i < 10; i++) {
    const suivant = t.replace(/<{3,}|>{3,}/g, ' ');
    if (suivant === t) break;
    t = suivant;
  }
  // Après 10 passes sans stabilité (entrée adverse), on neutralise tout chevron restant.
  return /<{3,}|>{3,}/.test(t) ? t.replace(/[<>]/g, ' ') : t;
}

export function nettoyerChampIa(texte: string, opts: { monoLigne?: boolean } = {}): string {
  let t = masquerDonneesPersonnelles(String(texte ?? ''));
  t = sansDelimiteurs(t);
  if (opts.monoLigne) t = t.replace(/[\r\n\t]+/g, ' ').replace(/[«»]/g, '"').replace(/\s+/g, ' ').trim();
  return t;
}

export interface ChampsVisiteur {
  prenom: string | null;
  page: string | null;
  message: string;
}

/** Message « user » envoyé à l'IA pour rédiger le brouillon. */
export function composerMessageIa(m: ChampsVisiteur): string {
  const prenom = m.prenom ? nettoyerChampIa(m.prenom, { monoLigne: true }) : '';
  const page = m.page ? nettoyerChampIa(m.page, { monoLigne: true }) : '';
  const message = nettoyerChampIa(m.message);
  return `Message reçu via le formulaire de contact${page ? ` (page ${page})` : ''}, de ${
    prenom ? `« ${prenom} »` : 'un visiteur sans prénom'
  } :\n<<<\n${message}\n>>>\n\nRédige le brouillon de réponse.`;
}
