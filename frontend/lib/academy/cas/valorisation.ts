import donnees from '@/lib/academy/contenus/niveau2/sources/sonatel-2025.json';
import type { CategorieChiffre, Chiffre } from './chiffre';
import { annotationsBrutes, type IdExtrait } from './documents';
import { EXERCICE_SONATEL, valeurSonatel2025 } from './sonatel2025';

/**
 * Leçon 3 « P/B, ROE et rendement » — couche de calcul pure, partagée par le
 * laboratoire, les missions de lecture et l'enquête Sonatel. Un ratio dont la base
 * ne permet aucune lecture (fonds propres négatifs, perte pour le PER…) vaut null,
 * avec sa raison : jamais un chiffre absurde affiché comme un résultat.
 */

/** Les trois montants du laboratoire, dans la même unité (Md FCFA pour Sonatel). */
export interface EntreesValorisation {
  resultat: number;
  fondsPropres: number;
  capitalisation: number;
}
export type IdEntree = keyof EntreesValorisation;
export type IdRatio = 'pb' | 'roe' | 'per';
export type RaisonIndisponible =
  | 'fonds-propres-non-positifs'
  | 'resultat-non-positif'
  | 'capitalisation-non-positive'
  | 'donnee-manquante';

export interface Ratios {
  /** Capitalisation ÷ fonds propres. */
  pb: number | null;
  /** Résultat ÷ fonds propres, en fraction (0,2 = 20 %). Négatif = perte. */
  roe: number | null;
  /** Capitalisation ÷ résultat. */
  per: number | null;
  /** PER × ROE : égal au P/B quand les deux existent. */
  identite: number | null;
  raisons: Partial<Record<IdRatio, RaisonIndisponible>>;
}

export function calculerRatios({ resultat, fondsPropres, capitalisation }: EntreesValorisation): Ratios {
  const raisons: Ratios['raisons'] = {};
  const fini = Number.isFinite;
  let pb: number | null = null;
  let roe: number | null = null;
  let per: number | null = null;

  if (!fini(capitalisation) || !fini(fondsPropres)) raisons.pb = 'donnee-manquante';
  else if (fondsPropres <= 0) raisons.pb = 'fonds-propres-non-positifs';
  else if (capitalisation <= 0) raisons.pb = 'capitalisation-non-positive';
  else pb = capitalisation / fondsPropres;

  if (!fini(resultat) || !fini(fondsPropres)) raisons.roe = 'donnee-manquante';
  else if (fondsPropres <= 0) raisons.roe = 'fonds-propres-non-positifs';
  else roe = resultat / fondsPropres;

  if (!fini(resultat) || !fini(capitalisation)) raisons.per = 'donnee-manquante';
  else if (capitalisation <= 0) raisons.per = 'capitalisation-non-positive';
  else if (resultat <= 0) raisons.per = 'resultat-non-positif';
  else per = capitalisation / resultat;

  return { pb, roe, per, identite: per !== null && roe !== null ? per * roe : null, raisons };
}

export const NOM_RATIO: Record<IdRatio, string> = { pb: 'P/B', roe: 'ROE', per: 'PER' };

export const TEXTE_RAISON: Record<RaisonIndisponible, string> = {
  'fonds-propres-non-positifs': 'les fonds propres sont nuls ou négatifs',
  'resultat-non-positif': 'le résultat est nul ou négatif',
  'capitalisation-non-positive': 'la capitalisation est nulle',
  'donnee-manquante': 'une donnée manque',
};

/**
 * Position du prix par rapport à la valeur comptable, et perte éventuelle. « Pair » à
 * ±2 % près : en deçà, l'écart est de l'ordre de l'arrondi des montants saisis.
 */
export function lecturePosition(r: Ratios): { prix: 'prime' | 'decote' | 'pair' | null; perte: boolean } {
  const prix = r.pb === null ? null : Math.abs(r.pb - 1) < 0.02 ? 'pair' : r.pb > 1 ? 'prime' : 'decote';
  return { prix, perte: r.roe !== null && r.roe < 0 };
}

// ── Explication du dernier changement ───────────────────────────────────────

export type Sens = 'hausse' | 'baisse' | 'stable' | 'indisponible' | 'retabli';

