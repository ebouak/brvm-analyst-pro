'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  Cpu,
  CreditCard,
  Crown,
  Flame,
  Loader2,
  Play,
  Plus,
  RefreshCw,
  ShieldCheck,
  Users,
  Wallet,
  XCircle,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useJetons } from '@/lib/theme/jetons';
import { fmtDateCourte, fmtFcfa, fmtNumber } from '@/lib/format';
import type { AttentionItem } from '@/lib/admin/attention';
import type { CockpitData, DailyPoint, SliceItem } from '@/lib/admin/cockpit';

type Fenetre = 7 | 30 | 90;
type OngletCourbe = 'revenus' | 'inscriptions';
type OngletDonut = 'offres' | 'pays';

const JETONS = ['gold', 'accent', 'up', 'down', 'muted', 'border', 'surface', 'ivory'] as const;

const STATUT_PAIEMENT: Record<string, { label: string; cls: string }> = {
  paid: { label: 'Payé', cls: 'border-up/40 bg-up/10 text-up' },
  pending: { label: 'En attente', cls: 'border-accent/40 bg-accent/10 text-accent' },
  failed: { label: 'Échec', cls: 'border-down/40 bg-down/10 text-down' },
  refunded: { label: 'Remboursé', cls: 'border-border bg-bg text-muted' },
};

const ACTIONS_RAPIDES = [
  { href: '/admin/bilan', label: 'Générer le bilan fondateur (PDF)' },
  { href: '/admin/data-historique', label: 'Historique & Audit Data' },
  { href: '/admin/controle', label: 'Tour de contrôle & Workflows' },
  { href: '/admin/coherence', label: 'Cohérence des fiches' },
  { href: '/admin/agregats', label: 'Agrégats bancaires à relire' },
  { href: '/admin/crm', label: 'CRM · Prospects chauds' },
  { href: '/admin/audience/rapport', label: 'Rapport d’audience imprimable' },
  { href: '/admin/ops', label: 'Bot Ops & Santé LLM' },
];

function deltaPct(actuel: number, precedent: number): number | null {
  if (precedent <= 0) return actuel > 0 ? 100 : null;
  return ((actuel - precedent) / precedent) * 100;
}

