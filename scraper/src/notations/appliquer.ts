/**
 * Décide, pour une valeur, la notation à afficher d'après les notices
 * officielles lues (`notations_publiees`) — module PUR, testé.
 *
 * Règles :
 *  - la notice de référence est celle dont la `date_reference` est la plus
 *    récente (au MOIS ; à égalité, la plus tôt publiée — un relistage BDFIN
 *    du même fichier n'en fait pas une nouvelle notation) ;
 *  - on ne remplace que si la notice est d'un mois POSTÉRIEUR à la notation
 *    affichée, OU si la date affichée n'est pas fiable (voir `dateFiable`) ;
 *  - PRUDENCE (2026-11-30) : quand la date affichée n'est pas fiable, on ne
 *    remplace par une notice EXPIRÉE que si elle porte la MÊME note (seule la
 *    date est alors corrigée). Sinon on ne touche à rien : la note affichée
 *    peut venir d'une notation plus récente que la dernière notice en base, et
 *    la remplacer par une note périmée serait une régression (ABJC AA+ → A,
 *    FTSC, SCRC, UNLC dans le premier essai à blanc) ;
 *  - l'ancienne valeur n'est jamais perdue : elle est rangée dans `precedente`
 *    et en tête de l'historique (correction réversible).
 */
import { moisDe, type Agence } from './notice.js';

export interface NoticeEnBase {
  source_url: string;
  date_publication: string;
  agence: Agence;
  date_reference: string;
  note_lt: string;
  note_ct: string | null;
  perspective: string | null;
  /** Fin de validité (Bloomfield, 1er du dernier mois) ; null pour GCR. */
  fin_validite?: string | null;
}

export type NotationJson = Record<string, unknown>;

/** Libellés d'agence tels que l'interface les affiche déjà. */
const LIBELLE_AGENCE: Record<Agence, string> = { Bloomfield: 'BloomField Investment', GCR: 'GCR Ratings' };

/**
 * La date affichée est-elle digne de foi ? L'ancien parseur RichBourse prenait
 * la DATE DU JOUR quand la sienne était illisible : ses vraies dates tombent
 * toujours le 1er du mois (« juillet 2025 »). Une date RichBourse un autre jour
 * est donc une date de collecte, pas de notation (CIEC, ECOC, LNBB, SDSC :
 * « 2026-06-07 », jour du dernier passage).
 */
export function dateFiable(actuelle: NotationJson | null): boolean {
  const d = actuelle?.date_notation;
  if (typeof d !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
  const source = String(actuelle?.source_url ?? actuelle?.source ?? '');
  if (/richbourse/i.test(source) && !d.endsWith('-01')) return false;
  return true;
}

export function noticeDeReference(notices: readonly NoticeEnBase[]): NoticeEnBase | null {
  let ref: NoticeEnBase | null = null;
  for (const n of notices) {
    if (!ref) { ref = n; continue; }
    const m = moisDe(n.date_reference), mr = moisDe(ref.date_reference);
    if (m > mr || (m === mr && n.date_publication < ref.date_publication)) ref = n;
  }
  return ref;
}

/**
 * La notice est-elle encore en vigueur au jour donné ? Bloomfield : son mois de
 * fin n'est pas dépassé. GCR (sans période) : acte de moins de 12 mois.
 */
export function enVigueur(n: NoticeEnBase, aujourdhui: string): boolean {
  if (n.fin_validite) return moisDe(n.fin_validite) >= moisDe(aujourdhui);
  const limite = new Date(Date.parse(aujourdhui) - 365 * 86_400_000).toISOString().slice(0, 10);
  return n.date_reference >= limite;
}

export type Decision =
  | { action: 'a_verifier'; raison: string }
  | { action: 'inchange'; raison: string }
  | { action: 'remplacer'; raison: string; avant: NotationJson | null; apres: NotationJson };

function ligneHistorique(n: NoticeEnBase) {
  const persp = n.perspective ? ` perspective ${n.perspective}` : '';
  return {
    date_notation: n.date_reference,
    note: n.note_lt,
    perspective: n.perspective,
    long_terme: `${n.note_lt}${persp}`,
    court_terme: n.note_ct ? `${n.note_ct}${persp}` : null,
  };
}

export function deciderNotation(
  actuelle: NotationJson | null,
  notices: readonly NoticeEnBase[],
  aujourdhui: string = new Date().toISOString().slice(0, 10),
): Decision {
  const ref = noticeDeReference(notices);
  if (!ref) return { action: 'inchange', raison: 'aucune notice lue' };

  const fiable = dateFiable(actuelle);
  const dateActuelle = typeof actuelle?.date_notation === 'string' ? actuelle.date_notation : null;
  if (fiable && dateActuelle && moisDe(ref.date_reference) <= moisDe(dateActuelle)) {
    return { action: 'inchange', raison: `à jour (notice ${moisDe(ref.date_reference)} ≤ affichée ${moisDe(dateActuelle)})` };
  }
  const noteActuelle = typeof actuelle?.note === 'string' ? actuelle.note : null;
  if (!fiable && actuelle && !enVigueur(ref, aujourdhui) && noteActuelle !== ref.note_lt) {
    return {
      action: 'a_verifier',
      raison: `date affichée non fiable (${dateActuelle ?? 'absente'}) et dernière notice expirée (${moisDe(ref.date_reference)}, ${ref.note_lt} ≠ ${noteActuelle ?? '—'} affichée) : rien n'est remplacé`,
    };
  }

  const nouvelle = ligneHistorique(ref);
  const ancienneHistorique = Array.isArray(actuelle?.history) ? (actuelle!.history as Record<string, unknown>[]) : [];
  // L'historique ne garde que des dates fiables : une date de collecte n'y a pas sa place.
  const historique = [nouvelle, ...ancienneHistorique.filter((h) => {
    const d = h?.date_notation;
    return typeof d === 'string' && moisDe(d) !== moisDe(ref.date_reference) && (fiable || d !== dateActuelle);
  })].slice(0, 6);

  const { history: _h, precedente: _p, ...sansHistorique } = (actuelle ?? {}) as NotationJson;
  const apres: NotationJson = {
    agence: LIBELLE_AGENCE[ref.agence],
    note: ref.note_lt,
    perspective: ref.perspective,
    long_terme: nouvelle.long_terme,
    court_terme: nouvelle.court_terme,
    date_notation: ref.date_reference,
    source: 'notice-brvm',
    source_url: ref.source_url,
    date_publication: ref.date_publication,
    history: historique,
    // Valeur remplacée, gardée telle quelle : la correction se défait en la remettant.
    precedente: actuelle ? sansHistorique : null,
  };
  const raison = fiable
    ? `notice ${moisDe(ref.date_reference)} plus récente que l'affichée ${dateActuelle ? moisDe(dateActuelle) : '—'}`
    : `date affichée non fiable (${dateActuelle ?? 'absente'}) — remplacée par la notice ${moisDe(ref.date_reference)}`;
  return { action: 'remplacer', raison, avant: actuelle, apres };
}
