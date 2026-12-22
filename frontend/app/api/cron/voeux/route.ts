// POST /api/cron/voeux?campagne=noel-2026|nouvel-an-2027[&mode=actif|&apercu=1]
//
// Cartes de vœux (0304), lancées par .github/workflows/voeux.yml le jour J.
//
// Modes :
//   (défaut)   lecture à blanc : calcule la liste, n'écrit rien, n'envoie rien ;
//   apercu=1   envoie la carte au seul ALERTS_EMAIL_TO (jeton fictif, aucune écriture) ;
//   mode=actif envoie, le jour J seulement (UTC).
//
// Garde-fous :
//   - destinataires calculés AU MOMENT de l'envoi (une opposition faite la
//     veille est respectée) : comptes à l'adresse confirmée + abonnés
//     newsletter confirmés, moins opposition CRM, refus de newsletter, spam
//     signalé, comptes de test et d'administration ;
//   - toute lecture en erreur ARRÊTE le passage (HTTP 500) ; plus de
//     PLAFOND_DESTINATAIRES adresses = lecture suspecte, rien ne part ;
//   - une carte par adresse et par campagne : ligne `envoi` insérée AVANT
//     Resend (23505 = déjà traitée) ; issue incertaine laissée en `envoi`,
//     jamais renvoyée ; clé d'idempotence Resend ;
//   - budget de temps : ce qui reste est repris au passage suivant.
//
// Auth : Authorization: Bearer $CRON_SECRET (temps constant).
import { randomBytes } from 'node:crypto';
import { NextResponse } from 'next/server';
import { cronAutorise } from '@/lib/server/cronAuth';
import { getServiceClient } from '@/lib/billing/serviceClient';
import { isTestSender, sendEmail, type EmailResult } from '@/lib/server/email';
import { fetchAllRowsOuErreur } from '@/lib/supabase/paginate';
import {
  CAMPAGNES,
  PLAFOND_DESTINATAIRES,
  composerCarte,
  dansFenetre,
  estCampagne,
  normaliser,
  selectionnerDestinataires,
  type Campagne,
  type CompteSource,
} from '@/lib/voeux/carte';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.westbourse.com';
const BUDGET_MS = 240_000;
/** Resend limite le débit par seconde : un envoi toutes les 600 ms. */
const PAS_MS = 600;

type Svc = ReturnType<typeof getServiceClient>;

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function lireComptes(svc: Svc, admins: Set<string>): Promise<CompteSource[]> {
  const out: CompteSource[] = [];
  for (let page = 1; ; page++) {
    const { data, error } = await svc.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw new Error(`comptes illisibles (${error.message})`);
    for (const u of data.users) {
      const qa = (u.app_metadata as { qa_e2e?: unknown } | undefined)?.qa_e2e;
      out.push({
        email: u.email ?? null,
        confirme: Boolean(u.email_confirmed_at),
        test: qa === true || qa === 'true' || qa === '1',
        admin: admins.has(u.id),
      });
    }
    if (data.users.length < 1000) break;
  }
  return out;
}

async function destinataires(svc: Svc) {
  const [admins, abonnes, oppositions, spams] = await Promise.all([
    fetchAllRowsOuErreur<{ user_id: string }>((a, b) => svc.from('admin_user_roles').select('user_id').order('user_id').order('role_id').range(a, b)),
    fetchAllRowsOuErreur<{ email: string | null; confirmed: boolean | null }>((a, b) => svc.from('newsletter_subscribers').select('email, confirmed').order('id').range(a, b)),
    fetchAllRowsOuErreur<{ email_norm: string }>((a, b) => svc.from('crm_oppositions').select('email_norm').order('email_norm').range(a, b)),
    fetchAllRowsOuErreur<{ email_norm: string }>((a, b) => svc.from('crm_actions').select('email_norm').eq('livraison', 'spam').order('id').range(a, b)),
  ]);
  const comptes = await lireComptes(svc, new Set(admins.map((r) => r.user_id)));
  return selectionnerDestinataires({
    comptes,
    abonnes,
    oppositions: new Set(oppositions.map((o) => normaliser(o.email_norm))),
    spams: new Set(spams.map((s) => normaliser(s.email_norm))),
  });
}

async function apercu(c: Campagne): Promise<NextResponse> {
  const to = process.env.ALERTS_EMAIL_TO?.trim();
  if (!to) return NextResponse.json({ ok: false, apercu: true, erreur: 'ALERTS_EMAIL_TO absente' }, { status: 503 });
  const m = composerCarte(c, { jetonOpposition: randomBytes(24).toString('hex'), siteUrl: SITE_URL });
  const r = await sendEmail({ to, subject: `[Aperçu] ${m.subject}`, html: m.html, text: m.text });
  return NextResponse.json({ ok: r.ok, apercu: true, ...(r.error ? { erreur: r.error } : {}) }, { status: r.ok ? 200 : 502 });
}

