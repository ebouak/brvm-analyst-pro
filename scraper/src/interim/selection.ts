/**
 * Comptes intermédiaires — choix des publications et mise en lignes. PUR,
 * testé (tests/interim.test.ts). Les I/O vivent dans runInterim.ts.
 */
import { codePeriode, periodeDuLibelle, typePeriode, type PeriodeInterim } from './periode.js';
import type { ChiffresPeriode } from './extraction.js';

export interface PubInterim {
  id: string;
  code: string;
  libelle: string;
  date_publication: string;
  source_url: string;
}

export interface PubPeriode extends PubInterim {
  periode: PeriodeInterim;
}

/**
 * Attestation des commissaires aux comptes SEULE (« Attestation … sur le
 * rapport d'activités ») : la lettre des CAC, sans les chiffres. Les documents
 * combinés (« Rapport d'activités et Attestation… », « Attestation… et Rapport
 * d'activités ») contiennent le rapport et restent prioritaires.
 */
export function attestationSeule(libelle: string): boolean {
  return /attestation/i.test(libelle) && !/rapport\s+d.activit\S*\s+et\b|\bet\s+(?:le\s+)?rapport\s+d.activit/i.test(libelle);
}

/**
 * Une publication par (société, période) : le rapport d'activités d'abord,
 * une attestation seule en dernier, puis le plus récent.
 *
 * Correction du 2026-12-05 : `/activit/` donnait le même score au rapport et à
 * « Attestation des CAC sur le rapport d'activités » ; à date égale,
 * l'attestation l'emportait souvent. Elle était rejetée (« ni chiffre
 * d'affaires… ») et retentée chaque lundi, pendant que le rapport, qui porte
 * les chiffres, n'était jamais lu (STAC, ABJC, BNBC, SMBC, TTLC… au S1).
 */
export function choisirPublications(rows: PubInterim[], anneeMin: number): PubPeriode[] {
  const parCle = new Map<string, PubPeriode>();
  const score = (p: PubPeriode) => (attestationSeule(p.libelle) ? 0 : /activit/i.test(p.libelle) ? 2 : 1);
  for (const r of rows) {
    const periode = periodeDuLibelle(r.libelle);
    if (!periode || periode.annee < anneeMin || !r.source_url) continue;
    const cle = `${r.code}|${codePeriode(periode)}`;
    const cand: PubPeriode = { ...r, periode };
    const prev = parCle.get(cle);
    if (!prev || score(cand) > score(prev) || (score(cand) === score(prev) && cand.date_publication > prev.date_publication)) {
      parCle.set(cle, cand);
    }
  }
  // Plus ancienne d'abord : le rapport d'origine d'une période passe avant la
  // colonne comparative d'un rapport ultérieur.
  return [...parCle.values()].sort((a, b) => codePeriode(a.periode).localeCompare(codePeriode(b.periode)));
}

/**
 * Période lisible dans le NOM DU FICHIER d'une publication (même règle que le
 * libellé), ou null si le nom n'en dit rien (« rapport.pdf », attestation…).
 *   « …/20261030%20-%20Rapport%20d'activit%C3%A9s%20-%201er%20semestre%202026%20-%20NEI-CEDA%20CI.pdf » → 2026-S1
 *   « …/20261030_-_rapport_dactivites_-_3e_trimestre_2026_-_nei-ceda_ci.pdf »                          → 2026-T3
 */
export function periodeDuFichier(url: string | null | undefined): PeriodeInterim | null {
  if (!url) return null;
  let nom = url.split(/[?#]/)[0]!.split('/').pop() ?? '';
  try {
    nom = decodeURIComponent(nom);
  } catch {
    // nom mal encodé : on le lit tel quel
  }
  return periodeDuLibelle(nom.replace(/[_+]+/g, ' ').replace(/\.pdf$/i, ''));
}

/**
 * Le fichier contredit-il le libellé ? Vrai seulement si les DEUX périodes se
 * lisent et diffèrent : un fichier muet ne prouve rien.
 *
 * Constat du 2026-12-22 : en base, « Rapport d'activités - 3e trimestre 2026 -
 * NEI-CEDA CI » pointait vers le PDF du 1er semestre 2026 ; le LLM relisait
 * donc le semestre pour une cible T3. Une telle publication est écartée et
 * nommée au lieu d'être lue — la bonne période, elle, a sa propre ligne.
 */
export function fichierContredit(libelle: string, url: string | null | undefined): { libelle: string; fichier: string } | null {
  const pl = periodeDuLibelle(libelle);
  const pf = periodeDuFichier(url);
  if (!pl || !pf || codePeriode(pl) === codePeriode(pf)) return null;
  return { libelle: codePeriode(pl), fichier: codePeriode(pf) };
}

const entier = (v: number | null) => (v == null ? null : Math.round(v));

/** Lignes income / balance d'une colonne extraite (colonnes bigint : entiers). */
export function lignesInterim(code: string, periode: PeriodeInterim, c: ChiffresPeriode) {
  const base = { code, periode: codePeriode(periode), type_periode: typePeriode(periode.code) };
  const lsBilan =
    c.depots_clientele != null || c.credits_clientele != null
      ? { depots_clientele: entier(c.depots_clientele), credits_clientele: entier(c.credits_clientele) }
      : null;
  const income = {
    ...base,
    revenu_total: entier(c.revenu_total ?? c.pnb),
    resultat_exploitation: entier(c.resultat_exploitation),
    resultat_avant_impots: entier(c.resultat_avant_impots),
    resultat_net: entier(c.resultat_net),
    lignes_specifiques: c.pnb != null ? { pnb: entier(c.pnb) } : null,
  };
  const aBilan = c.total_actifs != null || c.total_capitaux_propres != null || lsBilan != null;
  const balance = aBilan
    ? {
        ...base,
        total_actifs: entier(c.total_actifs),
        total_capitaux_propres: entier(c.total_capitaux_propres),
        lignes_specifiques: lsBilan,
      }
    : null;
  return { income, balance };
}