export interface Explication {
  entree: IdEntree | null;
  ratios: Record<IdRatio, Sens>;
  phrase: string;
}

const RATIOS: readonly IdRatio[] = ['pb', 'roe', 'per'];
const ENTREES: readonly IdEntree[] = ['resultat', 'fondsPropres', 'capitalisation'];
/** Le ratio qu'une entrée ne touche pas, et pourquoi. */
const INDEPENDANT: Record<IdEntree, { ratio: IdRatio; pourquoi: string }> = {
  resultat: { ratio: 'pb', pourquoi: 'il ne dépend pas du résultat' },
  fondsPropres: { ratio: 'per', pourquoi: 'il ne dépend pas des fonds propres' },
  capitalisation: { ratio: 'roe', pourquoi: 'la rentabilité de l’entreprise ne dépend pas de son cours de bourse' },
};
const SUJET: Record<IdEntree, { hausse: string; baisse: string }> = {
  resultat: { hausse: 'Le résultat net augmente', baisse: 'Le résultat net baisse' },
  fondsPropres: { hausse: 'Les fonds propres augmentent', baisse: 'Les fonds propres baissent' },
  capitalisation: { hausse: 'La capitalisation augmente, le cours monte', baisse: 'La capitalisation baisse, le cours recule' },
};

const egal = (a: number, b: number) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));

function sens(a: number | null, b: number | null): Sens {
  if (b === null) return 'indisponible';
  if (a === null) return 'retabli';
  if (egal(a, b)) return 'stable';
  return b > a ? 'hausse' : 'baisse';
}

/** Ce que le dernier changement a fait aux trois ratios, en une phrase sans jargon. */
export function expliquerVariation(
  avant: EntreesValorisation,
  apres: EntreesValorisation,
  ra: Ratios,
  rb: Ratios,
): Explication {
  const ratios = { pb: sens(ra.pb, rb.pb), roe: sens(ra.roe, rb.roe), per: sens(ra.per, rb.per) };
  const changees = ENTREES.filter((e) => !(Number.isNaN(avant[e]) && Number.isNaN(apres[e])) && !egal(avant[e], apres[e]));
  if (changees.length === 0) return { entree: null, ratios, phrase: '' };
  if (changees.length > 1) {
    return { entree: null, ratios, phrase: 'Nouvelles hypothèses chargées : les trois ratios sont recalculés.' };
  }
  const entree = changees[0];
  const monte = apres[entree] > avant[entree];
  const phrases: string[] = [];
  const mouvements = RATIOS.filter((r) => ratios[r] === 'hausse' || ratios[r] === 'baisse').map(
    (r) => `le ${NOM_RATIO[r]} ${ratios[r] === 'hausse' ? 'monte' : 'baisse'}`,
  );
  phrases.push(`${monte ? SUJET[entree].hausse : SUJET[entree].baisse}${mouvements.length ? ` : ${mouvements.join(' et ')}` : ''}.`);
  const libre = INDEPENDANT[entree];
  if (ratios[libre.ratio] === 'stable') phrases.push(`Le ${NOM_RATIO[libre.ratio]} ne bouge pas : ${libre.pourquoi}.`);
  for (const r of RATIOS) {
    const raison = rb.raisons[r];
    if (ratios[r] === 'indisponible' && raison) {
      phrases.push(ra[r] !== null ? `Le ${NOM_RATIO[r]} n’a plus de sens : ${TEXTE_RAISON[raison]}.` : `Le ${NOM_RATIO[r]} reste sans objet : ${TEXTE_RAISON[raison]}.`);
    } else if (ratios[r] === 'retabli') {
      phrases.push(`Le ${NOM_RATIO[r]} retrouve un sens.`);
    }
  }
  return { entree, ratios, phrase: phrases.join(' ') };
}

// ── Vérification d'une saisie ──────────────────────────────────────────────

export type Verdict = 'juste' | 'faux' | 'illisible';

/**
 * Une réponse tapée par l'apprenant. « 29,5 », « 29,5 % » et « 0,295 » valent tous
 * 29,5 % ; « 3,48 », « 3,48 fois », « 3,48x » valent 3,48. Rien de lisible : illisible.
 */
