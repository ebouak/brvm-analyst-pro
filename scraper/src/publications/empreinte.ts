import { sha256 } from '../utils/hash.js';

/** Empreinte d'unicité d'une publication (colonne `dedupe_hash`, migration 0012). PUR. */
export function dedupeHash(code: string, date: string, libelle: string): string {
  return sha256(`${code}|${date}|${libelle}`);
}
