import { fmtFcfa, fmtNumber, fmtPctSigne } from '@/lib/format';
import type { DividendeSource } from './agenda';
import type { DividendeConnu } from './chargement';
import type { LiquiditeSource } from './liquiditeBloc';

export type CategorieScanner = 'volume' | 'dividende' | 'mouvement';

export interface ObservationScanner {
  code: string;
  designation: string | null;
  secteur: string | null;
  cours: number;
  variationPct: number | null;
  sparkline: number[];
  categorie: CategorieScanner;
  badge: string;
  detail: string;
  scoreTri: number;
  valeurEchangee: number | null;
}

export interface KpiMarcheScanner {
  brvmcValeur: number | null;
  brvmcVariation: number | null;
  brvmcSerie: number[];
  valeurTransactions: number | null;
  variationTransactionsPct: number | null;
  rendementMedianPct: number | null;
  nbPayeursDividende: number;
  nbActives: number;
  totalCotees: number;
  nbObservations: number;
}

export interface ResultatScanner {
  kpis: KpiMarcheScanner;
  observations: ObservationScanner[];
  comptes: Record<CategorieScanner, number>;
}

export interface ActionScannerInput {
  code: string;
  designation: string | null;
  cours_jour: number | null;
  variation_pct: number | null;
  volume: number | null;
  valeur_echangee: number | null;
}

export interface CalculScannerInput {
  aujourdhui: string;
  actions: ActionScannerInput[];
  secteursParCode: Record<string, string | null>;
  sparklines: Record<string, number[]>;
  liquidite: LiquiditeSource[];
  dividendes30j: DividendeSource[];
  derniersDividendes: Record<string, DividendeConnu>;
  brvmcValeur: number | null;
  brvmcVariation: number | null;
  brvmcSerie: number[];
  valeurTransactions: number | null;
  valeurTransactionsVeille: number | null;
}

const MS_JOUR = 86_400_000;
const ISO = /^\d{4}-\d{2}-\d{2}$/;

