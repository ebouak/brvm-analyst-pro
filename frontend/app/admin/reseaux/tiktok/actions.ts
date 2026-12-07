'use server';

import { revalidatePath } from 'next/cache';
import { requirePermission } from '@/lib/server/rbac';
import { recordAudit } from '@/lib/server/audit';
import { getServiceClient } from '@/lib/billing/serviceClient';
import { creatorInfoTikTok, jetonTikTok, publierDirectTikTok, statutTikTok } from '@/lib/server/social';
import { postInfo, validerChoix, type ChoixPublication, type TypeContenu } from '@/lib/social/tiktokRegles';
import {
  composerLegendeMedia,
  composerTextePublicationManuel,
} from '@/lib/social/relaisWhatsapp';
import {
  enregistrerConfigRelaisWhatsapp,
  envoyerPackPublicationWhatsapp,
  listerLiaisonsAdmin,
  pauseCadenceWhatsapp,
} from '@/lib/server/whatsappExploitant';
import { wahaConfiguree } from '@/lib/whatsapp/passerelle';

type Resultat = { ok: true; publishId: string } | { ok: false; raison: string };

const MAX_LOT_WHATSAPP = 4;

interface Contenu {
  type: TypeContenu;
  titre: string;
  description?: string;
  media: string[];
  duree_s?: number | null;
  relais_whatsapp_le?: string | null;
}

/** Seuls des médias servis par notre domaine VÉRIFIÉ partent chez TikTok. */
const MEDIA_AUTORISE = /^https:\/\/(www\.)?westbourse\.com\/api\//;

/**
 * Publie UNE publication préparée, après le choix explicite de l'exploitant.
 * Tout est revérifié ici, côté serveur : informations du compte relues,
 * règles TikTok rejouées, médias limités au domaine vérifié. La ligne passe
 * `en_cours` sous condition AVANT l'appel : un double clic ne publie pas deux fois.
 */
export async function publierTikTok(cible: string, cibleId: string, choix: ChoixPublication): Promise<Resultat> {
  const ctx = await requirePermission('content.publish');
  const db = getServiceClient();
  const { data: ligne } = await db
    .from('publications_sociales')
    .select('contenu, statut')
    .eq('cible', cible)
    .eq('cible_id', cibleId)
    .eq('reseau', 'tiktok')
    .maybeSingle();
  const contenu = ligne?.contenu as Contenu | null;
  if (!ligne || !contenu) return { ok: false, raison: 'Publication introuvable.' };
  if (!contenu.media?.length || !contenu.media.every((u) => MEDIA_AUTORISE.test(u))) return { ok: false, raison: 'Média hors du domaine vérifié.' };

  const jeton = await jetonTikTok();
  if (!jeton.ok) return { ok: false, raison: jeton.raison };
  let info;
  try {
    info = await creatorInfoTikTok(jeton.token);
  } catch (e) {
    return { ok: false, raison: `Le compte TikTok ne peut pas publier pour l’instant (${(e as Error).message}). Réessayez plus tard.` };
  }
  const v = validerChoix(choix, info, contenu.type, contenu.duree_s ?? null);
  if (!v.ok) return { ok: false, raison: v.raison };

  const { data: verrou } = await db
    .from('publications_sociales')
    .update({ statut: 'en_cours', erreur: null, lance_le: new Date().toISOString() })
    .eq('cible', cible)
    .eq('cible_id', cibleId)
    .eq('reseau', 'tiktok')
    .in('statut', ['a_valider', 'echec'])
    .select('cible_id');
  if (!verrou?.length) return { ok: false, raison: 'Déjà en cours ou déjà publiée.' };

  try {
    const publishId = await publierDirectTikTok(jeton.token, contenu.type, postInfo(choix, contenu.type), contenu.media);
    await db
      .from('publications_sociales')
      .update({ statut: 'publie', post_id: publishId, termine_le: new Date().toISOString() })
      .eq('cible', cible)
      .eq('cible_id', cibleId)
      .eq('reseau', 'tiktok');
    await recordAudit(ctx, {
      action: 'reseaux.tiktok.publication',
      resourceType: 'publications_sociales',
      resourceId: `${cible}:${cibleId}`,
      severity: 'warning',
      metadata: { visibilite: choix.visibilite, commercial: choix.commercial, publishId },
    });
    // PAS de revalidatePath ici : la page se rechargerait, la carte publiée
    // disparaîtrait de la liste et, avec elle, l'avis « le traitement prend
    // quelques minutes » et le suivi du statut — exigés par TikTok (règle 5).
    // Constaté le 2026-10-31 pendant l'enregistrement de la démonstration.
    return { ok: true, publishId };
  } catch (e) {
    const raison = (e as Error).message.slice(0, 300);
    await db
      .from('publications_sociales')
      .update({ statut: 'echec', erreur: raison, termine_le: new Date().toISOString() })
      .eq('cible', cible)
      .eq('cible_id', cibleId)
      .eq('reseau', 'tiktok');
    return { ok: false, raison: `TikTok a refusé la publication : ${raison}` };
  }
}

