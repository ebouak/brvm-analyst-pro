import { requireAdmin } from '@/lib/server/rbac';
import { loadAttention } from '@/lib/admin/attention';
import { loadAdminCockpit, type DailyPoint } from '@/lib/admin/cockpit';
import { fmtDateCourte, fmtFcfa, fmtNumber } from '@/lib/format';
import ImprimerBilan from './ImprimerBilan';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Bilan fondateur — Administration' };

function sommePeriode(serie: DailyPoint[], jours: number) {
  const courant = serie.slice(-jours);
  const precedent = serie.slice(-jours * 2, -jours);
  const sum = (arr: DailyPoint[], k: keyof Omit<DailyPoint, 'date'>) =>
    arr.reduce((acc, p) => acc + p[k], 0);
  const rev = sum(courant, 'revenus');
  const revPrev = sum(precedent, 'revenus');
  const ins = sum(courant, 'inscriptions');
  const insPrev = sum(precedent, 'inscriptions');
  const prem = sum(courant, 'premium');
  const delta = (a: number, b: number) => (b > 0 ? ((a - b) / b) * 100 : a > 0 ? 100 : null);
  return {
    rev,
    revDelta: delta(rev, revPrev),
    ins,
    insDelta: delta(ins, insPrev),
    prem,
  };
}

function fmtDelta(d: number | null): string {
  if (d == null) return '—';
  return `${d >= 0 ? '+' : ''}${fmtNumber(d, 1)} %`;
}

