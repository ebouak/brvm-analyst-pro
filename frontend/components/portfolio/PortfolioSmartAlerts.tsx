'use client';

import { useEffect, useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import type { PortfolioState } from '@/lib/portfolio/derive';
import { rsi } from '@/lib/indicators';
import {
  evaluateSmartAlert,
  type SmartAlertCondition,
  type SmartAlertSnapshot,
} from '@/lib/portfolio/smartAlerts';

interface SavedRule {
  id: string;
  nom: string;
  condition: SmartAlertCondition;
}

const STORAGE_KEY = 'westbourse_smart_alerts_rules_v1';

const DEFAULT_RULES: SavedRule[] = [
  { id: 'repli-rendement', nom: 'Repli rendement (RSI ≤ 35 et rendement ≥ 7 %)', condition: { rsiMax: 35, yieldMinPct: 7 } },
  { id: 'detachement-proche', nom: 'Détachement proche (≤ 14 jours)', condition: { joursExDateMax: 14 } },
  { id: 'score-fort', nom: 'Signal fort (score ≥ 70)', condition: { scoreMin: 70 } },
];

interface Props {
  state: PortfolioState | null;
  isLoading?: boolean;
}

export default function PortfolioSmartAlerts({ state, isLoading = false }: Props) {
  const [rules, setRules] = useState<SavedRule[]>(DEFAULT_RULES);
  const [loadingData, setLoadingData] = useState(true);
  const [snapshots, setSnapshots] = useState<SmartAlertSnapshot[]>([]);

  // Formulaire de création
  const [nom, setNom] = useState('');
  const [rsiMax, setRsiMax] = useState('');
  const [yieldMin, setYieldMin] = useState('');
  const [scoreMin, setScoreMin] = useState('');
  const [exDateMax, setExDateMax] = useState('');

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as SavedRule[];
        if (Array.isArray(parsed) && parsed.length > 0) setRules(parsed);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const persist = (next: SavedRule[]) => {
    setRules(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const equities = useMemo(
    () => (state?.positions ?? []).filter((p) => !p.isLiquidites),
    [state],
  );
  const codes = useMemo(() => equities.map((p) => p.code), [equities]);

  useEffect(() => {
    if (codes.length === 0) {
      setSnapshots([]);
      setLoadingData(false);
      return;
    }
    const sb = createClient();
    let cancelled = false;
    (async () => {
      setLoadingData(true);
      const todayIso = new Date().toISOString().slice(0, 10);
      const todayMs = Date.parse(`${todayIso}T00:00:00Z`);

      const [histRes, sigRes, divRes] = await Promise.all([
        sb
          .from('brvm_actions_daily')
          .select('code, cours_jour, date_marche')
          .in('code', codes)
          .not('cours_jour', 'is', null)
          .order('date_marche', { ascending: false })
          .limit(Math.max(400, codes.length * 40)),
        sb
          .from('signals_daily')
          .select('code, score_total, date_marche')
          .in('code', codes)
          .order('date_marche', { ascending: false })
          .limit(codes.length * 3),
        sb
          .from('dividends')
          .select('code, exercice, ex_date, montant')
          .in('code', codes)
          .order('exercice', { ascending: false })
          .limit(codes.length * 6),
      ]);

      // Closes triés croissant pour RSI(14)
      const closesByCode = new Map<string, number[]>();
      const lastCoursByCode = new Map<string, number>();
      for (const r of (histRes.data ?? []) as Array<{ code: string; cours_jour: number }>) {
        if (!lastCoursByCode.has(r.code)) lastCoursByCode.set(r.code, r.cours_jour);
        const list = closesByCode.get(r.code) ?? [];
        if (list.length < 30) list.push(r.cours_jour);
        closesByCode.set(r.code, list);
      }

      const scoreByCode = new Map<string, number>();
      for (const s of (sigRes.data ?? []) as Array<{ code: string; score_total: number }>) {
        if (!scoreByCode.has(s.code)) scoreByCode.set(s.code, s.score_total);
      }

      const lastDivByCode = new Map<string, number>();
      const nextExDaysByCode = new Map<string, number>();
      for (const d of (divRes.data ?? []) as Array<{ code: string; ex_date: string | null; montant: number }>) {
        if (!lastDivByCode.has(d.code) && d.montant > 0) lastDivByCode.set(d.code, d.montant);
        if (d.ex_date && d.ex_date >= todayIso) {
          const days = Math.round((Date.parse(`${d.ex_date.slice(0, 10)}T00:00:00Z`) - todayMs) / 86_400_000);
          const prev = nextExDaysByCode.get(d.code);
          if (prev == null || days < prev) nextExDaysByCode.set(d.code, days);
        }
      }

      const built: SmartAlertSnapshot[] = equities.map((p) => {
        const desc = closesByCode.get(p.code) ?? [];
        const asc = [...desc].reverse();
        const cours = lastCoursByCode.get(p.code) ?? (p.cours > 0 ? p.cours : null);
        const div = lastDivByCode.get(p.code) ?? null;
        return {
          code: p.code,
          cours,
          rsi14: asc.length >= 15 ? rsi(asc, 14) : null,
          yieldPct: cours && div ? (div / cours) * 100 : null,
          signalScore: scoreByCode.get(p.code) ?? null,
          joursAvantExDate: nextExDaysByCode.get(p.code) ?? null,
        };
      });

      if (!cancelled) {
        setSnapshots(built);
        setLoadingData(false);
      }
    })();
    return () => { cancelled = true; };
  }, [codes, equities]);

  const evaluations = useMemo(() => {
    return rules.map((rule) => {
      const results = snapshots.map((s) => evaluateSmartAlert(s, rule.condition));
      const matches = results.filter((r) => r.declenchee);
      return { rule, matches };
    });
  }, [rules, snapshots]);

  const addRule = (e: React.FormEvent) => {
    e.preventDefault();
    const cond: SmartAlertCondition = {};
    if (rsiMax.trim()) cond.rsiMax = Number(rsiMax);
    if (yieldMin.trim()) cond.yieldMinPct = Number(yieldMin);
    if (scoreMin.trim()) cond.scoreMin = Number(scoreMin);
    if (exDateMax.trim()) cond.joursExDateMax = Number(exDateMax);
    if (Object.keys(cond).length === 0) return;

    const label = nom.trim() || [
      cond.rsiMax != null ? `RSI ≤ ${cond.rsiMax}` : null,
      cond.yieldMinPct != null ? `Rendement ≥ ${cond.yieldMinPct} %` : null,
      cond.scoreMin != null ? `Score ≥ ${cond.scoreMin}` : null,
      cond.joursExDateMax != null ? `Ex-date ≤ ${cond.joursExDateMax} j` : null,
    ].filter(Boolean).join(' et ');

    persist([...rules, { id: `rule-${Date.now()}`, nom: label, condition: cond }]);
    setNom('');
    setRsiMax('');
    setYieldMin('');
    setScoreMin('');
    setExDateMax('');
  };

  const removeRule = (id: string) => {
    persist(rules.filter((r) => r.id !== id));
  };

  if (isLoading || loadingData) {
    return <div className="h-56 rounded-md bg-elevated animate-pulse" />;
  }

  if (equities.length === 0) {
    return (
      <div className="border-t border-b border-border py-10 text-center text-sm text-muted">
        Ajoutez des actions dans « Mon portefeuille » pour évaluer vos alertes multi-critères.
      </div>
    );
  }

  const totalTriggers = evaluations.reduce((sum, e) => sum + e.matches.length, 0);

  return (
    <div className="space-y-8">
      {/* Résumé */}
      <div className="grid grid-cols-2 lg:grid-cols-3 border-b border-border">
        <div className="py-4 pr-5">
          <p className="text-xs text-muted mb-1">Règles actives</p>
          <p className="tabular text-xl font-medium text-ivory">{rules.length}</p>
        </div>
        <div className="py-4 px-5 lg:border-l lg:border-border">
          <p className="text-xs text-muted mb-1">Titres suivis</p>
          <p className="tabular text-xl font-medium text-ivory">{snapshots.length}</p>
        </div>
        <div className="py-4 lg:pl-5 lg:border-l lg:border-border">
          <p className="text-xs text-muted mb-1">Alertes déclenchées</p>
          <p className={`tabular text-xl font-medium ${totalTriggers > 0 ? 'text-up' : 'text-muted'}`}>{totalTriggers}</p>
        </div>
      </div>

      {/* Règles évaluées */}
      <div className="space-y-3">
        <h3 className="font-display text-xl font-medium text-ivory">Évaluation sur vos positions</h3>
        <div className="divide-y divide-border border-t border-b border-border">
          {evaluations.map(({ rule, matches }) => (
            <div key={rule.id} className="py-4 space-y-2">
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <div className="flex items-baseline gap-3">
                  <span className="font-medium text-ivory text-sm">{rule.nom}</span>
                  <span className={`text-xs font-medium ${matches.length > 0 ? 'text-up' : 'text-muted'}`}>
                    {matches.length > 0 ? `${matches.length} déclenchée${matches.length > 1 ? 's' : ''}` : 'Aucune'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => removeRule(rule.id)}
                  className="text-xs text-muted hover:text-down transition-colors"
                >
                  Retirer
                </button>
              </div>
              {matches.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {matches.map((m) => (
                    <span
                      key={m.code}
                      className="rounded-md border border-border bg-surface px-2.5 py-1 text-xs"
                    >
                      <strong className="text-up">{m.code}</strong>
                      <span className="text-muted"> — {m.raisons.join(', ')}</span>
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Créer une règle */}
      <form onSubmit={addRule} className="border border-border rounded-md bg-surface p-5 space-y-4">
        <h3 className="font-display text-lg font-medium text-ivory">Ajouter une règle multi-critères</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
          <label className="space-y-1 sm:col-span-2 lg:col-span-1">
            <span className="text-muted block">Nom (optionnel)</span>
            <input
              value={nom}
              onChange={(e) => setNom(e.target.value)}
              placeholder="Ex. Opportunité dividende"
              className="w-full rounded-md border border-border bg-bg px-3 py-2 text-sm text-ivory focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            />
          </label>
          <label className="space-y-1">
            <span className="text-muted block">RSI(14) max</span>
            <input
              type="number"
              value={rsiMax}
              onChange={(e) => setRsiMax(e.target.value)}
              placeholder="35"
              className="tabular w-full rounded-md border border-border bg-bg px-3 py-2 text-sm text-ivory focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            />
          </label>
          <label className="space-y-1">
            <span className="text-muted block">Rendement min (%)</span>
            <input
              type="number"
              step="0.5"
              value={yieldMin}
              onChange={(e) => setYieldMin(e.target.value)}
              placeholder="7"
              className="tabular w-full rounded-md border border-border bg-bg px-3 py-2 text-sm text-ivory focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            />
          </label>
          <label className="space-y-1">
            <span className="text-muted block">Score signal min</span>
            <input
              type="number"
              value={scoreMin}
              onChange={(e) => setScoreMin(e.target.value)}
              placeholder="70"
              className="tabular w-full rounded-md border border-border bg-bg px-3 py-2 text-sm text-ivory focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            />
          </label>
          <label className="space-y-1">
            <span className="text-muted block">Ex-date max (jours)</span>
            <input
              type="number"
              value={exDateMax}
              onChange={(e) => setExDateMax(e.target.value)}
              placeholder="14"
              className="tabular w-full rounded-md border border-border bg-bg px-3 py-2 text-sm text-ivory focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            />
          </label>
        </div>
        <button
          type="submit"
          className="rounded-md bg-ivory text-bg px-4 py-2 text-xs font-medium transition-colors hover:bg-accent active:scale-[0.98]"
        >
          Enregistrer la règle
        </button>
      </form>

      {/* Tableau indicateurs courants */}
      <div className="overflow-x-auto">
        <h3 className="font-display text-xl font-medium text-ivory mb-3">Indicateurs courants</h3>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs text-muted font-medium">
              <th className="py-2.5 pr-3">Valeur</th>
              <th className="py-2.5 px-3 text-right">RSI(14)</th>
              <th className="py-2.5 px-3 text-right">Rendement</th>
              <th className="py-2.5 px-3 text-right">Score</th>
              <th className="py-2.5 pl-3 text-right">Prochain détachement</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/70">
            {snapshots.map((s) => (
              <tr key={s.code}>
                <td className="py-3 pr-3 font-medium text-ivory">{s.code}</td>
                <td className={`py-3 px-3 text-right tabular ${s.rsi14 != null && s.rsi14 <= 35 ? 'text-up' : s.rsi14 != null && s.rsi14 >= 70 ? 'text-down' : ''}`}>
                  {s.rsi14 != null ? s.rsi14.toFixed(1) : '—'}
                </td>
                <td className="py-3 px-3 text-right tabular">{s.yieldPct != null ? `${s.yieldPct.toFixed(2)} %` : '—'}</td>
                <td className="py-3 px-3 text-right tabular">{s.signalScore ?? '—'}</td>
                <td className="py-3 pl-3 text-right tabular text-muted">
                  {s.joursAvantExDate != null ? `J−${s.joursAvantExDate}` : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
