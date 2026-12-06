import { NextResponse } from 'next/server';
import { can, getAdminContext } from '@/lib/server/rbac';
import { getMfaStatus } from '@/lib/server/mfa';
import { getServiceClient } from '@/lib/billing/serviceClient';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const ctx = await getAdminContext();
  if (!ctx) {
    return NextResponse.json({ error: 'Accès réservé à l’administration' }, { status: 403 });
  }
  const mfa = await getMfaStatus();
  if (!mfa.isElevated) {
    return NextResponse.json(
      {
        error: mfa.hasFactor
          ? 'Double authentification requise : reconnectez-vous avec votre code.'
          : 'Double authentification obligatoire. Activez-la sur /account/security.',
      },
      { status: 403 },
    );
  }

  const { searchParams } = new URL(req.url);
  const raw = (searchParams.get('q') ?? '').trim();
  const clean = raw.replace(/[,%*()]/g, ' ').replace(/\s+/g, ' ').trim();
  if (clean.length < 2) {
    return NextResponse.json({ users: [], instruments: [], workflows: [] });
  }

  const pattern = `%${clean}%`;
  const db = getServiceClient();

  const peutUsers = can(ctx, 'users.read');
  const peutOps = can(ctx, 'scraping.read');

  const [usersRes, instRes, wfRes] = await Promise.all([
    peutUsers
      ? db
          .from('profiles')
          .select('id, email, display_name, is_premium')
          .or(`email.ilike.${pattern},display_name.ilike.${pattern}`)
          .limit(5)
      : Promise.resolve({ data: [] }),
    db
      .from('brvm_instruments')
      .select('code, designation, secteur')
      .eq('actif', true)
      .or(`code.ilike.${pattern},designation.ilike.${pattern}`)
      .limit(5),
    peutOps
      ? db
          .from('ops_workflows')
          .select('fichier, nom, echecs_consecutifs, derniere_conclusion')
          .eq('etat', 'active')
          .or(`fichier.ilike.${pattern},nom.ilike.${pattern}`)
          .limit(5)
      : Promise.resolve({ data: [] }),
  ]);

  return NextResponse.json({
    users: (usersRes.data ?? []) as { id: string; email: string | null; display_name: string | null; is_premium: boolean | null }[],
    instruments: (instRes.data ?? []) as { code: string; designation: string | null; secteur: string | null }[],
    workflows: (wfRes.data ?? []) as { fichier: string; nom: string | null; echecs_consecutifs: number | null; derniere_conclusion: string | null }[],
  });
}
