/**
 * Prévisionnel de dividendes & « Rente » du portefeuille — fonctions pures.
 *
 * Croise les positions réelles détenues avec les dividendes publiés dans
 * `dividends` (sans jamais inventer de montant). Respecte `base_fiscale` :
 * un dividende déjà `'net'` n'est jamais retaxé.
 */

export interface DividendRecord {
  code: string;
  exercice: number | null;
  ex_date: string | null;
  payment_date: string | null;
  montant: number;
  base_fiscale?: 'brut' | 'net' | 'inconnu' | null;
}

export interface PortfolioDividendPosition {
  code: string;
  quantite: number;
  pru: number;
  cours: number;
  isLiquidites?: boolean;
}

export interface LineDividendProjection {
  code: string;
  quantite: number;
  exerciceRef: number | null;
  montantUnitaire: number;
  baseFiscale: 'brut' | 'net' | 'inconnu';
  annuelBrut: number;
  annuelNet: number;
  yieldOnCostPct: number | null;
  yieldActuelPct: number | null;
  prochainMois: number | null; // 0..11
  derniereDateRef: string | null;
}

export interface MonthlyCashflowPoint {
  mois: number; // 0..11
  label: string; // 'Jan', 'Fév', ...
  brut: number;
  net: number;
  codes: string[];
}

export interface UpcomingDividendAlert {
  code: string;
  type: 'Détachement' | 'Paiement';
  date: string;
  joursRestants: number;
  montantTotalEstime: number;
  baseFiscale: 'brut' | 'net' | 'inconnu';
}

export interface PortfolioDividendProjection {
  annuelBrut: number;
  annuelNet: number;
  mensuelNetMoyen: number;
  yieldOnCostGlobalPct: number | null;
  yieldActuelGlobalPct: number | null;
  tauxIrvmPct: number;
  positionsCouvertes: number;
  positionsActions: number;
  lignes: LineDividendProjection[];
  calendrierMensuel: MonthlyCashflowPoint[];
  aVenir: UpcomingDividendAlert[];
}

const MOIS_LABELS = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sep', 'Oct', 'Nov', 'Déc'];

/** Calcule le montant net d'IRVM sans jamais retaxer un dividende déjà net. */
export function montantNetDividende(
  montant: number,
  baseFiscale: 'brut' | 'net' | 'inconnu' | null | undefined,
  tauxIrvmPct: number,
): number {
  if (!(montant > 0)) return 0;
  if (baseFiscale === 'net') return montant;
  const taux = Math.max(0, Math.min(50, tauxIrvmPct)) / 100;
  return montant * (1 - taux);
}

/** Retourne le dividende annuel de référence le plus récent pour chaque code. */
function referenceParCode(records: DividendRecord[]): Map<string, DividendRecord> {
  const sorted = [...records]
    .filter((r) => r.montant > 0)
    .sort((a, b) => {
      const exA = a.exercice ?? 0;
      const exB = b.exercice ?? 0;
      if (exB !== exA) return exB - exA;
      const dA = a.payment_date ?? a.ex_date ?? '';
      const dB = b.payment_date ?? b.ex_date ?? '';
      return dB.localeCompare(dA);
    });

  const map = new Map<string, DividendRecord>();
  for (const r of sorted) {
    if (!map.has(r.code)) map.set(r.code, r);
  }
  return map;
}

function diffDaysUtc(fromIso: string, toIso: string): number {
  const from = Date.parse(`${fromIso.slice(0, 10)}T00:00:00Z`);
  const to = Date.parse(`${toIso.slice(0, 10)}T00:00:00Z`);
  return Math.round((to - from) / 86_400_000);
}

function monthFromIso(iso: string | null): number | null {
  if (!iso || iso.length < 7) return null;
  const m = Number.parseInt(iso.slice(5, 7), 10);
  return m >= 1 && m <= 12 ? m - 1 : null;
}

