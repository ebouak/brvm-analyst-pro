import type { YieldRow } from './dividendYield';

/**
 * Réponse courte de la page citable « rendement du dividende », DÉRIVÉE du
 * tableau affiché. Aucune valeur n'y entre qui ne soit dans `rows`, `asOf` ou
 * `exerciceRef` : la réponse suit la donnée, elle ne peut plus la contredire
 * comme le faisait le `short_answer` saisi en base (resté en repli).
 */

const pct = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** 8.26 → « 8,26 % » (espace insécable avant le signe). */
export function fmtPct(n: number): string {
  return `${pct.format(n)} %`;
}

function fmtJour(iso: string): string {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

const NOMBRES = ['', 'la', 'les deux', 'les trois'];

function liste(items: string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} et ${items[items.length - 1]}`;
}

export function reponseRendement(d: {
  rows: YieldRow[];
  asOf: string | null;
  exerciceRef: number;
}): string | null {
  const { rows, asOf, exerciceRef } = d;
  if (!asOf || rows.length === 0) return null;

  const tete = rows.slice(0, 3);
  const n = tete.length;
  const cites = liste(tete.map((r) => `${r.nom} (${r.code}), ${fmtPct(r.rendementPct)}`));
  const sujet =
    n === 1
      ? `l'action BRVM au meilleur rendement du dividende net (exercice ${exerciceRef}) est`
      : `${NOMBRES[n]} actions BRVM au meilleur rendement du dividende net (exercice ${exerciceRef}) sont`;

  let texte = `Au ${fmtJour(asOf)}, ${sujet} ${cites}.`;

  if (rows.length > n) {
    const valeurs = rows.map((r) => r.rendementPct);
    const min = Math.min(...valeurs);
    const max = Math.max(...valeurs);
    texte += ` Sur les ${rows.length} actions ayant distribué au titre de l'exercice ${exerciceRef}, le rendement net va de ${fmtPct(min)} à ${fmtPct(max)}.`;
  }
  return texte;
}
