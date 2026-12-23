// POST /api/cron/portfolio-digest — envoi quotidien du brief portefeuille.
//
// Mode (variable d'environnement PORTFOLIO_DIGEST_MODE) :
//   off         : ne fait rien (DÉFAUT)
//   simulation  : calcule les digests et retourne un résumé sans envoyer
//   actif       : envoie par e-mail via Resend (idempotent par jour/compte)
//
// Cible (variable d'environnement PORTFOLIO_DIGEST_SCOPE) :
//   premium     : abonnés actifs payants uniquement (DÉFAUT)
//   all         : tous les comptes ayant au moins une position ou watchlist
//
// Auth : Authorization: Bearer $CRON_SECRET uniquement (temps constant).
import { NextResponse } from 'next/server';
import { cronAutorise } from '@/lib/server/cronAuth';
import { getServiceClient } from '@/lib/billing/serviceClient';
import { sendEmail } from '@/lib/server/email';
import { LIQUIDITES_CODE } from '@/lib/portfolio/constantes';
import { fetchAllRowsOuErreur } from '@/lib/supabase/paginate';
import {
  buildPortfolioDailyDigest,
  type DigestEventRow,
  type DigestPositionRow,
  type DigestSignalRow,
} from '@/lib/portfolio/dailyDigest';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 120;

type Mode = 'off' | 'simulation' | 'actif';
type Scope = 'premium' | 'all';

function lireMode(): Mode {
  const v = (process.env.PORTFOLIO_DIGEST_MODE ?? 'off').trim().toLowerCase();
  if (v === 'simulation' || v === 'actif') return v;
  return 'off';
}

function lireScope(): Scope {
  const v = (process.env.PORTFOLIO_DIGEST_SCOPE ?? 'premium').trim().toLowerCase();
  return v === 'all' ? 'all' : 'premium';
}

const PORTFOLIO_URL = 'https://www.westbourse.com/portefeuille';
const ALERTS_PREFS_URL = 'https://www.westbourse.com/parametres/alertes';

function toHtml(texteWhatsapp: string): string {
  const escaped = texteWhatsapp
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\*(.+?)\*/g, '<strong>$1</strong>')
    .replace(/\n/g, '<br/>');
  return `<div style="font-family:'IBM Plex Sans',Arial,sans-serif;background:#080c0e;color:#eef2f3;padding:24px;border-radius:6px;border:1px solid #1f2a30;max-width:560px">
    <div style="font-size:12px;color:#8a9ba3;margin-bottom:12px">WESTBOURSE — Brief du soir</div>
    <div style="font-size:14px;line-height:1.65">${escaped}</div>
    <div style="margin-top:20px;padding-top:14px;border-top:1px solid #1f2a30;font-size:12px;color:#8a9ba3">
      <a href="${PORTFOLIO_URL}" style="color:#56d7fd;text-decoration:none">Ouvrir mon portefeuille</a>
      &nbsp;|&nbsp;
      <a href="${ALERTS_PREFS_URL}" style="color:#8a9ba3;text-decoration:underline">Arrêter ou régler cet e-mail</a>
    </div>
  </div>`;
}

function toText(texteWhatsapp: string): string {
  return `${texteWhatsapp}\n\nOuvrir mon portefeuille : ${PORTFOLIO_URL}\nArrêter ou régler cet e-mail : ${ALERTS_PREFS_URL}`;
}