/** Règle 5 : suivi du traitement après publication. */
export async function statutPublicationTikTok(publishId: string): Promise<{ statut: string; raison: string | null } | null> {
  await requirePermission('content.publish');
  // Format réel d'un publish_id TikTok : v_pub_url~v2-1.<chiffres> — le « ~ »
  // était refusé, et le suivi restait bloqué sur « en attente » (2026-10-31).
  if (!/^[\w.~-]{6,120}$/.test(publishId)) return null;
  const jeton = await jetonTikTok();
  if (!jeton.ok) return null;
  try {
    return await statutTikTok(jeton.token, publishId);
  } catch {
    return null;
  }
}

/** Écarte une publication préparée : elle ne partira pas. */
export async function ecarterTikTok(cible: string, cibleId: string): Promise<void> {
  const ctx = await requirePermission('content.publish');
  await getServiceClient()
    .from('publications_sociales')
    .update({ statut: 'ignore', erreur: 'écartée par l’exploitant', termine_le: new Date().toISOString() })
    .eq('cible', cible)
    .eq('cible_id', cibleId)
    .eq('reseau', 'tiktok')
    .in('statut', ['a_valider', 'echec']);
  await recordAudit(ctx, { action: 'reseaux.tiktok.ecarter', resourceType: 'publications_sociales', resourceId: `${cible}:${cibleId}`, severity: 'info' });
  revalidatePath('/admin/reseaux/tiktok');
}

export async function sauverConfigWhatsappTikTok(
  chatId: string,
  auto: boolean,
): Promise<{ ok: true; destinataire: string | null } | { ok: false; raison: string }> {
  const ctx = await requirePermission('settings.write');
  const db = getServiceClient();
  try {
    const res = await enregistrerConfigRelaisWhatsapp(db, { chatId, auto }, ctx.userId);
    await recordAudit(ctx, {
      action: 'reseaux.tiktok.config_whatsapp',
      resourceType: 'ops_settings',
      resourceId: 'tiktok_whatsapp',
      severity: 'info',
      metadata: { auto: res.auto, configure: Boolean(res.destinataire) },
    });
    revalidatePath('/admin/reseaux/tiktok');
    revalidatePath('/admin/reseaux');
    return { ok: true, destinataire: res.destinataire };
  } catch (e) {
    return { ok: false, raison: (e as Error).message };
  }
}

export async function marquerTikTokPublieManuellement(cible: string, cibleId: string): Promise<void> {
  const ctx = await requirePermission('content.publish');
  await getServiceClient()
    .from('publications_sociales')
    .update({ statut: 'publie', post_id: 'manuel-whatsapp', erreur: null, termine_le: new Date().toISOString() })
    .eq('cible', cible)
    .eq('cible_id', cibleId)
    .eq('reseau', 'tiktok')
    .in('statut', ['a_valider', 'echec']);
  await recordAudit(ctx, {
    action: 'reseaux.tiktok.publie_manuel',
    resourceType: 'publications_sociales',
    resourceId: `${cible}:${cibleId}`,
    severity: 'info',
  });
  revalidatePath('/admin/reseaux/tiktok');
  revalidatePath('/admin/reseaux');
}

export async function envoyerTikTokSurWhatsapp(
  cible: string,
  cibleId: string,
  titreEdite?: string,
  descriptionEditee?: string,
): Promise<{ ok: true; message: string } | { ok: false; raison: string }> {
  const ctx = await requirePermission('content.publish');
  const db = getServiceClient();
  const [{ data: ligne }, liaisons] = await Promise.all([
    db
      .from('publications_sociales')
      .select('contenu')
      .eq('cible', cible)
      .eq('cible_id', cibleId)
      .eq('reseau', 'tiktok')
      .maybeSingle(),
    listerLiaisonsAdmin(db, ctx.userId),
  ]);

  const contenu = ligne?.contenu as Contenu | null;
  if (!ligne || !contenu || !contenu.media?.length) {
    return { ok: false, raison: 'Publication introuvable.' };
  }
  const liaisonPerso = liaisons[0];
  if (!liaisonPerso) {
    return {
      ok: false,
      raison: 'Aucun WhatsApp lié à votre compte. Liez votre numéro depuis Paramètres → Notifications.',
    };
  }

  const titre = titreEdite?.trim() ? titreEdite : contenu.titre;
  const description = descriptionEditee !== undefined ? descriptionEditee : (contenu.description ?? '');
  const nomFichier =
    contenu.type === 'video'
      ? `westbourse-${cibleId}.mp4`
      : `westbourse-${cibleId}.jpg`;

  const res = await envoyerPackPublicationWhatsapp({
    destinataire: liaisonPerso.chatId,
    type: contenu.type,
    mediaUrl: contenu.media[0]!,
    legendeMedia: composerLegendeMedia({ cible, cibleId, type: contenu.type, titre }),
    texteCopierColler: composerTextePublicationManuel({ titre, description, type: contenu.type }),
    nomFichier,
  });

  if (!res.ok) return res;

  await db
    .from('publications_sociales')
    .update({ contenu: { ...contenu, relais_whatsapp_le: new Date().toISOString() } })
    .eq('cible', cible)
    .eq('cible_id', cibleId)
    .eq('reseau', 'tiktok');

  await recordAudit(ctx, {
    action: 'reseaux.tiktok.relais_whatsapp',
    resourceType: 'publications_sociales',
    resourceId: `${cible}:${cibleId}`,
    severity: 'info',
    metadata: { type: contenu.type },
  });
  revalidatePath('/admin/reseaux/tiktok');
  return { ok: true, message: 'Média + texte & hashtags envoyés sur votre WhatsApp.' };
}

