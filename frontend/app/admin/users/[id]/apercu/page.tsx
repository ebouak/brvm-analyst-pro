import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requirePermission } from '@/lib/server/rbac';
import { recordAudit } from '@/lib/server/audit';
import { getServiceClient } from '@/lib/billing/serviceClient';
import { MetricCard, PremiumPanel, StatPill } from '@/components/ui/premium';
import { LIQUIDITES_CODE } from '@/lib/portfolio/constantes';
import { deduireProfil, resolveLayout, WIDGETS, type DashboardLayout } from '@/lib/dashboard/widgets';
import { secteursCourants } from '@/lib/secteurs/nomenclature';
import { fmtDateCourte, fmtFcfa, fmtNumber, fmtPctSigne } from '@/lib/format';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Aperçu utilisateur — Administration' };

const WIDGET_LABEL = new Map(WIDGETS.map((w) => [w.key, w.label]));

export default async function AdminUserPreviewPage(
  props: { params: Promise<{ id: string }> },
) {
  const ctx = await requirePermission('users.read');
  const { id } = await props.params;

  const db = getServiceClient();
  const { data: profilRow, error: profErr } = await db
    .from('profiles')
    .select('id, email, display_name, is_premium, premium_since, pays_code, onboarding_done, favorite_sectors, preferences, created_at')
    .eq('id', id)
    .maybeSingle();

  if (profErr || !profilRow) notFound();

  await recordAudit(ctx, {
    action: 'user.preview',
    resourceType: 'user',
    resourceId: id,
    targetUserId: id,
    severity: 'info',
  });

  const [posRes, wlRes, alertsRes, acadRes, lastDateRes] = await Promise.all([
    db.from('portfolios_positions').select('code, quantite, prix_entree, date_entree').eq('user_id', id).gt('quantite', 0),
    db.from('watchlists').select('id, nom, is_default').eq('user_id', id),
    db.from('alerts').select('id, code, type, seuil, actif, declenchee_le').eq('user_id', id).order('created_at', { ascending: false }).limit(30),
    db.from('academy_progress').select('course_id, lesson_idx, completed, updated_at').eq('user_id', id),
    db.from('brvm_actions_daily').select('date_marche').order('date_marche', { ascending: false }).limit(1).maybeSingle(),
  ]);

  const wlIds = ((wlRes.data ?? []) as { id: string }[]).map((w) => w.id);
  const lastDate = (lastDateRes.data?.date_marche as string | undefined) ?? null;

  const [wlItemsRes, quotesRes] = await Promise.all([
    wlIds.length > 0
      ? db.from('watchlist_items').select('code').in('watchlist_id', wlIds)
      : Promise.resolve({ data: [] as { code: string }[] }),
    lastDate
      ? db.from('brvm_actions_daily').select('code, cours_jour, variation_pct').eq('date_marche', lastDate)
      : Promise.resolve({ data: [] as { code: string; cours_jour: number | null; variation_pct: number | null }[] }),
  ]);

  const positions = (posRes.data ?? []) as { code: string; quantite: number; prix_entree: number; date_entree: string | null }[];
  const watchCodes = [...new Set(((wlItemsRes.data ?? []) as { code: string }[]).map((r) => r.code.trim().toUpperCase()).filter(Boolean))];
  const alerts = (alertsRes.data ?? []) as { id: string; code: string; type: string; seuil: number | null; actif: boolean; declenchee_le: string | null }[];
  const academyRows = (acadRes.data ?? []) as { course_id: string; lesson_idx: number; completed: boolean; updated_at: string }[];
  const quotes = new Map(
    ((quotesRes.data ?? []) as { code: string; cours_jour: number | null; variation_pct: number | null }[]).map((q) => [q.code, q]),
  );

  const titresHorsLiq = positions.filter((p) => p.code !== LIQUIDITES_CODE);
  const profilDash = deduireProfil(titresHorsLiq.length);
  const savedLayout = ((profilRow.preferences as Record<string, unknown> | null)?.dashboard as DashboardLayout | undefined) ?? null;
  const visibleWidgets = resolveLayout(savedLayout, profilDash);
  const favSectors = secteursCourants((profilRow.favorite_sectors as string[] | null) ?? null);

  let valeurTotale = 0;
  for (const p of positions) {
    if (p.code === LIQUIDITES_CODE) {
      valeurTotale += p.quantite;
    } else {
      const cours = quotes.get(p.code)?.cours_jour ?? p.prix_entree;
      valeurTotale += p.quantite * cours;
    }
  }

  const leconsDone = academyRows.filter((r) => r.completed).length;
  const alertesActives = alerts.filter((a) => a.actif).length;

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-6 py-8">
      {/* Bandeau Mode Aperçu tracé */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-warn/40 bg-warn/10 px-4 py-3 text-xs text-warn">
        <div>
          <span className="font-semibold">Mode aperçu lecture seule</span>
          {' · '}
          Vue de <span className="font-semibold text-ivory">{profilRow.email ?? id}</span>
          {' · '}
          Accès journalisé dans <span className="font-mono">admin_audit_logs</span>
        </div>
        <div className="flex items-center gap-3">
          <Link href={`/admin/users/${id}`} className="font-medium text-ivory hover:text-accent">
            ← Fiche utilisateur
          </Link>
          <Link href="/admin/users" className="text-muted hover:text-ivory">
            Liste
          </Link>
        </div>
      </div>

      {/* KPIs client */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MetricCard
          label="Statut compte"
          value={profilRow.is_premium ? 'Premium' : 'Gratuit'}
          unit={profilRow.pays_code ? `Pays : ${profilRow.pays_code}` : undefined}
          accent={profilRow.is_premium ? 'gold' : 'neutral'}
        />
        <MetricCard
          label="Profil dashboard"
          value={profilDash === 'actif' ? 'Actif' : 'Débutant'}
          unit={savedLayout ? 'Ordre personnalisé' : 'Ordre auto'}
          accent="sapphire"
        />
        <MetricCard
          label="Positions"
          value={fmtNumber(titresHorsLiq.length, 0)}
          unit={`${fmtFcfa(valeurTotale)} FCFA`}
          accent="emerald"
        />
        <MetricCard
          label="Watchlist & Alertes"
          value={`${watchCodes.length} · ${alertesActives}`}
          unit={`${leconsDone} leçon${leconsDone > 1 ? 's' : ''} Academy`}
          accent="neutral"
        />
      </div>

      {/* Positions + Watchlist */}
      <div className="grid gap-4 lg:grid-cols-2">
        <PremiumPanel className="space-y-3">
          <h2 className="text-sm font-semibold text-ivory">Portefeuille ({positions.length})</h2>
          {positions.length === 0 ? (
            <p className="text-xs text-muted">Aucune position enregistrée.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-border text-left text-faint">
                    <th className="py-2 font-medium">Valeur</th>
                    <th className="py-2 text-right font-medium">Qté</th>
                    <th className="py-2 text-right font-medium">PRU</th>
                    <th className="py-2 text-right font-medium">Cours</th>
                    <th className="py-2 text-right font-medium">Montant</th>
                  </tr>
                </thead>
                <tbody>
                  {positions.map((p, i) => {
                    const liq = p.code === LIQUIDITES_CODE;
                    const cours = liq ? 1 : (quotes.get(p.code)?.cours_jour ?? null);
                    const montant = liq ? p.quantite : p.quantite * (cours ?? p.prix_entree);
                    return (
                      <tr key={`${p.code}-${i}`} className="border-b border-border/40 last:border-0">
                        <td className="py-2 font-semibold text-ivory">{liq ? 'Liquidités' : p.code}</td>
                        <td className="tabular py-2 text-right text-muted">{fmtNumber(p.quantite, 0)}</td>
                        <td className="tabular py-2 text-right text-muted">{liq ? '—' : fmtFcfa(p.prix_entree)}</td>
                        <td className="tabular py-2 text-right text-muted">{liq || cours == null ? '—' : fmtFcfa(cours)}</td>
                        <td className="tabular py-2 text-right text-ivory">{fmtFcfa(montant)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </PremiumPanel>

        <PremiumPanel className="space-y-3">
          <h2 className="text-sm font-semibold text-ivory">Watchlist ({watchCodes.length})</h2>
          {watchCodes.length === 0 ? (
            <p className="text-xs text-muted">Aucune valeur en watchlist.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-border text-left text-faint">
                    <th className="py-2 font-medium">Code</th>
                    <th className="py-2 text-right font-medium">Cours</th>
                    <th className="py-2 text-right font-medium">Variation</th>
                  </tr>
                </thead>
                <tbody>
                  {watchCodes.map((c) => {
                    const q = quotes.get(c);
                    return (
                      <tr key={c} className="border-b border-border/40 last:border-0">
                        <td className="py-2 font-semibold text-ivory">{c}</td>
                        <td className="tabular py-2 text-right text-muted">{q?.cours_jour != null ? fmtFcfa(q.cours_jour) : '—'}</td>
                        <td className={`tabular py-2 text-right ${(q?.variation_pct ?? 0) > 0 ? 'text-up' : (q?.variation_pct ?? 0) < 0 ? 'text-down' : 'text-muted'}`}>
                          {q?.variation_pct != null ? fmtPctSigne(q.variation_pct) : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </PremiumPanel>
      </div>

      {/* Alertes + Layout widgets */}
      <div className="grid gap-4 lg:grid-cols-2">
        <PremiumPanel className="space-y-3">
          <h2 className="text-sm font-semibold text-ivory">Alertes ({alerts.length})</h2>
          {alerts.length === 0 ? (
            <p className="text-xs text-muted">Aucune alerte configurée.</p>
          ) : (
            <ul className="divide-y divide-border/40 text-xs">
              {alerts.map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-2 py-2 first:pt-0 last:pb-0">
                  <div>
                    <span className="font-semibold text-ivory">{a.code}</span>
                    <span className="ml-2 text-muted">{a.type}</span>
                    {a.seuil != null && <span className="tabular ml-1 text-faint">({fmtNumber(a.seuil, 2)})</span>}
                  </div>
                  <div className="flex items-center gap-2">
                    {a.declenchee_le && (
                      <span className="text-[11px] text-gold">Déclenchée {fmtDateCourte(a.declenchee_le)}</span>
                    )}
                    <StatPill tone={a.actif ? 'emerald' : 'neutral'}>{a.actif ? 'Active' : 'Inactive'}</StatPill>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </PremiumPanel>

        <PremiumPanel className="space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-ivory">Ordre des widgets visibles sur /dashboard</h2>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {visibleWidgets.map((k, idx) => (
                <span key={k} className="rounded-lg border border-border bg-bg px-2.5 py-1 text-[11px] text-ivory">
                  {idx + 1}. {WIDGET_LABEL.get(k) ?? k}
                </span>
              ))}
            </div>
          </div>
          <div>
            <h3 className="text-xs font-semibold text-muted">Secteurs favoris</h3>
            {favSectors.length === 0 ? (
              <p className="mt-1 text-xs text-faint">Aucun secteur favori sélectionné.</p>
            ) : (
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {favSectors.map((s) => (
                  <StatPill key={s} tone="sapphire">{s}</StatPill>
                ))}
              </div>
            )}
          </div>
        </PremiumPanel>
      </div>
    </div>
  );
}
