import source from '@/lib/academy/contenus/niveau2/sources/cours-complet-2026-11-23.json';
import type { CategorieChiffre, Chiffre } from './chiffre';
import type { Cascade, EtapeCascade } from './derivations';

/**
 * Leçon 4 « Analyser une banque cotée » — couche de calcul pure.
 *
 *  1. Le cas Société Générale Côte d’Ivoire (SGBC), exercices 2024 et 2025 : SEULS
 *     les montants de sources/cours-complet-2026-11-23.json sont lus (comptes publiés
 *     par la banque, base WESTBOURSE). Tout ratio recalculé, tout montant obtenu par
 *     différence porte la catégorie « calcule ». Aucun résultat avant impôt n'est
 *     produit : il ne figure pas dans la source, et RBE − coût du risque n'en est pas un.
 *  2. Le laboratoire de performance bancaire, sur des montants FICTIFS : chaque
 *     indicateur qui n'a pas de sens (PNB nul, dépôts nuls…) vaut null avec sa raison.
 */

// ── 1. Le cas SGBC ──────────────────────────────────────────────────────────

export const CODE_SGBC = 'SGBC';
export const ANNEES_SGBC = ['2024', '2025'] as const;
export type AnneeSgbc = (typeof ANNEES_SGBC)[number];

interface AnneeSource {
  revenu: number;
  rn: number;
  rbe: number;
  cout_du_risque: number;
  cp: number;
  actif: number;
  depots?: number;
  credits?: number;
  coefficient_exploitation_pct?: number;
  taux_creances_souffrance_pct?: number;
  couverture_pct?: number;
}

const SGBC = source.societes.SGBC as unknown as { nom: string; annuel: Record<string, AnneeSource> };
/** Date de lecture de la base (AAAA-MM-JJ) et nom de la banque, tels que la source les donne. */
export const LU_LE_SGBC: string = source.lu_le;
export const NOM_SGBC: string = SGBC.nom;

function annee(a: AnneeSgbc): AnneeSource {
  const v = SGBC.annuel[a];
  if (!v) throw new Error(`Exercice absent de la source : SGBC ${a}`);
  return v;
}

function exiger(v: number | undefined, quoi: string): number {
  if (v === undefined || !Number.isFinite(v)) throw new Error(`Donnée absente de la source : SGBC ${quoi}`);
  return v;
}

function chiffre(valeur: number, unite: string, categorie: CategorieChiffre, exercice: string, perimetre: string, decimales = 1): Chiffre {
  const p = 10 ** decimales;
  return { valeur: Math.round(valeur * p) / p, unite, categorie, exercice, perimetre, decimales };
}

const d1 = (v: number) => Math.round(v * 10) / 10;

export interface ExerciceBanque {
  exercice: AnneeSgbc;
  pnb: Chiffre;
  /** PNB − RBE : calculé (il comprend les dotations aux amortissements). */
  fraisGeneraux: Chiffre;
  rbe: Chiffre;
  coutRisque: Chiffre;
  /** RBE − coût du risque − résultat net : par différence, ce n'est PAS un chiffre publié. */
  autres: Chiffre;
  resultatNet: Chiffre;
  /** Publié si la source le donne, sinon 1 − RBE ÷ PNB (calculé). */
  coefficient: Chiffre;
  capitauxPropres: Chiffre;
  totalBilan: Chiffre;
  roe: Chiffre;
}