export function projectPortfolioDividends(
  positions: PortfolioDividendPosition[],
  dividends: DividendRecord[],
  options: { tauxIrvmPct?: number; todayIso?: string } = {},
): PortfolioDividendProjection {
  const tauxIrvmPct = options.tauxIrvmPct ?? 12;
  const todayIso = (options.todayIso ?? new Date().toISOString().slice(0, 10)).slice(0, 10);

  const equities = positions.filter((p) => !p.isLiquidites && p.code !== 'LIQUIDITES' && p.quantite > 0);
  const refs = referenceParCode(dividends);

  const calendrierMensuel: MonthlyCashflowPoint[] = MOIS_LABELS.map((label, mois) => ({
    mois,
    label,
    brut: 0,
    net: 0,
    codes: [],
  }));

  const lignes: LineDividendProjection[] = [];
  let annuelBrut = 0;
  let annuelNet = 0;
  let totalInvesti = 0;
  let totalValeur = 0;
  let positionsCouvertes = 0;

  for (const p of equities) {
    totalInvesti += p.quantite * p.pru;
    totalValeur += p.quantite * p.cours;

    const ref = refs.get(p.code);
    if (!ref) continue;

    positionsCouvertes += 1;
    const baseFiscale = ref.base_fiscale ?? 'inconnu';
    const lineBrut = ref.montant * p.quantite;
    const lineNet = montantNetDividende(ref.montant, baseFiscale, tauxIrvmPct) * p.quantite;
    const derniereDateRef = ref.payment_date ?? ref.ex_date;
    const prochainMois = monthFromIso(derniereDateRef);

    annuelBrut += lineBrut;
    annuelNet += lineNet;

    if (prochainMois != null) {
      const slot = calendrierMensuel[prochainMois]!;
      slot.brut += lineBrut;
      slot.net += lineNet;
      if (!slot.codes.includes(p.code)) slot.codes.push(p.code);
    }

    const yieldOnCostPct = p.pru > 0 ? (montantNetDividende(ref.montant, baseFiscale, tauxIrvmPct) / p.pru) * 100 : null;
    const yieldActuelPct = p.cours > 0 ? (montantNetDividende(ref.montant, baseFiscale, tauxIrvmPct) / p.cours) * 100 : null;

    lignes.push({
      code: p.code,
      quantite: p.quantite,
      exerciceRef: ref.exercice,
      montantUnitaire: ref.montant,
      baseFiscale,
      annuelBrut: lineBrut,
      annuelNet: lineNet,
      yieldOnCostPct,
      yieldActuelPct,
      prochainMois,
      derniereDateRef,
    });
  }

  lignes.sort((a, b) => b.annuelNet - a.annuelNet);

  // Événements à venir sur les titres détenus.
  const qtyByCode = new Map(equities.map((p) => [p.code, p.quantite]));
  const aVenir: UpcomingDividendAlert[] = [];
  for (const d of dividends) {
    const qty = qtyByCode.get(d.code);
    if (!qty || !(d.montant > 0)) continue;
    const baseFiscale = d.base_fiscale ?? 'inconnu';
    const montantNetTotal = montantNetDividende(d.montant, baseFiscale, tauxIrvmPct) * qty;

    if (d.ex_date && d.ex_date >= todayIso) {
      aVenir.push({
        code: d.code,
        type: 'Détachement',
        date: d.ex_date,
        joursRestants: diffDaysUtc(todayIso, d.ex_date),
        montantTotalEstime: montantNetTotal,
        baseFiscale,
      });
    }
    if (d.payment_date && d.payment_date >= todayIso) {
      aVenir.push({
        code: d.code,
        type: 'Paiement',
        date: d.payment_date,
        joursRestants: diffDaysUtc(todayIso, d.payment_date),
        montantTotalEstime: montantNetTotal,
        baseFiscale,
      });
    }
  }
  aVenir.sort((a, b) => a.date.localeCompare(b.date));

  return {
    annuelBrut,
    annuelNet,
    mensuelNetMoyen: annuelNet / 12,
    yieldOnCostGlobalPct: totalInvesti > 0 ? (annuelNet / totalInvesti) * 100 : null,
    yieldActuelGlobalPct: totalValeur > 0 ? (annuelNet / totalValeur) * 100 : null,
    tauxIrvmPct,
    positionsCouvertes,
    positionsActions: equities.length,
    lignes,
    calendrierMensuel,
    aVenir,
  };
}