function Sparkline({
  values,
  stroke,
  id,
}: {
  values: number[];
  stroke: string;
  id: string;
}) {
  const pts = values.length >= 2 ? values : [0, values[0] ?? 0];
  const min = Math.min(...pts);
  const max = Math.max(...pts);
  const span = max - min || 1;
  const w = 88;
  const h = 34;
  const coords = pts.map((v, i) => {
    const x = (i / (pts.length - 1)) * w;
    const y = h - 3 - ((v - min) / span) * (h - 6);
    return [x, y] as const;
  });
  const linePath = coords.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const areaPath = `${linePath} L${w},${h} L0,${h} Z`;

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-9 w-24 shrink-0 overflow-visible" aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity={0.35} />
          <stop offset="100%" stopColor={stroke} stopOpacity={0} />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#${id})`} />
      <path d={linePath} fill="none" stroke={stroke} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function DeltaPill({ pct, label }: { pct: number | null; label: string }) {
  if (pct == null) return <span className="text-[11px] text-faint">Stable · {label}</span>;
  const positif = pct >= 0;
  return (
    <span className={`inline-flex items-center gap-0.5 text-[11px] font-medium ${positif ? 'text-up' : 'text-down'}`}>
      {positif ? <ArrowUpRight size={13} aria-hidden /> : <ArrowDownRight size={13} aria-hidden />}
      <span className="tabular">{positif ? '+' : ''}{fmtNumber(pct, 1)} %</span>
      <span className="font-normal text-faint">{label}</span>
    </span>
  );
}

export default function AdminCockpit({
  data,
  attention,
}: {
  data: CockpitData;
  attention: AttentionItem[];
}) {
  const c = useJetons(JETONS);
  const [fenetre, setFenetre] = useState<Fenetre>(30);
  const [ongletCourbe, setOngletCourbe] = useState<OngletCourbe>('revenus');
  const [ongletDonut, setOngletDonut] = useState<OngletDonut>('offres');
  const [menuOuvert, setMenuOuvert] = useState(false);

  const [dispatching, setDispatching] = useState<Record<string, 'idle' | 'loading' | 'ok' | 'conflict' | 'error'>>({});
  const [dispatchMsg, setDispatchMsg] = useState<Record<string, string>>({});

  type Sonde = { nom: string; ok: boolean; statut: string; detail?: string; latenceMs?: number };
  const [sondes, setSondes] = useState<Sonde[] | null>(null);
  const [observeA, setObserveA] = useState<string | null>(null);
  const [sondesBusy, setSondesBusy] = useState(false);
  const [sondesErr, setSondesErr] = useState<string | null>(null);

  async function relancerWorkflow(fichier: string) {
    setDispatching((prev) => ({ ...prev, [fichier]: 'loading' }));
    setDispatchMsg((prev) => ({ ...prev, [fichier]: '' }));
    try {
      const r = await fetch('/api/admin/ops/dispatch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workflow: fichier }),
      });
      const j = (await r.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (r.ok && j.ok) {
        setDispatching((prev) => ({ ...prev, [fichier]: 'ok' }));
        setDispatchMsg((prev) => ({ ...prev, [fichier]: '✓ Lancé' }));
      } else if (r.status === 409) {
        setDispatching((prev) => ({ ...prev, [fichier]: 'conflict' }));
        setDispatchMsg((prev) => ({ ...prev, [fichier]: 'Déjà en cours' }));
      } else {
        setDispatching((prev) => ({ ...prev, [fichier]: 'error' }));
        setDispatchMsg((prev) => ({ ...prev, [fichier]: j.error ?? 'Échec' }));
      }
    } catch {
      setDispatching((prev) => ({ ...prev, [fichier]: 'error' }));
      setDispatchMsg((prev) => ({ ...prev, [fichier]: 'Erreur réseau' }));
    }
  }

  async function sonderSante() {
    setSondesBusy(true);
    setSondesErr(null);
    try {
      const r = await fetch('/api/admin/ops/health');
      const j = (await r.json().catch(() => ({}))) as {
        ok?: boolean;
        observeA?: string;
        sondes?: Sonde[];
        error?: string;
      };
      if (!r.ok || !j.sondes) {
        setSondesErr(j.error ?? 'Sonde indisponible');
      } else {
        setSondes(j.sondes);
        setObserveA(j.observeA ?? null);
      }
    } catch {
      setSondesErr('Erreur réseau lors du sondage');
    } finally {
      setSondesBusy(false);
    }
  }

  const stats = useMemo(() => {
    const s = data.serie180j;
    const courant = s.slice(-fenetre);
    const precedent = s.slice(-fenetre * 2, -fenetre);
    const somme = (arr: DailyPoint[], k: keyof Omit<DailyPoint, 'date'>) =>
      arr.reduce((acc, r) => acc + r[k], 0);

    const revNow = somme(courant, 'revenus');
    const revPrev = somme(precedent, 'revenus');
    const insNow = somme(courant, 'inscriptions');
    const insPrev = somme(precedent, 'inscriptions');
    const premNow = somme(courant, 'premium');
    const premPrev = somme(precedent, 'premium');

    return {
      courant,
      revNow,
      revDelta: deltaPct(revNow, revPrev),
      insNow,
      insDelta: deltaPct(insNow, insPrev),
      premNow,
      premDelta: deltaPct(premNow, premPrev),
      sparkRevenus: courant.map((p) => p.revenus),
      sparkInscriptions: courant.map((p) => p.inscriptions),
      sparkPremium: courant.map((p) => p.premium),
    };
  }, [data.serie180j, fenetre]);

  const conversionPct = data.totalUsers > 0 ? (data.premiumUsers / data.totalUsers) * 100 : 0;

  const slices: SliceItem[] = ongletDonut === 'offres' ? data.revenusParOffre : data.audienceParPays;
  const totalDonut = slices.reduce((s, x) => s + x.valeur, 0);
  const paletteDonut = [c.gold, c.accent, c.up, c.muted, '#64748b'];

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-7 sm:px-6">
      {/* ── En-tête Cockpit ─────────────────────────────────────────────── */}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-2xl tracking-tight text-ivory sm:text-3xl">Poste de pilotage</h1>
            {data.derniereSeance && (
              <span className="rounded-full border border-border bg-surface px-2.5 py-0.5 text-[11px] text-muted">
                Séance {fmtDateCourte(data.derniereSeance)}
                {data.societesSuivies != null ? ` · ${data.societesSuivies} valeurs` : ''}
              </span>
            )}
          </div>
          <p className="text-xs text-muted">
            Décisions urgentes, croissance revenus, acquisition et santé des pipelines en direct.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Sélecteur de période */}
          <div
            className="inline-flex rounded-xl border border-border bg-surface p-0.5"
            role="group"
            aria-label="Période d'analyse"
          >
            {([7, 30, 90] as const).map((j) => (
              <button
                key={j}
                type="button"
                onClick={() => setFenetre(j)}
                aria-pressed={fenetre === j}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  fenetre === j ? 'bg-accent text-bg' : 'text-muted hover:text-ivory'
                }`}
              >
                {j} j
              </button>
            ))}
          </div>

          {/* CTA Actions rapides (style "+ Create Report") */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setMenuOuvert((o) => !o)}
              aria-expanded={menuOuvert}
              className="inline-flex items-center gap-1.5 rounded-xl bg-ivory px-3.5 py-2 text-xs font-semibold text-bg transition-opacity hover:opacity-90"
            >
              <Plus size={14} strokeWidth={2.2} aria-hidden />
              Actions rapides
              <ChevronDown size={13} aria-hidden />
            </button>
            {menuOuvert && (
              <>
                <div className="fixed inset-0 z-20" onClick={() => setMenuOuvert(false)} aria-hidden />
                <div className="absolute right-0 z-30 mt-2 w-64 rounded-xl border border-border bg-surface p-1.5 shadow-xl">
                  {ACTIONS_RAPIDES.map((a) => (
                    <Link
                      key={a.href}
                      href={a.href}
                      onClick={() => setMenuOuvert(false)}
                      className="block rounded-lg px-3 py-2 text-xs text-ivory transition-colors hover:bg-bg hover:text-accent"
                    >
                      {a.label}
                    </Link>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      {/* ── Bandeau « À traiter » ───────────────────────────────────────── */}
      <section aria-labelledby="attention-heading">
        {attention.length === 0 ? (
          <div className="flex items-center gap-2 rounded-xl border border-up/30 bg-up/5 px-4 py-2.5 text-xs text-up">
            <CheckCircle2 size={15} aria-hidden />
            <span>Rien à traiter — aucune alerte critique ou file bloquée.</span>
          </div>
        ) : (
          <div className="space-y-2">
            <h2 id="attention-heading" className="overline text-faint">
              À traiter ({attention.length})
            </h2>
            <div className="grid gap-2 md:grid-cols-2">
              {attention.map((a) => (
                <div
                  key={a.title}
                  className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 ${
                    a.level === 'critical'
                      ? 'border-down/40 bg-down/5'
                      : a.level === 'warning'
                        ? 'border-warn/30 bg-warn/5'
                        : 'border-border bg-surface'
                  }`}
                >
                  <div className="min-w-0">
                    <p
                      className={`truncate text-xs font-semibold ${
                        a.level === 'critical'
                          ? 'text-down'
                          : a.level === 'warning'
                            ? 'text-warn'
                            : 'text-ivory'
                      }`}
                    >
                      {a.title}
                    </p>
                    <p className="truncate text-[11px] text-muted">{a.detail}</p>
                  </div>
                  <Link
                    href={a.href}
                    className="shrink-0 rounded-lg border border-border bg-bg px-2.5 py-1 text-[11px] font-medium text-ivory transition-colors hover:border-accent/40 hover:text-accent"
                  >
                    {a.cta} →
                  </Link>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* ── 4 Cartes KPI Héro avec Sparklines ────────────────────────────── */}
      <section aria-label="Indicateurs clés" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* Carte 1 : Héro contrastée Revenus */}
        <div className="relative overflow-hidden rounded-2xl border border-gold/40 bg-gradient-to-br from-[#171923] via-surface to-[#0c111b] p-4 shadow-sm">
          <div className="flex items-start justify-between gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-gold/30 bg-gold/10 text-gold">
              <Wallet size={16} aria-hidden />
            </span>
            <Link href="/admin/payments" className="text-[11px] text-faint hover:text-gold">
              Paiements →
            </Link>
          </div>
          <div className="mt-3 flex items-end justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs text-muted">Revenus ({fenetre} j)</p>
              <p className="tabular mt-0.5 text-2xl font-bold text-ivory">
                {fmtFcfa(stats.revNow)} <span className="text-xs font-normal text-gold">FCFA</span>
              </p>
              <div className="mt-1.5">
                <DeltaPill pct={stats.revDelta} label={`vs ${fenetre} j préc.`} />
              </div>
            </div>
            <Sparkline id="sp-rev" values={stats.sparkRevenus} stroke={c.gold} />
          </div>
        </div>

        {/* Carte 2 : Comptes Premium & conversion */}
        <div className="rounded-2xl border border-border bg-surface p-4">
          <div className="flex items-start justify-between gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-up/30 bg-up/10 text-up">
              <Crown size={16} aria-hidden />
            </span>
            <Link href="/admin/subscriptions" className="text-[11px] text-faint hover:text-ivory">
              Abonnements →
            </Link>
          </div>
          <div className="mt-3 flex items-end justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs text-muted">Comptes Premium</p>
              <p className="tabular mt-0.5 text-2xl font-bold text-ivory">
                {fmtNumber(data.premiumUsers, 0)}{' '}
                <span className="text-xs font-normal text-up">({fmtNumber(conversionPct, 1)} %)</span>
              </p>
              <div className="mt-1.5">
                <DeltaPill pct={stats.premDelta} label={`+${stats.premNow} sur ${fenetre} j`} />
              </div>
            </div>
            <Sparkline id="sp-prem" values={stats.sparkPremium} stroke={c.up} />
          </div>
        </div>

        {/* Carte 3 : Croissance Utilisateurs */}
        <div className="rounded-2xl border border-border bg-surface p-4">
          <div className="flex items-start justify-between gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-accent/30 bg-accent/10 text-accent">
              <Users size={16} aria-hidden />
            </span>
            <Link href="/admin/users" className="text-[11px] text-faint hover:text-ivory">
              Utilisateurs →
            </Link>
          </div>
          <div className="mt-3 flex items-end justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs text-muted">Nouveaux inscrits ({fenetre} j)</p>
              <p className="tabular mt-0.5 text-2xl font-bold text-ivory">
                +{fmtNumber(stats.insNow, 0)}{' '}
                <span className="text-xs font-normal text-muted">/ {fmtNumber(data.totalUsers, 0)}</span>
              </p>
              <div className="mt-1.5">
                <DeltaPill pct={stats.insDelta} label={`${fmtNumber(data.newsletter, 0)} newsletter`} />
              </div>
            </div>
            <Sparkline id="sp-users" values={stats.sparkInscriptions} stroke={c.accent} />
          </div>
        </div>

        {/* Carte 4 : Santé Plateforme & Data */}
        <div className="rounded-2xl border border-border bg-surface p-4">
          <div className="flex items-start justify-between gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-bg text-ivory">
              <ShieldCheck size={16} aria-hidden />
            </span>
            <Link href="/admin/controle" className="text-[11px] text-faint hover:text-ivory">
              Santé Ops →
            </Link>
          </div>
          <div className="mt-3 space-y-2">
            <div>
              <p className="text-xs text-muted">Santé Plateforme &amp; Data</p>
              <p className="tabular mt-0.5 text-2xl font-bold text-ivory">
                {data.santePct} %{' '}
                <span className="text-xs font-normal text-muted">
                  ({data.workflowsSains}/{data.workflowsActifs} crons)
                </span>
              </p>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-bg">
              <div
                className={`h-full rounded-full ${
                  data.santePct >= 90 ? 'bg-up' : data.santePct >= 70 ? 'bg-gold' : 'bg-down'
                }`}
                style={{ width: `${data.santePct}%` }}
              />
            </div>
            <p className="text-[11px] text-faint">
              {data.coherenceOuvertes} cohérence · {data.agregatsARelire} agrégat{data.agregatsARelire > 1 ? 's' : ''} à relire
            </p>
          </div>
        </div>
      </section>

      {/* ── Ligne centrale : Area Chart + Donut ─────────────────────────── */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Area Chart */}
        <div className="rounded-2xl border border-border bg-surface p-5 lg:col-span-8">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-ivory">
                {ongletCourbe === 'revenus' ? 'Évolution des encaissements' : 'Croissance des inscriptions'}
              </h2>
              <p className="text-xs text-muted">Sur les {fenetre} derniers jours</p>
            </div>
            <div className="inline-flex rounded-xl border border-border bg-bg p-0.5" role="tablist">
              {(
                [
                  { id: 'revenus', label: 'Revenus (FCFA)' },
                  { id: 'inscriptions', label: 'Inscriptions' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={ongletCourbe === t.id}
                  onClick={() => setOngletCourbe(t.id)}
                  className={`rounded-lg px-3 py-1 text-xs font-medium transition-colors ${
                    ongletCourbe === t.id ? 'bg-surface text-ivory' : 'text-faint hover:text-muted'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={stats.courant} margin={{ top: 8, right: 10, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="cockpitArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={ongletCourbe === 'revenus' ? c.gold : c.accent} stopOpacity={0.35} />
                    <stop offset="95%" stopColor={ongletCourbe === 'revenus' ? c.gold : c.accent} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke={c.border} strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="date"
                  tickFormatter={(d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`}
                  stroke={c.muted}
                  style={{ fontSize: 11 }}
                  minTickGap={24}
                />
                <YAxis
                  tickFormatter={(v: number) => (ongletCourbe === 'revenus' ? fmtFcfa(v) : fmtNumber(v, 0))}
                  stroke={c.muted}
                  style={{ fontSize: 11 }}
                  width={ongletCourbe === 'revenus' ? 68 : 36}
                  allowDecimals={false}
                />
                <Tooltip
                  contentStyle={{
                    background: c.surface,
                    border: `1px solid ${c.border}`,
                    borderRadius: 10,
                    color: c.ivory,
                    fontSize: 12,
                  }}
                  labelFormatter={(d) => fmtDateCourte(String(d))}
                  formatter={(v) => [
                    ongletCourbe === 'revenus' ? `${fmtFcfa(Number(v))} FCFA` : `${fmtNumber(Number(v), 0)} inscrits`,
                    ongletCourbe === 'revenus' ? 'Revenus' : 'Inscriptions',
                  ]}
                />
                <Area
                  type="monotone"
                  dataKey={ongletCourbe}
                  stroke={ongletCourbe === 'revenus' ? c.gold : c.accent}
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#cockpitArea)"
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Donut Répartition */}
        <div className="flex flex-col rounded-2xl border border-border bg-surface p-5 lg:col-span-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-ivory">Répartition</h2>
            <div className="inline-flex rounded-xl border border-border bg-bg p-0.5" role="tablist">
              {(
                [
                  { id: 'offres', label: 'Offres' },
                  { id: 'pays', label: 'Pays' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={ongletDonut === t.id}
                  onClick={() => setOngletDonut(t.id)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                    ongletDonut === t.id ? 'bg-surface text-ivory' : 'text-faint hover:text-muted'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {slices.length === 0 || totalDonut === 0 ? (
            <div className="flex flex-1 items-center justify-center py-10 text-xs text-muted">
              Aucune donnée sur cette dimension.
            </div>
          ) : (
            <>
              <div className="relative h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={slices}
                      dataKey="valeur"
                      nameKey="label"
                      innerRadius={50}
                      outerRadius={72}
                      paddingAngle={2}
                      stroke="none"
                      isAnimationActive={false}
                    >
                      {slices.map((s, idx) => (
                        <Cell key={s.label} fill={paletteDonut[idx % paletteDonut.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        background: c.surface,
                        border: `1px solid ${c.border}`,
                        borderRadius: 8,
                        color: c.ivory,
                        fontSize: 12,
                      }}
                      formatter={(v) => [
                        ongletDonut === 'offres' ? `${fmtFcfa(Number(v))} FCFA` : `${fmtNumber(Number(v), 0)} comptes`,
                      ]}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-[10px] uppercase tracking-wider text-faint">
                    {ongletDonut === 'offres' ? 'Total' : 'Comptes'}
                  </span>
                  <span className="tabular text-sm font-bold text-ivory">
                    {ongletDonut === 'offres' ? fmtFcfa(totalDonut) : fmtNumber(totalDonut, 0)}
                  </span>
                </div>
              </div>

              <ul className="mt-2 space-y-1.5 text-xs">
                {slices.map((s, idx) => {
                  const pct = totalDonut > 0 ? (s.valeur / totalDonut) * 100 : 0;
                  return (
                    <li key={s.label} className="flex items-center justify-between gap-2">
                      <span className="flex min-w-0 items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: paletteDonut[idx % paletteDonut.length] }}
                          aria-hidden
                        />
                        <span className="truncate text-muted">{s.label}</span>
                      </span>
                      <span className="tabular shrink-0 font-medium text-ivory">{fmtNumber(pct, 0)} %</span>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </div>
      </section>

      {/* ── Grille basse opérationnelle (3 colonnes) ───────────────────── */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Col 1 : Derniers paiements */}
        <div className="rounded-2xl border border-border bg-surface p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-ivory">
              <CreditCard size={15} className="text-gold" aria-hidden />
              Derniers paiements
            </h2>
            <Link href="/admin/payments" className="text-xs text-accent hover:underline">
              Tout voir →
            </Link>
          </div>
          {data.derniersPaiements.length === 0 ? (
            <p className="py-6 text-center text-xs text-muted">Aucune transaction enregistrée.</p>
          ) : (
            <ul className="divide-y divide-border/50">
              {data.derniersPaiements.map((p) => {
                const st = STATUT_PAIEMENT[p.statut] ?? {
                  label: p.statut,
                  cls: 'border-border bg-bg text-muted',
                };
                return (
                  <li key={p.id} className="flex items-center justify-between gap-2 py-2.5 text-xs first:pt-0 last:pb-0">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-ivory">{p.email ?? 'Utilisateur'}</p>
                      <p className="truncate text-[11px] text-faint">
                        {p.objet ?? 'Paiement'}
                        {p.date ? ` · ${fmtDateCourte(p.date)}` : ''}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <span className="tabular font-semibold text-ivory">
                        {fmtFcfa(p.montant)} {p.devise}
                      </span>
                      <span className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${st.cls}`}>
                        {st.label}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Col 2 : Top Prospects Chauds (CRM) */}
        <div className="rounded-2xl border border-border bg-surface p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-ivory">
              <Flame size={15} className="text-accent" aria-hidden />
              Prospects chauds (14 j)
            </h2>
            <Link href="/admin/crm" className="text-xs text-accent hover:underline">
              Ouvrir CRM →
            </Link>
          </div>
          {data.prospectsChauds.length === 0 ? (
            <p className="py-6 text-center text-xs text-muted">Aucun signal CRM récent sur les comptes gratuits.</p>
          ) : (
            <ul className="divide-y divide-border/50">
              {data.prospectsChauds.map((pr) => (
                <li key={pr.userId} className="flex items-center justify-between gap-2 py-2.5 text-xs first:pt-0 last:pb-0">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-accent/30 bg-accent/10 text-[11px] font-semibold uppercase text-accent">
                      {pr.nom.slice(0, 2)}
                    </span>
                    <div className="min-w-0">
                      <Link
                        href={`/admin/crm/${encodeURIComponent(pr.userId)}`}
                        className="block truncate font-medium text-ivory hover:text-accent"
                      >
                        {pr.nom}
                      </Link>
                      <p className="truncate text-[11px] text-faint">
                        {pr.email ?? pr.dernierType ?? 'Signal actif'}
                      </p>
                    </div>
                  </div>
                  <span className="tabular shrink-0 rounded-full border border-gold/40 bg-gold/10 px-2 py-0.5 text-[11px] font-semibold text-gold">
                    {pr.signaux} signaux
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Col 3 : Pipelines & Santé Ops */}
        <div className="rounded-2xl border border-border bg-surface p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-ivory">
              <Activity size={15} className="text-up" aria-hidden />
              Pipelines critiques
            </h2>
            <Link href="/admin/controle" className="text-xs text-accent hover:underline">
              Tour de contrôle →
            </Link>
          </div>
          {data.pipelinesCles.length === 0 ? (
            <p className="py-6 text-center text-xs text-muted">Aucun workflow suivi.</p>
          ) : (
            <ul className="divide-y divide-border/50">
              {data.pipelinesCles.map((w) => {
                const ok = w.echecs === 0 && w.conclusion === 'success';
                const etatDisp = dispatching[w.fichier] ?? 'idle';
                const msgDisp = dispatchMsg[w.fichier];
                return (
                  <li key={w.fichier} className="flex items-center justify-between gap-2 py-2.5 text-xs first:pt-0 last:pb-0">
                    <div className="flex min-w-0 items-center gap-2">
                      {ok ? (
                        <CheckCircle2 size={14} className="shrink-0 text-up" aria-hidden />
                      ) : (
                        <XCircle size={14} className="shrink-0 text-down" aria-hidden />
                      )}
                      <div className="min-w-0">
                        <p className="truncate font-medium text-ivory">{w.nom}</p>
                        <p className="truncate text-[11px] text-faint">
                          {w.fichier}
                          {w.fin ? ` · ${fmtDateCourte(w.fin)}` : ''}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      {msgDisp ? (
                        <span
                          className={`text-[10px] font-medium ${
                            etatDisp === 'ok' ? 'text-up' : etatDisp === 'conflict' ? 'text-gold' : 'text-down'
                          }`}
                        >
                          {msgDisp}
                        </span>
                      ) : (
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                            ok
                              ? 'border-up/40 bg-up/10 text-up'
                              : 'border-down/40 bg-down/10 text-down'
                          }`}
                        >
                          {ok ? 'Vert' : `${w.echecs > 0 ? `${w.echecs} échec${w.echecs > 1 ? 's' : ''}` : (w.conclusion ?? 'Échec')}`}
                        </span>
                      )}
                      <button
                        type="button"
                        disabled={etatDisp === 'loading'}
                        onClick={() => relancerWorkflow(w.fichier)}
                        title={`Relancer ${w.fichier}`}
                        aria-label={`Relancer ${w.fichier}`}
                        className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-border bg-bg text-muted transition-colors hover:border-accent/40 hover:text-accent disabled:opacity-50"
                      >
                        {etatDisp === 'loading' ? (
                          <Loader2 size={11} className="animate-spin" aria-hidden />
                        ) : (
                          <Play size={11} aria-hidden />
                        )}
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>

      {/* ── Sonde en direct : Santé LLM & Canaux (anti-402/429) ──────────── */}
      <section className="rounded-2xl border border-border bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-semibold text-ivory">
              <Cpu size={15} className="text-accent" aria-hidden />
              Santé LLM &amp; Canaux en direct
            </h2>
            <p className="text-xs text-muted">
              Vérifie à la demande les clés DeepSeek, Anthropic, Gemini, xAI, OpenAI, WhatsApp, Bland et Resend (évite les pannes 402/429).
            </p>
          </div>
          <div className="flex items-center gap-3">
            {observeA && (
              <span className="text-[11px] text-faint">
                Sondé à {new Date(observeA).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
              </span>
            )}
            <button
              type="button"
              onClick={sonderSante}
              disabled={sondesBusy}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-bg px-3.5 py-2 text-xs font-medium text-ivory transition-colors hover:border-accent/40 hover:text-accent disabled:opacity-50"
            >
              <RefreshCw size={13} className={sondesBusy ? 'animate-spin' : ''} aria-hidden />
              {sondesBusy ? 'Sondage en cours…' : 'Sonder LLM & Canaux'}
            </button>
          </div>
        </div>

        {sondesErr && (
          <p className="mt-3 text-xs text-down" role="alert">
            {sondesErr}
          </p>
        )}

        {sondes && (
          <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {sondes.map((s) => (
              <div
                key={s.nom}
                className={`rounded-xl border px-3 py-2.5 text-xs ${
                  s.ok ? 'border-up/30 bg-up/5' : 'border-down/30 bg-down/5'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-ivory">{s.nom}</span>
                  <span className={`font-medium ${s.ok ? 'text-up' : 'text-down'}`}>{s.statut}</span>
                </div>
                <p className="mt-1 truncate text-[11px] text-muted" title={s.detail}>
                  {s.detail ?? (s.ok ? 'Opérationnel' : 'Indisponible')}
                  {s.latenceMs != null ? ` · ${s.latenceMs} ms` : ''}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
