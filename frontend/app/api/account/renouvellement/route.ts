// POST /api/account/renouvellement — active, met en pause, réoriente ou arrête le
// renouvellement assisté (spec 2026-11-28). Session obligatoire ; écriture serveur
// (service_role) ; aucune donnée de paiement ici : rien n'est jamais prélevé.
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getServiceClient } from '@/lib/billing/serviceClient';
import { finDePause, validerDemande } from '@/lib/billing/renouvellement';

export const dynamic = 'force-dynamic';

const NO_STORE = { 'Cache-Control': 'no-store' } as const;

export async function POST(req: Request) {
  const {
    data: { user },
  } = await createClient().auth.getUser();
  if (!user) return NextResponse.json({ ok: false, erreur: 'Connexion requise.' }, { status: 401, headers: NO_STORE });

  const v = validerDemande(await req.json().catch(() => null));
  if (!v.ok) return NextResponse.json({ ok: false, erreur: v.erreur }, { status: 400, headers: NO_STORE });
  const d = v.demande;

  const db = getServiceClient();
  const { data: sub } = await db
    .from('subscriptions')
    .select('id, subscription_plans!inner(code)')
    .eq('user_id', user.id)
    .eq('status', 'active')
    .neq('subscription_plans.code', 'free')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  const plan = sub ? (sub as { subscription_plans: { code: string } | { code: string }[] }).subscription_plans : null;
  const formuleActuelle = Array.isArray(plan) ? plan[0]?.code ?? null : plan?.code ?? null;

  // Arrêter reste TOUJOURS possible, même sans abonnement actif ; le reste en exige un.
  if (d.action !== 'desactiver' && !formuleActuelle) {
    return NextResponse.json({ ok: false, erreur: 'Aucun abonnement payant actif.' }, { status: 409, headers: NO_STORE });
  }
  if (d.action === 'formule_inferieure' && formuleActuelle !== 'platinium') {
    return NextResponse.json({ ok: false, erreur: 'Aucune formule inférieure à proposer.' }, { status: 409, headers: NO_STORE });
  }

  const maintenant = new Date();
  const iso = maintenant.toISOString();
  const etat =
    d.action === 'activer'
      ? { actif: true, formule: formuleActuelle, pause_jusqu_au: null, reprise_envoyee_le: null, active_le: iso }
      : d.action === 'pause'
        ? { actif: true, formule: formuleActuelle, pause_jusqu_au: finDePause(maintenant, d.mois), reprise_envoyee_le: null }
        : d.action === 'formule_inferieure'
          ? { actif: true, formule: 'premium', pause_jusqu_au: null }
          : { actif: false, pause_jusqu_au: null };

  const { error: e1 } = await db
    .from('renouvellements')
    .upsert({ user_id: user.id, ...etat, modifie_le: iso }, { onConflict: 'user_id' });
  if (e1) return NextResponse.json({ ok: false, erreur: 'Enregistrement impossible.' }, { status: 500, headers: NO_STORE });

  const type = d.action === 'activer' ? 'active' : d.action === 'desactiver' ? 'desactive' : d.action;
  const { error: e2 } = await db.from('renouvellement_evenements').insert({
    user_id: user.id,
    type,
    raison: 'raison' in d ? d.raison : null,
    commentaire: 'commentaire' in d ? d.commentaire : null,
    formule: 'formule' in etat ? etat.formule : null,
  });
  // L'état est enregistré ; un journal manquant ne doit pas faire croire à l'échec du choix.
  if (e2) console.error('[renouvellement] journal non écrit', e2.message);

  return NextResponse.json(
    { ok: true, pauseJusquAu: 'pause_jusqu_au' in etat ? etat.pause_jusqu_au : null },
    { headers: NO_STORE },
  );
}
