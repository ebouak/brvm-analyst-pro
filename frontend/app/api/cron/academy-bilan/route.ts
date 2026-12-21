// POST /api/cron/academy-bilan — bilan hebdomadaire WESTBOURSE Academy (0299).
//
// Le lundi (workflow academy-bilan.yml, 06:00 UTC), chaque ACHETEUR de la
// formation complète (academy:integrale, Chariow, payé, droit actif) qui a
// terminé au moins une leçon pendant la semaine ISO PRÉCÉDENTE reçoit un point
// de ces leçons, son avancement par cours et la leçon suivante. Semaine vide =
// aucun e-mail.
//
// Mode (variable d'environnement ACADEMY_BILAN_MODE) :
//   off         : ne fait rien (DÉFAUT, aussi pour une valeur inconnue)
//   simulation  : écrit des lignes mode='simulation' dans `academy_bilans`, n'envoie rien
//   actif       : envoie via Resend et journalise `envoi` → `envoye` / `echec`
//
// Garde-fous (repris de academy-relances) :
//   - retrait : `notification_prefs.academy_bilan = false` ou opposition CRM ⇒ rien ;
//     chaque e-mail porte un lien d'arrêt et l'en-tête « un clic » (RFC 8058) ;
//   - exclus : comptes d'administration (admin_user_roles) et comptes de test
//     (app_metadata.qa_e2e) ;
//   - délai symétrique avec le J+5 : pas de bilan à qui a reçu un J+5 depuis
//     moins de 3 jours (la route academy-relances saute, elle, quiconque a reçu
//     un bilan depuis moins de 5 jours) ;
//   - pas de double envoi : trace `envoi` AVANT Resend (index unique par
//     personne et semaine — une violation 23505 = déjà traité) ; issue incertaine
//     laissée en `envoi`, jamais renvoyée ; clé d'idempotence Resend ;
//   - en mode actif, refus hors du lundi 00:00 → mardi 00:00 UTC qui suit la
//     semaine rapportée, sauf `?semaine=AAAA-Www` explicite ;
//   - toute lecture illisible ARRÊTE le passage (`ok: false`, HTTP 500) ; un
//     envoi échoué, une issue non notée ou une adresse illisible ⇒ `ok: false`.
//
// Aperçu (`?apercu=1`) : aucune lecture ni écriture en base ; exemple FICTIF
// envoyé à ALERTS_EMAIL_TO, sujet préfixé « [Aperçu] ».
//
// Auth : Authorization: Bearer $CRON_SECRET uniquement (temps constant).
import { randomBytes } from 'node:crypto';
import { NextResponse } from 'next/server';
import { cronAutorise } from '@/lib/server/cronAuth';
import { getServiceClient } from '@/lib/billing/serviceClient';
import { isTestSender, sendEmail } from '@/lib/server/email';
import { normaliserEmail } from '@/lib/crm/identite';
import { fetchAllRowsOuErreur } from '@/lib/supabase/paginate';
import type { CourseContent } from '@/lib/academy/types';
import {
  DELAI_BILAN_APRES_RAPPEL_J5_JOURS,
  bornesDeSemaine,
  bornesSemainePrecedente,
  cleIdempotence,
  composerEmailBilan,
  dansFenetreEnvoi,
  recentDe,
  selectionnerBilans,
  type BilanSelectionne,
  type BornesSemaine,
  type CandidatBilan,
  type CoursPublie,
  type ProgressionBilan,
} from '@/lib/academy/bilanHebdo';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 120;

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.westbourse.com';
const BUDGET_MS = 95_000;
/** Taille des listes `in (...)` : garde l'URL PostgREST loin de ses limites. */
const LOT_IDS = 150;
/** Appels parallèles à l'API d'administration Auth (adresses e-mail). */
const PARALLELE_AUTH = 8;
const PRODUIT = 'academy:integrale';

type BilanMode = 'off' | 'simulation' | 'actif';
type Svc = ReturnType<typeof getServiceClient>;
type Erreur = { message: string; code?: string } | null;

function lireMode(): BilanMode {
  const v = (process.env.ACADEMY_BILAN_MODE ?? '').trim().toLowerCase();
  return v === 'simulation' || v === 'actif' ? v : 'off';
}

function decouper<T>(xs: T[], n: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < xs.length; i += n) out.push(xs.slice(i, i + n));
  return out;
}

/**
 * Lit par lots d'identifiants ET pagine chaque lot (PostgREST tronque à 1000
 * lignes en silence) ; LÈVE sur la première erreur.
 */
