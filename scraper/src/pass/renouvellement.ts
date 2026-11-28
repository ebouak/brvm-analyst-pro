/**
 * Renouvellement assisté (spec docs/superpowers/specs/2026-11-28-renouvellement-assiste-design.md),
 * côté job `pass` : règles pures et messages. Aucun prélèvement : on envoie un lien.
 * Les règles d'état sont aussi dans frontend/lib/billing/renouvellement.ts (deux paquets) :
 * à corriger des deux côtés.
 */

export interface LigneRenouvellement {
  user_id: string;
  actif: boolean;
  pause_jusqu_au: string | null;
  reprise_envoyee_le: string | null;
}

const echapper = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const dateLongue = (iso: string) =>
  new Date(`${iso.slice(0, 10)}T00:00:00Z`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

/** Pas de rappel quand une pause court jusqu'à l'échéance ou au-delà. */
export function rappelSuspendu(r: LigneRenouvellement | undefined, echeance: string): boolean {
  return Boolean(r?.actif && r.pause_jusqu_au && r.pause_jusqu_au >= echeance.slice(0, 10));
}

/** Pauses terminées dont la reprise n'a pas encore été envoyée (un seul message). */
export function aReprendre(lignes: readonly LigneRenouvellement[], aujourdhui: string): LigneRenouvellement[] {
  return lignes.filter((l) => l.actif && l.pause_jusqu_au && l.pause_jusqu_au <= aujourdhui && !l.reprise_envoyee_le);
}

export function composerRappelAssiste(p: { plan: string; echeance: string; lien: string }) {
  const date = dateLongue(p.echeance);
  const sujet = `Votre renouvellement ${p.plan} WestBourse est prêt`;
  const texte = [
    `Comme vous l’avez demandé, voici votre renouvellement : votre formule ${p.plan} se termine le ${date}.`,
    'Rien n’est prélevé sans votre validation. Pour continuer sans interruption, réglez depuis votre compte :',
    p.lien,
    'Vous pouvez arrêter le renouvellement assisté à tout moment depuis la même page.',
  ].join('\n\n');
  const html = `<p>Comme vous l’avez demandé, voici votre renouvellement : votre formule ${echapper(p.plan)} se termine le ${date}.</p>
<p>Rien n’est prélevé sans votre validation. Pour continuer sans interruption, réglez depuis votre compte :</p>
<p><a href="${echapper(p.lien)}">Renouveler ma formule</a></p>
<p>Vous pouvez arrêter le renouvellement assisté à tout moment depuis la même page.</p>`;
  return { sujet, texte, html };
}

export function composerReprise(p: { lien: string }) {
  const sujet = 'Votre pause WestBourse est terminée';
  const texte = [
    'La pause de votre renouvellement assisté est terminée.',
    'Pour reprendre votre abonnement, réglez depuis votre compte (rien n’est prélevé sans votre validation) :',
    p.lien,
    'Si vous ne souhaitez plus recevoir ces messages, arrêtez le renouvellement depuis la même page.',
  ].join('\n\n');
  const html = `<p>La pause de votre renouvellement assisté est terminée.</p>
<p>Pour reprendre votre abonnement, réglez depuis votre compte (rien n’est prélevé sans votre validation) :</p>
<p><a href="${echapper(p.lien)}">Reprendre mon abonnement</a></p>
<p>Si vous ne souhaitez plus recevoir ces messages, arrêtez le renouvellement depuis la même page.</p>`;
  return { sujet, texte, html };
}
