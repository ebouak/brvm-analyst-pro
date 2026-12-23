import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { CODE_VALEUR } from '@/lib/academy/carnetReel';

/**
 * Lecture seule (RLS owner) : renvoie les codes BRVM présents dans le
 * portefeuille et la watchlist de l'utilisateur connecté, pour le sélecteur
 * « Tester sur une de mes valeurs » des leçons Academy.
 * Visiteur non connecté → listes vides (200), jamais de cache partagé.
 */
export const dynamic = 'force-dynamic';

const MAX_CODES = 20;
const NO_STORE = { 'Cache-Control': 'private, no-store' };

function nettoyerCodes(rows: readonly { code?: string | null }[] | null | undefined): string[] {
  const out: string[] = [];
  const vus = new Set<string>();
  for (const r of rows ?? []) {
    const c = (r.code ?? '').trim().toUpperCase();
    if (!CODE_VALEUR.test(c) || vus.has(c)) continue;
    vus.add(c);
    out.push(c);
    if (out.length >= MAX_CODES) break;
  }
  return out;
}

export async function GET() {
  try {
    const db = createClient();
    const {
      data: { user },
    } = await db.auth.getUser();
    if (!user) {
      return NextResponse.json({ connecte: false, portefeuille: [], watchlist: [] }, { headers: NO_STORE });
    }

    const [posRes, wlRes] = await Promise.all([
      db.from('portfolios_positions').select('code').eq('user_id', user.id).gt('quantite', 0).limit(50),
      db.from('watchlist_items').select('code, watchlists!inner(user_id)').eq('watchlists.user_id', user.id).limit(50),
    ]);

    const portefeuille = posRes.error ? [] : nettoyerCodes(posRes.data as { code: string }[] | null);
    const portefeuilleSet = new Set(portefeuille);
    const watchlist = wlRes.error
      ? []
      : nettoyerCodes(wlRes.data as { code: string }[] | null).filter((c) => !portefeuilleSet.has(c));

    return NextResponse.json({ connecte: true, portefeuille, watchlist }, { headers: NO_STORE });
  } catch {
    return NextResponse.json({ connecte: false, portefeuille: [], watchlist: [] }, { headers: NO_STORE });
  }
}