export async function POST(req: Request) {
  if (!cronAutorise(req)) {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 401 });
  }

  const mode = lireMode();
  const scope = lireScope();
  if (mode === 'off') {
    return NextResponse.json({ ok: true, mode: 'off', scope, message: 'PORTFOLIO_DIGEST_MODE=off — aucun traitement.' });
  }

  const sb = getServiceClient();
  const { data: lastDateRow } = await sb
    .from('brvm_actions_daily')
    .select('date_marche')
    .order('date_marche', { ascending: false })
    .limit(1)
    .maybeSingle();
  const dateSeance = (lastDateRow as { date_marche: string } | null)?.date_marche ?? null;
  if (!dateSeance) {
    return NextResponse.json({ ok: true, mode, scope, traites: 0, message: 'Aucune séance disponible.' });
  }

  // 1) Résolution des abonnés actifs payants si scope=premium
  let eligibleIds: Set<string> | null = null;
  if (scope === 'premium') {
    const { data: subs, error: subErr } = await sb
      .from('subscriptions')
      .select('user_id, plan:subscription_plans(code)')
      .eq('status', 'active');
    if (subErr) {
      return NextResponse.json({ ok: false, error: subErr.message }, { status: 500 });
    }
    eligibleIds = new Set<string>();
    for (const s of (subs ?? []) as Array<{ user_id: string; plan: { code?: string } | Array<{ code?: string }> | null }>) {
      const planObj = Array.isArray(s.plan) ? s.plan[0] : s.plan;
      const code = (planObj?.code ?? '').toLowerCase();
      if (s.user_id && code && code !== 'free') {
        eligibleIds.add(s.user_id);
      }
    }
    if (eligibleIds.size === 0) {
      return NextResponse.json({ ok: true, mode, scope, dateSeance, abonnes_actifs: 0, traites: 0, envoyes: 0 });
    }
  }

  // 2) Positions + Watchlists
  const [posRes, wlRes] = await Promise.all([
    sb.from('portfolios_positions').select('user_id, code, quantite').neq('code', LIQUIDITES_CODE),
    sb.from('watchlists').select('id, user_id'),
  ]);
  if (posRes.error) {
    return NextResponse.json({ ok: false, error: posRes.error.message }, { status: 500 });
  }

  const byUserPos = new Map<string, Array<{ code: string; quantite: number }>>();
  const allCodesSet = new Set<string>();
  const allUserIds = new Set<string>();

  for (const r of (posRes.data ?? []) as Array<{ user_id: string; code: string; quantite: number }>) {
    if (!r.user_id || !r.code || !(r.quantite > 0)) continue;
    if (eligibleIds && !eligibleIds.has(r.user_id)) continue;
    allCodesSet.add(r.code);
    allUserIds.add(r.user_id);
    const list = byUserPos.get(r.user_id) ?? [];
    list.push({ code: r.code, quantite: r.quantite });
    byUserPos.set(r.user_id, list);
  }

  // Watchlist codes par utilisateur éligible
  const wlById = new Map<string, string>();
  for (const w of (wlRes.data ?? []) as Array<{ id: string; user_id: string }>) {
    if (!w.id || !w.user_id) continue;
    if (eligibleIds && !eligibleIds.has(w.user_id)) continue;
    wlById.set(w.id, w.user_id);
  }
  const byUserWatch = new Map<string, Set<string>>();
  if (wlById.size > 0) {
    const { data: wlItems } = await sb
      .from('watchlist_items')
      .select('watchlist_id, code')
      .in('watchlist_id', [...wlById.keys()]);
    for (const item of (wlItems ?? []) as Array<{ watchlist_id: string; code: string }>) {
      const uid = wlById.get(item.watchlist_id);
      if (!uid || !item.code) continue;
      allCodesSet.add(item.code);
      allUserIds.add(uid);
      const set = byUserWatch.get(uid) ?? new Set<string>();
      set.add(item.code);
      byUserWatch.set(uid, set);
    }
  }

  const allCodes = [...allCodesSet];
  if (allCodes.length === 0 || allUserIds.size === 0) {
    return NextResponse.json({
      ok: true,
      mode,
      scope,
      dateSeance,
      abonnes_actifs: eligibleIds?.size ?? null,
      traites: 0,
      envoyes: 0,
    });
  }

  const [quotesRes, sigRes, evtRes] = await Promise.all([
    sb
      .from('brvm_actions_daily')
      .select('code, cours_jour, cours_precedent, variation_pct')
      .eq('date_marche', dateSeance)
      .in('code', allCodes),
    sb
      .from('signals_daily')
      .select('code, signal, score_total, date_marche')
      .eq('date_marche', dateSeance)
      .in('code', allCodes),
    sb
      .from('market_events')
      .select('instrument_code, title, event_date')
      .eq('event_date', dateSeance)
      .in('instrument_code', allCodes)
      .limit(100),
  ]);

  const quoteByCode = new Map<string, { cours_jour: number | null; cours_precedent: number | null; variation_pct: number | null }>();
  for (const q of (quotesRes.data ?? []) as Array<{
    code: string;
    cours_jour: number | null;
    cours_precedent: number | null;
    variation_pct: number | null;
  }>) {
    quoteByCode.set(q.code, q);
  }

  const sigByCode = new Map<string, DigestSignalRow>();
  for (const s of (sigRes.data ?? []) as Array<{ code: string; signal: 'BUY' | 'HOLD' | 'SELL'; score_total: number }>) {
    if (s.signal === 'BUY' || s.signal === 'SELL' || s.score_total >= 65) {
      sigByCode.set(s.code, { code: s.code, signal: s.signal, scoreTotal: s.score_total });
    }
  }

  const evtByCode = new Map<string, DigestEventRow[]>();
  for (const e of (evtRes.data ?? []) as Array<{ instrument_code: string | null; title: string; event_date: string }>) {
    if (!e.instrument_code) continue;
    const arr = evtByCode.get(e.instrument_code) ?? [];
    arr.push({ code: e.instrument_code, title: e.title, date: e.event_date });
    evtByCode.set(e.instrument_code, arr);
  }

  let envoyes = 0;
  let echecs = 0;
  let ignoresVides = 0;
  let optOuts = 0;
  const apercus: Array<{ userId: string; texte: string }> = [];

  // Lecture stricte et paginée des refus (colonne 0306_portfolio_digest_optout.sql,
  // en production). Fail-closed : si la lecture échoue, aucun e-mail ne part et
  // le cron retourne 500 afin d'alerter immédiatement.
  const optedOutIds = new Set<string>();
  try {
    const prefRows = await fetchAllRowsOuErreur<{ user_id: string }>((from, to) =>
      sb
        .from('notification_prefs')
        .select('user_id')
        .eq('portfolio_digest', false)
        .order('user_id', { ascending: true })
        .range(from, to),
    );
    for (const p of prefRows) {
      if (p.user_id) optedOutIds.add(p.user_id);
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error('[portfolio-digest] lecture notification_prefs.portfolio_digest impossible :', msg);
    return NextResponse.json({ ok: false, error: msg }, { status: 500 });
  }

  for (const userId of allUserIds) {
    if (optedOutIds.has(userId)) {
      optOuts += 1;
      continue;
    }
    const rawPos = byUserPos.get(userId) ?? [];
    const watchSet = byUserWatch.get(userId) ?? new Set<string>();
    const userCodes = [...new Set([...rawPos.map((p) => p.code), ...watchSet])];
    if (userCodes.length === 0) {
      ignoresVides += 1;
      continue;
    }

    const positions: DigestPositionRow[] = rawPos.map((p) => {
      const q = quoteByCode.get(p.code);
      return {
        code: p.code,
        quantite: p.quantite,
        coursJour: q?.cours_jour ?? null,
        coursPrecedent: q?.cours_precedent ?? null,
        variationPct: q?.variation_pct ?? null,
      };
    });
    const signaux = userCodes.map((c) => sigByCode.get(c)).filter((s): s is DigestSignalRow => Boolean(s));
    const evenements = userCodes.flatMap((c) => evtByCode.get(c) ?? []);

    const digest = buildPortfolioDailyDigest({ dateSeance, positions, signaux, evenements });
    if (apercus.length < 3) apercus.push({ userId, texte: digest.texteWhatsapp });

    if (mode !== 'actif') continue;

    const { data: userRes } = await sb.auth.admin.getUserById(userId);
    const email = userRes?.user?.email;
    if (!email) {
      ignoresVides += 1;
      continue;
    }

    const mailRes = await sendEmail({
      to: email,
      subject: `Brief portefeuille WESTBOURSE — ${dateSeance}`,
      html: toHtml(digest.texteWhatsapp),
      text: toText(digest.texteWhatsapp),
      idempotencyKey: `portfolio-digest:${userId}:${dateSeance}`,
    });
    if (mailRes.ok) envoyes += 1;
    else echecs += 1;
  }

  return NextResponse.json({
    ok: echecs === 0,
    mode,
    scope,
    dateSeance,
    abonnes_actifs: eligibleIds?.size ?? null,
    traites: allUserIds.size,
    envoyes,
    echecs,
    ignores_vides: ignoresVides,
    opt_outs: optOuts,
    ...(mode === 'simulation' ? { apercus } : {}),
  });
}
