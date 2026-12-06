import 'server-only';
import { getServiceClient } from '@/lib/billing/serviceClient';

export interface DailyPoint {
  date: string; // YYYY-MM-DD
  revenus: number;
  inscriptions: number;
  premium: number;
}

export interface SliceItem {
  label: string;
  valeur: number;
}

export interface RecentPayment {
  id: string;
  email: string | null;
  montant: number;
  devise: string;
  statut: string;
  objet: string | null;
  date: string | null;
}

export interface HotProspect {
  userId: string;
  nom: string;
  email: string | null;
  signaux: number;
  dernierType: string | null;
}

export interface WorkflowItem {
  fichier: string;
  nom: string;
  conclusion: string | null;
  echecs: number;
  url: string | null;
  fin: string | null;
}

export interface CockpitData {
  derniereSeance: string | null;
  societesSuivies: number | null;
  totalUsers: number;
  premiumUsers: number;
  newsletter: number;
  coherenceOuvertes: number;
  agregatsARelire: number;
  workflowsActifs: number;
  workflowsSains: number;
  santePct: number;
  /** 180 derniers jours (chronologique) pour calculs 7j/30j/90j + deltas vs période précédente. */
  serie180j: DailyPoint[];
  revenusParOffre: SliceItem[];
  audienceParPays: SliceItem[];
  derniersPaiements: RecentPayment[];
  prospectsChauds: HotProspect[];
  pipelinesCles: WorkflowItem[];
}

const PAYS_LIBELLES: Record<string, string> = {
  CI: "Côte d'Ivoire",
  SN: 'Sénégal',
  BF: 'Burkina Faso',
  BJ: 'Bénin',
  ML: 'Mali',
  TG: 'Togo',
  NE: 'Niger',
  GW: 'Guinée-Bissau',
  FR: 'France',
  US: 'États-Unis',
  CA: 'Canada',
  MA: 'Maroc',
  CM: 'Cameroun',
};

const WORKFLOWS_PRIORITAIRES = [
  'daily-brvm.yml',
  'coherence.yml',
  'interim.yml',
  'dossier.yml',
  'bdfin.yml',
  'ops-controle.yml',
];

function libelleOffre(objet: string | null, productCode: string | null, provider: string | null): string {
  const raw = (objet || productCode || provider || 'Autre').trim();
  if (/academy/i.test(raw)) return 'BRVM Academy';
  if (/annuel|annual|year/i.test(raw)) return 'Premium Annuel';
  if (/mensuel|month/i.test(raw)) return 'Premium Mensuel';
  if (/dossier/i.test(raw)) return 'Dossiers PDF';
  if (/formation|session|module/i.test(raw)) return 'Formations';
  if (/api/i.test(raw)) return 'API';
  return raw.length > 22 ? `${raw.slice(0, 21)}…` : raw;
}

