import type { SupabaseClient } from '@supabase/supabase-js';
import { sendEmail, type EmailMessage, type EmailResult } from '@/lib/server/email';
import { validerBrouillon, ADRESSE_SUPPORT } from '@/lib/contact/validerBrouillon';
import { renduReponse, renduReponseWhatsapp, type OffreFormation } from '@/lib/contact/rendu';
import { passerelleWhatsapp } from '@/lib/whatsapp/passerelle';
import { produitParCode } from '@/lib/billing/chariow/catalogue';
import { CODE_FORMATION } from '@/lib/billing/chariow/regles';

/**
 * Envoi d'une réponse à un message de contact — UNE seule implémentation, pour
 * la console (/admin/contact, un humain relit et confirme) et pour la réponse
 * automatique (lib/contact/reponseAuto.ts). Extraite de `envoyerReponse`
 * (app/admin/contact/actions.ts) pour qu'il n'existe pas de seconde copie des
 * règles d'envoi : revalidation du texte, transition atomique, offre lue au
 * catalogue À L'ENVOI, retour du statut si rien n'est parti.
 *
 * Le destinataire n'est JAMAIS un paramètre : il est relu dans la ligne du
 * message. Aucun appelant ne peut donc faire écrire à une autre adresse que
 * celle qui a saisi le formulaire.
 */

export const EXPEDITEUR = `WESTBOURSE <${ADRESSE_SUPPORT}>`;

/** En-tête RFC 3834 : signale une réponse machine, pour que les autorépondeurs ne bouclent pas. */
export const ENTETE_AUTO = { 'Auto-Submitted': 'auto-replied' } as const;

export interface ActeurEnvoi {
  /** Utilisateur de la console ; null pour la réponse automatique. */
  userId: string | null;
  /** Réponse rédigée par l'IA et envoyée sans relecture : en-tête Auto-Submitted et mention dans l'email. */
  auto?: boolean;
  /** Colonnes écrites DANS la même mise à jour que le succès (ex. auto_statut). */
  champsSucces?: Record<string, unknown>;
}

export type ResultatEnvoi =
  | { ok: true; id?: string; canal: 'email' | 'whatsapp' }
  | { ok: false; code: 'invalide'; message: string }
  | { ok: false; code: 'deja_traite'; message: string }
  | { ok: false; code: 'echec_envoi'; message: string; erreur?: string; incertain?: boolean };

export interface DepsEnvoi {
  envoyerEmail(msg: EmailMessage): Promise<EmailResult>;
  envoyerWhatsapp(chatId: string, texte: string): Promise<{ ok: boolean; id?: string; erreur?: string }>;
  offre(): Promise<OffreFormation | null>;
  maintenant(): Date;
}

export const depsEnvoiParDefaut: DepsEnvoi = {
  envoyerEmail: sendEmail,
  envoyerWhatsapp: (chatId, texte) =>
    passerelleWhatsapp()
      .envoyerTexte(chatId, texte)
      .then((r) => ({ ok: r.ok, id: r.id, erreur: r.erreur })),
  offre: async () => {
    // Prix et disponibilité viennent du catalogue Chariow, jamais du texte
    // (ni de l'IA, ni du navigateur). Inactive → pas de bloc.
    const produit = await produitParCode(CODE_FORMATION);
    return produit ? { montant: produit.montant, devise: produit.devise } : null;
  },
  maintenant: () => new Date(),
};

export async function envoyerReponseContact(
  db: SupabaseClient,
  id: string,
  texte: string,
  acteur: ActeurEnvoi,
  deps: DepsEnvoi = depsEnvoiParDefaut,
): Promise<ResultatEnvoi> {
  // Revalidé ICI, côté serveur : le contrôle du navigateur n'est qu'un confort.
  const verdict = validerBrouillon(texte);
  if (!verdict.ok) return { ok: false, code: 'invalide', message: verdict.raison };

  // Transition conditionnelle : un seul appel gagne. Deux clics, deux onglets,
  // ou la console et la réponse automatique, ne peuvent pas envoyer deux
  // emails au même visiteur.
  const { data: m } = await db
    .from('contact_messages')
    .update({ statut: 'envoi' })
    .eq('id', id)
    .eq('statut', 'nouveau')
    .select('email, message, created_at, canal, whatsapp_chat_id')
    .maybeSingle();
  if (!m) return { ok: false, code: 'deja_traite', message: 'Ce message a déjà été traité ou est en cours d’envoi.' };

  const offre = await deps.offre();

  // La réponse repart par le canal d'arrivée.
  let res: { ok: boolean; id?: string; error?: string; incertain?: boolean };
  let canal: 'email' | 'whatsapp' = 'email';
  if (m.canal === 'whatsapp' && m.whatsapp_chat_id) {
    canal = 'whatsapp';
    const r = await deps.envoyerWhatsapp(m.whatsapp_chat_id as string, renduReponseWhatsapp({ reponse: verdict.texte, offre }));
    res = { ok: r.ok, id: r.id, error: r.erreur };
  } else if (m.email) {
    const rendu = renduReponse({
      reponse: verdict.texte,
      messageOrigine: m.message as string,
      recuLe: m.created_at as string,
      offre,
      automatique: acteur.auto === true,
    });
    res = await deps.envoyerEmail({
      to: m.email as string,
      from: EXPEDITEUR,
      replyTo: ADRESSE_SUPPORT,
      subject: rendu.subject,
      html: rendu.html,
      text: rendu.text,
      ...(acteur.auto ? { headers: { ...ENTETE_AUTO } } : {}),
    });
  } else {
    res = { ok: false, error: 'aucun destinataire enregistré' };
  }

  if (res.ok) {
    const maintenant = deps.maintenant().toISOString();
    await db
      .from('contact_messages')
      .update({
        statut: 'repondu',
        reponse: verdict.texte,
        repondu_at: maintenant,
        repondu_par: acteur.userId,
        resend_id: res.id ?? null,
        derniere_activite_at: maintenant,
        // « Envoyé » n'est pas « reçu » : Resend fera progresser ce statut par
        // webhook (remis, rejeté, spam) — voir /api/webhooks/resend.
        livraison: 'envoye',
        livraison_at: maintenant,
        ...(acteur.champsSucces ?? {}),
      })
      .eq('id', id);
    return { ok: true, id: res.id, canal };
  }

  // Rien n'est parti : le message redevient « à répondre », jamais « répondu » à tort.
  await db.from('contact_messages').update({ statut: 'nouveau' }).eq('id', id);
  return {
    ok: false,
    code: 'echec_envoi',
    message: `Envoi refusé par le fournisseur : ${res.error ?? 'erreur inconnue'}`,
    erreur: res.error,
    ...(res.incertain ? { incertain: true } : {}),
  };
}