export function verifierSaisie(saisie: string, attendu: number, opts: { tolerance: number; pourcentage?: boolean }): Verdict {
  const t = saisie
    .trim()
    .toLowerCase()
    .replace(/[\s  ]/g, '')
    .replace(/%|fois|x$/g, '');
  if (!/^-?\d+(?:[.,]\d+)?$/.test(t)) return 'illisible';
  let v = Number(t.replace(',', '.'));
  if (opts.pourcentage && Math.abs(v) < 1.5 && Math.abs(attendu) >= 1.5) v *= 100;
  return Math.abs(v - attendu) <= opts.tolerance + 1e-9 ? 'juste' : 'faux';
}

// ── Le cas Sonatel (comptes 2025, cours de référence) ───────────────────────

function lire(tableau: string, ligne: string): number {
  const v = valeurSonatel2025(tableau, ligne);
  if (v === null) throw new Error(`Donnée absente de la source : ${tableau} / ${ligne}`);
  return v;
}

const nombre = (v: number, d = 0) => v.toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d });

function chiffre(valeur: number, unite: string, categorie: CategorieChiffre, perimetre: string, decimales = 0): Chiffre {
  const p = 10 ** decimales;
  return { valeur: Math.round(valeur * p) / p, unite, categorie, exercice: EXERCICE_SONATEL, perimetre, decimales };
}

export interface CasSonatelValorisation {
  /** Séance du cours de référence (AAAA-MM-JJ) et sa forme lisible. */
  date: string;
  dateLisible: string;
  cours: Chiffre;
  actions: Chiffre;
  capitalisation: Chiffre;
  fondsPropresGroupe: Chiffre;
  resultatGroupe: Chiffre;
  dividendeBrut: Chiffre;
  dividendeNet: Chiffre;
  pb: Chiffre;
  roe: Chiffre;
  per: Chiffre;
  identite: Chiffre;
  rendementBrut: Chiffre;
  rendementNet: Chiffre;
  /** Les trois montants du laboratoire, en Md FCFA, non arrondis. */
  entrees: EntreesValorisation;
}

