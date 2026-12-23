'use client';

import { useEffect, useMemo, useState } from 'react';
import brvmSectors from '@/lib/brvmSectors.json';
import {
  normaliserCodeComparateur,
  type VueComparable,
} from '@/lib/academy/comparateur';
import type {
  ExempleCours,
  ExempleRendement,
  LectureTechnique,
  ratiosValeurs,
} from '@/lib/academy/donneesReelles';

type LigneRatio = ReturnType<typeof ratiosValeurs>['lignes'][number];
type LigneTechnique = LectureTechnique;

interface MesValeurs {
  connecte: boolean;
  portefeuille: string[];
  watchlist: string[];
}

type ResultatApi =
  | { vue: 'cours'; date: string | null; ligne: ExempleCours | null; manquant: boolean }
  | { vue: 'rendement'; date: string | null; ligne: ExempleRendement | null; manquant: boolean }
  | { vue: 'ratios'; date: string | null; ligne: LigneRatio | null; manquant: boolean }
  | { vue: 'technique'; date: string | null; ligne: LigneTechnique | null; manquant: boolean };

const TOUS_LES_CODES = Object.keys(brvmSectors as Record<string, string>).sort();

let mesValeursPromise: Promise<MesValeurs> | null = null;
function chargerMesValeurs(): Promise<MesValeurs> {
  if (!mesValeursPromise) {
    mesValeursPromise = fetch('/api/academy/mes-valeurs', { credentials: 'same-origin' })
      .then((r) => (r.ok ? (r.json() as Promise<MesValeurs>) : { connecte: false, portefeuille: [], watchlist: [] }))
      .catch(() => ({ connecte: false, portefeuille: [], watchlist: [] }));
  }
  return mesValeursPromise;
}

const fmtNombre = (n: number) => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(n);
const fmtPct = (n: number) => `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(n)} %`;
const fmtPctSigne = (n: number) =>
  `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1, signDisplay: 'exceptZero' }).format(n)} %`.replace('-', '−');
const fmtFois = (n: number | null) =>
  n == null ? '—' : `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 }).format(n)}x`;
const dateFr = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

const ZONE_RSI = {
  surachat: 'en surachat (≥ 70)',
  survente: 'en survente (≤ 30)',
  neutre: 'en zone neutre',
} as const;

