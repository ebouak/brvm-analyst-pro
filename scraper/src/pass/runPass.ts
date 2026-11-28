/**
 * Pass premium Chariow — tâche quotidienne (workflow pass.yml).
 *
 *   1. expirer les pass échus (fonction SQL expirer_pass_chariow, qui retire
 *      le premium seulement si plus aucun abonnement payant actif ne le
 *      justifie) ;
 *   2. prévenir, UNE fois, les porteurs dont le pass finit dans ≤ 7 jours.
 *
 * IDEMPOTENCE : `rappel_expiration_at` est posé après un envoi réussi, et
 * l'écriture ne vise que les lignes où il est encore nul. Racheter le pass
 * remet ce champ à nul (accorder_achat) : la période suivante aura son rappel.
 *
 * CONFIGURATION ABSENTE = ÉCHEC DU JOB (même règle que runBienvenue) : sans
 * Resend, on s'arrête sans rien marquer, pour ne pas « consommer » un rappel
 * jamais parti.
 *
 * `--mock` : n'expire rien, n'envoie rien, n'écrit rien.
 */
import { getSupabase } from '../persistence/supabase.js';
import { logger } from '../logger.js';
import { sendEmail } from '../alerts/channels.js';
import { aRappeler, composerRappel, PREAVIS_JOURS, type PassActif } from './rappels.js';
import { aReprendre, composerRappelAssiste, composerReprise, rappelSuspendu, type LigneRenouvellement } from './renouvellement.js';

const log = logger.child({ module: 'pass' });
const SITE = (process.env.SITE_URL || 'https://www.westbourse.com').replace(/\/$/, '');

export interface PassResult {
  expires: number;
  candidats: number;
  envoyes: number;
  echecs: number;
  /** Renouvellement assisté : messages de reprise envoyés, et erreurs (journalisées, non bloquantes). */
  reprises: number;
  erreursRenouvellement: number;
}

