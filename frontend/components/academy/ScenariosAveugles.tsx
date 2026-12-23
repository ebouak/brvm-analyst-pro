'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, CheckCircle2, Eye, RotateCcw, XCircle } from 'lucide-react';
import {
  SCENARIOS_AVEUGLES,
  calculerBilanCalibration,
  parseEtatScenarios,
  type EtatScenarios,
  type NiveauConfiance,
} from '@/lib/academy/scenarios';

const STORAGE_KEY = 'wb_academy_scenarios_v1';
const NIVEAUX_CONFIANCE: readonly NiveauConfiance[] = [50, 70, 90];

export default function ScenariosAveugles() {
  const [etat, setEtat] = useState<EtatScenarios>({});
  const [hydrated, setHydrated] = useState(false);
  const [idx, setIdx] = useState(0);
  const [optionChoisie, setOptionChoisie] = useState<string | null>(null);
  const [confiance, setConfiance] = useState<NiveauConfiance>(70);

  useEffect(() => {
    try {
      setEtat(parseEtatScenarios(window.localStorage.getItem(STORAGE_KEY)));
    } catch {
      setEtat({});
    } finally {
      setHydrated(true);
    }
  }, []);

  const persister = useCallback((next: EtatScenarios) => {
    setEtat(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Navigation privée ou quota : l'état reste actif en mémoire.
    }
  }, []);

  const scenario = SCENARIOS_AVEUGLES[idx] ?? SCENARIOS_AVEUGLES[0]!;
  const reponseEnregistree = etat[scenario.id] ?? null;
  const bilan = useMemo(() => calculerBilanCalibration(SCENARIOS_AVEUGLES, etat), [etat]);

  const selectionnerScenario = (i: number) => {
    setIdx(i);
    setOptionChoisie(null);
    setConfiance(70);
  };

  const valider = () => {
    if (!optionChoisie) return;
    const correct = optionChoisie === scenario.bonneOptionId;
    persister({
      ...etat,
      [scenario.id]: {
        optionId: optionChoisie,
        confiance,
        correct,
        reponduLe: new Date().toISOString(),
      },
    });
  };

  const reinitialiser = () => {
    persister({});
    setOptionChoisie(null);
    setConfiance(70);
    setIdx(0);
  };

  const noteCalibration =
    bilan.repondus < 2
      ? 'Répondez à au moins 2 cas pour situer votre calibration.'
      : bilan.ecartCalibration >= 20
        ? 'Tendance à la surconfiance : votre certitude dépasse nettement votre taux de réussite.'
        : bilan.ecartCalibration <= -20
          ? 'Plutôt prudent : vous réussissez mieux que votre niveau de certitude affiché.'
          : 'Bonne calibration : votre certitude est proche de vos résultats réels.';

  return (
    <div className="space-y-6">
      {/* Tableau de calibration */}
      <section className="rounded-card border border-border bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-6 tabular">
            <div>
              <p className="text-xs text-faint">Scénarios joués</p>
              <p className="font-display text-2xl font-semibold text-ivory">
                {bilan.repondus} / {bilan.total}
              </p>
            </div>
            <div>
              <p className="text-xs text-faint">Taux de réussite</p>
              <p className="font-display text-2xl font-semibold text-up">
                {bilan.repondus > 0 ? `${bilan.tauxReussitePct} %` : '—'}
              </p>
            </div>
            <div>
              <p className="text-xs text-faint">Confiance moyenne</p>
              <p className="font-display text-2xl font-semibold text-accent-ink">
                {bilan.repondus > 0 ? `${bilan.confianceMoyennePct} %` : '—'}
              </p>
            </div>
          </div>

          {hydrated && bilan.repondus > 0 && (
            <button
              type="button"
              onClick={reinitialiser}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-muted hover:border-border-strong hover:text-ivory"
            >
              <RotateCcw size={13} aria-hidden />
              Recommencer
            </button>
          )}
        </div>
        <p className="mt-3 text-xs text-muted">{noteCalibration}</p>
      </section>

      {/* Sélecteur de scénarios */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {SCENARIOS_AVEUGLES.map((s, i) => {
          const rep = etat[s.id];
          const actif = i === idx;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => selectionnerScenario(i)}
              className={`flex flex-col rounded-xl border p-3.5 text-left transition ${
                actif
                  ? 'border-accent bg-accent/10'
                  : 'border-border bg-surface hover:border-border-strong'
              }`}
            >
              <div className="flex w-full items-center justify-between gap-2 text-[11px]">
                <span className="text-faint">{s.difficulte}</span>
                {rep ? (
                  rep.correct ? (
                    <span className="font-semibold text-up">Réussi</span>
                  ) : (
                    <span className="font-semibold text-down">À revoir</span>
                  )
                ) : (
                  <span className="text-faint">Cas {i + 1}</span>
                )}
              </div>
              <p className="mt-1.5 line-clamp-2 text-xs font-semibold text-ivory">{s.categorie}</p>
              <p className="mt-1 line-clamp-1 text-[11px] text-muted">
                {rep ? `${rep.correct ? '✓' : '×'} ${s.revelation.code}` : 'Société masquée'}
              </p>
            </button>
          );
        })}
      </div>

      {/* Carte du scénario actif */}
      <article className="rounded-card border border-border-strong bg-surface p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="rounded-full bg-accent/15 px-3 py-1 text-xs font-semibold text-accent-ink">
            {scenario.categorie} · {scenario.difficulte}
          </span>
          <span className="inline-flex items-center gap-1.5 text-xs text-faint">
            <Eye size={13} aria-hidden />
            {reponseEnregistree ? `Révélé : ${scenario.revelation.code}` : 'Mode à l’aveugle'}
          </span>
        </div>

        <h2 className="mt-4 font-display text-2xl font-semibold text-ivory sm:text-3xl">
          {scenario.titreAveugle}
        </h2>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-muted sm:text-base">
          {scenario.contexte}
        </p>

        {/* Indices factuels */}
        <dl className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {scenario.indices.map((indice) => (
            <div key={indice.label} className="rounded-xl border border-border bg-bg/50 p-3.5">
              <dt className="text-[11px] text-faint">{indice.label}</dt>
              <dd className="tabular mt-1 text-sm font-semibold text-ivory">{indice.valeur}</dd>
            </div>
          ))}
        </dl>

        {/* Question */}
        <div className="mt-7">
          <p className="text-sm font-semibold text-ivory sm:text-base">{scenario.question}</p>
          <div className="mt-3 space-y-2.5">
            {scenario.options.map((opt) => {
              const selectionnee = reponseEnregistree
                ? reponseEnregistree.optionId === opt.id
                : optionChoisie === opt.id;
              const estBonne = opt.id === scenario.bonneOptionId;

              let style = 'border-border bg-bg/40 hover:border-accent/50';
              if (reponseEnregistree) {
                if (estBonne) style = 'border-up/60 bg-up/10';
                else if (selectionnee) style = 'border-down/60 bg-down/10';
                else style = 'border-border/60 bg-bg/20 opacity-75';
              } else if (selectionnee) {
                style = 'border-accent bg-accent/15';
              }

              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={Boolean(reponseEnregistree)}
                  onClick={() => setOptionChoisie(opt.id)}
                  className={`w-full rounded-xl border p-4 text-left transition disabled:cursor-default ${style}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <span className="text-sm font-medium text-ivory">{opt.libelle}</span>
                    {reponseEnregistree && estBonne && (
                      <CheckCircle2 size={18} className="shrink-0 text-up" aria-hidden />
                    )}
                    {reponseEnregistree && selectionnee && !estBonne && (
                      <XCircle size={18} className="shrink-0 text-down" aria-hidden />
                    )}
                  </div>
                  {reponseEnregistree && (
                    <p className="mt-2 text-xs leading-relaxed text-muted">{opt.explication}</p>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Avant révélation : niveau de confiance + bouton révéler */}
        {!reponseEnregistree ? (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-muted">Votre niveau de certitude :</span>
              {NIVEAUX_CONFIANCE.map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setConfiance(n)}
                  className={`tabular rounded-full px-3 py-1 text-xs font-semibold transition ${
                    confiance === n
                      ? 'bg-ivory text-bg'
                      : 'border border-border bg-bg/50 text-muted hover:text-ivory'
                  }`}
                >
                  {n} %
                </button>
              ))}
            </div>

            <button
              type="button"
              disabled={!optionChoisie}
              onClick={valider}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-bg transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Valider et révéler le cas
              <ArrowRight size={15} aria-hidden />
            </button>
          </div>
        ) : (
          /* Révélation complète */
          <div className="mt-6 space-y-4 rounded-xl border border-accent/40 bg-accent/5 p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-display text-xl font-semibold text-ivory">
                {scenario.revelation.code} — {scenario.revelation.societe}
              </h3>
              <span className="text-xs text-accent-ink">{scenario.revelation.date}</span>
            </div>

            <p className="text-sm leading-relaxed text-ivory/90">{scenario.revelation.resume}</p>

            <dl className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              {scenario.revelation.chiffresCles.map((c) => (
                <div key={c.label} className="rounded-lg border border-border bg-surface p-3">
                  <dt className="text-[11px] text-faint">{c.label}</dt>
                  <dd className="tabular mt-0.5 text-xs font-semibold text-ivory">{c.valeur}</dd>
                </div>
              ))}
            </dl>

            <p className="border-l-2 border-accent pl-3 text-xs leading-relaxed text-muted">
              <strong className="text-ivory">À retenir :</strong> {scenario.revelation.lecon}
            </p>
            <p className="text-[11px] text-faint">{scenario.revelation.source}</p>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <Link
                href={scenario.revelation.lienLecon}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent-ink hover:underline"
              >
                {scenario.revelation.lienLeconLabel}
                <ArrowRight size={13} aria-hidden />
              </Link>

              {idx + 1 < SCENARIOS_AVEUGLES.length && (
                <button
                  type="button"
                  onClick={() => selectionnerScenario(idx + 1)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-bg transition hover:brightness-110"
                >
                  Scénario suivant
                  <ArrowRight size={14} aria-hidden />
                </button>
              )}
            </div>
          </div>
        )}
      </article>
    </div>
  );
}
