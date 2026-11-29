import { canAccess } from '@/lib/server/featureAccess';
import VerrouPremium from '@/components/premium/VerrouPremium';
import { getAnomaliesData } from '@/lib/premium/anomalies';
import { AnomalieCharts } from '@/components/premium/AnomalieCharts';
import { SectionHeader, StatPill, PremiumPanel, MetricCard, EmptyStatePremium } from '@/components/ui/premium';
import EtMaintenant from '@/components/navigation/EtMaintenant';

export default async function AnomaliesPage() {
  const gate = await canAccess('outils_pro');
  if (!gate.allowed) return <VerrouPremium gate={gate} titre="Anomalies de marché" description="Les mouvements atypiques de la séance." />;
  const data = await getAnomaliesData();

  const totalSignaux =
    data.pointsDividendes.length +
    data.pointsLiqVol.length +
    data.pointsValuation.length;

  const buyCount = [
    ...data.pointsDividendes,
    ...data.pointsLiqVol,
    ...data.pointsValuation,
  ].filter((p) => p.signal === 'BUY').length;

  const sellCount = [
    ...data.pointsDividendes,
    ...data.pointsLiqVol,
    ...data.pointsValuation,
  ].filter((p) => p.signal === 'SELL').length;

  const hasData =
    data.pointsDividendes.length > 0 ||
    data.pointsLiqVol.length > 0 ||
    data.heatmapCells.length > 0 ||
    data.pointsValuation.length > 0;

  return (
    <div className="max-w-7xl mx-auto px-6 py-8 space-y-8">

      {/* Header */}
      <SectionHeader
        title="Anomalies de marché"
        subtitle="Quatre analyses visuelles pour repérer les valeurs atypiques : dividendes, liquidité, carte de chaleur et valorisation."
        actions={<StatPill tone="gold">Premium</StatPill>}
      />

      <div className="gold-rule" />

      {/* Signal legend + KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <MetricCard
          label="Signaux détectés"
          value={String(totalSignaux)}
          unit="instruments"
          accent="gold"
        />
        <MetricCard
          label="Écarts haussiers détectés"
          value={String(buyCount)}
          deltaDir="up"
          delta="BUY"
          accent="emerald"
        />
        <MetricCard
          label="Écarts baissiers détectés"
          value={String(sellCount)}
          deltaDir="down"
          delta="SELL"
          accent="neutral"
        />
        <MetricCard
          label="Analyses actives"
          value="4"
          unit="modules"
          accent="sapphire"
        />
      </div>

      {/* Signal key */}
      <div className="flex items-center gap-6 px-1">
        <span className="text-xs font-semibold text-faint">Légende</span>
        <span className="flex items-center gap-1.5 text-xs text-up">
          <span className="w-2 h-2 rounded-full bg-up inline-block" />
          Haussier
        </span>
        <span className="flex items-center gap-1.5 text-xs text-warn">
          <span className="w-2 h-2 rounded-full bg-warn inline-block" />
          Neutre
        </span>
        <span className="flex items-center gap-1.5 text-xs text-down">
          <span className="w-2 h-2 rounded-full bg-down inline-block" />
          Baissier
        </span>
      </div>

      {/* Charts container — double-bezel */}
      {hasData ? (
        <div className="rounded-panel border p-1.5 border-gold/20 bg-gold/[0.03]">
          <div className="rounded-[calc(1.125rem-0.375rem)] bg-surface shadow-[inset_0_1px_1px_rgba(255,255,255,0.04)] p-6">
            <AnomalieCharts {...data} />
          </div>
        </div>
      ) : (
        <EmptyStatePremium
          title="Aucune anomalie détectée"
          hint="Les analyses visuelles apparaîtront après collecte des données de marché."
          icon="◈"
        />
      )}
      <EtMaintenant suites={[
              { href: '/premium/correlations', titre: 'Corrélations', detail: 'Comment les valeurs évoluent ensemble.' },
              { href: '/premium/outils', titre: 'Outils Pro', detail: 'Les autres outils d’analyse.' },
              { href: '/actions', titre: 'Le marché', detail: 'Les valeurs cotées à la BRVM.' },
            ]} />

    </div>
  );
}