export async function runPass({ mock = false } = {}): Promise<PassResult> {
  const sb = getSupabase();
  const maintenant = new Date();

  let expires = 0;
  if (!mock) {
    const { data, error } = await sb.rpc('expirer_pass_chariow');
    if (error) throw new Error(`expirer_pass_chariow (migration 0146 appliquée ?) : ${error.message}`);
    expires = Number(data ?? 0);
  }

  const horizon = new Date(maintenant.getTime() + PREAVIS_JOURS * 24 * 3600 * 1000).toISOString();
  const { data: subs, error: e1 } = await sb
    .from('subscriptions')
    .select('id, user_id, renews_at, rappel_expiration_at, subscription_plans(name)')
    .eq('source', 'chariow')
    .eq('status', 'active')
    .is('rappel_expiration_at', null)
    .lte('renews_at', horizon);
  if (e1) throw new Error(`lecture des pass : ${e1.message}`);

  const pass: PassActif[] = (subs ?? []).map((s: Record<string, unknown>) => {
    const plan = s.subscription_plans as { name: string } | { name: string }[] | null;
    return {
      id: s.id as string,
      user_id: s.user_id as string,
      renews_at: (s.renews_at as string | null) ?? null,
      rappel_expiration_at: (s.rappel_expiration_at as string | null) ?? null,
      plan: (Array.isArray(plan) ? plan[0]?.name : plan?.name) ?? 'Premium',
    };
  });
  const cibles = aRappeler(pass, maintenant);

  const emails = new Map<string, string>();
  if (cibles.length) {
    const { data, error } = await sb.from('profiles').select('id, email').in('id', cibles.map((c) => c.user_id));
    if (error) throw new Error(`lecture profiles : ${error.message}`);
    for (const p of data ?? []) if (p.email) emails.set(p.id as string, p.email as string);
  }

  // Renouvellement assisté (0282) : une erreur ici est journalisée, jamais bloquante pour les rappels.
  let erreursRenouvellement = 0;
  const renouv = new Map<string, LigneRenouvellement>();
  if (cibles.length) {
    const { data, error } = await sb
      .from('renouvellements')
      .select('user_id, actif, pause_jusqu_au, reprise_envoyee_le')
      .in('user_id', cibles.map((c) => c.user_id));
    if (error) {
      erreursRenouvellement++;
      log.error({ err: error.message }, 'lecture renouvellements impossible : rappels standards');
    }
    for (const r of (data ?? []) as LigneRenouvellement[]) renouv.set(r.user_id, r);
  }

  let envoyes = 0, echecs = 0;
  for (const c of cibles) {
    const email = emails.get(c.user_id);
    if (!email) continue; // compte sans adresse : rien à envoyer, pas un échec
    const ligneRenouv = renouv.get(c.user_id);
    if (rappelSuspendu(ligneRenouv, c.renews_at!)) continue; // en pause : aucun rappel, non marqué
    const m = ligneRenouv?.actif
      ? composerRappelAssiste({ plan: c.plan, echeance: c.renews_at!, lien: `${SITE}/account/plan` })
      : composerRappel({ plan: c.plan, echeance: c.renews_at!, lien: `${SITE}/account/plan` });
    if (mock) {
      log.info({ subscription: c.id }, `[mock] « ${m.sujet} » serait envoyé`);
      continue;
    }
    const r = await sendEmail({ to: email, subject: m.sujet, body: m.texte, html: m.html });
    if (r === null) {
      throw new Error('Envoi d’email non configuré (RESEND_API_KEY / ALERTS_EMAIL_FROM) — aucun rappel marqué.');
    }
    if (r.status !== 'sent') {
      echecs++;
      log.error({ subscription: c.id, err: (r.error ?? '').slice(0, 200) }, 'rappel non envoyé');
      continue; // non marqué : il repartira demain
    }
    envoyes++;
    const { error } = await sb
      .from('subscriptions')
      .update({ rappel_expiration_at: new Date().toISOString() })
      .eq('id', c.id)
      .is('rappel_expiration_at', null);
    if (error) log.error({ subscription: c.id, err: error.message }, 'marquage du rappel impossible');
    // L'adresse n'est jamais journalisée.
    log.info({ subscription: c.id }, 'rappel d’échéance envoyé');
  }

  // Reprises : une pause terminée reçoit UN message, puis la pause est levée.
  let reprises = 0;
  const aujourdhui = maintenant.toISOString().slice(0, 10);
  const { data: pauses, error: e3 } = await sb
    .from('renouvellements')
    .select('user_id, actif, pause_jusqu_au, reprise_envoyee_le')
    .eq('actif', true)
    .not('pause_jusqu_au', 'is', null)
    .lte('pause_jusqu_au', aujourdhui)
    .is('reprise_envoyee_le', null);
  if (e3) {
    erreursRenouvellement++;
    log.error({ err: e3.message }, 'lecture des pauses impossible');
  }
  const aEnvoyer = aReprendre((pauses ?? []) as LigneRenouvellement[], aujourdhui);
  if (aEnvoyer.length) {
    const { data: profils } = await sb.from('profiles').select('id, email').in('id', aEnvoyer.map((p) => p.user_id));
    const adresses = new Map((profils ?? []).map((p) => [p.id as string, p.email as string | null]));
    for (const p of aEnvoyer) {
      const email = adresses.get(p.user_id);
      if (!email) continue;
      const m = composerReprise({ lien: `${SITE}/account/plan` });
      if (mock) {
        log.info({ user: p.user_id }, `[mock] « ${m.sujet} » serait envoyé`);
        continue;
      }
      const res = await sendEmail({ to: email, subject: m.sujet, body: m.texte, html: m.html });
      if (!res || res.status !== 'sent') {
        erreursRenouvellement++;
        log.error({ user: p.user_id, err: (res?.error ?? 'envoi non configuré').slice(0, 200) }, 'reprise non envoyée');
        continue; // non marquée : elle repartira demain
      }
      reprises++;
      const { error } = await sb
        .from('renouvellements')
        .update({ pause_jusqu_au: null, reprise_envoyee_le: new Date().toISOString() })
        .eq('user_id', p.user_id)
        .is('reprise_envoyee_le', null);
      if (error) log.error({ user: p.user_id, err: error.message }, 'marquage de la reprise impossible');
    }
  }

  // RGPD : raisons et commentaires de départ conservés 12 mois.
  if (!mock) {
    const limite = new Date(maintenant.getTime() - 365 * 24 * 3600 * 1000).toISOString();
    const { error } = await sb.from('renouvellement_evenements').delete().lt('created_at', limite);
    if (error) {
      erreursRenouvellement++;
      log.error({ err: error.message }, 'purge des événements de renouvellement impossible');
    }
  }

  log.info({ expires, candidats: cibles.length, envoyes, echecs, reprises, erreursRenouvellement, mock }, 'pass Chariow');
  return { expires, candidats: cibles.length, envoyes, echecs, reprises, erreursRenouvellement };
}