async function parLots<T>(
  ids: string[],
  lire: (lot: string[], de: number, a: number) => PromiseLike<{ data: T[] | null; error: Erreur }>,
): Promise<T[]> {
  const out: T[] = [];
  for (const lot of decouper(ids, LOT_IDS)) {
    out.push(...(await fetchAllRowsOuErreur<T>((de, a) => lire(lot, de, a))));
  }
  return out;
}

/**
 * Adresse et marque de test de chaque compte. Une erreur de lecture n'est pas
 * un « sans adresse » : elle est comptée et met le passage en `ok: false`.
 */
async function comptes(
  svc: Svc,
  ids: string[],
): Promise<{ adresses: Map<string, string>; tests: Set<string>; erreurs: number }> {
  const adresses = new Map<string, string>();
  const tests = new Set<string>();
  let erreurs = 0;
  for (const lot of decouper(ids, PARALLELE_AUTH)) {
    await Promise.all(
      lot.map(async (uid) => {
        try {
          const { data, error } = await svc.auth.admin.getUserById(uid);
          if (error) {
            erreurs += 1;
            return;
          }
          const qa = (data.user?.app_metadata as { qa_e2e?: unknown } | undefined)?.qa_e2e;
          if (qa === true || qa === 'true' || qa === '1') tests.add(uid);
          if (data.user?.email) adresses.set(uid, data.user.email);
        } catch {
          erreurs += 1;
        }
      }),
    );
  }
  return { adresses, tests, erreurs };
}

/** Exemple FICTIF : aucune lecture ni écriture en base, aucun apprenant concerné. */
async function envoyerApercu(): Promise<NextResponse> {
  const to = process.env.ALERTS_EMAIL_TO?.trim();
  if (!to) return NextResponse.json({ ok: false, apercu: true, erreur: 'ALERTS_EMAIL_TO absente' }, { status: 503 });
  if (isTestSender()) return NextResponse.json({ ok: false, apercu: true, bloque: 'test_sender' }, { status: 503 });
  const fictif: BilanSelectionne = {
    userId: 'apercu',
    email: to,
    displayName: 'Aminata',
    semaine: bornesSemainePrecedente(new Date()).cle,
    nbLecons: 3,
    lecons: [
      { coursTitre: 'Niveau 1 — Initiation à la BRVM', idx: 3, titre: 'Leçon 4 — Passer un ordre' },
      { coursTitre: 'Niveau 1 — Initiation à la BRVM', idx: 4, titre: 'Leçon 5 — Lire un avis' },
      { coursTitre: 'Niveau 2 — Analyse fondamentale', idx: 0, titre: 'Leçon 0.1 — Le bilan' },
    ],
    cours: [
      {
        slug: 'academy-niveau-1-initiation',
        titre: 'Niveau 1 — Initiation à la BRVM',
        done: 5,
        total: 11,
        pct: 45,
        termine: false,
        nextIdx: 5,
        nextTitre: 'Leçon 6 — Les frais',
      },
      {
        slug: 'academy-niveau-2-fondamental',
        titre: 'Niveau 2 — Analyse fondamentale',
        done: 1,
        total: 18,
        pct: 6,
        termine: false,
        nextIdx: 1,
        nextTitre: 'Leçon 0.2 — Le compte de résultat',
      },
    ],
  };
  // Jeton non enregistré : le lien d'arrêt de l'aperçu affiche « lien plus valide ».
  const msg = composerEmailBilan(fictif, { jetonArret: randomBytes(24).toString('hex'), siteUrl: SITE_URL });
  const res = await sendEmail({ to, subject: `[Aperçu] ${msg.subject}`, html: msg.html, text: msg.text, headers: msg.headers });
  return NextResponse.json(
    { ok: res.ok, apercu: true, id: res.id ?? null, erreur: res.ok ? undefined : res.error },
    { status: res.ok ? 200 : 502 },
  );
}

export async function GET() {
  return NextResponse.json({ error: 'Méthode non autorisée' }, { status: 405, headers: { Allow: 'POST' } });
}