export function exerciceSgbc(a: AnneeSgbc): ExerciceBanque {
  const s = annee(a);
  const pnb = exiger(s.revenu, `${a} PNB`);
  const rbe = exiger(s.rbe, `${a} RBE`);
  const cdr = exiger(s.cout_du_risque, `${a} coût du risque`);
  const rn = exiger(s.rn, `${a} résultat net`);
  const cp = exiger(s.cp, `${a} capitaux propres`);
  const coef =
    s.coefficient_exploitation_pct !== undefined
      ? chiffre(s.coefficient_exploitation_pct, '%', 'publie', a, 'Coefficient d’exploitation publié')
      : chiffre((1 - rbe / pnb) * 100, '%', 'calcule', a, '1 − résultat brut d’exploitation ÷ PNB');
  return {
    exercice: a,
    pnb: chiffre(pnb, 'Md FCFA', 'publie', a, 'Produit net bancaire'),
    // Différences prises sur les montants AFFICHÉS (au dixième) : la cascade se lit sans écart d'arrondi.
    fraisGeneraux: chiffre(d1(pnb) - d1(rbe), 'Md FCFA', 'calcule', a, 'PNB − résultat brut d’exploitation'),
    rbe: chiffre(rbe, 'Md FCFA', 'publie', a, 'Résultat brut d’exploitation'),
    coutRisque: chiffre(cdr, 'Md FCFA', 'publie', a, 'Coût du risque'),
    autres: chiffre(d1(rbe) - d1(cdr) - d1(rn), 'Md FCFA', 'calcule', a, 'Par différence : impôt et autres éléments'),
    resultatNet: chiffre(rn, 'Md FCFA', 'publie', a, 'Résultat net'),
    coefficient: coef,
    capitauxPropres: chiffre(cp, 'Md FCFA', 'publie', a, 'Capitaux propres de clôture'),
    totalBilan: chiffre(exiger(s.actif, `${a} total du bilan`), 'Md FCFA', 'publie', a, 'Total du bilan'),
    roe: chiffre((rn / cp) * 100, '%', 'calcule', a, 'Résultat net ÷ capitaux propres de clôture'),
  };
}

/** Variation en %, calculée sur les montants NON arrondis de la source. */
export function variationPct(avant: number, apres: number): number | null {
  if (!Number.isFinite(avant) || !Number.isFinite(apres) || avant === 0) return null;
  return ((apres - avant) / Math.abs(avant)) * 100;
}

export type IdPosteResultat = 'pnb' | 'fraisGeneraux' | 'rbe' | 'coutRisque' | 'resultatNet';
export const POSTES_RESULTAT: readonly IdPosteResultat[] = ['pnb', 'fraisGeneraux', 'rbe', 'coutRisque', 'resultatNet'];

export interface ComparaisonSgbc {
  avant: ExerciceBanque;
  apres: ExerciceBanque;
  variations: Record<IdPosteResultat, Chiffre>;
  /** Signes lus sur les données : la phrase de diagnostic doit leur correspondre (test). */
  diagnostic: { activite: 'hausse' | 'baisse'; risque: 'hausse' | 'baisse'; benefice: 'stable' | 'hausse' | 'baisse' };
}

const brut = (e: ExerciceBanque, k: IdPosteResultat): number => {
  const s = annee(e.exercice);
  switch (k) {
    case 'pnb':
      return s.revenu;
    case 'fraisGeneraux':
      return s.revenu - s.rbe;
    case 'rbe':
      return s.rbe;
    case 'coutRisque':
      return s.cout_du_risque;
    case 'resultatNet':
      return s.rn;
  }
};

/** Un bénéfice qui bouge de moins de 1 % est dit « stable ». */
export const SEUIL_STABLE_PCT = 1;

export function comparaisonSgbc(): ComparaisonSgbc {
  const avant = exerciceSgbc('2024');
  const apres = exerciceSgbc('2025');
  const variations = Object.fromEntries(
    POSTES_RESULTAT.map((k) => {
      const v = variationPct(brut(avant, k), brut(apres, k));
      if (v === null) throw new Error(`Variation incalculable : ${k}`);
      return [k, chiffre(v, '%', 'calcule', '2025', 'Variation 2025 sur 2024')];
    }),
  ) as Record<IdPosteResultat, Chiffre>;
  const sens = (v: number): 'hausse' | 'baisse' => (v >= 0 ? 'hausse' : 'baisse');
  const vrn = variations.resultatNet.valeur;
  return {
    avant,
    apres,
    variations,
    diagnostic: {
      activite: sens(variations.pnb.valeur),
      risque: sens(variations.coutRisque.valeur),
      benefice: Math.abs(vrn) < SEUIL_STABLE_PCT ? 'stable' : sens(vrn),
    },
  };
}

/** Cascade d'un exercice : du PNB au résultat net, sans résultat avant impôt. */
export function cascadeSgbc(a: AnneeSgbc, libelles: Record<'pnb' | 'frais' | 'rbe' | 'risque' | 'autres' | 'rn', string>): Cascade {
  const e = exerciceSgbc(a);
  const etape = (id: string, libelle: string, nature: EtapeCascade['nature'], c: Chiffre, signe = 1): EtapeCascade => ({
    id,
    libelle,
    nature,
    valeurM: signe * c.valeur * 1000,
    chiffre: { ...c, valeur: signe * c.valeur },
  });
  return {
    etapes: [
      etape('pnb', libelles.pnb, 'total', e.pnb),
      etape('frais', libelles.frais, 'variation', e.fraisGeneraux, -1),
      etape('rbe', libelles.rbe, 'total', e.rbe),
      etape('risque', libelles.risque, 'variation', e.coutRisque, -1),
      etape('autres', libelles.autres, 'variation', e.autres, -1),
      etape('rn', libelles.rn, 'total', e.resultatNet),
    ],
    ecartM: 0,
  };
}

