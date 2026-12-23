'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { fmtDateFR } from '@/lib/format';
import PortfolioOverview from '@/components/portfolio/PortfolioOverview';
import PortfolioOptimizer from '@/components/portfolio/PortfolioOptimizer';
import PortfolioDividends from '@/components/portfolio/PortfolioDividends';
import PortfolioXRay from '@/components/portfolio/PortfolioXRay';
import PortfolioSmartAlerts from '@/components/portfolio/PortfolioSmartAlerts';
import OrderTicketDca from '@/components/portfolio/OrderTicketDca';
import MovementsForm from '@/components/portfolio/MovementsForm';
import { usePortfolioState } from '@/lib/portfolio/queries';

type Tab = 'overview' | 'dividendes' | 'xray' | 'alertes' | 'ordre' | 'optimisation' | 'mouvements';

/**
 * Onglet « Analyse & suivi » — entièrement dérivé des positions réelles
 * (source unique de vérité, voir derivePortfolio). Plus de saisie mensuelle
 * manuelle ni de vue positions dupliquée : la performance, la valorisation et la
 * répartition découlent toutes du même état calculé.
 */
export default function PortfolioDashboard() {
  const [userId, setUserId] = useState<string | null>(null);
  const [isPremium, setIsPremium] = useState<boolean | null>(null);
  const [activeTab, setActiveTab] = useState<Tab>('overview');
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const supabase = createClient();

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        setUserId(user.id);
        setLastUpdate(new Date());
        const { data: sub } = await supabase
          .from('subscriptions')
          .select('status, plan:subscription_plans(code)')
          .eq('user_id', user.id)
          .eq('status', 'active')
          .maybeSingle();
        const plan = sub ? (Array.isArray(sub.plan) ? sub.plan[0] : sub.plan) : null;
        const code = ((plan as { code?: string } | null)?.code ?? '').toLowerCase();
        setIsPremium(Boolean(code && code !== 'free'));
      }
    })();
  }, [supabase]);

  // Re-dérive en réinitialisant l'userId (force le hook à refetch).
  const handleRefetch = useCallback(() => {
    setLastUpdate(new Date());
    setRefreshKey((k) => k + 1);
  }, []);

  const stateQuery = usePortfolioState(userId || '');

  if (!userId) {
    return <div className="p-6 text-center text-muted">Chargement de votre profil…</div>;
  }

  return (
    <div className="px-6 pb-6 space-y-6" key={refreshKey}>
      {/* En-tête */}
      <div className="flex items-center justify-between">
        {lastUpdate ? (
          <p className="text-sm text-muted">Dernière mise à jour : {fmtDateFR(lastUpdate.toISOString().split('T')[0])}</p>
        ) : <span />}
        <button
          type="button"
          onClick={handleRefetch}
          className="px-4 py-2 rounded-lg bg-up/5 text-up hover:bg-up/20 transition text-sm font-medium"
        >
          Mettre à jour
        </button>
      </div>

      {/* Sous-onglets consolidés (plus de doublon ni de saisie manuelle) */}
      <div className="flex flex-wrap gap-2 border-b border-border">
        <TabBtn active={activeTab === 'overview'} onClick={() => setActiveTab('overview')}>Vue d&apos;ensemble</TabBtn>
        <TabBtn active={activeTab === 'dividendes'} onClick={() => setActiveTab('dividendes')}>Dividendes &amp; rente</TabBtn>
        <TabBtn active={activeTab === 'xray'} onClick={() => setActiveTab('xray')}>X-Ray &amp; risque</TabBtn>
        <TabBtn active={activeTab === 'alertes'} onClick={() => setActiveTab('alertes')}>Alertes smart</TabBtn>
        <TabBtn active={activeTab === 'ordre'} onClick={() => setActiveTab('ordre')}>Ordre &amp; DCA</TabBtn>
        <TabBtn active={activeTab === 'optimisation'} onClick={() => setActiveTab('optimisation')}>Optimisation</TabBtn>
        <TabBtn active={activeTab === 'mouvements'} onClick={() => setActiveTab('mouvements')}>Mouvements</TabBtn>
      </div>

      {isPremium === false && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-surface px-4 py-3 text-sm">
          <p className="text-muted">
            Le brief portefeuille quotidien automatique par e-mail (positions et watchlist) est inclus dans <strong className="text-ivory">Premium</strong>.
          </p>
          <Link
            href="/pricing"
            className="shrink-0 rounded-md bg-ivory px-3.5 py-1.5 text-xs font-medium text-bg transition-colors hover:bg-accent"
          >
            Voir les formules
          </Link>
        </div>
      )}

      <div className="space-y-6">
        {activeTab === 'overview' && (
          <PortfolioOverview state={stateQuery.data} isLoading={stateQuery.isLoading} />
        )}
        {activeTab === 'dividendes' && (
          <PortfolioDividends state={stateQuery.data} isLoading={stateQuery.isLoading} />
        )}
        {activeTab === 'xray' && (
          <PortfolioXRay state={stateQuery.data} isLoading={stateQuery.isLoading} />
        )}
        {activeTab === 'alertes' && (
          <PortfolioSmartAlerts state={stateQuery.data} isLoading={stateQuery.isLoading} />
        )}
        {activeTab === 'ordre' && (
          <OrderTicketDca state={stateQuery.data} />
        )}
        {activeTab === 'optimisation' && (
          <PortfolioOptimizer userId={userId} />
        )}
        {activeTab === 'mouvements' && (
          <div className="space-y-3">
            <div className="text-xs text-muted bg-bg/40 border border-border rounded-lg px-4 py-2">
              ℹ️ Les apports et retraits ajustent le capital investi. La valorisation et la performance
              sont dérivées automatiquement de vos positions : aucune saisie de solde n’est nécessaire.
            </div>
            <MovementsForm />
          </div>
        )}
      </div>
    </div>
  );
}

function TabBtn({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`px-4 py-2 font-medium text-sm transition ${active ? 'text-up border-b-2 border-up' : 'text-muted hover:text-white'}`}
    >
      {children}
    </button>
  );
}
