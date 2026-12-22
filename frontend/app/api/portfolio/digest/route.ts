import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { LIQUIDITES_CODE } from '@/lib/portfolio/constantes';
import {
  buildPortfolioDailyDigest,
  type DigestEventRow,
  type DigestPositionRow,
  type DigestSignalRow,
} from '@/lib/portfolio/dailyDigest';

export const dynamic = 'force-dynamic';

export async function GET() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });
  }

  const [{ data: posRows }, { data: wls }] = await Promise.all([
    supabase
      .from('portfolios_positions')
      .select('code, quantite')
      .eq('user_id', user.id),
    supabase
      .from('watchlists')
      .select('id')
      .eq('user_id', user.id),
  ]);

  const positionsRaw = (posRows ?? []) as Array<{ code: string; quantite: number }>;
  const eqPositions = positionsRaw.filter((p) => p.code && p.code !== LIQUIDITES_CODE && p.quantite > 0);
  const posCodes = [...new Set(eqPositions.map((p) => p.code))];

  let watchCodes: string[] = [];
  const wlIds = ((wls ?? []) as Array<{ id: string }>).map((w) => w.id);
  if (wlIds.length > 0) {
    const { data: wlItems } = await supabase
      .from('watchlist_items')
      .select('code')
      .in('watchlist_id', wlIds);
    watchCodes = [...new Set(((wlItems ?? []) as Array<{ code: string }>).map((i) => i.code).filter(Boolean))];
  }

  const allCodes = [...new Set([...posCodes, ...watchCodes])];
  if (allCodes.length === 0) {
    return NextResponse.json(
      buildPortfolioDailyDigest({ dateSeance: null, positions: [], signaux: [], evenements: [] }),
    );
  }

  const { data: lastDateRow } = await supabase
    .from('brvm_actions_daily')
    .select('date_marche')
    .order('date_marche', { ascending: false })
    .limit(1)
    .maybeSingle();
  const dateSeance = (lastDateRow as { date_marche: string } | null)?.date_marche ?? null;

  const [quotesRes, sigRes, evtRes] = await Promise.all([
    dateSeance && posCodes.length > 0
      ? supabase
          .from('brvm_actions_daily')
          .select('code, cours_jour, cours_precedent, variation_pct')
          .eq('date_marche', dateSeance)
          .in('code', posCodes)
      : Promise.resolve({ data: [] }),
    supabase
      .from('signals_daily')
      .select('code, signal, score_total, date_marche')
      .in('code', allCodes)
      .order('date_marche', { ascending: false })
      .limit(100),
    supabase
      .from('market_events')
      .select('instrument_code, title, event_date')
      .in('instrument_code', allCodes)
      .order('event_date', { ascending: false })
      .limit(5),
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

  const positions: DigestPositionRow[] = eqPositions.map((p) => {
    const q = quoteByCode.get(p.code);
    return {
      code: p.code,
      quantite: p.quantite,
      coursJour: q?.cours_jour ?? null,
      coursPrecedent: q?.cours_precedent ?? null,
      variationPct: q?.variation_pct ?? null,
    };
  });

  const seenSig = new Set<string>();
  const signaux: DigestSignalRow[] = [];
  for (const s of (sigRes.data ?? []) as Array<{ code: string; signal: 'BUY' | 'HOLD' | 'SELL'; score_total: number }>) {
    if (seenSig.has(s.code)) continue;
    seenSig.add(s.code);
    if (s.signal === 'BUY' || s.signal === 'SELL' || s.score_total >= 65) {
      signaux.push({ code: s.code, signal: s.signal, scoreTotal: s.score_total });
    }
  }

  const evenements: DigestEventRow[] = ((evtRes.data ?? []) as Array<{
    instrument_code: string | null;
    title: string;
    event_date: string;
  }>)
    .filter((e) => e.instrument_code)
    .map((e) => ({
      code: e.instrument_code!,
      title: e.title,
      date: e.event_date,
    }));

  return NextResponse.json(
    buildPortfolioDailyDigest({ dateSeance, positions, signaux, evenements }),
  );
}
