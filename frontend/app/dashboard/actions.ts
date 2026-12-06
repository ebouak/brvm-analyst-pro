'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { limiteAlertesCourante } from '@/lib/server/alertesLimite';
import { refusCreation } from '@/lib/alertes/limite';

/**
 * Acquitte les alertes récemment déclenchées sur le dashboard : remet
 * `declenchee_le` à null sans désactiver les règles (`actif` reste true).
 */
export async function acquitterAlertes() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false as const };
  const { error } = await supabase
    .from('alerts')
    .update({ declenchee_le: null })
    .eq('user_id', user.id)
    .eq('actif', true)
    .not('declenchee_le', 'is', null);
  if (error) return { ok: false as const, message: error.message };
  revalidatePath('/dashboard');
  revalidatePath('/parametres/alertes');
  return { ok: true as const };
}

const TYPES_RAPIDES = new Set(['prix_au_dessus', 'prix_en_dessous', 'variation']);

/** Crée une alerte prix/variation rapide depuis une ligne du dashboard. */
export async function creerAlerteRapide(input: {
  code: string;
  type: string;
  seuil: number;
}) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false as const, message: 'Connectez-vous pour créer une alerte.' };

  const code = input.code.trim().toUpperCase();
  if (!code || !TYPES_RAPIDES.has(input.type)) {
    return { ok: false as const, message: 'Paramètres d’alerte invalides.' };
  }
  if (!Number.isFinite(input.seuil) || input.seuil <= 0) {
    return { ok: false as const, message: 'Le seuil doit être positif.' };
  }

  const { premium, limite } = await limiteAlertesCourante();
  if (!premium) {
    const { count } = await supabase
      .from('alerts')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id);
    const refus = refusCreation({ premium, limite, existantes: count ?? 0, type: input.type });
    if (refus) return { ok: false as const, message: refus };
  }

  const { error } = await supabase.from('alerts').insert({
    user_id: user.id,
    code,
    type: input.type,
    seuil: input.seuil,
    actif: true,
  });
  if (error) return { ok: false as const, message: error.message };
  revalidatePath('/dashboard');
  revalidatePath('/portefeuille');
  revalidatePath('/parametres/alertes');
  return { ok: true as const };
}

/** Ajoute ou retire une valeur de la watchlist par défaut depuis le scanner du dashboard. */
export async function basculerWatchlistRapide(codeRaw: string) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false as const, message: 'Connectez-vous pour suivre une valeur.' };

  const code = codeRaw.trim().toUpperCase();
  if (!code) return { ok: false as const, message: 'Code valeur invalide.' };

  const { data: lists, error: errLists } = await supabase
    .from('watchlists')
    .select('id, is_default')
    .eq('user_id', user.id)
    .order('is_default', { ascending: false });
  if (errLists) return { ok: false as const, message: errLists.message };

  let wls = (lists ?? []) as { id: string; is_default: boolean }[];
  if (wls.length === 0) {
    const { data: created, error: errCreate } = await supabase
      .from('watchlists')
      .insert({ user_id: user.id, nom: 'Ma watchlist', is_default: true })
      .select('id, is_default')
      .single();
    if (errCreate || !created) {
      return { ok: false as const, message: errCreate?.message ?? 'Impossible de créer la watchlist.' };
    }
    wls = [created as { id: string; is_default: boolean }];
  }

  const idsWl = wls.map((w) => w.id);
  const { data: existants, error: errExist } = await supabase
    .from('watchlist_items')
    .select('id')
    .in('watchlist_id', idsWl)
    .eq('code', code);
  if (errExist) return { ok: false as const, message: errExist.message };

  if (existants && existants.length > 0) {
    const { error: errDel } = await supabase
      .from('watchlist_items')
      .delete()
      .in('id', existants.map((e) => (e as { id: string }).id));
    if (errDel) return { ok: false as const, message: errDel.message };
    revalidatePath('/dashboard');
    revalidatePath('/portefeuille');
    return { ok: true as const, suivie: false };
  }

  const principale = wls.find((w) => w.is_default) ?? wls[0]!;
  const { error: errIns } = await supabase
    .from('watchlist_items')
    .insert({ watchlist_id: principale.id, code });
  if (errIns) return { ok: false as const, message: errIns.message };

  revalidatePath('/dashboard');
  revalidatePath('/portefeuille');
  return { ok: true as const, suivie: true };
}
