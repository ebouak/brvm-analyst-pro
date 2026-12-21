import { createPublicClient } from '@/lib/supabase/public';
import { buildSearchItems } from '@/lib/search-index';
import CommandPalette, { type QuoteCalc } from '@/components/CommandPalette';

/**
 * Rendu dans le layout RACINE : client SANS cookies obligatoire. Le client lié à
 * la session (`@/lib/supabase/server`) lit `cookies()` et rendait ainsi toutes
 * les routes dynamiques. `brvm_instruments` est en lecture publique.
 */
export default async function CommandPaletteProvider() {
  const supabase = createPublicClient();

  const [{ data: instruments }, { data: lastRow }, { data: divs }] = await Promise.all([
    supabase
      .from('brvm_instruments')
      .select('code, designation, secteur')
      .eq('type', 'action')
      .eq('actif', true)
      .order('code', { ascending: true }),
    supabase
      .from('brvm_actions_daily')
      .select('date_marche')
      .order('date_marche', { ascending: false })
      .limit(1),
    supabase
      .from('dividends')
      .select('code, montant')
      .gt('montant', 0)
      .order('ex_date', { ascending: false, nullsFirst: false })
      .limit(300),
  ]);

  const lastDate = (lastRow?.[0] as { date_marche?: string } | undefined)?.date_marche ?? null;
  const { data: quotes } = lastDate
    ? await supabase
        .from('brvm_actions_daily')
        .select('code, cours_jour')
        .eq('date_marche', lastDate)
        .not('cours_jour', 'is', null)
    : { data: [] as { code: string; cours_jour: number }[] };

  const divParCode: Record<string, number> = {};
  for (const d of (divs ?? []) as { code: string; montant: number }[]) {
    const code = d.code.trim().toUpperCase();
    if (code && divParCode[code] == null) divParCode[code] = Number(d.montant);
  }

  const quotesByCode: Record<string, QuoteCalc> = {};
  for (const q of (quotes ?? []) as { code: string; cours_jour: number | null }[]) {
    if (q.cours_jour != null && Number(q.cours_jour) > 0) {
      const code = q.code.trim().toUpperCase();
      quotesByCode[code] = {
        cours: Number(q.cours_jour),
        dividende: divParCode[code],
      };
    }
  }

  const items = buildSearchItems({ instruments: instruments ?? [] });

  return <CommandPalette items={items} quotesByCode={quotesByCode} />;
}