// ── Le bilan SGBC 2025 : ressources et emplois ──────────────────────────────

export type IdBloc = 'depots' | 'autresRessources' | 'fondsPropres' | 'credits' | 'autresEmplois';
export interface BlocBancaire {
  id: IdBloc;
  cote: 'ressources' | 'emplois';
  chiffre: Chiffre;
}

export interface BilanBancaire {
  exercice: AnneeSgbc;
  total: Chiffre;
  ressources: BlocBancaire[];
  emplois: BlocBancaire[];
  creditsSurDepots: Chiffre;
  coutRisqueSurCredits: Chiffre;
  tauxSouffrance: Chiffre;
  couverture: Chiffre;
}

/** Un pourcentage publié garde la précision du document (pas de « 8,0 » pour « 8 »). */
const publiePct = (v: number, a: string, perimetre: string) =>
  chiffre(v, '%', 'publie', a, perimetre, Number.isInteger(v) ? 0 : 1);

export function bilanSgbc(a: AnneeSgbc = '2025'): BilanBancaire {
  const s = annee(a);
  const depots = exiger(s.depots, `${a} dépôts`);
  const credits = exiger(s.credits, `${a} crédits`);
  const cp = exiger(s.cp, `${a} capitaux propres`);
  const actif = exiger(s.actif, `${a} total du bilan`);
  const autresR = actif - depots - cp;
  const autresE = actif - credits;
  if (autresR < 0 || autresE < 0) throw new Error('Bilan SGBC incohérent');
  const bloc = (id: IdBloc, cote: BlocBancaire['cote'], v: number, categorie: CategorieChiffre, perimetre: string): BlocBancaire => ({
    id,
    cote,
    chiffre: chiffre(v, 'Md FCFA', categorie, a, perimetre),
  });
  return {
    exercice: a,
    total: chiffre(actif, 'Md FCFA', 'publie', a, 'Total du bilan'),
    ressources: [
      bloc('depots', 'ressources', depots, 'publie', 'Dépôts de la clientèle'),
      bloc('autresRessources', 'ressources', autresR, 'calcule', 'Par différence : total − dépôts − capitaux propres'),
      bloc('fondsPropres', 'ressources', cp, 'publie', 'Capitaux propres'),
    ],
    emplois: [
      bloc('credits', 'emplois', credits, 'publie', 'Crédits à la clientèle'),
      bloc('autresEmplois', 'emplois', autresE, 'calcule', 'Par différence : total − crédits'),
    ],
    creditsSurDepots: chiffre((credits / depots) * 100, '%', 'calcule', a, 'Crédits ÷ dépôts de la clientèle'),
    coutRisqueSurCredits: chiffre((s.cout_du_risque / credits) * 100, '%', 'calcule', a, 'Coût du risque ÷ crédits de clôture', 2),
    // Publiés en points entiers : affichés tels quels, sans décimale inventée.
    tauxSouffrance: publiePct(exiger(s.taux_creances_souffrance_pct, `${a} taux de créances en souffrance`), a, 'Taux de créances en souffrance'),
    couverture: publiePct(exiger(s.couverture_pct, `${a} couverture`), a, 'Taux de couverture par les provisions'),
  };
}

// ── 2. Le laboratoire de performance bancaire (montants fictifs) ────────────

export interface EntreesBanque {
  depots: number;
  credits: number;
  /** En % de l'encours de crédits. */
  tauxSouffrance: number;
  /** En % de l'encours en souffrance. */
  couverture: number;
  pnb: number;
  frais: number;
  coutRisque: number;
  /** Taux d'impôt PÉDAGOGIQUE, en % : pas un taux légal. */
  tauxImpot: number;
}
export type IdEntreeBanque = keyof EntreesBanque;
export const ENTREES_BANQUE: readonly IdEntreeBanque[] = ['depots', 'credits', 'tauxSouffrance', 'couverture', 'pnb', 'frais', 'coutRisque', 'tauxImpot'];

