import { NextResponse } from 'next/server';
import { createPublicClient } from '@/lib/supabase/public';
import { construireLlmsTxt } from '@/lib/geo/llmsTxt';

// Rendu au plus une fois par heure (quota CPU Vercel) ; client sans cookies.
export const revalidate = 3600;

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.westbourse.com';

/**
 * /llms.txt — voir lib/geo/llmsTxt.ts. Une table illisible n'empêche pas le
 * fichier : sa section disparaît, le reste (pages fixes) est servi.
 */
export async function GET() {
  const db = createPublicClient();
  const [inst, briefs, hebdos, articles, analyses] = await Promise.all([
    db.from('brvm_instruments').select('code, designation, secteur').eq('type', 'action').eq('actif', true).order('code'),
    db.from('brief_daily').select('date_marche').order('date_marche', { ascending: false }).limit(10),
    db.from('hebdo_editions').select('date_edition').order('date_edition', { ascending: false }).limit(8),
    db.from('articles').select('slug, titre').order('publie_le', { ascending: false }).limit(20),
    db.from('citable_pages').select('slug, title, question').eq('published', true),
  ]);

  const txt = construireLlmsTxt({
    site: SITE_URL,
    genereLe: new Date(),
    societes: (inst.data ?? []).map((r) => ({ code: r.code as string, nom: (r.designation as string | null) ?? null, secteur: (r.secteur as string | null) ?? null })),
    briefs: (briefs.data ?? []).map((r) => r.date_marche as string),
    hebdos: (hebdos.data ?? []).map((r) => r.date_edition as string),
    articles: (articles.data ?? []).map((r) => ({ slug: r.slug as string, titre: r.titre as string })),
    analyses: (analyses.data ?? []).map((r) => ({ slug: r.slug as string, titre: r.title as string, question: (r.question as string | null) ?? null })),
  });

  return new NextResponse(txt, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, s-maxage=3600',
    },
  });
}
