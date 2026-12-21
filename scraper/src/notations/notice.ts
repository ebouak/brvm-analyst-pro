/**
 * Lecture d'une NOTICE OFFICIELLE de notation (PDF publié par la BRVM, rangé
 * dans `publications` par le scraper BDFIN) — module pur, testé sur des
 * notices réelles (tests/fixtures/notations).
 *
 * POURQUOI CE MODULE (2026-11-30). La notation affichée venait de RichBourse,
 * qui refuse les robots depuis le 2026-11-06 ; l'ingestion n'était planifiée
 * nulle part et s'était arrêtée le 2026-06-07. Pendant ce temps, la BRVM
 * publiait les nouvelles notices — déjà en base, jamais lues. Le contrôle de
 * cohérence le voyait, mais comparait un MOIS DE NOTATION à une DATE DE MISE
 * EN LIGNE : une même notation, publiée trois mois plus tard, passait pour une
 * notation plus récente (SPHC, NSBC, BOAS…).
 *
 * LECTURE PAR POSITION, JAMAIS PAR LE TEXTE BRUT. Dans la notice LNBB
 * d'octobre 2026, le texte brut donne « A1- A+ » sur la ligne long terme : la
 * note « A+ » y est coupée en « A » et « + », et la colonne voisine (note
 * précédente) se colle derrière. Seule l'abscisse des colonnes « Note actu » /
 * « Note préc. » dit quelle note est laquelle.
 *
 * Deux formats :
 *  - Bloomfield : « Fiche de notation financière », période « Validité : juin
 *    2026 à mai 2027 », tableau Note actu / Note préc. / Date d'exp. /
 *    Perspective. La date de référence est le DÉBUT de la période — c'est ce
 *    que le site appelle « date de notation » (« notée en juin 2026 »).
 *  - GCR : communiqué « Dakar, le 30 septembre 2026 — GCR … affirme … » et un
 *    tableau « Régionale A+ (WU) Stable ». La date de référence est celle de
 *    l'acte de notation.
 *
 * Tout ce qui ne se lit pas avec certitude rend une ERREUR NOMMÉE : on ne
 * devine jamais une note ni une date (l'ancien parseur prenait la date du jour
 * quand la sienne était illisible : quatre valeurs ont affiché « juin 2026 »).
 */
import type { FragmentPdf } from '../carnet/parse.js';

export type Agence = 'Bloomfield' | 'GCR';

export interface NoticeLue {
  agence: Agence;
  /** Date comparable à `notation_json.date_notation` : début de validité (Bloomfield) ou date de l'acte (GCR). */
  date_reference: string;
  debut_validite: string | null;
  fin_validite: string | null;
  date_acte: string | null;
  note_lt: string;
  note_lt_precedente: string | null;
  note_ct: string | null;
  perspective: string | null;
}

export type LectureNotice = { ok: true; notice: NoticeLue } | { ok: false; erreur: string };

const MOIS: Record<string, number> = {
  janvier: 1, fevrier: 2, mars: 3, avril: 4, mai: 5, juin: 6, juillet: 7,
  aout: 8, septembre: 9, octobre: 10, novembre: 11, decembre: 12,
};

/** Note de long terme : AAA … D, avec + ou -. Jamais de chiffre. */
const NOTE_LT = /^(AAA|AA|A|BBB|BB|B|CCC|CC|C|D)[+-]?$/;
/** Note de court terme : A1+, A1, A1-, A2, A3 — porte un chiffre, ce qui la distingue. */
const NOTE_CT = /^A[1-3][+-]?$/;
const PERSPECTIVES = ['stable', 'positive', 'negative', 'en evolution', 'evolutive'];