export type RaisonBanque = 'depots-nuls' | 'credits-nuls' | 'pnb-non-positif' | 'donnee-manquante';
export const TEXTE_RAISON_BANQUE: Record<RaisonBanque, string> = {
  'depots-nuls': 'les dépôts sont nuls',
  'credits-nuls': 'il n’y a aucun crédit',
  'pnb-non-positif': 'le produit net bancaire est nul ou négatif',
  'donnee-manquante': 'une donnée manque',
};

export type IdSortieBanque =
  | 'creditsDepots'
  | 'encoursSouffrance'
  | 'provisions'
  | 'coefficient'
  | 'rbe'
  | 'coutRisqueCredits'
  | 'resultatAvantImpot'
  | 'impot'
  | 'resultatNet';

export interface PerformanceBanque {
  creditsDepots: number | null;
  encoursSouffrance: number | null;
  provisions: number | null;
  coefficient: number | null;
  rbe: number | null;
  coutRisqueCredits: number | null;
  resultatAvantImpot: number | null;
  impot: number | null;
  resultatNet: number | null;
  raisons: Partial<Record<IdSortieBanque, RaisonBanque>>;
}

const fini = (...v: number[]) => v.every(Number.isFinite);

/** Simulation SIMPLIFIÉE : l'impôt ne s'applique qu'à un résultat positif, sans report de pertes. */
export function calculerPerformance(e: EntreesBanque): PerformanceBanque {
  const r: PerformanceBanque = {
    creditsDepots: null,
    encoursSouffrance: null,
    provisions: null,
    coefficient: null,
    rbe: null,
    coutRisqueCredits: null,
    resultatAvantImpot: null,
    impot: null,
    resultatNet: null,
    raisons: {},
  };
  if (!fini(e.depots, e.credits)) r.raisons.creditsDepots = 'donnee-manquante';
  else if (e.depots <= 0) r.raisons.creditsDepots = 'depots-nuls';
  else r.creditsDepots = (e.credits / e.depots) * 100;

  if (!fini(e.credits, e.tauxSouffrance)) r.raisons.encoursSouffrance = 'donnee-manquante';
  else r.encoursSouffrance = Math.max(0, e.credits) * (e.tauxSouffrance / 100);

  if (r.encoursSouffrance === null || !fini(e.couverture)) r.raisons.provisions = 'donnee-manquante';
  else r.provisions = r.encoursSouffrance * (e.couverture / 100);

  if (!fini(e.pnb, e.frais)) {
    r.raisons.coefficient = 'donnee-manquante';
    r.raisons.rbe = 'donnee-manquante';
  } else {
    r.rbe = e.pnb - e.frais;
    if (e.pnb <= 0) r.raisons.coefficient = 'pnb-non-positif';
    else r.coefficient = (e.frais / e.pnb) * 100;
  }

  if (!fini(e.credits, e.coutRisque)) r.raisons.coutRisqueCredits = 'donnee-manquante';
  else if (e.credits <= 0) r.raisons.coutRisqueCredits = 'credits-nuls';
  else r.coutRisqueCredits = (e.coutRisque / e.credits) * 100;

  if (r.rbe === null || !fini(e.coutRisque, e.tauxImpot)) {
    r.raisons.resultatAvantImpot = 'donnee-manquante';
    r.raisons.impot = 'donnee-manquante';
    r.raisons.resultatNet = 'donnee-manquante';
  } else {
    r.resultatAvantImpot = r.rbe - e.coutRisque;
    r.impot = r.resultatAvantImpot > 0 ? r.resultatAvantImpot * (e.tauxImpot / 100) : 0;
    r.resultatNet = r.resultatAvantImpot - r.impot;
  }
  return r;
}

export const NOM_ENTREE_BANQUE: Record<IdEntreeBanque, string> = {
  depots: 'Les dépôts',
  credits: 'Les crédits',
  tauxSouffrance: 'Le taux de créances en souffrance',
  couverture: 'Le taux de couverture',
  pnb: 'Le produit net bancaire',
  frais: 'Les frais généraux',
  coutRisque: 'Le coût du risque',
  tauxImpot: 'Le taux d’impôt',
};