export default async function BilanFondateurPage() {
  await requireAdmin();
  const [data, attention] = await Promise.all([loadAdminCockpit(), loadAttention()]);

  const s7 = sommePeriode(data.serie180j, 7);
  const s30 = sommePeriode(data.serie180j, 30);
  const convPct = data.totalUsers > 0 ? (data.premiumUsers / data.totalUsers) * 100 : 0;
  const editeLe = new Date().toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-6 py-8 print:bg-white print:px-0 print:py-2 print:text-black">
      <ImprimerBilan />

      {/* En-tête document */}
      <header className="border-b border-border pb-4 print:border-neutral-300">
        <p className="text-[11px] uppercase tracking-widest text-gold print:text-neutral-600">
          WestBourse · Rapport Exécutif
        </p>
        <h1 className="mt-1 font-display text-2xl text-ivory print:text-black">
          Bilan Fondateur — Plateforme &amp; Revenus
        </h1>
        <p className="mt-1 text-xs text-muted print:text-neutral-600">
          Édité le {editeLe}
          {data.derniereSeance ? ` · Dernière séance BRVM : ${fmtDateCourte(data.derniereSeance)}` : ''}
        </p>
      </header>

      {/* Synthèse 7 j / 30 j */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-border bg-surface p-4 print:border-neutral-300 print:bg-transparent">
          <p className="text-xs text-muted print:text-neutral-600">Revenus 7 j</p>
          <p className="tabular mt-1 text-lg font-bold text-ivory print:text-black">{fmtFcfa(s7.rev)} FCFA</p>
          <p className="text-[11px] text-faint print:text-neutral-500">vs 7 j préc. : {fmtDelta(s7.revDelta)}</p>
        </div>
        <div className="rounded-xl border border-border bg-surface p-4 print:border-neutral-300 print:bg-transparent">
          <p className="text-xs text-muted print:text-neutral-600">Revenus 30 j</p>
          <p className="tabular mt-1 text-lg font-bold text-ivory print:text-black">{fmtFcfa(s30.rev)} FCFA</p>
          <p className="text-[11px] text-faint print:text-neutral-500">vs 30 j préc. : {fmtDelta(s30.revDelta)}</p>
        </div>
        <div className="rounded-xl border border-border bg-surface p-4 print:border-neutral-300 print:bg-transparent">
          <p className="text-xs text-muted print:text-neutral-600">Premium / Total</p>
          <p className="tabular mt-1 text-lg font-bold text-ivory print:text-black">
            {fmtNumber(data.premiumUsers, 0)} / {fmtNumber(data.totalUsers, 0)}
          </p>
          <p className="text-[11px] text-faint print:text-neutral-500">
            Conv. {fmtNumber(convPct, 1)} % · +{s30.ins} inscrits (30 j)
          </p>
        </div>
        <div className="rounded-xl border border-border bg-surface p-4 print:border-neutral-300 print:bg-transparent">
          <p className="text-xs text-muted print:text-neutral-600">Santé Ops &amp; Data</p>
          <p className="tabular mt-1 text-lg font-bold text-ivory print:text-black">{data.santePct} %</p>
          <p className="text-[11px] text-faint print:text-neutral-500">
            {data.workflowsSains}/{data.workflowsActifs} crons · {data.coherenceOuvertes} cohérence · {data.agregatsARelire} agrégats
          </p>
        </div>
      </section>

      {/* Répartition Offres & Pays */}
      <section className="grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-border bg-surface p-4 print:border-neutral-300 print:bg-transparent">
          <h2 className="mb-2 text-sm font-semibold text-ivory print:text-black">Revenus par offre</h2>
          {data.revenusParOffre.length === 0 ? (
            <p className="text-xs text-muted">Aucun encaissement enregistré.</p>
          ) : (
            <table className="w-full text-xs">
              <tbody>
                {data.revenusParOffre.map((r) => (
                  <tr key={r.label} className="border-t border-border/50 first:border-t-0 print:border-neutral-200">
                    <td className="py-1.5 text-muted print:text-neutral-700">{r.label}</td>
                    <td className="tabular py-1.5 text-right font-medium text-ivory print:text-black">{fmtFcfa(r.valeur)} FCFA</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        <div className="rounded-xl border border-border bg-surface p-4 print:border-neutral-300 print:bg-transparent">
          <h2 className="mb-2 text-sm font-semibold text-ivory print:text-black">Répartition géographique</h2>
          {data.audienceParPays.length === 0 ? (
            <p className="text-xs text-muted">Aucune donnée pays.</p>
          ) : (
            <table className="w-full text-xs">
              <tbody>
                {data.audienceParPays.map((p) => (
                  <tr key={p.label} className="border-t border-border/50 first:border-t-0 print:border-neutral-200">
                    <td className="py-1.5 text-muted print:text-neutral-700">{p.label}</td>
                    <td className="tabular py-1.5 text-right font-medium text-ivory print:text-black">{fmtNumber(p.valeur, 0)} comptes</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {/* Prospects chauds + Derniers paiements */}
      <section className="grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-border bg-surface p-4 print:border-neutral-300 print:bg-transparent">
          <h2 className="mb-2 text-sm font-semibold text-ivory print:text-black">Top prospects chauds (14 j)</h2>
          {data.prospectsChauds.length === 0 ? (
            <p className="text-xs text-muted">Aucun signal CRM récent.</p>
          ) : (
            <table className="w-full text-xs">
              <tbody>
                {data.prospectsChauds.map((pr) => (
                  <tr key={pr.userId} className="border-t border-border/50 first:border-t-0 print:border-neutral-200">
                    <td className="py-1.5 text-ivory print:text-black">{pr.nom}</td>
                    <td className="py-1.5 text-muted print:text-neutral-600">{pr.email ?? '—'}</td>
                    <td className="tabular py-1.5 text-right font-medium text-gold print:text-black">{pr.signaux} sig.</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        <div className="rounded-xl border border-border bg-surface p-4 print:border-neutral-300 print:bg-transparent">
          <h2 className="mb-2 text-sm font-semibold text-ivory print:text-black">Dernières transactions</h2>
          {data.derniersPaiements.length === 0 ? (
            <p className="text-xs text-muted">Aucune transaction.</p>
          ) : (
            <table className="w-full text-xs">
              <tbody>
                {data.derniersPaiements.map((p) => (
                  <tr key={p.id} className="border-t border-border/50 first:border-t-0 print:border-neutral-200">
                    <td className="py-1.5 text-ivory print:text-black">{p.email ?? 'Utilisateur'}</td>
                    <td className="py-1.5 text-muted print:text-neutral-600">{p.statut}</td>
                    <td className="tabular py-1.5 text-right font-medium text-ivory print:text-black">
                      {fmtFcfa(p.montant)} {p.devise}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {/* Pipelines & Points à traiter */}
      <section className="rounded-xl border border-border bg-surface p-4 print:border-neutral-300 print:bg-transparent">
        <h2 className="mb-2 text-sm font-semibold text-ivory print:text-black">
          Points d&apos;attention ouverts ({attention.length})
        </h2>
        {attention.length === 0 ? (
          <p className="text-xs text-up print:text-black">Aucune alerte opérationnelle ouverte.</p>
        ) : (
          <ul className="space-y-1.5 text-xs">
            {attention.map((a) => (
              <li key={a.title} className="flex flex-wrap justify-between gap-2 border-t border-border/40 pt-1.5 first:border-t-0 first:pt-0 print:border-neutral-200">
                <span className="font-medium text-ivory print:text-black">{a.title}</span>
                <span className="text-muted print:text-neutral-600">{a.detail}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
