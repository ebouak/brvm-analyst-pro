/**
 * Cadence d'envoi de l'assistant WhatsApp (anti-bannissement).
 *
 * La passerelle WAHA n'est pas officielle : un numéro qui répond en quelques
 * dizaines de millisecondes, à toute heure, ressemble à un robot et s'expose à
 * un bannissement. Chaque réponse part donc après un délai aléatoire de 1,5 à
 * 3,5 s, pendant lequel la conversation affiche « écrit… ». Le délai est borné :
 * la route a 120 s (maxDuration) et l'IA en consomme au plus 80. Module pur.
 */

export const DELAI_MIN_MS = 1500;
export const DELAI_MAX_MS = 3500;

/** Délai en ms dans [1500 ; 3500]. `alea` dans [0 ; 1[ est injectable pour les tests. */
export function delaiHumain(alea: () => number = Math.random): number {
  const a = Math.min(Math.max(alea(), 0), 1);
  return Math.round(DELAI_MIN_MS + a * (DELAI_MAX_MS - DELAI_MIN_MS));
}

export interface EnvoiCadence {
  /** Affiche / retire « écrit… ». Facultatif : toutes les passerelles ne savent pas le faire. */
  indiquerSaisie?: (actif: boolean) => Promise<unknown>;
  envoyer: () => Promise<boolean>;
  attendre?: (ms: number) => Promise<void>;
  alea?: () => number;
}

const dormir = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/**
 * « écrit… », pause aléatoire, envoi. L'indicateur de saisie est un confort :
 * son échec ne retarde ni n'empêche jamais l'envoi.
 */
export async function envoyerAvecCadence(o: EnvoiCadence): Promise<boolean> {
  const saisie = async (actif: boolean) => {
    try {
      await o.indiquerSaisie?.(actif);
    } catch {
      /* confort seulement */
    }
  };
  await saisie(true);
  await (o.attendre ?? dormir)(delaiHumain(o.alea));
  await saisie(false);
  return o.envoyer();
}
