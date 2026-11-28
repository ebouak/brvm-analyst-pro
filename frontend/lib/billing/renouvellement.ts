/**
 * Renouvellement assisté : règles pures (testées). Spec
 * docs/superpowers/specs/2026-11-28-renouvellement-assiste-design.md.
 *
 * Aucun prélèvement automatique : l'option envoie un lien de paiement prêt à J-7.
 * L'arrêter ne doit JAMAIS être entravé : les offres de rétention sont proposées une
 * fois, à côté d'un bouton de confirmation toujours visible.
 */

export const RAISONS = [
  { code: 'prix', libelle: 'C’est trop cher pour moi' },
  { code: 'temps', libelle: 'Je n’ai pas le temps de m’en servir' },
  { code: 'fonctionnalites', libelle: 'Il me manque une fonctionnalité' },
  { code: 'donnees', libelle: 'Les données ne me conviennent pas' },
  { code: 'pause_marche', libelle: 'Je fais une pause sur la Bourse' },
  { code: 'autre', libelle: 'Autre raison' },
] as const;

export type Raison = (typeof RAISONS)[number]['code'];
export type Offre = { type: 'pause'; mois: 1 | 2 } | { type: 'formule_inferieure'; formule: 'premium' };
export type EtatRenouvellement = 'inactif' | 'actif' | 'en_pause';

export type Demande =
  | { action: 'activer' }
  | { action: 'desactiver'; raison: Raison | null; commentaire: string | null }
  | { action: 'pause'; mois: 1 | 2; raison: Raison | null; commentaire: string | null }
  | { action: 'formule_inferieure'; raison: Raison | null; commentaire: string | null };

const CODES = new Set<string>(RAISONS.map((r) => r.code));

/** Offres proposées selon la raison : le prix met en avant la formule inférieure, sinon la pause. */
export function offresPour(raison: Raison | null, formuleActuelle: string | null): Offre[] {
  const inferieure: Offre[] = formuleActuelle === 'platinium' ? [{ type: 'formule_inferieure', formule: 'premium' }] : [];
  const pauses: Offre[] = [
    { type: 'pause', mois: 1 },
    { type: 'pause', mois: 2 },
  ];
  return raison === 'prix' ? [...inferieure, ...pauses] : [...pauses, ...inferieure];
}

/** Date de fin de pause (AAAA-MM-JJ), `mois` mois après aujourd'hui (UTC, fin de mois bornée). */
export function finDePause(aujourdhui: Date, mois: 1 | 2): string {
  const a = aujourdhui.getUTCFullYear();
  const m = aujourdhui.getUTCMonth() + mois;
  const dernierJour = new Date(Date.UTC(a, m + 1, 0)).getUTCDate();
  const d = new Date(Date.UTC(a, m, Math.min(aujourdhui.getUTCDate(), dernierJour)));
  return d.toISOString().slice(0, 10);
}

/** État affiché à partir de la ligne `renouvellements` (null = jamais activé). */
export function etatRenouvellement(
  ligne: { actif: boolean; pause_jusqu_au: string | null } | null,
  aujourdhui: string,
): EtatRenouvellement {
  if (!ligne || !ligne.actif) return 'inactif';
  return ligne.pause_jusqu_au && ligne.pause_jusqu_au > aujourdhui ? 'en_pause' : 'actif';
}

function texte(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  const t = v.trim();
  return t ? t : null;
}

/** Valide le corps d'une requête ; jamais de confiance dans le navigateur. */
export function validerDemande(corps: unknown): { ok: true; demande: Demande } | { ok: false; erreur: string } {
  if (!corps || typeof corps !== 'object') return { ok: false, erreur: 'Requête invalide.' };
  const c = corps as Record<string, unknown>;
  const raisonBrute = texte(c.raison);
  if (raisonBrute && !CODES.has(raisonBrute)) return { ok: false, erreur: 'Raison inconnue.' };
  const raison = raisonBrute as Raison | null;
  const commentaire = texte(c.commentaire);
  if (commentaire && commentaire.length > 500) return { ok: false, erreur: 'Commentaire trop long (500 caractères au plus).' };
  switch (c.action) {
    case 'activer':
      return { ok: true, demande: { action: 'activer' } };
    case 'desactiver':
      return { ok: true, demande: { action: 'desactiver', raison, commentaire } };
    case 'formule_inferieure':
      return { ok: true, demande: { action: 'formule_inferieure', raison, commentaire } };
    case 'pause':
      if (c.mois !== 1 && c.mois !== 2) return { ok: false, erreur: 'Durée de pause invalide.' };
      return { ok: true, demande: { action: 'pause', mois: c.mois, raison, commentaire } };
    default:
      return { ok: false, erreur: 'Action inconnue.' };
  }
}
