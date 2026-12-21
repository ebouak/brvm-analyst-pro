/**
 * Bilan quotidien du contrôle de cohérence — module PUR, testé.
 *
 * Demande de l'exploitant (2026-11-30) : chaque jour, savoir ce qui est
 * NOUVEAU, ce qui PERSISTE, ce qui est RÉSOLU, et marquer URGENT ce qui dure
 * depuis plus de 7 jours. Une anomalie est identifiée par (valeur, règle) et
 * non par son message : le message porte des dates qui changent quand une
 * nouvelle notice paraît, sans que le problème soit un autre.
 */

export interface LigneAnomalie {
  code: string;
  regle: string;
  message: string;
  detectee_le: string;
  resolue_le: string | null;
}

export interface EntreeBilan {
  code: string;
  regle: string;
  message: string;
  /** Première détection connue de ce couple (valeur, règle), toutes lignes confondues. */
  depuis: string;
  jours: number;
}

export interface Bilan {
  date: string;
  total: number;
  nouvelles: EntreeBilan[];
  persistantes: EntreeBilan[];
  resolues: { code: string; regle: string }[];
  urgentes: EntreeBilan[];
}

export const SEUIL_URGENT_JOURS = 7;

const jours = (de: string, a: string) => Math.round((Date.parse(a) - Date.parse(de)) / 86_400_000);
const cle = (l: { code: string; regle: string }) => `${l.code}|${l.regle}`;

export function calculerBilan(lignes: readonly LigneAnomalie[], aujourdhui: string): Bilan {
  // Première détection par couple, sur tout l'historique fourni.
  const premiere = new Map<string, string>();
  for (const l of lignes) {
    const p = premiere.get(cle(l));
    if (!p || l.detectee_le < p) premiere.set(cle(l), l.detectee_le);
  }

  const ouvertes = new Map<string, LigneAnomalie>();
  for (const l of lignes) {
    if (l.resolue_le !== null) continue;
    const deja = ouvertes.get(cle(l));
    if (!deja || l.detectee_le > deja.detectee_le) ouvertes.set(cle(l), l);
  }

  const entrees: EntreeBilan[] = [...ouvertes.values()].map((l) => {
    const depuis = premiere.get(cle(l)) ?? l.detectee_le;
    return { code: l.code, regle: l.regle, message: l.message, depuis, jours: jours(depuis, aujourdhui) };
  });
  entrees.sort((a, b) => b.jours - a.jours || a.code.localeCompare(b.code));

  const resolues = new Map<string, { code: string; regle: string }>();
  for (const l of lignes) {
    if (l.resolue_le === aujourdhui && !ouvertes.has(cle(l))) resolues.set(cle(l), { code: l.code, regle: l.regle });
  }

  return {
    date: aujourdhui,
    total: entrees.length,
    nouvelles: entrees.filter((e) => e.jours === 0),
    persistantes: entrees.filter((e) => e.jours > 0),
    resolues: [...resolues.values()].sort((a, b) => a.code.localeCompare(b.code)),
    urgentes: entrees.filter((e) => e.jours > SEUIL_URGENT_JOURS),
  };
}

/** Texte Telegram court ; les messages complets restent dans /admin/coherence. */
export function texteBilan(b: Bilan): string {
  const ligne = (e: EntreeBilan) => `• ${e.code} — ${e.regle}${e.jours > 0 ? ` (depuis ${e.jours} j)` : ''}`;
  const parties = [
    `Contrôle de cohérence du ${b.date} : ${b.total} anomalie(s) ouverte(s).`,
    `Nouvelles : ${b.nouvelles.length} · persistantes : ${b.persistantes.length} · résolues ce jour : ${b.resolues.length} · URGENTES (> ${SEUIL_URGENT_JOURS} j) : ${b.urgentes.length}`,
  ];
  if (b.urgentes.length) parties.push('', 'URGENT', ...b.urgentes.slice(0, 15).map(ligne));
  if (b.nouvelles.length) parties.push('', 'Nouvelles', ...b.nouvelles.slice(0, 15).map(ligne));
  if (b.resolues.length) parties.push('', 'Résolues', ...b.resolues.slice(0, 15).map((r) => `• ${r.code} — ${r.regle}`));
  parties.push('', 'Détail : https://www.westbourse.com/admin/coherence');
  return parties.join('\n');
}

/** Ligne JSON finale (même forme que l'audit par agent). */
export function ligneJson(b: Bilan): string {
  return JSON.stringify({ total: b.total, nouvelles: b.nouvelles.length, resolues: b.resolues.length, urgentes: b.urgentes.length });
}