export async function POST(req: Request): Promise<NextResponse> {
  if (!cronAutorise(req)) return NextResponse.json({ ok: false }, { status: 401 });
  const url = new URL(req.url);
  const id = url.searchParams.get('campagne');
  if (!estCampagne(id)) return NextResponse.json({ ok: false, erreur: 'campagne inconnue' }, { status: 400 });
  const c = CAMPAGNES[id];
  if (isTestSender()) return NextResponse.json({ ok: false, bloque: 'test_sender' }, { status: 503 });
  if (url.searchParams.get('apercu') === '1') return apercu(c);

  const actif = url.searchParams.get('mode') === 'actif';
  const debut = Date.now();
  const svc = getServiceClient();

  let sel;
  try {
    sel = await destinataires(svc);
  } catch (e) {
    return NextResponse.json({ ok: false, erreur: `lecture impossible : ${(e as Error).message}` }, { status: 500 });
  }
  if (sel.retenus.length > PLAFOND_DESTINATAIRES) {
    return NextResponse.json({ ok: false, erreur: `${sel.retenus.length} destinataires : au-delà du plafond, rien n'est envoyé`, exclus: sel.exclus }, { status: 500 });
  }
  if (!actif) {
    return NextResponse.json({ ok: true, mode: 'a_blanc', campagne: c.id, destinataires: sel.retenus.length, exclus: sel.exclus });
  }
  if (!dansFenetre(c, new Date())) {
    return NextResponse.json({ ok: false, erreur: `hors du jour d'envoi (${c.jour} UTC)` }, { status: 409 });
  }

  // Déjà traitées (toute issue) : jamais reprises.
  let dejaFaites: Set<string>;
  try {
    const lignes = await fetchAllRowsOuErreur<{ email_norm: string }>((a, b) => svc.from('voeux_envois').select('email_norm').eq('campagne', c.id).order('email_norm').range(a, b));
    dejaFaites = new Set(lignes.map((l) => l.email_norm));
  } catch (e) {
    return NextResponse.json({ ok: false, erreur: `journal illisible : ${(e as Error).message}` }, { status: 500 });
  }

  let envoyes = 0;
  let echecs = 0;
  let incertains = 0;
  let sautes = 0;
  let restant = 0;
  const aFaire = sel.retenus.filter((e) => !dejaFaites.has(e));

  for (let i = 0; i < aFaire.length; i++) {
    if (Date.now() - debut > BUDGET_MS) {
      restant = aFaire.length - i;
      break;
    }
    const email = aFaire[i];
    const jeton = randomBytes(24).toString('hex');
    const ins = await svc.from('voeux_envois').insert({ campagne: c.id, email_norm: email, jeton_opposition: jeton });
    if (ins.error) {
      if (ins.error.code === '23505') { sautes += 1; continue; }
      return NextResponse.json({ ok: false, erreur: `journal non écrit : ${ins.error.message}`, envoyes, echecs }, { status: 500 });
    }

    let r: EmailResult;
    try {
      const m = composerCarte(c, { jetonOpposition: jeton, siteUrl: SITE_URL });
      r = await sendEmail({
        to: email,
        subject: m.subject,
        html: m.html,
        text: m.text,
        headers: m.headers,
        idempotencyKey: `voeux:${c.id}:${email}`,
      });
    } catch (e) {
      r = { ok: false, sent: 0, error: (e as Error).message };
    }

    const maj = { maj_le: new Date().toISOString() };
    if (r.ok) {
      envoyes += 1;
      await svc.from('voeux_envois').update({ ...maj, statut: 'envoye', resend_id: r.id ?? null }).eq('campagne', c.id).eq('email_norm', email);
    } else if (r.incertain) {
      incertains += 1; // laissé en `envoi` : peut-être parti, jamais renvoyé
      await svc.from('voeux_envois').update({ ...maj, erreur: (r.error ?? 'incertain').slice(0, 300) }).eq('campagne', c.id).eq('email_norm', email);
    } else {
      echecs += 1;
      await svc.from('voeux_envois').update({ ...maj, statut: 'echec', erreur: (r.error ?? 'échec').slice(0, 300) }).eq('campagne', c.id).eq('email_norm', email);
    }
    await pause(PAS_MS);
  }

  const ok = echecs === 0 && incertains === 0;
  return NextResponse.json(
    { ok, mode: 'actif', campagne: c.id, destinataires: sel.retenus.length, deja_faites: dejaFaites.size, envoyes, echecs, incertains, sautes, restant, exclus: sel.exclus },
    { status: ok ? 200 : 500 },
  );
}
