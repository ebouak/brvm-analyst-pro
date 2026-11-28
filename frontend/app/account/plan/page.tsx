import { fromSur, urlConnexion, urlFormules } from '@/lib/auth/urlsAcces';
import OffresNiveaux from '@/components/billing/OffresNiveaux';
import { fmtDateCourte } from '@/lib/format';
import { accesAcademy } from '@/lib/server/academyAccess';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getServiceClient } from '@/lib/billing/serviceClient';
import { SectionHeader, StatPill } from '@/components/ui/premium';
import { PlanClient, type PlanOption } from './PlanClient';
import { produitsActifs } from '@/lib/billing/chariow/catalogue';
import AchatChariow from '@/components/billing/AchatChariow';
import SignalOffre from '@/components/crm/SignalOffre';
import { RenouvellementCarte } from './RenouvellementCarte';
import { etatRenouvellement } from '@/lib/billing/renouvellement';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Mon abonnement' };

const DASH = '—';

const fmtDate = (d: string | null | undefined) => fmtDateCourte(d);

export default async function Page(props: { searchParams: Promise<{ from?: string }> }) {
  // Page d'où l'on vient (porte Premium, verrou) : assainie, chemin interne seulement.
  const from = fromSur((await props.searchParams).from);
  const retourPlan = urlFormules(from);
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(urlConnexion('/account/plan', from ? `?from=${encodeURIComponent(from)}` : ''));

  const db = getServiceClient();
  const [{ data: profile }, { data: plansRaw }, { data: sub }, pass, { data: passActifs }] = await Promise.all([
    db.from('profiles').select('is_premium, premium_since').eq('id', user.id).maybeSingle(),
    db
      .from('subscription_plans')
      .select('code, name, price_monthly, price_quarterly, price_yearly, currency')
      .eq('is_active', true)
      .neq('code', 'free')
      .order('sort_order', { ascending: true }),
    db
      // Exclut l'abonnement « free » (trace du choix gratuit) : seul un
      // abonnement payant pending/active bloque une nouvelle souscription.
      .from('subscriptions')
      .select('id, status, billing_cycle, renews_at, subscription_plans!inner(code)')
      .eq('user_id', user.id)
      .in('status', ['pending', 'active'])
      .neq('subscription_plans.code', 'free')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
    // Pass premium Chariow (achat unique, renouvelé à la main). Vide tant
    // qu'aucun produit n'est activé au catalogue : la section disparaît.
    produitsActifs('pass'),
    db
      .from('subscriptions')
      .select('renews_at, subscription_plans!inner(code)')
      .eq('user_id', user.id)
      .eq('status', 'active')
      .eq('source', 'chariow'),
  ]);

  const echeancePass = new Map<string, string | null>();
  for (const s of (passActifs ?? []) as { renews_at: string | null; subscription_plans: { code: string } | { code: string }[] }[]) {
    const plan = Array.isArray(s.subscription_plans) ? s.subscription_plans[0] : s.subscription_plans;
    if (plan?.code) echeancePass.set(plan.code, s.renews_at);
  }

  const isPremium = Boolean(profile?.is_premium);
  const plans: PlanOption[] = (plansRaw ?? []).map((p) => ({
    code: p.code as string,
    name: p.name as string,
    price_monthly: Number(p.price_monthly ?? 0),
    price_quarterly: p.price_quarterly == null ? null : Number(p.price_quarterly),
    price_yearly: p.price_yearly == null ? null : Number(p.price_yearly),
    currency: (p.currency as string) ?? 'XOF',
  }));

  const subStatus = sub?.status as string | undefined;
  const canSubscribe = !sub;

  // Renouvellement assisté : proposé seulement à un abonnement payant actif (spec 2026-11-28).
  const { data: renouv } =
    subStatus === 'active'
      ? await db.from('renouvellements').select('actif, pause_jusqu_au').eq('user_id', user.id).maybeSingle()
      : { data: null };
  const etatRenouv = etatRenouvellement(
    renouv as { actif: boolean; pause_jusqu_au: string | null } | null,
    new Date().toISOString().slice(0, 10),
  );

  return (
    <div className="max-w-4xl mx-auto px-6 py-8 space-y-6">
      <SectionHeader title="Mon abonnement" subtitle="Votre formule et vos options Premium." />
      <div className="gold-rule" />

      <div className="rounded-panel border border-border bg-surface p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs text-muted">Statut actuel</p>
            <p className="mt-1 font-display text-lg text-ivory">{isPremium ? 'Premium' : 'Gratuit'}</p>
          </div>
          {isPremium ? (
            <StatPill tone="gold">Actif</StatPill>
          ) : subStatus === 'pending' ? (
            <StatPill tone="sapphire">En attente</StatPill>
          ) : (
            <StatPill tone="neutral">Gratuit</StatPill>
          )}
        </div>
        {isPremium && (
          <p className="mt-3 text-sm text-muted">
            Premium depuis le {fmtDate(profile?.premium_since)}
            {sub?.renews_at ? ` · prochaine échéance le ${fmtDate(sub.renews_at)}` : ''}.
          </p>
        )}
        {subStatus === 'pending' && !isPremium && (
          <p className="mt-3 text-sm text-muted">
            Votre demande Premium est enregistrée et en attente de confirmation du paiement.
          </p>
        )}
      </div>

      {subStatus === 'active' && (
        <RenouvellementCarte
          etat={etatRenouv}
          echeance={(sub?.renews_at as string | null) ?? null}
          pauseJusquAu={(renouv as { pause_jusqu_au: string | null } | null)?.pause_jusqu_au ?? null}
        />
      )}

      <SignalOffre page="/account/plan" />
      <p className="max-w-[65ch] text-sm text-muted">
        L’abonnement prend effet à la confirmation du paiement et reste actif jusqu’à la fin de la période payée. Aucun
        prélèvement automatique : pour le prolonger, vous effectuez un nouveau paiement.
      </p>
      {from && (
        <p className="text-sm text-muted">
          Vous avez demandé une page réservée aux abonnés Premium. Une fois l’accès ouvert, vous pourrez y revenir :{' '}
          <Link href={from} className="text-accent underline">revenir à la page demandée</Link>.
        </p>
      )}
      <PlanClient plans={plans} canSubscribe={canSubscribe} />

      {/* Alternative sans abonnement : la formation complète, avec un mois Premium (Chariow). */}
      <OffresNiveaux userId={user.id} possedes={(await accesAcademy()).niveaux} retour={retourPlan} />

      {pass.length > 0 && (
        <section aria-labelledby="h-pass" className="space-y-3 rounded-panel border border-border bg-surface p-5">
          <div>
            <h2 id="h-pass" className="font-display text-lg text-white">Pass sans engagement</h2>
            <p className="mt-1 max-w-[65ch] text-sm text-muted">
              Payez une période, en Mobile Money ou par carte, via Chariow. Aucun prélèvement automatique : un email
              vous prévient 7 jours avant l’échéance. Racheter avant l’échéance prolonge votre pass sans perdre de jours.
            </p>
          </div>
          <ul className="grid gap-3 sm:grid-cols-2">
            {pass.map((p) => {
              const echeance = p.planCode ? echeancePass.get(p.planCode) : undefined;
              return (
                <li key={p.productCode} className="flex flex-col gap-3 rounded-lg border border-border/70 bg-bg/40 p-4">
                  <div>
                    <p className="text-sm text-ivory">{p.libelle}</p>
                    {echeance !== undefined && (
                      <p className="mt-1 text-xs text-muted">Pass en cours jusqu’au {fmtDate(echeance)}</p>
                    )}
                  </div>
                  <AchatChariow
                    productCode={p.productCode}
                    libelle={p.libelle}
                    montant={p.montant}
                    devise={p.devise}
                    connecte
                    retour={retourPlan}
                    cta={echeance !== undefined ? 'Prolonger' : 'Acheter'}
                  />
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <Link href="/account/achats" className="inline-block text-sm text-muted transition-colors hover:text-accent">
        Mes achats et reçus →
      </Link>

      <div className="pt-2 border-t border-border">
        <Link
          href="/account/newsletters"
          className="text-sm text-muted hover:text-accent-ink transition-colors duration-150"
        >
          Gérer mes préférences newsletter →
        </Link>
      </div>
    </div>
  );
}