export async function toutEnvoyerTikTokSurWhatsapp(): Promise<{
  ok: boolean;
  envoyes: number;
  echecs: number;
  message: string;
}> {
  const ctx = await requirePermission('content.publish');
  const db = getServiceClient();
  const liaisons = await listerLiaisonsAdmin(db, ctx.userId);
  const liaisonPerso = liaisons[0];
  if (!liaisonPerso) {
    return {
      ok: false,
      envoyes: 0,
      echecs: 0,
      message: 'Aucun WhatsApp lié à votre compte (Paramètres → Notifications).',
    };
  }
  if (!wahaConfiguree()) {
    return { ok: false, envoyes: 0, echecs: 0, message: 'Passerelle WAHA non configurée.' };
  }

  const { data } = await db
    .from('publications_sociales')
    .select('cible, cible_id, contenu')
    .eq('reseau', 'tiktok')
    .in('statut', ['a_valider', 'echec'])
    .order('lance_le', { ascending: false })
    .limit(20);

  const lignes = (data ?? []) as { cible: string; cible_id: string; contenu: Contenu | null }[];
  const candidats = lignes
    .filter((l) => l.contenu?.media?.length && !l.contenu.relais_whatsapp_le)
    .slice(0, MAX_LOT_WHATSAPP);

  if (candidats.length === 0) {
    return {
      ok: false,
      envoyes: 0,
      echecs: 0,
      message: 'Aucune publication non déjà relayée à envoyer.',
    };
  }

  await recordAudit(ctx, {
    action: 'reseaux.tiktok.relais_whatsapp_lot_debut',
    resourceType: 'publications_sociales',
    resourceId: 'lot',
    severity: 'info',
    metadata: { demandes: candidats.length },
  });

  let envoyes = 0;
  let echecs = 0;
  let derniereErreur = '';

  try {
    for (let i = 0; i < candidats.length; i++) {
      const l = candidats[i]!;
      const c = l.contenu!;
      const r = await envoyerPackPublicationWhatsapp({
        destinataire: liaisonPerso.chatId,
        type: c.type,
        mediaUrl: c.media[0]!,
        legendeMedia: composerLegendeMedia({ cible: l.cible, cibleId: l.cible_id, type: c.type, titre: c.titre }),
        texteCopierColler: composerTextePublicationManuel({ titre: c.titre, description: c.description ?? '', type: c.type }),
        nomFichier: c.type === 'video' ? `westbourse-${l.cible_id}.mp4` : `westbourse-${l.cible_id}.jpg`,
      });
      if (r.ok) {
        envoyes++;
        await db
          .from('publications_sociales')
          .update({ contenu: { ...c, relais_whatsapp_le: new Date().toISOString() } })
          .eq('cible', l.cible)
          .eq('cible_id', l.cible_id)
          .eq('reseau', 'tiktok');
      } else {
        echecs++;
        derniereErreur = r.raison;
      }
      if (i + 1 < candidats.length) {
        await pauseCadenceWhatsapp();
      }
    }
  } finally {
    await recordAudit(ctx, {
      action: 'reseaux.tiktok.relais_whatsapp_lot_fin',
      resourceType: 'publications_sociales',
      resourceId: 'lot',
      severity: 'info',
      metadata: { envoyes, echecs },
    });
  }

  revalidatePath('/admin/reseaux/tiktok');
  if (envoyes > 0 && echecs === 0) {
    return { ok: true, envoyes, echecs, message: `${envoyes} publication(s) envoyée(s) sur votre WhatsApp.` };
  }
  return {
    ok: envoyes > 0,
    envoyes,
    echecs,
    message: `${envoyes} envoyée(s), ${echecs} échec(s)${derniereErreur ? ` (${derniereErreur})` : ''}.`,
  };
}