export default function ComparateurMaValeur({
  vue,
  dejaAffiches = [],
}: {
  vue: VueComparable;
  dejaAffiches?: string[];
}) {
  const [mesValeurs, setMesValeurs] = useState<MesValeurs>({ connecte: false, portefeuille: [], watchlist: [] });
  const [code, setCode] = useState<string>('');
  const [chargement, setChargement] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [resultat, setResultat] = useState<ResultatApi | null>(null);

  useEffect(() => {
    let actif = true;
    chargerMesValeurs().then((d) => {
      if (actif) setMesValeurs(d);
    });
    return () => {
      actif = false;
    };
  }, []);

  const codesSet = useMemo(() => new Set(dejaAffiches.map((c) => c.toUpperCase())), [dejaAffiches]);

  const chargerValeur = async (cible: string) => {
    const net = normaliserCodeComparateur(cible);
    setCode(net);
    setErreur(null);
    setResultat(null);
    if (!net) {
      setResultat(null);
      return;
    }
    setChargement(true);
    try {
      const r = await fetch(`/api/academy/valeur?code=${encodeURIComponent(net)}&vue=${encodeURIComponent(vue)}`);
      if (!r.ok) {
        setResultat(null);
        setErreur('Données momentanément indisponibles pour cette valeur.');
        return;
      }
      const data = (await r.json()) as ResultatApi;
      setResultat(data);
    } catch {
      setResultat(null);
      setErreur('Impossible de joindre le serveur.');
    } finally {
      setChargement(false);
    }
  };

  const puces = useMemo(
    () => [
      ...mesValeurs.portefeuille.slice(0, 5).map((c) => ({ code: c, origine: 'Portefeuille' as const })),
      ...mesValeurs.watchlist.slice(0, 5).map((c) => ({ code: c, origine: 'Watchlist' as const })),
    ],
    [mesValeurs],
  );

  return (
    <div className="mt-4 rounded-xl border border-border bg-bg/40 p-3.5 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-semibold text-ivory">Tester sur une de mes valeurs</p>
          <p className="text-[11px] text-faint">
            Même calcul live sur la valeur de votre choix, sans quitter la leçon.
          </p>
        </div>

        <label className="flex items-center gap-2 text-xs text-muted">
          <span className="sr-only">Choisir une action BRVM</span>
          <select
            value={code}
            onChange={(e) => void chargerValeur(e.target.value)}
            className="min-h-9 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-ivory focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <option value="">Choisir une valeur BRVM…</option>
            {TOUS_LES_CODES.map((c) => (
              <option key={c} value={c}>
                {c}
                {codesSet.has(c) ? ' (déjà ci-dessus)' : ''}
              </option>
            ))}
          </select>
        </label>
      </div>

      {puces.length > 0 && (
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          {puces.map((p) => {
            const actif = code === p.code;
            return (
              <button
                key={`${p.origine}-${p.code}`}
                type="button"
                onClick={() => void chargerValeur(p.code)}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                  actif
                    ? 'bg-accent text-bg font-semibold'
                    : 'border border-border bg-surface text-muted hover:border-accent/50 hover:text-ivory'
                }`}
              >
                <span className="tabular">{p.code}</span>
                <span className={actif ? 'text-bg/80' : 'text-faint'}>· {p.origine}</span>
              </button>
            );
          })}
        </div>
      )}

      {chargement && (
        <p className="mt-3 text-xs text-faint" role="status">
          Calcul sur les dernières données BRVM…
        </p>
      )}

      {erreur && (
        <p className="mt-3 text-xs text-warn" role="alert">
          {erreur}
        </p>
      )}

      {!chargement && !erreur && resultat && (
        <div className="mt-3 rounded-lg border border-border/80 bg-surface p-3">
          {!resultat.ligne || resultat.manquant ? (
            <p className="text-xs text-muted">
              Aucune donnée exploitable aujourd’hui pour <strong className="text-ivory">{code}</strong> sur cet indicateur.
            </p>
          ) : (
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-xs font-semibold text-ivory">
                  {resultat.ligne.nom}{' '}
                  <span className="tabular font-normal text-faint">({resultat.ligne.code})</span>
                </p>
                {resultat.date && (
                  <span className="text-[11px] text-faint">Séance du {dateFr(resultat.date)}</span>
                )}
              </div>

              {resultat.vue === 'cours' && (
                <p className="tabular text-xs text-muted">
                  Cours : <strong className="text-ivory">{fmtNombre(resultat.ligne.cours)} FCFA</strong>
                </p>
              )}

              {resultat.vue === 'rendement' && (
                <div className="flex flex-wrap gap-x-4 gap-y-1 tabular text-xs text-muted">
                  <span>
                    Cours : <strong className="text-ivory">{fmtNombre(resultat.ligne.cours)} FCFA</strong>
                  </span>
                  <span>
                    Dernier dividende :{' '}
                    <strong className="text-ivory">
                      {fmtNombre(resultat.ligne.dividende)} FCFA{!resultat.ligne.baseNette ? '*' : ''}
                    </strong>{' '}
                    (ex. {resultat.ligne.exercice})
                  </span>
                  <span>
                    Rendement : <strong className="text-accent-ink">{fmtPct(resultat.ligne.rendementPct)}</strong>
                  </span>
                  {!resultat.ligne.baseNette && (
                    <span className="w-full text-[11px] text-faint">
                      * Base fiscale (brut ou net) non vérifiée sur ce montant.
                    </span>
                  )}
                </div>
              )}

              {resultat.vue === 'ratios' && (
                <div className="flex flex-wrap gap-x-4 gap-y-1 tabular text-xs text-muted">
                  <span>
                    Exercice : <strong className="text-ivory">{resultat.ligne.exercice}</strong>
                  </span>
                  <span>
                    BPA : <strong className="text-ivory">{fmtNombre(Math.round(resultat.ligne.bpa))} FCFA</strong>
                  </span>
                  <span>
                    PER : <strong className="text-accent-ink">{fmtFois(resultat.ligne.per)}</strong>
                  </span>
                  <span>
                    P/B : <strong className="text-ivory">{fmtFois(resultat.ligne.pb)}</strong>
                  </span>
                  <span>
                    ROE :{' '}
                    <strong className="text-ivory">
                      {resultat.ligne.roePct == null ? '—' : fmtPct(Math.round(resultat.ligne.roePct * 10) / 10)}
                    </strong>
                  </span>
                </div>
              )}

              {resultat.vue === 'technique' && (
                <div className="flex flex-wrap gap-x-4 gap-y-1 tabular text-xs text-muted">
                  <span>
                    Cours : <strong className="text-ivory">{fmtNombre(resultat.ligne.cours)} FCFA</strong>
                  </span>
                  <span>
                    MM20 : <strong className="text-ivory">{fmtNombre(Math.round(resultat.ligne.mm20))}</strong> (
                    {fmtPctSigne(resultat.ligne.ecart20Pct)})
                  </span>
                  <span>
                    MM50 : <strong className="text-ivory">{fmtNombre(Math.round(resultat.ligne.mm50))}</strong> (
                    {fmtPctSigne(resultat.ligne.ecart50Pct)})
                  </span>
                  <span>
                    RSI 14 : <strong className="text-accent-ink">{fmtNombre(Math.round(resultat.ligne.rsi14))}</strong>
                  </span>
                  <span className="w-full font-sans text-[11px] text-faint">
                    Lecture : cours {resultat.ligne.position} moyennes ; RSI {ZONE_RSI[resultat.ligne.zoneRsi]}. Description de la situation, pas un signal.
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
