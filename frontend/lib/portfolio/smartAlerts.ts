/**
 * Alertes composites multi-critères — fonctions pures.
 *
 * Permet de combiner des conditions techniques, dividende et échéances sur une
 * valeur (ex. RSI < 35 ET rendement > 7 %, ou détachement J-5).
 */

export interface SmartAlertSnapshot {
  code: string;
  cours: number | null;
  rsi14: number | null;
  yieldPct: number | null;
  signalScore: number | null;
  joursAvantExDate: number | null;
}

export interface SmartAlertCondition {
  rsiMax?: number;
  rsiMin?: number;
  yieldMinPct?: number;
  scoreMin?: number;
  joursExDateMax?: number;
}

export interface SmartAlertEvaluation {
  code: string;
  declenchee: boolean;
  raisons: string[];
}

export function evaluateSmartAlert(
  snap: SmartAlertSnapshot,
  cond: SmartAlertCondition,
): SmartAlertEvaluation {
  const raisons: string[] = [];
  let checks = 0;
  let matched = 0;

  if (cond.rsiMax != null) {
    checks += 1;
    if (snap.rsi14 != null && snap.rsi14 <= cond.rsiMax) {
      matched += 1;
      raisons.push(`RSI ${snap.rsi14.toFixed(1)} ≤ ${cond.rsiMax}`);
    }
  }
  if (cond.rsiMin != null) {
    checks += 1;
    if (snap.rsi14 != null && snap.rsi14 >= cond.rsiMin) {
      matched += 1;
      raisons.push(`RSI ${snap.rsi14.toFixed(1)} ≥ ${cond.rsiMin}`);
    }
  }
  if (cond.yieldMinPct != null) {
    checks += 1;
    if (snap.yieldPct != null && snap.yieldPct >= cond.yieldMinPct) {
      matched += 1;
      raisons.push(`Rendement ${snap.yieldPct.toFixed(2)} % ≥ ${cond.yieldMinPct} %`);
    }
  }
  if (cond.scoreMin != null) {
    checks += 1;
    if (snap.signalScore != null && snap.signalScore >= cond.scoreMin) {
      matched += 1;
      raisons.push(`Score ${snap.signalScore} ≥ ${cond.scoreMin}`);
    }
  }
  if (cond.joursExDateMax != null) {
    checks += 1;
    if (snap.joursAvantExDate != null && snap.joursAvantExDate >= 0 && snap.joursAvantExDate <= cond.joursExDateMax) {
      matched += 1;
      raisons.push(`Détachement dans ${snap.joursAvantExDate} j`);
    }
  }

  return {
    code: snap.code,
    declenchee: checks > 0 && matched === checks,
    raisons,
  };
}
