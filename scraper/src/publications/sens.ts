/**
 * Clé de SENS d'une publication et porte anti-jumeaux. PUR, testé
 * (tests/publicationsSens.test.ts).
 *
 * Pourquoi : la table `publications` a deux sources possibles pour un même
 * document — BDFIN (bfin.brvm.org) et les pages « rapports des sociétés
 * cotées » de www.brvm.org. Une trentaine de consommateurs (interim, agrégats
 * bancaires, événements, dossier, relevé mensuel, brief vidéo…) traitent
 * chaque LIGNE comme un document distinct : un même PDF présent deux fois y
 * serait relu et payé deux fois, compté deux fois, ou annoncé deux fois — les
 * agrégats bancaires iraient jusqu'à retirer un chiffre publié, « contredit »
 * par sa propre copie. Plutôt que de corriger trente lecteurs, on garde une
 * seule porte : un document dont le jumeau existe déjà sous l'AUTRE source
 * n'entre pas (avis Fable du 2026-12-22, deux consultations).
 *
 * La clé de sens = (nature, exercice, période, révision, IFRS) pour une
 * société. Elle se lit dans le LIBELLÉ et dans le NOM DU FICHIER. Une ligne ne
 * bloque un jumeau que si sa clé est CORROBORÉE : le fichier dit la même chose
 * que le libellé, ou ne dit rien. Sinon elle est CONTESTÉE et ne bloque rien —
 * BDFIN rattache parfois le mauvais PDF à un libellé (NEIC, SAPH, SONATEL
 * « 1er semestre 2026 » pointant vers « 1st Quarter Results ») ; sa clé de
 * libellé est alors fausse, et s'en servir écarterait en silence le bon document.
 *
 * Doute = pas de clé. Une nature non reconnue (communiqué, AG, notation,
 * rapport des CAC, RSE…), une année absente, deux périodes ou deux années dans
 * un même titre : null. La porte ne devine jamais.
 */

export type Nature = 'activite' | 'attestation' | 'etats_financiers' | 'rapport_annuel';
/** T1-T4 et S1-S2 tels qu'écrits (pas la convention cumulée d'interim), A = exercice. */
export type Periode = 'T1' | 'T2' | 'T3' | 'T4' | 'S1' | 'S2' | 'A';

export interface CleSens {
  nature: Nature;
  annee: number;
  periode: Periode;
  /** « annule et remplace le précédent » : une autre version, donc un autre document. */
  revision: boolean;
  /** Comptes IFRS : un autre document que les comptes SYSCOHADA du même exercice. */
  ifrs: boolean;
}

export function cleTexte(k: CleSens): string {
  return `${k.nature}|${k.annee}|${k.periode}|${k.revision ? 'R' : ''}|${k.ifrs ? 'I' : ''}`;
}

