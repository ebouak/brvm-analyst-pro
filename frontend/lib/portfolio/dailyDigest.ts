/**
 * Brief du soir personnalisé (Digest portefeuille) — fonctions pures.
 *
 * Produit un résumé structuré et un message texte prêt pour WhatsApp/Telegram
 * ou e-mail à partir des vraies données de séance.
 */

export interface DigestPositionRow {
  code: string;
  quantite: number;
  coursJour: number | null;
  coursPrecedent: number | null;
  variationPct: number | null;
}

export interface DigestSignalRow {
  code: string;
  signal: 'BUY' | 'HOLD' | 'SELL';
  scoreTotal: number;
}

export interface DigestEventRow {
  code: string;
  title: string;
  date: string;
}

export interface DailyDigestResult {
  dateSeance: string | null;
  valeurTotale: number;
  variationJourFcfa: number;
  variationJourPct: number | null;
  topLigne: { code: string; variationPct: number } | null;
  pireLigne: { code: string; variationPct: number } | null;
  signauxWatchlist: DigestSignalRow[];
  evenements: DigestEventRow[];
  texteWhatsapp: string;
}

const fmtFcfaLocal = (n: number) => `${n >= 0 ? '+' : ''}${Math.round(n).toLocaleString('fr-FR')} FCFA`;
const fmtPctLocal = (n: number) => `${n >= 0 ? '+' : ''}${n.toFixed(2)} %`;

export function buildPortfolioDailyDigest(input: {
  dateSeance: string | null;
  positions: DigestPositionRow[];
  signaux: DigestSignalRow[];
  evenements: DigestEventRow[];
}): DailyDigestResult {
  let valeurTotale = 0;
  let valeurVeille = 0;
  const perfLignes: Array<{ code: string; variationPct: number }> = [];

  for (const p of input.positions) {
    if (p.coursJour != null && p.quantite > 0) {
      valeurTotale += p.coursJour * p.quantite;
    }
    if (p.coursPrecedent != null && p.quantite > 0) {
      valeurVeille += p.coursPrecedent * p.quantite;
    }
    if (p.variationPct != null && Number.isFinite(p.variationPct)) {
      perfLignes.push({ code: p.code, variationPct: p.variationPct });
    }
  }

  const variationJourFcfa = valeurVeille > 0 ? valeurTotale - valeurVeille : 0;
  const variationJourPct = valeurVeille > 0 ? (variationJourFcfa / valeurVeille) * 100 : null;
  const tri = [...perfLignes].sort((a, b) => b.variationPct - a.variationPct);
  const topLigne = tri[0] ?? null;
  const pireLigne = tri.length > 1 ? tri[tri.length - 1]! : null;

  const dateLabel = input.dateSeance ?? new Date().toISOString().slice(0, 10);
  const lignes: string[] = [
    `*Brief portefeuille — ${dateLabel}*`,
    valeurVeille > 0
      ? `Séance : *${fmtFcfaLocal(variationJourFcfa)}* (${variationJourPct != null ? fmtPctLocal(variationJourPct) : '—'})`
      : `Valorisation : *${Math.round(valeurTotale).toLocaleString('fr-FR')} FCFA*`,
  ];

  if (perfLignes.length === 1 && topLigne) {
    lignes.push(`Ligne du jour : *${topLigne.code}* (${fmtPctLocal(topLigne.variationPct)})`);
  } else {
    if (topLigne) {
      lignes.push(`Meilleure ligne : *${topLigne.code}* (${fmtPctLocal(topLigne.variationPct)})`);
    }
    if (pireLigne) {
      lignes.push(`Moins bonne ligne : *${pireLigne.code}* (${fmtPctLocal(pireLigne.variationPct)})`);
    }
  }
  if (input.signaux.length > 0) {
    const resumeSig = input.signaux.slice(0, 3).map((s) => `${s.code} (${s.signal} · ${s.scoreTotal})`).join(', ');
    lignes.push(`Signaux : ${resumeSig}`);
  }
  if (input.evenements.length > 0) {
    lignes.push(`Actu : ${input.evenements[0]!.code} — ${input.evenements[0]!.title}`);
  }
  lignes.push('— WESTBOURSE');

  return {
    dateSeance: input.dateSeance,
    valeurTotale,
    variationJourFcfa,
    variationJourPct,
    topLigne,
    pireLigne,
    signauxWatchlist: input.signaux.slice(0, 5),
    evenements: input.evenements.slice(0, 3),
    texteWhatsapp: lignes.join('\n'),
  };
}
