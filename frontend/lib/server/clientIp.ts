import { ipVisiteur } from './hebergeur';

/** Extraction pure de l'IP client depuis les en-têtes (testable, aucun I/O). Voir hebergeur.ts. */
export function getClientIp(req: Request): string {
  return ipVisiteur(req.headers) ?? 'unknown';
}