function sansAccents(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

function iso(annee: number, mois: number, jour = 1): string | null {
  if (!(annee >= 2000 && annee <= 2100 && mois >= 1 && mois <= 12 && jour >= 1 && jour <= 31)) return null;
  const s = new Date(Date.UTC(annee, mois - 1, jour)).toISOString().slice(0, 10);
  return s.slice(8, 10) === String(jour).padStart(2, '0') ? s : null;
}

/** Lignes de la page, du haut vers le bas ; fragments d'une ligne triés par abscisse. */
function lignes(fragments: readonly FragmentPdf[], tolerance = 2.5): FragmentPdf[][] {
  const tries = [...fragments].sort((a, b) => b.y - a.y || a.x - b.x);
  const out: FragmentPdf[][] = [];
  for (const f of tries) {
    const l = out[out.length - 1];
    if (l && Math.abs(l[0]!.y - f.y) <= tolerance) l.push(f);
    else out.push([f]);
  }
  return out.map((l) => l.sort((a, b) => a.x - b.x));
}

function texteDePage(fragments: readonly FragmentPdf[]): string {
  return lignes(fragments).map((l) => l.map((f) => f.texte.trim()).join(' ')).join('\n');
}

/* ───────────────────────── Bloomfield ───────────────────────── */

function moisLu(brut: string): number | undefined {
  // Un mot peut être découpé en fragments PDF (PALC 2026 : « j » « ui » « llet ») :
  // on retire les espaces avant de chercher le mois.
  const m = brut.replace(/\s+/g, '');
  return MOIS[m] ?? (m.startsWith('de') ? MOIS[m.slice(2)] : undefined);
}

function lirePeriode(texteSansAccents: string): { debut: string; fin: string | null } | null {
  const m = texteSansAccents.match(
    /validite\s*:?\s*([a-z ]+?)\s*(\d{4})\s*(?:-|–|\ba\b|\bau\b)\s*([a-z ]+?)\s*(\d{4})/,
  );
  if (!m) return null;
  const md = moisLu(m[1]!);
  const mf = moisLu(m[3]!);
  if (!md) return null;
  const debut = iso(Number(m[2]), md);
  if (!debut) return null;
  return { debut, fin: mf ? iso(Number(m[4]), mf) : null };
}

/** Recolle les morceaux d'une même cellule (« A » + « + » → « A+ »). */
function cellule(frs: FragmentPdf[]): string {
  return frs.map((f) => f.texte.trim()).join('').replace(/\s+/g, '');
}

function lireBloomfield(fragments: readonly FragmentPdf[], texteSa: string): LectureNotice {
  const periode = lirePeriode(texteSa);
  if (!periode) return { ok: false, erreur: 'bloomfield : période de validité illisible' };

  const hActu = fragments.find((f) => /note\s*actu/.test(sansAccents(f.texte)));
  if (!hActu) return { ok: false, erreur: 'bloomfield : en-têtes du tableau introuvables' };
  // Les en-têtes sont cherchés SUR LA LIGNE de « Note actu » : « Date de
  // validité », plus haut dans la page, se faisait prendre pour « Date d'exp. »
  // (LNBB, CBIBF). Et l'ordre des colonnes varie d'une notice à l'autre (BOAN
  // et ORGT placent « Note préc. » AVANT « Note actu ») : chaque colonne va de
  // son en-tête à l'en-tête suivant, quel que soit l'ordre.
  const entetes = fragments.filter((f) => Math.abs(f.y - hActu.y) <= 3).sort((a, b) => a.x - b.x);
  const trouver = (re: RegExp) => entetes.find((f) => re.test(sansAccents(f.texte)));
  const hPrec = trouver(/note\s*prec/);
  const hPersp = trouver(/^perspective/);
  if (!hPrec) return { ok: false, erreur: 'bloomfield : en-têtes du tableau introuvables' };
  const bande = (h: FragmentPdf): [number, number] => {
    const suivant = entetes.find((e) => e.x > h.x + 1);
    return [h.x - 10, suivant ? suivant.x - 4 : Infinity];
  };

  // Le tableau occupe quelques lignes sous l'en-tête.
  const sous = fragments.filter((f) => f.y < hActu.y - 1 && f.y > hActu.y - 70);
  const dans = (f: FragmentPdf, [x0, x1]: [number, number]) => f.x >= x0 && f.x < x1;
  // Seuls les fragments qui ONT LA FORME d'une note entrent dans une cellule :
  // la date d'expiration commence parfois 0,1 point avant la limite de colonne
  // et se collait à la note (CBIBF : « AA31/05/2027 »).
  const morceauDeNote = (f: FragmentPdf) => /^([A-D]{1,3}[1-3]?[+-]?|[+-])$/.test(f.texte.trim());
  const colActu = sous.filter((f) => dans(f, bande(hActu)) && morceauDeNote(f));
  const colPrec = sous.filter((f) => dans(f, bande(hPrec)) && morceauDeNote(f));

  const parLigne = (col: FragmentPdf[]) => lignes(col, 3).map((l) => ({ y: l[0]!.y, valeur: cellule(l) }));
  const actus = parLigne(colActu);
  const precs = parLigne(colPrec);

  const lt = actus.find((c) => NOTE_LT.test(c.valeur));
  if (!lt) return { ok: false, erreur: 'bloomfield : note long terme illisible' };
  const ct = actus.find((c) => NOTE_CT.test(c.valeur)) ?? null;
  const prec = precs.find((c) => Math.abs(c.y - lt.y) <= 3 && NOTE_LT.test(c.valeur)) ?? null;

  let perspective: string | null = null;
  if (hPersp) {
    const cands = sous
      .filter((f) => f.x >= hPersp.x - 15 && PERSPECTIVES.includes(sansAccents(f.texte.trim())))
      .sort((a, b) => Math.abs(a.y - lt.y) - Math.abs(b.y - lt.y));
    if (cands[0] && Math.abs(cands[0].y - lt.y) <= 14) perspective = cands[0].texte.trim();
  }

  return {
    ok: true,
    notice: {
      agence: 'Bloomfield',
      date_reference: periode.debut,
      debut_validite: periode.debut,
      fin_validite: periode.fin,
      date_acte: null,
      note_lt: lt.valeur,
      note_lt_precedente: prec?.valeur ?? null,
      note_ct: ct?.valeur ?? null,
      perspective,
    },
  };
}

/* ───────────────────────── GCR ───────────────────────── */

function lireGcr(texte: string, texteSa: string): LectureNotice {
  const m = texteSa.match(/,\s*le\s+(\d{1,2})(?:er)?\s+([a-z]+)\s+(\d{4})/);
  const mois = m ? MOIS[m[2]!] : undefined;
  const dateActe = m && mois ? iso(Number(m[3]), mois, Number(m[1])) : null;
  if (!dateActe) return { ok: false, erreur: 'gcr : date de l’acte illisible' };

  // « Régionale A+ (WU) Stable » : la première ligne de tableau est le long terme.
  const n = texte.match(/(?:R[ée]gionale|Nationale)\s+([A-D]{1,3}[+-]?)\s*\([A-Za-z]{2}\)\s+(Stable|Positive|N[ée]gative|En [ée]volution)/i);
  if (!n || !NOTE_LT.test(n[1]!.toUpperCase())) return { ok: false, erreur: 'gcr : note long terme illisible' };
  const ct = texte.match(/(?:R[ée]gionale|Nationale)\s+(A[1-3][+-]?)\s*\(/i);

  return {
    ok: true,
    notice: {
      agence: 'GCR',
      date_reference: dateActe,
      debut_validite: null,
      fin_validite: null,
      date_acte: dateActe,
      note_lt: n[1]!.toUpperCase(),
      note_lt_precedente: null,
      note_ct: ct ? ct[1]!.toUpperCase() : null,
      perspective: n[2]!.charAt(0).toUpperCase() + n[2]!.slice(1).toLowerCase(),
    },
  };
}

/** Lit la première page d'une notice de notation. */
export function lireNotice(fragments: readonly FragmentPdf[]): LectureNotice {
  if (fragments.length === 0) return { ok: false, erreur: 'page vide (PDF scanné ou illisible)' };
  const texte = texteDePage(fragments);
  const texteSa = sansAccents(texte);
  if (texteSa.includes('bloomfield')) return lireBloomfield(fragments, texteSa);
  if (/\bgcr\b/.test(texteSa)) return lireGcr(texte, texteSa);
  return { ok: false, erreur: 'agence de notation non reconnue' };
}

/** Mois « AAAA-MM » d'une date ISO : deux notations se comparent au mois. */
export function moisDe(isoDate: string): string {
  return isoDate.slice(0, 7);
}
