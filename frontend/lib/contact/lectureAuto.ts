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

export async function chargerEtatAuto(db: SupabaseClient, id: string): Promise<EtatAuto | null> {
  const { data, error } = await db.from('contact_messages').select('auto_statut, auto_raison').eq('id', id).maybeSingle();
  if (error || !data?.auto_statut) return null;
  return { statut: data.auto_statut as AutoStatut, raison: (data.auto_raison as string | null) ?? null };
}