/** Minuscules, sans accents, apostrophes et séparateurs de fichier ramenés à des espaces. */
function normaliser(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[_+’']+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const RAPPORT_ACTIVITE = /\brapport d ?activites?\b/;

function nature(t: string): Nature | null {
  // Ordre : le plus englobant d'abord. « Rapport d'activités annuel et Etats
  // financiers » et « Etats financiers 2025 et attestation des CAC » sont des
  // états financiers ; « Rapport d'activités et attestation » est un rapport ;
  // « Attestation des CAC sur le rapport d'activités » est une attestation SEULE.
  if (/\bcontrat de liquidite\b/.test(t)) return null;
  // Documents qui PARLENT des comptes sans les contenir (relecture adverse du
  // 2026-12-22) : leur donner la clé des comptes ferait écarter les vrais
  // comptes publiés ensuite sur l'autre site, comme leur « jumeau ».
  if (/\b(convocation|resolutions?|assemblee|report\w*|communique|notation|calendrier)\b/.test(t)) return null;
  const ef = /\betats? financiers?\b|\bcomptes annuels\b/.exec(t);
  if (ef) {
    // « Rapport (général) des CAC sur les états financiers », « Attestation
    // des CAC - Etats financiers » : un document SUR les comptes. Mais « Rapport
    // des CAC ET états financiers annuels » (BOA CI) les contient.
    const avant = t.slice(0, ef.index);
    const sur = /\b(rapports?(?: general| special)? des (?:cac|commissaires)|attestation)\b/.exec(avant);
    if (sur && !/\bet\b/.test(avant.slice(sur.index + sur[0].length))) {
      return sur[1] === 'attestation' ? 'attestation' : null;
    }
    return 'etats_financiers';
  }
  if (/\battestation\b/.test(t)) {
    const combine = /\brapport d ?activites? et\b/.test(t) || /\bet (le )?rapport d ?activit/.test(t);
    if (!combine) return 'attestation';
  }
  if (/\brapport annuel\b/.test(t)) return 'rapport_annuel';
  if (RAPPORT_ACTIVITE.test(t)) return /\bannuel\b/.test(t) ? 'rapport_annuel' : 'activite';
  return null;
}

function rang(mot: string): number | null {
  if (/^(1|1er|1ere|1e|premier|premiere)$/.test(mot)) return 1;
  if (/^(2|2e|2eme|2nd|2nde|deuxieme|second|seconde)$/.test(mot)) return 2;
  if (/^(3|3e|3eme|troisieme)$/.test(mot)) return 3;
  if (/^(4|4e|4eme|quatrieme)$/.test(mot)) return 4;
  return null;
}

const INFRA_ANNUEL =
  /\b(semestriel\w*|trimestriel\w*|intermediaire\w*|examen limite|au (30|31) (mars|juin|septembre))\b/;

/**
 * Mots qui distinguent deux documents de même clé : comptes provisoires puis
 * approuvés, sociaux puis consolidés, partie 1 et partie 2, version corrigée,
 * extrait, version anglaise. Relecture adverse du 2026-12-22 : 236 couples
 * (société, clé) portent déjà plusieurs documents BDFIN distincts — TTLC 2025
 * « SYSCOHADA » puis « approuvés », SDSC provisoires puis « certifiés », TTLS
 * 2021 « de synthèse » puis « consolidés », BOAS 2017 « partie 1 » et « 2 ».
 * Deux lignes ne sont jumelles que si elles portent les MÊMES mots distinctifs.
 * Complété le même jour par la mesure sur la base (paires BDFIN de même clé à
 * moins de 15 jours) : « révisé », « final », RSE, comptes « par secteur »,
 * actifs gérés « pour le compte de l'autorité concédante » (CIE), « projet
 * d'affectation du résultat », « tableau d'activité », présentations.
 */
const QUALIFIANT =
  /\b(consolid\w*|sociaux|individuel\w*|provisoire\w*|approuv\w*|certifi\w*|audit\w*|definiti\w*|final\w*|partie|part|version|corrig\w*|rectifi\w*|revise\w*|erratum|synthese|resume\w*|extrait\w*|annexe\w*|complement\w*|english|anglais|eng|semestriel\w*|trimestriel\w*|intermediaire\w*|examen limite|abrege\w*|rse|secteurs?|concedant\w*|pour le compte|affectation|tableau\w*|presentation\w*)\b/;

const QUALIFIANT_G = new RegExp(QUALIFIANT.source, 'g');

/**
 * Mots distinctifs d'un texte (libellé ou nom de fichier), ramenés à leur racine
 * (« approuvés » = « approuvé »), avec le numéro qui suit « partie », « part » ou
 * « version » : deux titres « approuvés » restent rapprochables, « partie 1 » et
 * « partie 2 » non.
 */
export function qualificatifs(texte: string | null | undefined): string[] {
  if (!texte) return [];
  const t = normaliser(texte.replace(/\.pdf$/i, ''));
  const mots = new Set<string>();
  for (const m of t.matchAll(QUALIFIANT_G)) {
    let w = m[0].replace(/(e?s|e)$/, '');
    if (/^(partie|part|version)$/.test(m[0])) {
      const n = /^\s*(\d+|[ivx]+\b|un|deux|trois)/.exec(t.slice(m.index! + m[0].length));
      if (n) w += ` ${n[1]}`;
    }
    mots.add(w);
  }
  return [...mots].sort();
}

const PERIODE =
  /\b([1-4](?:er|ere|e|eme|nd|nde)?|premiere?|deuxieme|seconde?|troisieme|quatrieme)\s+(trimestre|semestre)\b/g;

/**
 * Clé de sens d'un texte (libellé, ou nom de fichier décodé). null au moindre
 * doute.
 *   « Rapport d'activités - 1er semestre 2026 - SITAB CI »                → activite|2026|S1
 *   « 20261030_-_rapport_dactivites_-_3e_trimestre_2026_-_sitab_ci.pdf »  → activite|2026|T3
 *   « Etats financiers SYSCOHADA - Exercice 2025 - SAPH CI »              → etats_financiers|2025|A
 */
export function cleDuTexte(texte: string | null | undefined): CleSens | null {
  if (!texte) return null;
  // Le préfixe de date d'un nom de fichier (« 20261030_-_ ») n'est pas une année d'exercice.
  const t = normaliser(texte.replace(/\.pdf$/i, '').replace(/^\s*(19|20)\d{6}\b/, ''));
  const n = nature(t);
  if (!n) return null;
  // « Etats financiers semestriels au 30 juin 2026 », « intermédiaires »,
  // « examen limité » : des comptes INFRA-annuels titrés sans « 1er semestre ».
  // Les lire comme l'exercice entier en ferait les jumeaux des comptes annuels.
  if ((n === 'etats_financiers' || n === 'rapport_annuel') && INFRA_ANNUEL.test(t)) return null;

  const revision = /\bannule\w*\s+(et\s+)?remplac/.test(t);
  const ifrs = /\bifrs\b/.test(t);
  const periodes = [...t.matchAll(PERIODE)];
  const annees = [...new Set([...t.matchAll(/\b(20\d{2})\b/g)].map((m) => Number(m[1])))];
  if (annees.length !== 1) return null; // aucune année, ou deux années : ambigu
  const annee = annees[0]!;
  if (periodes.length > 1) return null; // deux périodes : ambigu

  if (periodes.length === 1) {
    if (n === 'etats_financiers' || n === 'rapport_annuel') return null; // nature annuelle + période infra-annuelle
    const r = rang(periodes[0]![1]!);
    if (!r) return null;
    if (periodes[0]![2] === 'semestre') {
      if (r > 2) return null;
      return { nature: n, annee, periode: r === 1 ? 'S1' : 'S2', revision, ifrs };
    }
    return { nature: n, annee, periode: `T${r}` as Periode, revision, ifrs };
  }

  // Pas de trimestre ni de semestre : un exercice entier.
  if ((n === 'activite' || n === 'attestation') && !/\bexercice\b|\bannuel\b/.test(t)) {
    // « Rapport d'activités 2025 » sans « exercice » ni « annuel » : on ne
    // sait pas si c'est l'annuel ou un rapport mal titré.
    return null;
  }
  return { nature: n === 'activite' ? 'rapport_annuel' : n, annee, periode: 'A', revision, ifrs };
}

/** Nom de fichier (dernier segment, décodé) d'une URL. */
export function nomDeFichier(url: string | null | undefined): string | null {
  if (!url) return null;
  let nom = url.split(/[?#]/)[0]!.split('/').pop() ?? '';
  try {
    nom = decodeURIComponent(nom);
  } catch {
    // nom mal encodé : lu tel quel
  }
  return nom || null;
}

/** `…/20261030_-_rapport…pdf` ou `20261030 - Rapport….pdf` → `2026-10-30` ; sans préfixe de date valide → null. */
export function dateDuFichier(url: string | null | undefined): string | null {
  const m = /^(\d{4})(\d{2})(\d{2})(?:[_\s-]|$)/.exec(nomDeFichier(url) ?? '');
  if (!m) return null;
  const iso = `${m[1]}-${m[2]}-${m[3]}`;
  const d = new Date(`${iso}T00:00:00Z`);
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== iso ? null : iso;
}

/**
 * Date du DOCUMENT : le préfixe AAAAMMJJ de son fichier, sinon la date de mise
 * en ligne. BDFIN liste parfois un rapport des semaines après son dépôt (SITAB
 * T4 2025 : fichier du 2026-01-30, listé le 2026-04-17) ; comparer les dates de
 * mise en ligne laisserait passer le jumeau.
 */
export function dateDuDocument(l: { source_url: string | null; date_publication: string }): string {
  return dateDuFichier(l.source_url) ?? l.date_publication;
}

/** Hôte d'une URL (sans « www. »), ou null. Distingue les sources sans se fier à la colonne `source`. */
export function hote(url: string | null | undefined): string | null {
  if (!url) return null;
  const m = /^https?:\/\/([^/?#]+)/i.exec(url);
  return m ? m[1]!.toLowerCase().replace(/^www\./, '') : null;
}

/**
 * Indices de période lisibles dans un NOM DE FICHIER, chacun pour lui-même :
 * l'année (unique, hors préfixe de date) et la période, en français ou en
 * anglais. La nature n'est pas lue ici : un fichier titré autrement que son
 * libellé n'est pas pour autant un autre document, alors qu'une autre période
 * ou une autre année, si.
 *   « 20260724 - 1st Quarter Results - SONATEL SN.pdf » → { annee: null, periode: 'T1' }
 */
export function indicesDuFichier(nom: string | null | undefined): { annee: number | null; periode: Periode | null } {
  if (!nom) return { annee: null, periode: null };
  const t = normaliser(nom.replace(/\.pdf$/i, '').replace(/^\s*(19|20)\d{6}\b/, ''));
  const annees = [...new Set([...t.matchAll(/\b(20\d{2})\b/g)].map((m) => Number(m[1])))];
  const annee = annees.length === 1 ? annees[0]! : null;

  const vues = new Set<Periode>();
  for (const m of t.matchAll(PERIODE)) {
    const r = rang(m[1]!);
    if (!r) continue;
    if (m[2] === 'semestre') {
      if (r <= 2) vues.add(r === 1 ? 'S1' : 'S2');
    } else vues.add(`T${r}` as Periode);
  }
  const EN: [RegExp, Periode][] = [
    [/\b(1st|first)\s+quarter\b|\bq1\b/, 'T1'],
    [/\b(2nd|second)\s+quarter\b|\bq2\b/, 'T2'],
    [/\b(3rd|third)\s+quarter\b|\bq3\b|\bnine months\b|\b9 ?m\b/, 'T3'],
    [/\b(4th|fourth)\s+quarter\b|\bq4\b/, 'T4'],
    [/\b(first half|half[ -]?year|h1|mid[ -]?year)\b/, 'S1'],
  ];
  for (const [re, p] of EN) if (re.test(t)) vues.add(p);
  if (vues.size === 0 && /\bexercice\b|\bannuel\b|\bannual\b|\bfull year\b/.test(t)) vues.add('A');
  return { annee, periode: vues.size === 1 ? [...vues][0]! : null };
}

export type Lecture =
  | { etat: 'corroboree'; cle: CleSens }
  | { etat: 'contestee'; libelle: CleSens; fichier: { annee: number | null; periode: Periode | null } }
  | { etat: 'illisible' };

/**
 * Lecture d'une publication : clé du libellé, recoupée par le nom du fichier.
 *   - libellé lisible, fichier muet ou d'accord (année ET période) → corroborée ;
 *   - le fichier donne une autre année ou une autre période → contestée ;
 *   - libellé illisible → illisible (même si le fichier parle : le titre est
 *     ce que l'émetteur a déclaré, le nom du fichier n'en est qu'un indice).
 *
 * Constat du 2026-12-22 : la ligne BDFIN « Rapport d'activités - 1er semestre
 * 2026 - SONATEL SN » pointe vers « 1st Quarter Results ». Lu seulement en
 * français, ce fichier semblait muet, donc d'accord : la ligne aurait bloqué le
 * vrai rapport semestriel de brvm.org. D'où la lecture des périodes anglaises.
 */
export function lirePublication(libelle: string, url: string | null | undefined): Lecture {
  const kl = cleDuTexte(libelle);
  if (!kl) return { etat: 'illisible' };
  const f = indicesDuFichier(nomDeFichier(url));
  const autreAnnee = f.annee != null && f.annee !== kl.annee;
  const autrePeriode = f.periode != null && f.periode !== kl.periode;
  if (autreAnnee || autrePeriode) return { etat: 'contestee', libelle: kl, fichier: f };
  return { etat: 'corroboree', cle: kl };
}

export interface LignePub {
  code: string;
  libelle: string;
  source_url: string | null;
  date_publication: string;
  dedupe_hash?: string | null;
  /** Collecteur qui a produit la ligne ('bdfin', 'brvm.org'). */
  source?: string | null;
}

export interface Jumeau<E extends LignePub, X extends LignePub> {
  entrant: E;
  existant: X;
  motif: 'meme_url' | 'meme_cle';
}

export interface Tri<E extends LignePub, X extends LignePub> {
  /** À envoyer à l'upsert (qui ignore encore les empreintes déjà présentes). */
  aInserer: E[];
  /** Même document déjà présent : même URL, ou même clé corroborée sous un autre hôte. */
  jumeaux: Jumeau<E, X>[];
}

/** Écart maximal de dates de publication entre deux copies d'un même document. */
export const ECART_JUMEAUX_JOURS = 15;

/**
 * Clé (« CODE|nature|année|période|R|I ») d'une ligne qui PEUT servir à déclarer
 * un jumeau, ou null : clé corroborée par le fichier, URL présente (une ligne
 * sans document ne prouve rien — 13 lignes BDFIN sans URL, dont 5 gabarits
 * BOAB, bloquaient sinon le vrai PDF). Les mots distinctifs (`qualificatifs`)
 * entrent dans la clé : deux lignes ne sont jumelles que s'ils sont identiques.
 */
export function cleJumelable(l: LignePub): string | null {
  if (!l.source_url || !hote(l.source_url)) return null;
  const lu = lirePublication(l.libelle, l.source_url);
  if (lu.etat !== 'corroboree') return null;
  // « Rapport d'activités ET attestation des CAC » n'est pas le rapport seul :
  // marqueur dans la clé, pour que deux rapports avec attestation restent
  // rapprochables entre eux (constat 2026-12-22 : 9 paires BDFIN de ce type).
  const avecCac = (t: string | null) => !!t && /\battestation\b|\brapports? des c(ac|ommissaires)\b/.test(normaliser(t));
  const att = lu.cle.nature === 'activite' && (avecCac(l.libelle) || avecCac(nomDeFichier(l.source_url))) ? '|att' : '';
  // Mots distinctifs du libellé ET du nom de fichier : il faut les MÊMES des
  // deux côtés (« approuvés » face à « approuvés » oui, face à rien non).
  const q = [...new Set([...qualificatifs(l.libelle), ...qualificatifs(nomDeFichier(l.source_url))])].sort();
  return `${l.code}|${cleTexte(lu.cle)}${att}${q.length ? `|q:${q.join(',')}` : ''}`;
}

function joursEntre(a: string, b: string): number {
  return Math.abs(Date.parse(`${a}T00:00:00Z`) - Date.parse(`${b}T00:00:00Z`)) / 86_400_000;
}

/**
 * Porte anti-jumeaux. Un entrant n'est PAS inséré si une ligne existante de la
 * même société :
 *   - a la même URL et vient d'un autre collecteur (même fichier) ; ou
 *   - vient d'un AUTRE hôte, porte la même clé de sens, et les deux lignes sont
 *     JUMELABLES (voir `cleJumelable` : clé corroborée, URL présente, mêmes mots
 *     distinctifs) et datées (`dateDuDocument`) à {@link ECART_JUMEAUX_JOURS}
 *     jours au plus.
 *
 * Asymétrie assumée : écarter un document distinct le fait disparaître de tous
 * les consommateurs, laisser passer un jumeau le fait lire deux fois. Au moindre
 * doute, la porte laisse passer.
 * Un entrant déjà présent sous la même empreinte (même code, date, libellé)
 * passe : c'est la ligne elle-même, l'upsert l'ignorera.
 *
 * Même hôte, même clé : comportement inchangé — une seconde version publiée
 * par la même source reste une ligne de plus, comme avant cette porte.
 */
export function trierJumeaux<E extends LignePub, X extends LignePub>(entrants: E[], existants: X[]): Tri<E, X> {
  const parUrl = new Map<string, X>();
  const parCle = new Map<string, X[]>();
  const empreintes = new Set<string>();
  for (const x of existants) {
    if (x.dedupe_hash) empreintes.add(x.dedupe_hash);
    if (x.source_url) parUrl.set(`${x.code}|${x.source_url}`, x);
    const k = cleJumelable(x);
    if (!k) continue;
    const liste = parCle.get(k) ?? [];
    liste.push(x);
    parCle.set(k, liste);
  }

  const aInserer: E[] = [];
  const jumeaux: Jumeau<E, X>[] = [];
  for (const e of entrants) {
    if (e.dedupe_hash && empreintes.has(e.dedupe_hash)) {
      aInserer.push(e);
      continue;
    }
    const memeUrl = e.source_url ? parUrl.get(`${e.code}|${e.source_url}`) : undefined;
    // Même URL, collecteur différent : même fichier → jumeau. Cas réel : la
    // ligne NEIC 645f14db (source 'bdfin') pointe depuis la migration 0301 vers
    // le PDF de brvm.org ; le collecteur brvm.org la retrouve sous son propre
    // libellé, donc une autre empreinte. Même collecteur, même URL, autre
    // libellé (BDFIN retitre parfois un dépôt) : comportement d'avant, inchangé.
    if (memeUrl && (memeUrl.source ?? null) !== (e.source ?? null)) {
      jumeaux.push({ entrant: e, existant: memeUrl, motif: 'meme_url' });
      continue;
    }
    const k = cleJumelable(e);
    if (k) {
      const h = hote(e.source_url);
      const autre = (parCle.get(k) ?? []).find(
        (x) => hote(x.source_url) !== h && joursEntre(dateDuDocument(x), dateDuDocument(e)) <= ECART_JUMEAUX_JOURS,
      );
      if (autre) {
        jumeaux.push({ entrant: e, existant: autre, motif: 'meme_cle' });
        continue;
      }
    }
    aInserer.push(e);
  }
  return { aInserer, jumeaux };
}
