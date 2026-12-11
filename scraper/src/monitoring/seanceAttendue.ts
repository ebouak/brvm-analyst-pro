import { estJourOuvre } from '../utils/jourOuvre.js';

/**
 * Séance dont les cours DOIVENT déjà être en base à cet instant. PUR.
 *
 * GitHub lance souvent les crons avec des heures de retard : un passage prévu à
 * 15:55 a tourné à 02:32 le lendemain (11/12/2026). Exiger alors « la séance du
 * jour » rendait le run rouge pour une séance pas encore ouverte. Avant 09:10
 * UTC, ou un jour sans séance, on exige la dernière séance passée.
 */
export const DEBUT_COLLECTE_MIN_UTC = 9 * 60 + 10;

export function seanceAttendue(maintenant: Date, feries: ReadonlySet<string>): string {
  const d = new Date(maintenant);
  const minutes = d.getUTCHours() * 60 + d.getUTCMinutes();
  if (minutes < DEBUT_COLLECTE_MIN_UTC) d.setUTCDate(d.getUTCDate() - 1);
  // Borné : un calendrier aberrant (tout férié) ne doit pas boucler sans fin.
  for (let i = 0; i < 30; i++) {
    const jour = d.toISOString().slice(0, 10);
    if (estJourOuvre(jour, feries)) return jour;
    d.setUTCDate(d.getUTCDate() - 1);
  }
  throw new Error('aucun jour de séance sur les 30 derniers jours (market_calendar)');
}
