import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getServiceClient } from '@/lib/billing/serviceClient';
import { urlConnexion } from '@/lib/auth/urlsAcces';
import { etatRenouvellement } from '@/lib/billing/renouvellement';
import { ArretClient } from './ArretClient';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Arrêter le renouvellement' };

/** Parcours d'arrêt du renouvellement assisté (spec 2026-11-28) : court, jamais entravé. */
export default async function Page() {
  const {
    data: { user },
  } = await createClient().auth.getUser();
  if (!user) redirect(urlConnexion('/account/renouvellement/arreter', ''));

  const db = getServiceClient();
  const [{ data: sub }, { data: renouv }, { count: alertes }] = await Promise.all([
    db
      .from('subscriptions')
      .select('renews_at, subscription_plans!inner(code, name)')
      .eq('user_id', user.id)
      .eq('status', 'active')
      .neq('subscription_plans.code', 'free')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
    db.from('renouvellements').select('actif, pause_jusqu_au').eq('user_id', user.id).maybeSingle(),
    db.from('alerts').select('id', { count: 'exact', head: true }).eq('user_id', user.id).eq('actif', true),
  ]);

  const planBrut = sub ? (sub as { subscription_plans: { code: string; name: string } | { code: string; name: string }[] }).subscription_plans : null;
  const plan = Array.isArray(planBrut) ? planBrut[0] : planBrut;
  const etat = etatRenouvellement(
    renouv as { actif: boolean; pause_jusqu_au: string | null } | null,
    new Date().toISOString().slice(0, 10),
  );

  if (etat === 'inactif') {
    return (
      <div className="mx-auto max-w-2xl space-y-4 px-6 py-10">
        <h1 className="font-display text-2xl text-ivory">Le renouvellement assisté n’est pas activé</h1>
        <p className="text-sm text-muted">
          Rien n’est à arrêter : votre abonnement s’arrêtera de lui-même à la fin de la période payée, sans prélèvement.
        </p>
        <Link href="/account/plan" className="text-sm text-accent-ink underline">
          Revenir à mon abonnement
        </Link>
      </div>
    );
  }

  return (
    <ArretClient
      formuleCode={plan?.code ?? null}
      formuleNom={plan?.name ?? 'Premium'}
      echeance={(sub?.renews_at as string | null) ?? null}
      alertesActives={alertes ?? 0}
    />
  );
}
