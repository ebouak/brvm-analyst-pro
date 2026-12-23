import { NextRequest, NextResponse } from 'next/server';
import { createPublicClient } from '@/lib/supabase/public';
import { etatVideComparateur, validerParametresComparateur } from '@/lib/academy/comparateur';
import {
  exemplesCours,
  exemplesRendement,
  lectureTechnique,
  ratiosValeurs,
  type Cotation,
  type LigneDividende,
  type LigneFondamentale,
  type PointCloture,
} from '@/lib/academy/donneesReelles';

/**
 * Lecture seule (tables publiques, clé anonyme) : calcule une ligne de
 * comparaison réelle pour une valeur BRVM choisie par l'apprenant dans une
 * leçon (« Tester sur une de mes valeurs »).
 * Réutilise exclusivement les fonctions pures de `lib/academy/donneesReelles.ts`.
 */
export const dynamic = 'force-dynamic';

const CACHE = { 'Cache-Control': 'public, s-maxage=1800, stale-while-revalidate=600' };

export async function GET(req: NextRequest) {
  const params = validerParametresComparateur(
    req.nextUrl.searchParams.get('code') ?? '',
    req.nextUrl.searchParams.get('vue') ?? 'cours',
  );
  if (!params) {
    return NextResponse.json({ error: 'Paramètres invalides' }, { status: 400 });
  }
  const { code, vue } = params;

  const sb = createPublicClient();
  const insRes = await sb.from('brvm_instruments').select('designation, shares').eq('code', code).maybeSingle();
  if (insRes.error) {
    return NextResponse.json({ error: 'Lecture indisponible' }, { status: 502 });
  }
  const ins = insRes.data as { designation: string | null; shares: number | null } | null;
  const noms: Record<string, string> = { [code]: ins?.designation ?? code };

  if (vue === 'technique') {
    const histRes = await sb
      .from('brvm_actions_daily')
      .select('date_marche, cours_jour')
      .eq('code', code)
      .gt('cours_jour', 0)
      .order('date_marche', { ascending: false })
      .limit(120);
    if (histRes.error) {
      return NextResponse.json({ error: 'Lecture indisponible' }, { status: 502 });
    }
    const points: PointCloture[] = ((histRes.data ?? []) as { date_marche: string; cours_jour: number }[])
      .reverse()
      .map((r) => ({ date: r.date_marche, cours: Number(r.cours_jour) }));
    if (points.length === 0) {
      return NextResponse.json(etatVideComparateur(vue), { headers: CACHE });
    }
    const res = lectureTechnique([code], noms, { [code]: points });
    return NextResponse.json(
      { vue, date: res.date, ligne: res.lignes[0] ?? null, manquant: res.manquants.length > 0 },
      { headers: CACHE },
    );
  }

  const coursRes = await sb
    .from('brvm_actions_daily')
    .select('date_marche, cours_jour')
    .eq('code', code)
    .gt('cours_jour', 0)
    .order('date_marche', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (coursRes.error) {
    return NextResponse.json({ error: 'Lecture indisponible' }, { status: 502 });
  }
  const c = coursRes.data as { date_marche: string; cours_jour: number } | null;
  const cotations: Cotation[] = c ? [{ code, cours: Number(c.cours_jour), date: c.date_marche }] : [];
  if (!c) {
    return NextResponse.json(etatVideComparateur(vue), { headers: CACHE });
  }

  if (vue === 'cours') {
    const res = exemplesCours([code], noms, cotations);
    return NextResponse.json(
      { vue, date: res.dateCours, ligne: res.lignes[0] ?? null, manquant: res.manquants.length > 0 },
      { headers: CACHE },
    );
  }

  if (vue === 'rendement') {
    const divRes = await sb
      .from('dividends')
      .select('code, exercice, montant, base_fiscale, payment_date, source')
      .eq('code', code);
    if (divRes.error) {
      return NextResponse.json({ error: 'Lecture indisponible' }, { status: 502 });
    }
    const res = exemplesRendement([code], noms, (divRes.data ?? []) as LigneDividende[], cotations);
    return NextResponse.json(
      { vue, date: res.dateCours, ligne: res.lignes[0] ?? null, manquant: res.manquants.length > 0 },
      { headers: CACHE },
    );
  }

  const fdRes = await sb.from('fundamentals').select('code, year, net_income, equity').eq('code', code);
  if (fdRes.error) {
    return NextResponse.json({ error: 'Lecture indisponible' }, { status: 502 });
  }
  const fondamentaux = ((fdRes.data ?? []) as LigneFondamentale[]).map((r) => ({
    ...r,
    net_income: r.net_income == null ? null : Number(r.net_income),
    equity: r.equity == null ? null : Number(r.equity),
  }));
  const res = ratiosValeurs([code], noms, cotations, fondamentaux, {
    [code]: ins?.shares == null ? null : Number(ins.shares),
  });
  return NextResponse.json(
    { vue, date: res.dateCours, ligne: res.lignes[0] ?? null, manquant: res.manquants.length > 0 },
    { headers: CACHE },
  );
}
