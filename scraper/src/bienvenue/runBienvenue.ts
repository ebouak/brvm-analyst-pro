/**
 * Emails de bienvenue — orchestration des entrées/sorties.
 *
 * La DÉCISION vit dans deux modules purs et testés : `selection.ts` (qui
 * reçoit quoi) et `message.ts` (ce qui est écrit). Ici : lire, envoyer,
 * journaliser dans emails_bienvenue (migrations 0145, 0298).
 *
 * IDEMPOTENCE : un couple (compte, motif) déjà 'envoye' — ou resté en 'envoi',
 * issue incertaine — est sauté ; relancer le job ne réécrit à personne. La
 * trace 'envoi' est posée AVANT l'appel à Resend, avec une clé d'idempotence
 * par couple : un job tué entre l'envoi et la journalisation ne renvoie rien.
 *
 * UNE ÉCRITURE DE JOURNAL QUI ÉCHOUE ARRÊTE LE JOB (code 1). Continuer sans
 * trace ferait repartir le même email au passage suivant.
 *
 * CONFIGURATION ABSENTE = ÉCHEC DU JOB, pas du compte : vérifiée AVANT toute
 * écriture. Journaliser un 'echec' par compte brûlerait une tentative à
 * chaque passage, et au troisième ces comptes seraient abandonnés pour une
 * faute qui n'est pas la leur.
 *
 * ORDRE DES LECTURES : abonnements PUIS achats de formation. accorder_achat
 * (0156) écrit l'abonnement et le droit dans une seule transaction : lus dans
 * l'autre ordre, une vente validée entre les deux requêtes ferait partir
 * l'email 'abonnement' à tort.
 *
 * `--mock` : n'envoie rien, n'écrit rien, journalise ce qui serait parti.
 */
import { getSupabase } from '../persistence/supabase.js';
import { logger } from '../logger.js';
import { sendEmail } from '../alerts/channels.js';
import { aEnvoyer, MISE_EN_SERVICE, type Abonnement, type AchatFormation, type Compte, type Journal } from './selection.js';
import { composer, composerFormation } from './message.js';

const log = logger.child({ module: 'bienvenue' });
const SITE = (process.env.SITE_URL || 'https://www.westbourse.com').replace(/\/$/, '');
const PAGE = 1000;
const LOT_IN = 100;

export interface BienvenueResult {
  candidats: number;
  envoyes: number;
  echecs: number;
}

type Sb = ReturnType<typeof getSupabase>;
type Lecture<T> = PromiseLike<{ data: T[] | null; error: { message: string } | null }>;

/** Lit toutes les lignes (PostgREST tronque à 1000 en silence). */
async function toutes<T>(quoi: string, page: (de: number, a: number) => Lecture<T>): Promise<T[]> {
  const out: T[] = [];
  for (let de = 0; ; de += PAGE) {
    const { data, error } = await page(de, de + PAGE - 1);
    if (error) throw new Error(`lecture ${quoi} : ${error.message}`);
    out.push(...(data ?? []));
    if (!data || data.length < PAGE) return out;
  }
}

/** `.in()` découpé en lots : une URL de plusieurs centaines d'identifiants casse. */
async function parLots<T>(ids: string[], quoi: string, lire: (lot: string[]) => Lecture<T>): Promise<T[]> {
  const out: T[] = [];
  for (let i = 0; i < ids.length; i += LOT_IN) {
    const { data, error } = await lire(ids.slice(i, i + LOT_IN));
    if (error) throw new Error(`lecture ${quoi} : ${error.message}`);
    out.push(...(data ?? []));
  }
  return out;
}

async function journaliser(sb: Sb, ligne: Record<string, unknown>): Promise<void> {
  const { error } = await sb.from('emails_bienvenue').upsert(
    { ...ligne, updated_at: new Date().toISOString() },
    { onConflict: 'user_id,motif' },
  );
  if (error) throw new Error(`journal emails_bienvenue (migration 0298 appliquée ?) : ${error.message}`);
}