export const NOM_SORTIE_BANQUE: Record<IdSortieBanque, string> = {
  creditsDepots: 'le ratio crédits ÷ dépôts',
  encoursSouffrance: 'l’encours en souffrance',
  provisions: 'les provisions',
  coefficient: 'le coefficient d’exploitation',
  rbe: 'le résultat brut d’exploitation',
  coutRisqueCredits: 'le coût du risque rapporté aux crédits',
  resultatAvantImpot: 'le résultat avant impôt',
  impot: 'l’impôt',
  resultatNet: 'le résultat net',
};

const SORTIES: readonly IdSortieBanque[] = [
  'creditsDepots',
  'encoursSouffrance',
  'provisions',
  'coefficient',
  'rbe',
  'coutRisqueCredits',
  'resultatAvantImpot',
  'impot',
  'resultatNet',
];

/** Ce que chaque entrée NE touche PAS, dit à l'apprenant (le piège le plus instructif). */
const SANS_EFFET: Partial<Record<IdEntreeBanque, string>> = {
  depots: 'Le résultat ne bouge pas : dans cette simulation, collecter plus de dépôts ne rapporte rien tant qu’ils ne sont pas prêtés ou placés.',
  tauxSouffrance: 'Le résultat ne bouge pas ici, car le coût du risque est une saisie distincte : dans la réalité, plus de créances en souffrance finit par coûter en provisions.',
  couverture: 'Le résultat ne bouge pas ici, car le coût du risque est une saisie distincte : dans la réalité, relever la couverture se fait par des dotations, qui pèsent sur le résultat.',
};

const egal = (a: number, b: number) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));

/** Phrase qui explique le DERNIER changement, sans jargon ; '' si rien n'a changé. */
export function expliquerChangementBanque(avant: EntreesBanque, apres: EntreesBanque): string {
  const changees = ENTREES_BANQUE.filter((k) => !(Number.isNaN(avant[k]) && Number.isNaN(apres[k])) && !egal(avant[k], apres[k]));
  if (changees.length === 0) return '';
  if (changees.length > 1) return 'Nouvelles hypothèses chargées : tous les indicateurs sont recalculés.';
  const k = changees[0];
  const ra = calculerPerformance(avant);
  const rb = calculerPerformance(apres);
  const monte = apres[k] > avant[k];
  const mouvements = SORTIES.flatMap((s) => {
    const a = ra[s];
    const b = rb[s];
    if (a === null || b === null || egal(a, b)) return [];
    return [`${NOM_SORTIE_BANQUE[s]} ${b > a ? 'monte' : 'baisse'}`];
  });
  const phrases = [`${NOM_ENTREE_BANQUE[k]} ${monte ? 'augmente' : 'diminue'}${mouvements.length ? ` : ${mouvements.join(', ')}` : ''}.`];
  for (const s of SORTIES) {
    const raison = rb.raisons[s];
    if (rb[s] === null && raison && ra[s] !== null) phrases.push(`${majuscule(NOM_SORTIE_BANQUE[s])} n’a plus de sens : ${TEXTE_RAISON_BANQUE[raison]}.`);
    if (rb[s] !== null && ra[s] === null) phrases.push(`${majuscule(NOM_SORTIE_BANQUE[s])} retrouve un sens.`);
  }
  if (SANS_EFFET[k] && rb.resultatNet !== null && ra.resultatNet !== null && egal(ra.resultatNet, rb.resultatNet)) phrases.push(SANS_EFFET[k]!);
  if (rb.resultatAvantImpot !== null && rb.resultatAvantImpot <= 0 && (ra.resultatAvantImpot ?? 1) > 0) {
    phrases.push('Le résultat avant impôt devient nul ou négatif : la simulation ne calcule alors plus d’impôt.');
  }
  return phrases.join(' ');
}

const majuscule = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

export interface PrereglageBanque {
  id: 'equilibree' | 'tension';
  entrees: EntreesBanque;
}

/** Deux banques FICTIVES (Md FCFA) : aucune ne décrit une banque réelle. */
export const PREREGLAGES_BANQUE: readonly PrereglageBanque[] = [
  {
    id: 'equilibree',
    entrees: { depots: 1000, credits: 800, tauxSouffrance: 8, couverture: 75, pnb: 100, frais: 55, coutRisque: 12, tauxImpot: 25 },
  },
  {
    id: 'tension',
    entrees: { depots: 1000, credits: 1050, tauxSouffrance: 15, couverture: 50, pnb: 100, frais: 70, coutRisque: 35, tauxImpot: 25 },
  },
];