export async function POST(req: Request) {
  if (!cronAutorise(req)) {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 401 });
  }
  const params = new URL(req.url).searchParams;
  if (params.get('apercu') === '1') return envoyerApercu();

  const mode = lireMode();
  if (mode === 'off') {
    return NextResponse.json({ ok: true, mode, eligibles: 0, simules: 0, envoyes: 0, echecs: 0 });
  }
  if (mode === 'actif' && isTestSender()) {
    return NextResponse.json(
      { ok: false, mode, bloque: 'test_sender', eligibles: 0, simules: 0, envoyes: 0, echecs: 0 },
      { status: 503 },
    );
  }

  const maintenant = new Date();
  const debut = Date.now();

  // Semaine rapportée : la précédente, ou celle demandée explicitement.
  const demandee = params.get('semaine');
  let semaine: BornesSemaine;
  if (demandee) {
    const b = bornesDeSemaine(demandee);
    if (!b) return NextResponse.json({ ok: false, mode, erreur: 'semaine_invalide' }, { status: 400 });
    if (b.fin.getTime() > maintenant.getTime()) {
      return NextResponse.json({ ok: false, mode, semaine: b.cle, erreur: 'semaine_non_close' }, { status: 400 });
    }
    semaine = b;
  } else {
    semaine = bornesSemainePrecedente(maintenant);
    if (mode === 'actif' && !dansFenetreEnvoi(maintenant, semaine)) {
      return NextResponse.json({ ok: false, mode, semaine: semaine.cle, bloque: 'hors_fenetre' }, { status: 409 });
    }
  }

  const svc = getServiceClient();
  const debutIso = semaine.debut.toISOString();
  const finIso = semaine.fin.toISOString();
  const depuisJ5 = new Date(maintenant.getTime() - (DELAI_BILAN_APRES_RAPPEL_J5_JOURS + 1) * 86_400_000).toISOString();

  // ── 1. Lectures communes ──────────────────────────────────────────────────
  type CoursRow = { id: string; slug: string; titre: string; content: CourseContent | null };
  type DroitRow = { id: string; user_id: string; transaction_id: string | null; expires_at: string | null };
  let cours: CoursPublie[];
  let droits: DroitRow[];
  let admins: { user_id: string }[];
  let oppositions: { email_norm: string }[];
  let rappelsJ5: { user_id: string; created_at: string }[];
  let dejaFaits: { user_id: string }[];
  try {
    const coursRes = await svc.from('academy_courses').select('id, slug, titre, content').eq('published', true);
    if (coursRes.error) throw new Error(`academy_courses : ${coursRes.error.message}`);
    cours = ((coursRes.data ?? []) as CoursRow[]).map((r) => ({
      id: r.id,
      slug: r.slug,
      titre: r.titre,
      lessons: r.content?.lessons ?? [],
    }));
    [droits, admins, oppositions, rappelsJ5, dejaFaits] = await Promise.all([
      fetchAllRowsOuErreur<DroitRow>((a, b) =>
        svc
          .from('user_entitlements')
          .select('id, user_id, transaction_id, expires_at')
          .eq('product_code', PRODUIT)
          .eq('source', 'chariow')
          .is('revoked_at', null)
          .order('id', { ascending: true })
          .range(a, b),
      ),
      fetchAllRowsOuErreur<{ user_id: string }>((a, b) =>
        svc.from('admin_user_roles').select('user_id').order('user_id').order('role_id').range(a, b),
      ),
      fetchAllRowsOuErreur<{ email_norm: string }>((a, b) =>
        svc.from('crm_oppositions').select('email_norm').order('email_norm').range(a, b),
      ),
      // Rappels J+5 RÉELS récents (« peut-être parti » compris).
      fetchAllRowsOuErreur<{ user_id: string; created_at: string }>((a, b) =>
        svc
          .from('academy_reminder_logs')
          .select('user_id, created_at')
          .eq('mode', 'actif')
          .in('statut', ['envoi', 'envoye'])
          .gte('created_at', depuisJ5)
          .order('created_at', { ascending: true })
          .order('id', { ascending: true })
          .range(a, b),
      ),
      // Bilans déjà posés pour cette semaine, dans ce mode.
      fetchAllRowsOuErreur<{ user_id: string }>((a, b) => {
        const q = svc.from('academy_bilans').select('user_id').eq('semaine', semaine.cle).eq('mode', mode);
        return (mode === 'actif' ? q.neq('statut', 'echec') : q).order('id', { ascending: true }).range(a, b);
      }),
    ]);
  } catch (e) {
    console.error('[academy-bilan] lecture base impossible, rien n’est envoyé :', (e as Error).message);
    return NextResponse.json({ ok: false, mode, semaine: semaine.cle, erreur: 'lecture_base' }, { status: 500 });
  }

  // ── 2. Acheteurs : droit actif ET transaction payée ───────────────────────
  const droitsActifs = droits.filter(
    (d) => d.transaction_id && (!d.expires_at || Date.parse(d.expires_at) > maintenant.getTime()),
  );
  let payees: Set<string>;
  try {
    const txIds = [...new Set(droitsActifs.map((d) => d.transaction_id as string))];
    const tx = await parLots<{ id: string }>(txIds, (lot, a, b) =>
      svc.from('billing_transactions').select('id').in('id', lot).eq('status', 'paid').order('id').range(a, b),
    );
    payees = new Set(tx.map((t) => t.id));
  } catch (e) {
    console.error('[academy-bilan] lecture des transactions impossible :', (e as Error).message);
    return NextResponse.json({ ok: false, mode, semaine: semaine.cle, erreur: 'lecture_base' }, { status: 500 });
  }
  const acheteurs = [...new Set(droitsActifs.filter((d) => payees.has(d.transaction_id as string)).map((d) => d.user_id))];

  // ── 3. Qui a terminé une leçon dans la semaine, puis sa progression complète ─
  let actifsSemaine: string[];
  let progression: { user_id: string; course_id: string; lesson_idx: number; completed: boolean; completed_at: string | null }[];
  let retires: Set<string>;
  let profils: Map<string, string | null>;
  try {
    const semaineRows = await parLots<{ user_id: string }>(acheteurs, (lot, a, b) =>
      svc
        .from('academy_progress')
        .select('user_id, course_id, lesson_idx')
        .in('user_id', lot)
        .eq('completed', true)
        .gte('completed_at', debutIso)
        .lt('completed_at', finIso)
        .order('user_id', { ascending: true })
        .order('course_id', { ascending: true })
        .order('lesson_idx', { ascending: true })
        .range(a, b),
    );
    actifsSemaine = [...new Set(semaineRows.map((r) => r.user_id))];

    const [prog, prefs, prof] = await Promise.all([
      parLots<{ user_id: string; course_id: string; lesson_idx: number; completed: boolean; completed_at: string | null }>(
        actifsSemaine,
        (lot, a, b) =>
          svc
            .from('academy_progress')
            .select('user_id, course_id, lesson_idx, completed, completed_at')
            .in('user_id', lot)
            .eq('completed', true)
            .order('user_id', { ascending: true })
            .order('course_id', { ascending: true })
            .order('lesson_idx', { ascending: true })
            .range(a, b),
      ),
      parLots<{ user_id: string }>(actifsSemaine, (lot, a, b) =>
        svc
          .from('notification_prefs')
          .select('user_id')
          .in('user_id', lot)
          .eq('academy_bilan', false)
          .order('user_id')
          .range(a, b),
      ),
      parLots<{ id: string; display_name: string | null }>(actifsSemaine, (lot, a, b) =>
        svc.from('profiles').select('id, display_name').in('id', lot).order('id').range(a, b),
      ),
    ]);
    progression = prog;
    retires = new Set(prefs.map((p) => p.user_id));
    profils = new Map(prof.map((p) => [p.id, p.display_name]));
  } catch (e) {
    console.error('[academy-bilan] lecture progression / préférences impossible, rien n’est envoyé :', (e as Error).message);
    return NextResponse.json({ ok: false, mode, semaine: semaine.cle, erreur: 'lecture_base' }, { status: 500 });
  }

  const setAdmins = new Set(admins.map((a) => a.user_id));
  const setDeja = new Set(dejaFaits.map((d) => d.user_id));
  const dernierJ5 = new Map<string, string>();
  for (const r of rappelsJ5) {
    const prev = dernierJ5.get(r.user_id);
    if (!prev || r.created_at > prev) dernierJ5.set(r.user_id, r.created_at);
  }

  // Adresses : seulement pour les personnes encore retenues après les règles
  // qui se décident sans elle (même ordre que la sélection pure).
  const aLire = actifsSemaine.filter(
    (u) =>
      !setAdmins.has(u) &&
      !retires.has(u) &&
      !setDeja.has(u) &&
      !recentDe(dernierJ5.get(u), maintenant, DELAI_BILAN_APRES_RAPPEL_J5_JOURS),
  );
  const { adresses, tests, erreurs: erreursAdresse } = await comptes(svc, aLire);
  const opposes = new Set(oppositions.map((o) => normaliserEmail(o.email_norm)));

  const progParUser = new Map<string, ProgressionBilan[]>();
  for (const r of progression) {
    const xs = progParUser.get(r.user_id) ?? [];
    xs.push({ courseId: r.course_id, lessonIdx: r.lesson_idx, completed: r.completed, completedAt: r.completed_at });
    progParUser.set(r.user_id, xs);
  }

  const setAcheteurs = new Set(acheteurs);
  const candidats: CandidatBilan[] = actifsSemaine.map((u) => {
    const email = adresses.get(u) ?? null;
    return {
      userId: u,
      email,
      displayName: profils.get(u) ?? null,
      acheteur: setAcheteurs.has(u),
      prefBilan: !retires.has(u),
      oppose: email ? opposes.has(normaliserEmail(email)) : false,
      exclu: setAdmins.has(u) || tests.has(u),
      bilanDejaCetteSemaine: setDeja.has(u),
      dernierRappelJ5At: dernierJ5.get(u) ?? null,
      progression: progParUser.get(u) ?? [],
    };
  });

  const { selection, ecartes } = selectionnerBilans(candidats, cours, semaine, maintenant);

  // ── 4. Écritures et envois ────────────────────────────────────────────────
  let simules = 0;
  let envoyes = 0;
  let echecs = 0;
  let incertains = 0;
  let deja = 0;
  let reportes = 0;

  for (const cible of selection) {
    if (Date.now() - debut > BUDGET_MS) {
      reportes += 1;
      continue;
    }
    const trace = { user_id: cible.userId, semaine: semaine.cle, nb_lecons: cible.nbLecons };

    if (mode === 'simulation') {
      const { error } = await svc.from('academy_bilans').insert({ ...trace, mode: 'simulation', statut: 'simulation' });
      if (!error) simules += 1;
      else if (error.code === '23505') deja += 1;
      else {
        console.error('[academy-bilan] trace de simulation impossible :', error.message);
        echecs += 1;
      }
      continue;
    }

    // 1. Trace AVANT l'envoi : sans elle, rien ne part. L'index unique
    //    (user_id, semaine) refuse un second bilan réel non échoué : 23505 =
    //    un autre passage l'a déjà pris, ce n'est pas un échec.
    const jetonArret = randomBytes(24).toString('hex');
    const { data: ligne, error: errTrace } = await svc
      .from('academy_bilans')
      .insert({ ...trace, mode: 'actif', statut: 'envoi', jeton_arret: jetonArret })
      .select('id')
      .single();
    if (errTrace?.code === '23505') {
      deja += 1;
      continue;
    }
    if (errTrace || !ligne) {
      console.error('[academy-bilan] trace impossible, envoi annulé :', errTrace?.message);
      echecs += 1;
      continue;
    }
    const id = (ligne as { id: string }).id;

    // 2. Envoi. composerEmailBilan refuse sans jeton valide : l'exception est
    //    notée comme un échec (rien n'est parti).
    let res: Awaited<ReturnType<typeof sendEmail>>;
    try {
      const msg = composerEmailBilan(cible, { jetonArret, siteUrl: SITE_URL });
      res = await sendEmail({
        to: cible.email,
        subject: msg.subject,
        html: msg.html,
        text: msg.text,
        headers: msg.headers,
        idempotencyKey: cleIdempotence(cible.userId, semaine.cle),
      });
    } catch (e) {
      res = { ok: false, sent: 0, error: (e as Error).message };
    }

    // 3. Issue. Réponse ambiguë de Resend : le message a PU partir, la ligne
    //    reste `envoi` (jamais renvoyée). Idem si l'issue ne peut pas être notée.
    if (!res.ok && res.incertain) {
      console.error('[academy-bilan] issue de l’envoi inconnue, laissé en « envoi » :', res.error);
      incertains += 1;
      continue;
    }
    const { error: errMaj } = await svc
      .from('academy_bilans')
      .update({
        statut: res.ok ? 'envoye' : 'echec',
        resend_id: res.id ?? null,
        erreur: res.ok ? null : (res.error ?? 'inconnue').slice(0, 500),
      })
      .eq('id', id);
    if (errMaj) {
      console.error('[academy-bilan] issue de l’envoi non notée :', errMaj.message);
      incertains += 1;
    }
    if (res.ok) envoyes += 1;
    else {
      console.error('[academy-bilan] envoi refusé :', res.error);
      echecs += 1;
    }
  }

  const ok = echecs === 0 && incertains === 0 && erreursAdresse === 0;
  return NextResponse.json(
    {
      ok,
      mode,
      semaine: semaine.cle,
      acheteurs: acheteurs.length,
      actifs_semaine: actifsSemaine.length,
      eligibles: selection.length,
      simules,
      envoyes,
      echecs,
      incertains,
      deja,
      reportes,
      erreurs_adresse: erreursAdresse,
      ecartes,
    },
    { status: ok ? 200 : 500 },
  );
}