function joursEntre(debutIso: string, finIso: string): number | null {
  if (!ISO.test(debutIso) || !ISO.test(finIso)) return null;
  const a = Date.parse(`${debutIso}T00:00:00Z`);
  const b = Date.parse(`${finIso}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.round((b - a) / MS_JOUR);
}

/**
 * Scanner factuel de la séance BRVM (aucune recommandation d'investissement).
 * Croise volumes vs moyenne 30 j, prochains détachements (< 30 j) et bornes 20 séances.
 */
export function calculerScannerSeance(input: CalculScannerInput): ResultatScanner {
  const actionParCode = new Map<string, ActionScannerInput>();
  for (const a of input.actions) {
    actionParCode.set(a.code.trim().toUpperCase(), a);
  }

  const liqParCode = new Map<string, LiquiditeSource>();
  for (const l of input.liquidite) {
    liqParCode.set(l.code.trim().toUpperCase(), l);
  }

  // 1) Volumes inhabituels (>= 1.8x moyenne 30 j)
  const obsVolume: ObservationScanner[] = [];
  for (const a of input.actions) {
    const code = a.code.trim().toUpperCase();
    const cours = Number(a.cours_jour ?? 0);
    const valJour = Number(a.valeur_echangee ?? 0);
    const moy30 = Number(liqParCode.get(code)?.valeur_moyenne_30j ?? 0);
    if (cours <= 0 || valJour <= 0 || moy30 <= 0) continue;
    const ratio = valJour / moy30;
    if (ratio < 1.8) continue;
    obsVolume.push({
      code,
      designation: a.designation,
      secteur: input.secteursParCode[code] ?? null,
      cours,
      variationPct: a.variation_pct != null && Number.isFinite(Number(a.variation_pct)) ? Number(a.variation_pct) : null,
      sparkline: input.sparklines[code] ?? [],
      categorie: 'volume',
      badge: `×${fmtNumber(ratio, 1)} vol. 30 j`,
      detail: `${fmtFcfa(valJour)} FCFA échangés`,
      scoreTri: ratio * 10,
      valeurEchangee: valJour,
    });
  }
  obsVolume.sort((x, y) => y.scoreTri - x.scoreTri);
  const topVolume = obsVolume.slice(0, 6);

  // 2) Ex-dividendes dans les 30 prochains jours
  const obsDividende: ObservationScanner[] = [];
  const vuDiv = new Set<string>();
  for (const d of input.dividendes30j) {
    const code = d.code.trim().toUpperCase();
    if (!code || vuDiv.has(code) || !d.ex_date || !d.montant || d.montant <= 0) continue;
    const j = joursEntre(input.aujourdhui, d.ex_date);
    if (j == null || j < 0 || j > 30) continue;
    const a = actionParCode.get(code);
    const cours = Number(a?.cours_jour ?? 0);
    if (!a || cours <= 0) continue;
    vuDiv.add(code);
    const rdt = (Number(d.montant) / cours) * 100;
    obsDividende.push({
      code,
      designation: a.designation,
      secteur: input.secteursParCode[code] ?? null,
      cours,
      variationPct: a.variation_pct != null && Number.isFinite(Number(a.variation_pct)) ? Number(a.variation_pct) : null,
      sparkline: input.sparklines[code] ?? [],
      categorie: 'dividende',
      badge: j === 0 ? 'Ex-div aujourd’hui' : `Ex-div J-${j}`,
      detail: `${fmtFcfa(d.montant)} FCFA (${fmtNumber(rdt, 1)} %)`,
      scoreTri: 40 - j + Math.min(15, rdt),
      valeurEchangee: a.valeur_echangee != null ? Number(a.valeur_echangee) : null,
    });
  }
  obsDividende.sort((x, y) => y.scoreTri - x.scoreTri);
  const topDividende = obsDividende.slice(0, 6);

  // 3) Bornes / mouvements marquants sur 20 séances
  const obsMouvement: ObservationScanner[] = [];
  for (const a of input.actions) {
    const code = a.code.trim().toUpperCase();
    const cours = Number(a.cours_jour ?? 0);
    const varPct = a.variation_pct != null ? Number(a.variation_pct) : null;
    const sp = input.sparklines[code] ?? [];
    if (cours <= 0 || varPct == null || !Number.isFinite(varPct) || sp.length < 5) continue;
    const max20 = Math.max(...sp);
    const min20 = Math.min(...sp);
    if (cours >= max20 * 0.995 && varPct >= 2.0) {
      obsMouvement.push({
        code,
        designation: a.designation,
        secteur: input.secteursParCode[code] ?? null,
        cours,
        variationPct: varPct,
        sparkline: sp,
        categorie: 'mouvement',
        badge: 'Plus haut 20 j',
        detail: `Sommet 20 séances (${fmtPctSigne(varPct)})`,
        scoreTri: Math.abs(varPct) * 3,
        valeurEchangee: a.valeur_echangee != null ? Number(a.valeur_echangee) : null,
      });
    } else if (cours <= min20 * 1.005 && varPct <= -1.5) {
      obsMouvement.push({
        code,
        designation: a.designation,
        secteur: input.secteursParCode[code] ?? null,
        cours,
        variationPct: varPct,
        sparkline: sp,
        categorie: 'mouvement',
        badge: 'Plus bas 20 j',
        detail: `Plancher 20 séances (${fmtPctSigne(varPct)})`,
        scoreTri: Math.abs(varPct) * 3,
        valeurEchangee: a.valeur_echangee != null ? Number(a.valeur_echangee) : null,
      });
    }
  }
  obsMouvement.sort((x, y) => y.scoreTri - x.scoreTri);
  const topMouvement = obsMouvement.slice(0, 6);

  const observations = [...topVolume, ...topDividende, ...topMouvement];

  // Rendement dividende médian des valeurs payeuses valides
  const rendements: number[] = [];
  for (const a of input.actions) {
    const code = a.code.trim().toUpperCase();
    const cours = Number(a.cours_jour ?? 0);
    const div = input.derniersDividendes[code];
    if (cours <= 0 || !div || div.montant <= 0) continue;
    const rdt = (div.montant / cours) * 100;
    if (rdt > 0 && rdt < 35) rendements.push(rdt);
  }
  rendements.sort((a, b) => a - b);
  const rendementMedianPct =
    rendements.length === 0
      ? null
      : rendements.length % 2 === 1
        ? rendements[(rendements.length - 1) / 2]!
        : (rendements[rendements.length / 2 - 1]! + rendements[rendements.length / 2]!) / 2;

  const variationTransactionsPct =
    input.valeurTransactions != null &&
    input.valeurTransactionsVeille != null &&
    input.valeurTransactionsVeille > 0
      ? ((input.valeurTransactions - input.valeurTransactionsVeille) / input.valeurTransactionsVeille) * 100
      : null;

  const nbActives = input.actions.filter((a) => (a.volume ?? 0) > 0).length;
  const codesUniques = new Set(observations.map((o) => o.code));

  return {
    kpis: {
      brvmcValeur: input.brvmcValeur,
      brvmcVariation: input.brvmcVariation,
      brvmcSerie: input.brvmcSerie,
      valeurTransactions: input.valeurTransactions,
      variationTransactionsPct,
      rendementMedianPct,
      nbPayeursDividende: rendements.length,
      nbActives,
      totalCotees: input.actions.length,
      nbObservations: codesUniques.size,
    },
    observations,
    comptes: {
      volume: topVolume.length,
      dividende: topDividende.length,
      mouvement: topMouvement.length,
    },
  };
}
