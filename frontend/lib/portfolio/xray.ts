/**
 * Radiographie « X-Ray » & Crash-test du portefeuille — fonctions pures.
 *
 * Réutilise `estimerSeances` (liquidité) et `concentrationHHI` / `cashRatio`
 * (métriques de risque) pour produire un diagnostic exploitable sans rien inventer.
 */

import { estimerSeances, PART_DE_MARCHE } from '@/lib/liquidite/estimateur';
import { concentrationHHI, cashRatio, type ComputedPosition } from './metrics';

export interface XRayPositionInput {
  code: string;
  quantite: number;
  pru: number;
  cours: number;
  valeur: number;
  secteur: string;
  pays?: string | null;
  beta1an?: number | null;
  valeurMoyenne30j?: number | null;
  signalScore?: number | null; // 0..100
  isLiquidites?: boolean;
}

export interface StressScenarioResult {
  id: string;
  label: string;
  chocMarchePct: number; // négatif, ex. -20
  perteEstimeeFcfa: number; // négatif
  perteEstimeePct: number; // négatif
  valeurApresChoc: number;
}

export interface LiquidityLineResult {
  code: string;
  valeur: number;
  seancesSortie: number | null;
  parSeance: number | null;
  statut: 'fluide' | 'modere' | 'tendu' | 'inconnu';
}

export interface XRayPriority {
  niveau: 'alerte' | 'attention' | 'info';
  titre: string;
  detail: string;
}

export interface PortfolioXRayResult {
  valeurTotale: number;
  valeurActions: number;
  partCashPct: number;
  hhi: number;
  betaPondere: number | null;
  nbTitresBetaReel: number;
  scoreSante: number | null; // 0..100 pondéré par les scores signaux
  scenarios: StressScenarioResult[];
  liquiditeLignes: LiquidityLineResult[];
  seancesSortieMax: number | null;
  paysBreakdown: Array<{ pays: string; valeur: number; pct: number }>;
  secteursBreakdown: Array<{ secteur: string; valeur: number; pct: number }>;
  priorites: XRayPriority[];
}

const DEFAULT_SCENARIOS = [
  { id: 'correction', label: 'Correction (−10 %)', chocMarchePct: -10 },
  { id: 'bear', label: 'Marché baissier (−20 %)', chocMarchePct: -20 },
  { id: 'krach', label: 'Crise sévère (−35 %)', chocMarchePct: -35 },
];

