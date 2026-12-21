import { createPublicClient } from '@/lib/supabase/public';
import type { ArticleBanniere } from './banniere';

/**
 * Derniers articles publiés pour la bannière « À la une ». Clé publique : la RLS
 * ne laisse voir que les publiés. Une lecture en échec rend une liste vide : la
 * bannière s'affiche alors avec la seule analyse, jamais une page en erreur.
 */
export async function chargerArticlesBanniere(): Promise<ArticleBanniere[]> {
  try {
    const { data, error } = await createPublicClient()
      .from('articles')
      .select('slug, type, titre, chapo, publie_le')
      .not('publie_le', 'is', null)
      .order('publie_le', { ascending: false })
      .limit(8);
    if (error) return [];
    return (data ?? []) as ArticleBanniere[];
  } catch {
    return [];
  }
}
