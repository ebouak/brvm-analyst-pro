/**
 * Une réponse coupée par la limite de jetons (`finish_reason: "length"`) s'arrête
 * au milieu d'une phrase — ou au milieu des arguments d'un appel d'outil — et
 * passerait pour une réponse complète. Elle compte comme un ÉCHEC du fournisseur :
 * on passe au suivant, on n'envoie jamais un texte coupé. Même règle que
 * lib/server/redacteur.ts. Module pur.
 */
export function reponseTronquee(finishReason: string | null | undefined): boolean {
  return finishReason === 'length';
}