export async function runBienvenue({ mock = false } = {}): Promise<BienvenueResult> {
  const sb = getSupabase();

  // 1. Abonnements (AVANT les achats, voir l'en-tête).
  const subs = await toutes<Record<string, unknown>>('subscriptions', (de, a) => sb
    .from('subscriptions')
    .select('id, user_id, status, started_at, renews_at, subscription_plans(price_monthly)')
    .eq('status', 'active')
    .gte('started_at', MISE_EN_SERVICE)
    .order('id')
    .range(de, a));
  const abonnements: Abonnement[] = subs.map((s) => {
    const plan = s.subscription_plans as { price_monthly: number } | { price_monthly: number }[] | null;
    const prix = Array.isArray(plan) ? plan[0]?.price_monthly : plan?.price_monthly;
    return { id: s.id as string, user_id: s.user_id as string, status: s.status as string, started_at: s.started_at as string | null, payant: Number(prix) > 0 };
  });

  // 2. Achats RÉELS de la formation : vente Chariow, droit actif, transaction payée.
  //    Un droit 'admin' (cadeau, test) n'est pas un achat : « merci pour votre
  //    achat » y serait faux.
  const droits = await toutes<Record<string, unknown>>('user_entitlements', (de, a) => sb
    .from('user_entitlements')
    .select('user_id, granted_at, expires_at, billing_transactions(status, subscription_id)')
    .eq('product_code', 'academy:integrale')
    .eq('source', 'chariow')
    .is('revoked_at', null)
    .gte('granted_at', MISE_EN_SERVICE)
    .order('granted_at')
    .range(de, a));
  const maintenant = Date.now();
  const achatsFormation: AchatFormation[] = [];
  for (const d of droits) {
    const t = d.billing_transactions as { status: string; subscription_id: string | null } | { status: string; subscription_id: string | null }[] | null;
    const txn = Array.isArray(t) ? t[0] : t;
    if (!txn || txn.status !== 'paid') continue;
    if (d.expires_at && Date.parse(d.expires_at as string) <= maintenant) continue;
    achatsFormation.push({ user_id: d.user_id as string, granted_at: d.granted_at as string, subscription_id: txn.subscription_id });
  }

  // 3. Comptes d'administration : jamais destinataires.
  const admins = await toutes<{ user_id: string }>('admin_user_roles', (de, a) => sb
    .from('admin_user_roles').select('user_id').order('user_id').range(de, a));
  const exclus = new Set(admins.map((r) => r.user_id));

  // 4. Comptes : nouveaux, plus les abonnés et acheteurs dont le compte est ancien.
  const nouveaux = await toutes<Compte>('profiles', (de, a) => sb
    .from('profiles').select('id, email, created_at').gte('created_at', MISE_EN_SERVICE).order('id').range(de, a));
  const comptes = new Map<string, Compte>(nouveaux.map((c) => [c.id, c]));
  const manquants = [...new Set([...abonnements.map((a) => a.user_id), ...achatsFormation.map((a) => a.user_id)])]
    .filter((id) => !comptes.has(id));
  for (const c of await parLots<Compte>(manquants, 'profiles abonnés', (lot) => sb.from('profiles').select('id, email, created_at').in('id', lot))) {
    comptes.set(c.id, c);
  }

  const journal = await parLots<Journal>([...comptes.keys()], 'emails_bienvenue', (lot) =>
    sb.from('emails_bienvenue').select('user_id, motif, statut, tentatives').in('user_id', lot));

  const envois = aEnvoyer({ comptes: [...comptes.values()], abonnements, journal, achatsFormation, exclus });
  if (!mock && envois.length > 0 && (!process.env.RESEND_API_KEY || !process.env.ALERTS_EMAIL_FROM)) {
    throw new Error('Envoi d’email non configuré (RESEND_API_KEY / ALERTS_EMAIL_FROM) — rien n’a été journalisé.');
  }

  const liens = {
    lecon: `${SITE}/formations/academy/lecon-0`,
    // Hébergée sur Cloudflare R2 depuis le 2026-12-05 (media.westbourse.com).
    affiche: 'https://media.westbourse.com/academy-lecon0/ecosysteme-umoa.jpg',
    sgi: `${SITE}/comparateur-sgi`,
    debutant: `${SITE}/debutant`,
  };
  // Même source que frontend/lib/academy/visiteGuidee.ts (version v1).
  const liensFormation = {
    formation: `${SITE}/formations/academy`,
    video: 'https://media.westbourse.com/academy-lecon0/visite-guidee/v1/visite-guidee.mp4',
    affiche: 'https://media.westbourse.com/academy-lecon0/visite-guidee/v1/affiche.jpg',
  };
  // Fin du mois Premium offert, s'il court encore (abonnement ouvert par la vente).
  const subParId = new Map(subs.map((s) => [s.id as string, s]));
  const finPremium = new Map<string, string>();
  for (const a of achatsFormation) {
    const fin = (a.subscription_id ? subParId.get(a.subscription_id)?.renews_at : null) as string | null | undefined;
    if (fin && Date.parse(fin) > maintenant) finPremium.set(a.user_id, fin);
  }
  const etatPrecedent = new Map(journal.map((j) => [`${j.user_id}|${j.motif}`, j]));

  let envoyes = 0, echecs = 0;
  for (const e of envois) {
    // Fiche d'authentification : adresse à jour et marqueur de compte de test.
    const { data: auth, error: eAuth } = await sb.auth.admin.getUserById(e.user_id);
    if (eAuth || !auth?.user) throw new Error(`lecture du compte ${e.user_id} : ${eAuth?.message ?? 'introuvable'}`);
    if ((auth.user.app_metadata as Record<string, unknown> | undefined)?.qa_e2e) {
      log.info({ user_id: e.user_id, motif: e.motif }, 'compte de test — ignoré');
      continue;
    }
    const email = auth.user.email?.trim() || e.email;

    const m = e.motif === 'formation'
      ? composerFormation(liensFormation, finPremium.get(e.user_id) ?? null)
      : composer(e.motif, liens);
    if (mock) {
      log.info({ user_id: e.user_id, motif: e.motif }, `[mock] « ${m.sujet} » serait envoyé`);
      continue;
    }

    await journaliser(sb, { user_id: e.user_id, motif: e.motif, statut: 'envoi', tentatives: e.tentatives + 1, erreur: null });
    const r = await sendEmail({
      to: email, subject: m.sujet, body: m.texte, html: m.html,
      // Sans numéro de tentative : une relance sous 24 h ne peut pas doubler un envoi.
      idempotencyKey: `bienvenue/${e.user_id}/${e.motif}`,
    });
    if (r === null) {
      // Rien n'est parti : on rend au couple son état d'avant, compteur compris.
      const avant = etatPrecedent.get(`${e.user_id}|${e.motif}`);
      if (avant) await journaliser(sb, { user_id: e.user_id, motif: e.motif, statut: avant.statut, tentatives: avant.tentatives });
      else {
        const { error } = await sb.from('emails_bienvenue').delete().eq('user_id', e.user_id).eq('motif', e.motif).eq('statut', 'envoi');
        if (error) throw new Error(`trace envoi non retirée : ${error.message}`);
      }
      throw new Error('Envoi d’email non configuré (RESEND_API_KEY / ALERTS_EMAIL_FROM) — rien n’est parti.');
    }
    const ok = r.status === 'sent';
    if (ok) envoyes++; else echecs++;
    await journaliser(sb, {
      user_id: e.user_id,
      motif: e.motif,
      statut: ok ? 'envoye' : 'echec',
      tentatives: e.tentatives + 1,
      erreur: ok ? null : (r.error ?? 'échec inconnu').slice(0, 500),
    });
    // L'adresse n'est jamais journalisée : l'identifiant suffit à l'exploitant.
    log.info({ user_id: e.user_id, motif: e.motif, statut: ok ? 'envoye' : 'echec' }, 'bienvenue');
  }

  log.info({ candidats: envois.length, envoyes, echecs, mock }, 'emails de bienvenue');
  return { candidats: envois.length, envoyes, echecs };
}
