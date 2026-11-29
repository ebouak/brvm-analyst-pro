import type { SupabaseClient } from '@supabase/supabase-js';

/**
 * État de la réponse automatique d'un message, pour la console (migration 0290).
 * Lu à part : sans la migration, la fiche reste lisible et ne montre rien.
 */
export type AutoStatut = 'en_cours' | 'ombre' | 'envoye' | 'a_traiter';

export interface EtatAuto {
  statut: AutoStatut;
  raison: string | null;
}

export const AUTO_LIBELLE: Record<AutoStatut, string> = {
  en_cours: 'Réponse automatique en cours de préparation',
  ombre: 'Mode ombre : un brouillon automatique a été préparé et vérifié, mais rien n’a été envoyé. Relisez-le ci-dessous avant de répondre.',
  envoye: 'Réponse envoyée automatiquement (assistant, sans relecture).',
  a_traiter: 'Réponse automatique non envoyée : une vérification a échoué. À traiter ici.',
};

/** Une tentative « en cours » au-delà de ce délai a été interrompue (fonction tuée, panne) : elle ne finira pas. */
export const DELAI_EN_COURS_MS = 15 * 60 * 1000;

/**
 * État à AFFICHER : un « en_cours » trop ancien est présenté comme « à traiter »
 * — sinon un message abandonné en cours de route paraîtrait éternellement
 * « en préparation ». Rien n'est écrit en base : c'est une lecture.
 */
export function etatAffiche(
  ligne: { auto_statut: string | null; auto_raison: string | null; auto_at: string | null; created_at: string },
  maintenant: Date,
): EtatAuto | null {
  if (!ligne.auto_statut) return null;
  const statut = ligne.auto_statut as AutoStatut;
  if (statut === 'en_cours') {
    const depuis = new Date(ligne.auto_at ?? ligne.created_at).getTime();
    if (Number.isFinite(depuis) && maintenant.getTime() - depuis > DELAI_EN_COURS_MS) {
      return { statut: 'a_traiter', raison: 'tentative automatique interrompue (plus de 15 minutes sans issue)' };
    }
  }
  return { statut, raison: ligne.auto_raison };
}

export async function chargerEtatAuto(db: SupabaseClient, id: string): Promise<EtatAuto | null> {
  const { data, error } = await db
    .from('contact_messages')
    .select('auto_statut, auto_raison, auto_at, created_at')
    .eq('id', id)
    .maybeSingle();
  if (error || !data) return null;
  return etatAffiche(data as { auto_statut: string | null; auto_raison: string | null; auto_at: string | null; created_at: string }, new Date());
}
