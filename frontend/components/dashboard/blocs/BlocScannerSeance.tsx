'use client';

import Link from 'next/link';
import { useMemo, useState, useTransition } from 'react';
import { Activity, Coins, Flame, Star, TrendingUp } from 'lucide-react';
import { fmtFcfa, fmtNumber, fmtPctSigne } from '@/lib/format';
import { basculerWatchlistRapide } from '@/app/dashboard/actions';
import type { CategorieScanner, ObservationScanner, ResultatScanner } from '@/lib/dashboard/scannerSeance';
import BoutonAlerteRapide from '../BoutonAlerteRapide';
import { CadreBloc } from './Cadre';

function SparklineMini({
  valeurs,
  stroke,
  w = 64,
  h = 22,
}: {
  valeurs: number[];
  stroke: string;
  w?: number;
  h?: number;
}) {
  if (valeurs.length < 2) {
    return <span className="inline-block h-[22px] w-16 text-center text-[11px] text-faint">—</span>;
  }
  const min = Math.min(...valeurs);
  const max = Math.max(...valeurs);
  const span = max - min || 1;
  const pts = valeurs
    .map((v, i) => {
      const x = (i / (valeurs.length - 1)) * (w - 4) + 2;
      const y = h - 3 - ((v - min) / span) * (h - 6);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="shrink-0 overflow-visible" aria-hidden>
      <polyline
        fill="none"
        stroke={stroke}
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={pts}
      />
    </svg>
  );
}

const BADGE_STYLE: Record<CategorieScanner, string> = {
  volume: 'border-amber-400/35 bg-amber-400/10 text-amber-200',
  dividende: 'border-gold/40 bg-gold/10 text-gold',
  mouvement: 'border-sky-400/35 bg-sky-400/10 text-sky-200',
};

export default function BlocScannerSeance({
  resultat,
  dateSeance,
  codesSuivis,
  connecte,
}: {
  resultat: ResultatScanner;
  dateSeance: string;
  codesSuivis: string[];
  connecte: boolean;
}) {
  const [filtre, setFiltre] = useState<'tout' | CategorieScanner>('tout');
  const [suivis, setSuivis] = useState<Set<string>>(() => new Set(codesSuivis.map((c) => c.toUpperCase())));
  const [retourAction, setRetourAction] = useState<string | null>(null);
  const [pendingCode, setPendingCode] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const listeAffichee = useMemo<ObservationScanner[]>(() => {
    if (filtre !== 'tout') {
      return resultat.observations.filter((o) => o.categorie === filtre).slice(0, 6);
    }
    const vus = new Set<string>();
    const out: ObservationScanner[] = [];
    for (const o of resultat.observations) {
      if (vus.has(o.code)) continue;
      vus.add(o.code);
      out.push(o);
      if (out.length >= 6) break;
    }
    return out;
  }, [filtre, resultat.observations]);

  function toggleWatch(code: string) {
    setRetourAction(null);
    if (!connecte) {
      setRetourAction('Connectez-vous pour ajouter une valeur à votre watchlist.');
      return;
    }
    setPendingCode(code);
    startTransition(async () => {
      const res = await basculerWatchlistRapide(code);
      setPendingCode(null);
      if (res.ok) {
        setSuivis((prev) => {
          const next = new Set(prev);
          if (res.suivie) next.add(code);
          else next.delete(code);
          return next;
        });
      } else {
        setRetourAction(res.message);
      }
    });
  }

  const { kpis, comptes } = resultat;

  return (
    <CadreBloc
      id="bloc-scanner"
      titre="Scanner de séance · À surveiller aujourd’hui"
      dateReference={dateSeance}
      legendeDate="Séance du"
      lien={{ href: '/screener', label: 'Screener complet' }}
    >
      {/* Bandeau 4 KPI avec sparkline façon cockpit */}
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-gold/30 bg-[#121614] p-3.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[11px] text-muted">BRVM Composite</p>
              <p className="tabular mt-1 text-lg font-bold text-ivory">
                {kpis.brvmcValeur != null ? fmtNumber(kpis.brvmcValeur, 2) : '—'}
              </p>
            </div>
            <SparklineMini valeurs={kpis.brvmcSerie} stroke="#d6b25e" w={56} h={24} />
          </div>
          <p
            className={`tabular mt-1.5 text-xs font-medium ${
              (kpis.brvmcVariation ?? 0) > 0
                ? 'text-up'
                : (kpis.brvmcVariation ?? 0) < 0
                  ? 'text-down'
                  : 'text-muted'
            }`}
          >
            {kpis.brvmcVariation != null ? `${fmtPctSigne(kpis.brvmcVariation)} séance` : 'Variation indisponible'}
          </p>
        </div>

        <div className="rounded-xl border border-border bg-bg/50 p-3.5">
          <p className="flex items-center gap-1.5 text-[11px] text-muted">
            <Activity size={12} className="text-gold" aria-hidden />
            Capitaux échangés
          </p>
          <p className="tabular mt-1 text-lg font-bold text-ivory">
            {kpis.valeurTransactions != null ? `${fmtFcfa(kpis.valeurTransactions)} F` : '—'}
          </p>
          <p
            className={`tabular mt-1.5 text-xs ${
              (kpis.variationTransactionsPct ?? 0) > 0
                ? 'text-up'
                : (kpis.variationTransactionsPct ?? 0) < 0
                  ? 'text-down'
                  : 'text-muted'
            }`}
          >
            {kpis.variationTransactionsPct != null
              ? `${fmtPctSigne(kpis.variationTransactionsPct, 0)} vs veille`
              : 'Liquidité du jour'}
          </p>
        </div>

        <div className="rounded-xl border border-border bg-bg/50 p-3.5">
          <p className="flex items-center gap-1.5 text-[11px] text-muted">
            <Coins size={12} className="text-gold" aria-hidden />
            Rendement médian BRVM
          </p>
          <p className="tabular mt-1 text-lg font-bold text-gold">
            {kpis.rendementMedianPct != null ? `${fmtNumber(kpis.rendementMedianPct, 1)} %` : '—'}
          </p>
          <p className="mt-1.5 text-xs text-faint">
            Sur {kpis.nbPayeursDividende} sociétés payeuses
          </p>
        </div>

        <div className="rounded-xl border border-border bg-bg/50 p-3.5">
          <p className="flex items-center gap-1.5 text-[11px] text-muted">
            <TrendingUp size={12} className="text-up" aria-hidden />
            Activité du marché
          </p>
          <p className="tabular mt-1 text-lg font-bold text-ivory">
            {kpis.nbActives} / {kpis.totalCotees}
          </p>
          <p className="mt-1.5 text-xs text-muted">
            {kpis.nbObservations} fait{kpis.nbObservations > 1 ? 's' : ''} saillant{kpis.nbObservations > 1 ? 's' : ''} détecté{kpis.nbObservations > 1 ? 's' : ''}
          </p>
        </div>
      </div>

      {/* Onglets de filtre */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex flex-wrap rounded-xl border border-border bg-bg p-0.5" role="tablist">
          {(
            [
              { id: 'tout', label: `Tout (${kpis.nbObservations})` },
              { id: 'volume', label: `Volumes ×1,8+ (${comptes.volume})` },
              { id: 'dividende', label: `Ex-dividende < 30j (${comptes.dividende})` },
              { id: 'mouvement', label: `Extrêmes 20j (${comptes.mouvement})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={filtre === t.id}
              onClick={() => setFiltre(t.id)}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                filtre === t.id ? 'bg-surface text-ivory' : 'text-faint hover:text-muted'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {retourAction && (
          <p className="text-xs text-warn" role="status">
            {retourAction}
          </p>
        )}
      </div>

      {listeAffichee.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-bg/30 px-4 py-6 text-center text-xs text-muted">
          Aucune observation particulière sur ce filtre pour la séance du jour.
        </div>
      ) : (
        <div className="divide-y divide-border/60 rounded-xl border border-border/70 bg-bg/35">
          {listeAffichee.map((item) => {
            const estSuivie = suivis.has(item.code);
            const pos = (item.variationPct ?? 0) > 0;
            const neg = (item.variationPct ?? 0) < 0;
            const sparkColor = pos ? '#34d399' : neg ? '#f87171' : '#94a3b8';

            return (
              <div
                key={`${item.categorie}-${item.code}`}
                className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 text-xs transition-colors hover:bg-surface/40"
              >
                <div className="min-w-[160px] flex-1">
                  <div className="flex items-center gap-2">
                    <Link href={`/actions/${item.code}`} className="font-semibold text-ivory hover:text-accent-ink">
                      {item.code}
                    </Link>
                    {item.secteur && (
                      <span className="hidden rounded border border-border/60 px-1.5 py-0.5 text-[10px] text-faint sm:inline">
                        {item.secteur}
                      </span>
                    )}
                  </div>
                  {item.designation && (
                    <p className="mt-0.5 max-w-[240px] truncate text-[11px] text-muted">{item.designation}</p>
                  )}
                </div>

                <div className="hidden sm:block">
                  <SparklineMini valeurs={item.sparkline} stroke={sparkColor} />
                </div>

                <div className="min-w-[165px]">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${BADGE_STYLE[item.categorie]}`}
                  >
                    <Flame size={10} aria-hidden />
                    {item.badge}
                  </span>
                  <p className="mt-0.5 text-[11px] text-muted">{item.detail}</p>
                </div>

                <div className="min-w-[95px] text-right">
                  <p className="tabular font-semibold text-ivory">{fmtFcfa(item.cours)} F</p>
                  <p className={`tabular text-[11px] font-medium ${pos ? 'text-up' : neg ? 'text-down' : 'text-muted'}`}>
                    {item.variationPct != null ? fmtPctSigne(item.variationPct) : '—'}
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={pendingCode === item.code}
                    onClick={() => toggleWatch(item.code)}
                    title={estSuivie ? `Retirer ${item.code} de la watchlist` : `Suivre ${item.code} dans la watchlist`}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors ${
                      estSuivie
                        ? 'border-gold/50 bg-gold/15 text-gold'
                        : 'border-border bg-surface/60 text-muted hover:text-ivory'
                    } disabled:opacity-50`}
                  >
                    <Star size={11} className={estSuivie ? 'fill-gold text-gold' : ''} aria-hidden />
                    {estSuivie ? 'Suivie' : 'Suivre'}
                  </button>

                  {connecte && <BoutonAlerteRapide code={item.code} cours={item.cours} />}

                  <Link
                    href="/premium/paper-trading"
                    className="rounded-lg border border-border bg-surface/60 px-2 py-1 text-[11px] font-medium text-muted transition-colors hover:border-accent/40 hover:text-accent-ink"
                  >
                    Paper
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <p className="mt-3 text-[11px] text-faint">
        Observations factuelles de séance (volumes 30 j, calendrier des détachements, bornes 20 séances). Aucune recommandation d’investissement.
      </p>
    </CadreBloc>
  );
}