function isoJour(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export async function loadAdminCockpit(): Promise<CockpitData> {
  const db = getServiceClient();
  const maintenant = new Date();
  const debut180 = new Date(maintenant.getTime() - 179 * 86_400_000);
  const debut180Iso = isoJour(debut180);
  const debut14Iso = isoJour(new Date(maintenant.getTime() - 14 * 86_400_000));

  const safe = async <T,>(fn: () => Promise<T>, fallback: T): Promise<T> => {
    try {
      return await fn();
    } catch {
      return fallback;
    }
  };

  const [
    profilesRows,
    txRows,
    newsletterCount,
    workflowsRows,
    coherenceCount,
    agregatsCount,
    crmRows,
    lastSeance,
  ] = await Promise.all([
    safe(async () => {
      const { data, error } = await db
        .from('profiles')
        .select('id, email, display_name, is_premium, premium_since, created_at, pays_code')
        .limit(5000);
      if (error) throw error;
      return (data ?? []) as {
        id: string;
        email: string | null;
        display_name: string | null;
        is_premium: boolean | null;
        premium_since: string | null;
        created_at: string | null;
        pays_code: string | null;
      }[];
    }, []),
    safe(async () => {
      const { data, error } = await db
        .from('billing_transactions')
        .select('id, user_id, amount, currency, status, provider, objet, product_code, paid_at, created_at')
        .order('created_at', { ascending: false })
        .limit(1000);
      if (error) throw error;
      return (data ?? []) as {
        id: string;
        user_id: string | null;
        amount: number | string | null;
        currency: string | null;
        status: string | null;
        provider: string | null;
        objet: string | null;
        product_code: string | null;
        paid_at: string | null;
        created_at: string | null;
      }[];
    }, []),
    safe(async () => {
      const { count, error } = await db.from('newsletter_subscribers').select('*', { count: 'exact', head: true });
      if (error) throw error;
      return count ?? 0;
    }, 0),
    safe(async () => {
      const { data, error } = await db
        .from('ops_workflows')
        .select('fichier, nom, etat, derniere_conclusion, echecs_consecutifs, dernier_url, derniere_fin')
        .eq('etat', 'active');
      if (error) throw error;
      return (data ?? []) as {
        fichier: string;
        nom: string;
        etat: string;
        derniere_conclusion: string | null;
        echecs_consecutifs: number | null;
        dernier_url: string | null;
        derniere_fin: string | null;
      }[];
    }, []),
    safe(async () => {
      const { count, error } = await db
        .from('coherence_anomalies')
        .select('*', { count: 'exact', head: true })
        .is('resolue_le', null);
      if (error) throw error;
      return count ?? 0;
    }, 0),
    safe(async () => {
      const { count, error } = await db
        .from('indicateur_relecture')
        .select('*', { count: 'exact', head: true })
        .eq('statut', 'a_relire');
      if (error) throw error;
      return count ?? 0;
    }, 0),
    safe(async () => {
      const { data, error } = await db
        .from('crm_signaux')
        .select('user_id, type, created_at')
        .gte('created_at', `${debut14Iso}T00:00:00Z`)
        .order('created_at', { ascending: false })
        .limit(1000);
      if (error) throw error;
      return (data ?? []) as { user_id: string; type: string | null; created_at: string | null }[];
    }, []),
    safe(async () => {
      const { data, error } = await db
        .from('brvm_actions_daily')
        .select('date_marche')
        .order('date_marche', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return (data?.date_marche as string | undefined) ?? null;
    }, null),
  ]);

  const societesSuivies = lastSeance
    ? await safe(async () => {
        const { count, error } = await db
          .from('brvm_actions_daily')
          .select('*', { count: 'exact', head: true })
          .eq('date_marche', lastSeance);
        if (error) throw error;
        return count ?? 0;
      }, null)
    : null;

  const profilParId = new Map(profilesRows.map((p) => [p.id, p]));

  const parJour = new Map<string, DailyPoint>();
  for (let i = 0; i < 180; i++) {
    const d = isoJour(new Date(debut180.getTime() + i * 86_400_000));
    parJour.set(d, { date: d, revenus: 0, inscriptions: 0, premium: 0 });
  }

  let premiumUsers = 0;
  const paysMap = new Map<string, number>();
  for (const p of profilesRows) {
    if (p.is_premium) premiumUsers++;
    const jour = p.created_at?.slice(0, 10);
    if (jour && jour >= debut180Iso) {
      const pt = parJour.get(jour);
      if (pt) pt.inscriptions += 1;
    }
    const jourPrem = p.premium_since?.slice(0, 10);
    if (p.is_premium && jourPrem && jourPrem >= debut180Iso) {
      const pt = parJour.get(jourPrem);
      if (pt) pt.premium += 1;
    }
    const code = (p.pays_code ?? '').trim().toUpperCase();
    const labelPays = code ? (PAYS_LIBELLES[code] ?? code) : 'Non renseigné';
    paysMap.set(labelPays, (paysMap.get(labelPays) ?? 0) + 1);
  }

  const offreMap = new Map<string, number>();
  for (const t of txRows) {
    const montant = Number(t.amount ?? 0);
    if (t.status === 'paid' && Number.isFinite(montant) && montant > 0) {
      const jour = (t.paid_at ?? t.created_at)?.slice(0, 10);
      if (jour && jour >= debut180Iso) {
        const pt = parJour.get(jour);
        if (pt) pt.revenus += montant;
      }
      const label = libelleOffre(t.objet, t.product_code, t.provider);
      offreMap.set(label, (offreMap.get(label) ?? 0) + montant);
    }
  }

  const topSlices = (m: Map<string, number>, max = 5): SliceItem[] => {
    const tries = [...m.entries()].sort((a, b) => b[1] - a[1]);
    if (tries.length <= max) return tries.map(([label, valeur]) => ({ label, valeur }));
    const head = tries.slice(0, max - 1).map(([label, valeur]) => ({ label, valeur }));
    const reste = tries.slice(max - 1).reduce((s, [, v]) => s + v, 0);
    return [...head, { label: 'Autres', valeur: reste }];
  };

  const derniersPaiements: RecentPayment[] = txRows.slice(0, 5).map((t) => {
    const u = t.user_id ? profilParId.get(t.user_id) : undefined;
    return {
      id: t.id,
      email: u?.email ?? null,
      montant: Number(t.amount ?? 0),
      devise: t.currency ?? 'XOF',
      statut: t.status ?? 'pending',
      objet: libelleOffre(t.objet, t.product_code, t.provider),
      date: t.paid_at ?? t.created_at,
    };
  });

  const signauxParUser = new Map<string, { n: number; dernierType: string | null }>();
  for (const s of crmRows) {
    const p = profilParId.get(s.user_id);
    if (p?.is_premium) continue;
    const cur = signauxParUser.get(s.user_id);
    if (!cur) signauxParUser.set(s.user_id, { n: 1, dernierType: s.type });
    else cur.n += 1;
  }
  const prospectsChauds: HotProspect[] = [...signauxParUser.entries()]
    .sort((a, b) => b[1].n - a[1].n)
    .slice(0, 5)
    .map(([userId, info]) => {
      const p = profilParId.get(userId);
      const nom = p?.display_name?.trim() || p?.email?.split('@')[0] || userId.slice(0, 8);
      return {
        userId,
        nom,
        email: p?.email ?? null,
        signaux: info.n,
        dernierType: info.dernierType,
      };
    });

  const workflowsActifs = workflowsRows.length;
  const workflowsSains = workflowsRows.filter((w) => (w.echecs_consecutifs ?? 0) === 0 && w.derniere_conclusion === 'success').length;
  const ratioWf = workflowsActifs > 0 ? workflowsSains / workflowsActifs : 1;
  const penaliteCoh = Math.min(0.15, coherenceCount * 0.01);
  const penaliteAgr = Math.min(0.15, agregatsCount * 0.01);
  const santePct = Math.max(0, Math.min(100, Math.round((ratioWf - penaliteCoh - penaliteAgr) * 100)));

  const priorite = (f: string) => {
    const idx = WORKFLOWS_PRIORITAIRES.indexOf(f);
    return idx === -1 ? 99 : idx;
  };
  const pipelinesCles: WorkflowItem[] = [...workflowsRows]
    .sort((a, b) => {
      const failDiff = (b.echecs_consecutifs ?? 0) - (a.echecs_consecutifs ?? 0);
      if (failDiff !== 0) return failDiff;
      return priorite(a.fichier) - priorite(b.fichier);
    })
    .slice(0, 6)
    .map((w) => ({
      fichier: w.fichier,
      nom: w.nom || w.fichier,
      conclusion: w.derniere_conclusion,
      echecs: w.echecs_consecutifs ?? 0,
      url: w.dernier_url,
      fin: w.derniere_fin,
    }));

  return {
    derniereSeance: lastSeance,
    societesSuivies,
    totalUsers: profilesRows.length,
    premiumUsers,
    newsletter: newsletterCount,
    coherenceOuvertes: coherenceCount,
    agregatsARelire: agregatsCount,
    workflowsActifs,
    workflowsSains,
    santePct,
    serie180j: [...parJour.values()],
    revenusParOffre: topSlices(offreMap, 5),
    audienceParPays: topSlices(paysMap, 5),
    derniersPaiements,
    prospectsChauds,
    pipelinesCles,
  };
}