export function computePortfolioXRay(
  positions: XRayPositionInput[],
  partMarche = PART_DE_MARCHE,
): PortfolioXRayResult {
  const computed: ComputedPosition[] = positions.map((p) => ({
    code: p.code,
    secteur: p.secteur,
    quantite: p.quantite,
    prix_entree: p.pru,
    last: p.cours,
    is_liquidites: p.isLiquidites,
    cost: p.isLiquidites ? p.pru : p.quantite * p.pru,
    value: p.valeur,
    pnl: p.isLiquidites ? 0 : p.valeur - p.quantite * p.pru,
    pnlPct: null,
    ponderation: 0,
  }));

  const valeurTotale = positions.reduce((s, p) => s + Math.max(0, p.valeur), 0);
  const equities = positions.filter((p) => !p.isLiquidites && p.code !== 'LIQUIDITES' && p.valeur > 0);
  const valeurActions = equities.reduce((s, p) => s + p.valeur, 0);
  const partCashPct = cashRatio(computed) * 100;
  const hhi = concentrationHHI(computed);

  // Beta pondéré (repli 1.0 si absent pour le crash-test, mais compté séparément)
  let nbTitresBetaReel = 0;
  let betaSomme = 0;
  for (const p of equities) {
    const beta = p.beta1an != null && Number.isFinite(p.beta1an) && p.beta1an > 0 ? p.beta1an : null;
    if (beta != null) nbTitresBetaReel += 1;
    betaSomme += (p.valeur / (valeurActions || 1)) * (beta ?? 1);
  }
  const betaPondere = valeurActions > 0 ? betaSomme : null;

  // Crash-test (liquidités intactes)
  const scenarios: StressScenarioResult[] = DEFAULT_SCENARIOS.map((sc) => {
    const perteActions = equities.reduce((sum, p) => {
      const beta = p.beta1an != null && Number.isFinite(p.beta1an) && p.beta1an > 0 ? p.beta1an : 1;
      const chocLigne = Math.max(-0.9, (sc.chocMarchePct / 100) * beta);
      return sum + p.valeur * chocLigne;
    }, 0);
    const valeurApresChoc = Math.max(0, valeurTotale + perteActions);
    const perteEstimeePct = valeurTotale > 0 ? (perteActions / valeurTotale) * 100 : 0;
    return {
      id: sc.id,
      label: sc.label,
      chocMarchePct: sc.chocMarchePct,
      perteEstimeeFcfa: perteActions,
      perteEstimeePct,
      valeurApresChoc,
    };
  });

  // Liquidité de sortie par ligne
  const liquiditeLignes: LiquidityLineResult[] = equities
    .map((p) => {
      const est = estimerSeances(p.valeur, p.valeurMoyenne30j ?? null, partMarche);
      let statut: LiquidityLineResult['statut'] = 'inconnu';
      if (est) {
        if (est.seances <= 2) statut = 'fluide';
        else if (est.seances <= 10) statut = 'modere';
        else statut = 'tendu';
      }
      return {
        code: p.code,
        valeur: p.valeur,
        seancesSortie: est?.seances ?? null,
        parSeance: est?.parSeance ?? null,
        statut,
      };
    })
    .sort((a, b) => (b.seancesSortie ?? -1) - (a.seancesSortie ?? -1));

  const seancesConnues = liquiditeLignes.map((l) => l.seancesSortie).filter((n): n is number => n != null);
  const seancesSortieMax = seancesConnues.length ? Math.max(...seancesConnues) : null;

  // Score de santé global (moyenne pondérée des scores signaux connus)
  let scorePondereNum = 0;
  let scorePondereDen = 0;
  for (const p of equities) {
    if (p.signalScore != null && Number.isFinite(p.signalScore)) {
      scorePondereNum += p.signalScore * p.valeur;
      scorePondereDen += p.valeur;
    }
  }
  const scoreSante = scorePondereDen > 0 ? Math.round(scorePondereNum / scorePondereDen) : null;

  // Répartition géographique et sectorielle
  const paysMap = new Map<string, number>();
  const secMap = new Map<string, number>();
  for (const p of positions) {
    if (!(p.valeur > 0)) continue;
    const pays = p.isLiquidites || p.code === 'LIQUIDITES' ? 'Liquidités' : (p.pays?.trim() || 'Non renseigné');
    paysMap.set(pays, (paysMap.get(pays) ?? 0) + p.valeur);
    const sec = p.isLiquidites || p.code === 'LIQUIDITES' ? 'Liquidités' : (p.secteur || 'Autres');
    secMap.set(sec, (secMap.get(sec) ?? 0) + p.valeur);
  }
  const paysBreakdown = [...paysMap.entries()]
    .map(([pays, valeur]) => ({ pays, valeur, pct: valeurTotale > 0 ? (valeur / valeurTotale) * 100 : 0 }))
    .sort((a, b) => b.valeur - a.valeur);
  const secteursBreakdown = [...secMap.entries()]
    .map(([secteur, valeur]) => ({ secteur, valeur, pct: valeurTotale > 0 ? (valeur / valeurTotale) * 100 : 0 }))
    .sort((a, b) => b.valeur - a.valeur);

  // 3 priorités d'action dérivées des métriques réelles
  const priorites: XRayPriority[] = [];
  if (hhi > 0.25 && equities.length > 1) {
    priorites.push({
      niveau: 'alerte',
      titre: 'Concentration élevée',
      detail: `HHI à ${hhi.toFixed(2)} (> 0,25). Envisagez de renforcer les lignes moins exposées pour lisser le risque.`,
    });
  }
  const topLine = [...equities].sort((a, b) => b.valeur - a.valeur)[0];
  if (topLine && valeurTotale > 0 && topLine.valeur / valeurTotale > 0.35) {
    priorites.push({
      niveau: 'alerte',
      titre: `${topLine.code} pèse ${((topLine.valeur / valeurTotale) * 100).toFixed(0)} %`,
      detail: 'Une seule valeur représente plus d’un tiers du portefeuille.',
    });
  }
  const tendues = liquiditeLignes.filter((l) => l.statut === 'tendu');
  if (tendues.length > 0) {
    priorites.push({
      niveau: 'attention',
      titre: `${tendues.length} ligne${tendues.length > 1 ? 's' : ''} lente${tendues.length > 1 ? 's' : ''} à céder`,
      detail: `${tendues.map((t) => `${t.code} (${t.seancesSortie} séances)`).join(', ')} au seuil de 20 % des échanges moyens.`,
    });
  }
  if (partCashPct < 5 && equities.length > 0) {
    priorites.push({
      niveau: 'info',
      titre: 'Poche de liquidités faible',
      detail: `${partCashPct.toFixed(1)} % en cash. Une réserve facilite les rachats sur repli.`,
    });
  }
  if (priorites.length === 0 && equities.length > 0) {
    priorites.push({
      niveau: 'info',
      titre: 'Équilibre global sain',
      detail: 'Aucune alerte majeure de concentration ou de liquidité détectée sur vos positions actuelles.',
    });
  }

  return {
    valeurTotale,
    valeurActions,
    partCashPct,
    hhi,
    betaPondere,
    nbTitresBetaReel,
    scoreSante,
    scenarios,
    liquiditeLignes,
    seancesSortieMax,
    paysBreakdown,
    secteursBreakdown,
    priorites: priorites.slice(0, 3),
  };
}