export function casSonatelValorisation(): CasSonatelValorisation {
  const ref = donnees.cours_reference;
  const cours = ref.cloture_fcfa;
  const actions = lire('titres', 'actions_apres_fractionnement');
  const facteur = actions / lire('titres', 'actions_avant_fractionnement');
  const fpMd = lire('bilan_passif', 'Capitaux propres part du groupe') / 1000;
  const rnMd = lire('compte_de_resultat', 'Résultat net part du groupe (propriétaires de la maison mère)') / 1000;
  const capMd = (cours * actions) / 1e9;
  const divBrut = lire('affectation_du_resultat_2025', 'dividende_brut_par_action_avant_fractionnement') / facteur;
  const divNet = lire('affectation_du_resultat_2025', 'dividende_net_par_action_avant_fractionnement') / facteur;
  const entrees = { resultat: rnMd, fondsPropres: fpMd, capitalisation: capMd };
  const r = calculerRatios(entrees);
  if (r.pb === null || r.roe === null || r.per === null || r.identite === null) throw new Error('Ratios Sonatel incalculables');
  const dateLisible = new Date(`${ref.date}T00:00:00Z`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const parActionNouvelle = 'Par action nouvelle : montant publié par action ancienne, divisé par le fractionnement';
  return {
    date: ref.date,
    dateLisible,
    cours: chiffre(cours, 'FCFA', 'publie', `Clôture BRVM du ${dateLisible}`),
    actions: chiffre(actions, 'actions', 'publie', 'Après le fractionnement'),
    capitalisation: chiffre(capMd, 'Md FCFA', 'calcule', 'Cours × nombre d’actions'),
    fondsPropresGroupe: chiffre(fpMd, 'Md FCFA', 'publie', 'Capitaux propres part du groupe, fin d’exercice', 1),
    resultatGroupe: chiffre(rnMd, 'Md FCFA', 'publie', 'Résultat net part du groupe', 1),
    dividendeBrut: chiffre(divBrut, 'FCFA', 'calcule', parActionNouvelle, 1),
    dividendeNet: chiffre(divNet, 'FCFA', 'calcule', `${parActionNouvelle}, après retenue`),
    pb: chiffre(r.pb, 'fois', 'calcule', 'Capitalisation ÷ capitaux propres part du groupe', 2),
    roe: chiffre(r.roe * 100, '%', 'calcule', 'Résultat ÷ capitaux propres, part du groupe des deux côtés', 1),
    per: chiffre(r.per, 'fois', 'calcule', 'Capitalisation ÷ résultat part du groupe', 1),
    identite: chiffre(r.identite, 'fois', 'calcule', 'PER × ROE', 2),
    rendementBrut: chiffre((divBrut / cours) * 100, '%', 'calcule', 'Dividende brut de l’exercice ÷ cours de référence', 1),
    rendementNet: chiffre((divNet / cours) * 100, '%', 'calcule', 'Dividende net de l’exercice ÷ cours de référence', 1),
    entrees,
  };
}

// ── Missions de lecture : les choix sont des lignes du document ─────────────

export interface ChoixMission {
  /** Zone annotée de l'extrait (surlignée quand le choix est sélectionné). */
  zone: string;
  ligne: string;
  chiffre: Chiffre;
}
export interface MissionLecture {
  id: 'fonds-propres' | 'resultat';
  extrait: IdExtrait;
  correct: string;
  choix: ChoixMission[];
}

function choixDe(extrait: IdExtrait, zones: readonly string[]): ChoixMission[] {
  const bruts = annotationsBrutes(extrait);
  return zones.map((zone) => {
    const a = bruts.find((x) => x.id === zone);
    if (!a?.donnee || a.valeurPdf === undefined || !a.unite) throw new Error(`Zone sans donnée : ${extrait} / ${zone}`);
    const valeur = lire(a.donnee[0], a.donnee[1]);
    if (valeur !== a.valeurPdf) throw new Error(`Zone discordante avec la source : ${zone}`);
    return { zone, ligne: a.donnee[1], chiffre: chiffre(valeur, a.unite, 'publie', a.perimetre ?? 'Comptes consolidés') };
  });
}

/** Ordre fixe, la bonne réponse jamais en premier. */
export function missionsSonatel(): MissionLecture[] {
  return [
    {
      id: 'fonds-propres',
      extrait: 'bilan-passif',
      correct: 'cp-groupe',
      choix: choixDe('bilan-passif', ['cp-total', 'cp-groupe', 'passif-total', 'cp-minoritaires']),
    },
    {
      id: 'resultat',
      extrait: 'compte-de-resultat',
      correct: 'cr-groupe',
      choix: choixDe('compte-de-resultat', ['cr-net', 'cr-exploitation', 'cr-groupe', 'cr-minoritaires']),
    },
  ];
}

// ── Enquête : quatre calculs à refaire soi-même ─────────────────────────────

export interface EtapeEnquete {
  id: 'roe' | 'pb' | 'per' | 'rendement';
  /** Opération écrite avec les montants de la feuille d'analyste. */
  formule: string;
  /** Valeur exacte, dans l'unité affichée (29,46 pour 29,46 %). */
  attendu: number;
  tolerance: number;
  pourcentage: boolean;
  chiffre: Chiffre;
}

export function etapesEnquete(): EtapeEnquete[] {
  const c = casSonatelValorisation();
  const { resultat, fondsPropres, capitalisation } = c.entrees;
  const r = calculerRatios(c.entrees);
  const coursV = c.cours.valeur;
  const div = c.dividendeBrut.valeur;
  return [
    { id: 'roe', formule: `${nombre(resultat, 1)} ÷ ${nombre(fondsPropres, 1)}`, attendu: r.roe! * 100, tolerance: 0.15, pourcentage: true, chiffre: c.roe },
    { id: 'pb', formule: `${nombre(capitalisation)} ÷ ${nombre(fondsPropres, 1)}`, attendu: r.pb!, tolerance: 0.02, pourcentage: false, chiffre: c.pb },
    { id: 'per', formule: `${nombre(capitalisation)} ÷ ${nombre(resultat, 1)}`, attendu: r.per!, tolerance: 0.1, pourcentage: false, chiffre: c.per },
    { id: 'rendement', formule: `${nombre(div, 1)} ÷ ${nombre(coursV)}`, attendu: (div / coursV) * 100, tolerance: 0.1, pourcentage: true, chiffre: c.rendementBrut },
  ];
}
