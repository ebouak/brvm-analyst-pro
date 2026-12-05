'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';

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
