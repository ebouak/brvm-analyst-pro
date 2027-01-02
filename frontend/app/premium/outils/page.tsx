import { canAccess } from '@/lib/server/featureAccess';
import VerrouPremium from '@/components/premium/VerrouPremium';
import Link from 'next/link';
import { getOutilsData } from '@/lib/premium/outils';
import OutilsCharts from '@/components/premium/OutilsCharts';
import {
  SectionHeader,
  PremiumPanel,
  MetricCard,
  StatPill,
  EmptyStatePremium,
} from '@/components/ui/premium';

export const revalidate = 3600;

export default async function OutilsPage() {
  const gate = await canAccess('outils_pro');
  if (!gate.allowed) return <VerrouPremium gate={gate} titre="Outils Pro" description="Outils avancés pour analystes." />;
  const donnees = await getOutilsData().catch((e: unknown) => {
    console.error('[outils-pro] données illisibles', e);
    return null;
  });
  if (!donnees) {
    return (
      <div className="max-w-6xl mx-auto px-6 py-8">
        <EmptyStatePremium
          title="Données momentanément indisponibles"
          hint="La lecture des cours a échoué. Rechargez la page dans quelques minutes."
        />
      </div>
    );
  }
  const { actionsProchesBas, saisonnalite, reactionsEtats } = donnees;

  const nbProcheBas = actionsProchesBas.filter((a) => a.distance_pct < 5).length;
  // Un mois n'est nommé que si sa régularité est au moins indicative.
  const fiables = saisonnalite.filter((m) => m.verdict !== 'hasard');
  const moisFort = fiables.filter((m) => m.perf_mediane > 0).sort((x, y) => y.perf_mediane - x.perf_mediane)[0] ?? null;
  const moisFaible = fiables.filter((m) => m.perf_mediane < 0).sort((x, y) => x.perf_mediane - y.perf_mediane)[0] ?? null;
  const fmt = (v: number) => `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(1).replace('.', ',')}\u00a0%`;

  return (
    <div className="max-w-6xl mx-auto px-6 py-8 space-y-8">

      {/* ── En-tête ──────────────────────────────────────────────────────── */}
      <SectionHeader
        accent="gold"
        title="Outils Premium"
        subtitle="Saisonnalité, actions proches de leurs plus bas, réaction aux états financiers · signaux structurels de la BRVM."
        actions={<StatPill tone="gold">Premium</StatPill>}
      />

      {/* ── Annuaire des outils (hub — refonte nav 2026-07-10) ──────────── */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {[
          { href: '/premium/classements', label: 'Classements', desc: 'Tops du marché' },
          { href: '/premium/anomalies', label: 'Anomalies', desc: 'Mouvements atypiques' },
          { href: '/premium/correlations', label: 'Corrélations', desc: 'Titres liés' },
          { href: '/premium/comparateur', label: 'Comparateur', desc: 'Face-à-face titres' },
          { href: '/saisonnalite', label: 'Saisonnalité', desc: 'Mois forts / faibles' },
          { href: '/classement', label: 'Classement papier', desc: 'Leaderboard public' },
        ].map((t) => (
          <Link
            key={t.href}
            href={t.href}
            className="group rounded-xl border border-border bg-surface/40 px-3 py-2.5 transition-colors hover:border-gold/40 hover:bg-gold/5"
          >
            <span className="block text-sm font-medium text-ivory group-hover:text-accent-ink">{t.label}</span>
            <span className="block text-xs text-faint">{t.desc}</span>
          </Link>
        ))}
      </div>

      {/* ── KPIs ──────────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <MetricCard
          label="Proches du plus bas 52s"
          value={String(nbProcheBas)}
          delta="actions à < 5 % de leur plancher"
          deltaDir="down"
          accent="neutral"
        />
        <MetricCard
          label="Mois habituellement fort du marché"
          value={moisFort ? moisFort.nom_mois : 'Aucun'}
          delta={moisFort ? `${fmt(moisFort.perf_mediane)} en médiane, ${moisFort.n} ans` : 'aucun mois ne se détache'}
          deltaDir={moisFort ? 'up' : 'down'}
          accent={moisFort ? 'emerald' : 'neutral'}
        />
        <MetricCard
          label="Mois habituellement faible du marché"
          value={moisFaible ? moisFaible.nom_mois : 'Aucun'}
          delta={moisFaible ? `${fmt(moisFaible.perf_mediane)} en médiane, ${moisFaible.n} ans` : 'aucun mois ne se détache'}
          deltaDir="down"
          accent="neutral"
        />
      </div>

      {/* ── Séparateur éditorial ─────────────────────────────────────────── */}
      <div className="flex items-center gap-4">
        <div className="h-px flex-1 bg-border" />
        <span className="shrink-0 text-xs font-semibold text-muted">
          Visualisations
        </span>
        <div className="h-px flex-1 bg-border" />
      </div>

      {/* ── Graphiques + tables (client component) ───────────────────────── */}
      <PremiumPanel glow className="p-5">
        <OutilsCharts
          actionsProchesBas={actionsProchesBas}
          saisonnalite={saisonnalite}
          reactionsEtats={reactionsEtats}
        />
      </PremiumPanel>

    </div>
  );
}
