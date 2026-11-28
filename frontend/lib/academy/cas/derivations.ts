import type { CategorieChiffre, Chiffre } from './chiffre';
import { EXERCICE_SONATEL, valeurSonatel2025 } from './sonatel2025';

/**
 * Chiffres dérivés de la source vérifiée Sonatel 2025 pour les graphiques de la
 * Leçon 1 (spec §5.4). Tout est calculé ici, rien n'est saisi : un chiffre publié
 * garde l'étiquette « publié » (arrondi au milliard pour l'affichage), un chiffre
 * que nous calculons porte « calculé ». Les écarts d'arrondi du communiqué sont
 * MONTRÉS, jamais absorbés.
 */
const GROUPE = 'Groupe, comptes consolidés';
const CR = 'compte_de_resultat';
const ACTIF = 'bilan_actif';
const PASSIF = 'bilan_passif';
const FLUX = 'flux_de_tresorerie';
const AFFECT = 'affectation_du_resultat_2025';

function lire(tableau: string, ligne: string, colonne = 0): number {
  const v = valeurSonatel2025(tableau, ligne, colonne);
  if (v === null) throw new Error(`Donnée absente de la source : ${tableau} / ${ligne}`);
  return v;
}

/** Millions de FCFA → chiffre en milliards, une décimale. */
function md(valeurM: number, categorie: CategorieChiffre, perimetre = GROUPE): Chiffre {
  return { valeur: valeurM / 1000, unite: 'Md FCFA', decimales: 1, categorie, exercice: EXERCICE_SONATEL, perimetre };
}

function pct(valeur: number, perimetre = GROUPE): Chiffre {
  return { valeur: Math.round(valeur * 10) / 10, unite: '%', decimales: 1, categorie: 'calcule', exercice: EXERCICE_SONATEL, perimetre };
}

function variationPct(tableau: string, ligne: string): Chiffre {
  return pct((lire(tableau, ligne, 0) / lire(tableau, ligne, 1) - 1) * 100, 'Évolution sur un an');
}

export interface Indicateur {
  id: string;
  libelle: string;
  chiffre: Chiffre;
  variation?: Chiffre;
}

export function indicateursResultat(): Indicateur[] {
  const ca = lire(CR, 'Chiffre d’affaires');
  const re = lire(CR, 'Résultat d’exploitation');
  return [
    { id: 'ca', libelle: 'Chiffre d’affaires', chiffre: md(ca, 'publie'), variation: variationPct(CR, 'Chiffre d’affaires') },
    { id: 're', libelle: 'Résultat d’exploitation', chiffre: md(re, 'publie'), variation: variationPct(CR, 'Résultat d’exploitation') },
    {
      id: 'rn',
      libelle: 'Résultat net consolidé',
      chiffre: md(lire(CR, 'Résultat net de l’ensemble consolidé'), 'publie'),
      variation: variationPct(CR, 'Résultat net de l’ensemble consolidé'),
    },
    { id: 'marge', libelle: 'Marge d’exploitation', chiffre: pct((re / ca) * 100, 'Résultat d’exploitation ÷ chiffre d’affaires') },
  ];
}

export function dettesFinancieresM(): number {
  return lire(PASSIF, 'Passifs financiers non courants') + lire(PASSIF, 'Passifs financiers courants');
}

export function indicateursBilan(): Indicateur[] {
  return [
    { id: 'total', libelle: 'Total du bilan', chiffre: md(lire(ACTIF, 'Total de l’actif'), 'publie') },
    { id: 'cp', libelle: 'Capitaux propres', chiffre: md(lire(PASSIF, 'Total capitaux propres'), 'publie') },
    {
      id: 'dettes',
      libelle: 'Dettes financières',
      chiffre: md(dettesFinancieresM(), 'calcule', 'Passifs financiers non courants + courants'),
    },
    { id: 'dispo', libelle: 'Disponibilités', chiffre: md(lire(ACTIF, 'Disponibilités et quasi-disponibilités'), 'publie') },
  ];
}

export interface EtapeCascade {
  id: string;
  libelle: string;
  nature: 'total' | 'variation';
  valeurM: number;
  chiffre: Chiffre;
}

export interface Cascade {
  etapes: EtapeCascade[];
  /** Total publié − somme des lignes publiées, en millions de FCFA (arrondis du communiqué). */
  ecartM: number;
}

function total(id: string, libelle: string, valeurM: number, categorie: CategorieChiffre = 'publie'): EtapeCascade {
  return { id, libelle, nature: 'total', valeurM, chiffre: md(valeurM, categorie) };
}
function variation(id: string, libelle: string, valeurM: number, categorie: CategorieChiffre = 'publie'): EtapeCascade {
  return { id, libelle, nature: 'variation', valeurM, chiffre: md(valeurM, categorie) };
}

/** Du chiffre d'affaires au résultat net : les charges d'exploitation sont DÉDUITES (calculées), le reste est publié. */
export function cascadeResultat(): Cascade {
  const ca = lire(CR, 'Chiffre d’affaires');
  const re = lire(CR, 'Résultat d’exploitation');
  const rf = lire(CR, 'Résultat financier');
  const is = lire(CR, 'Impôt sur les sociétés');
  const rn = lire(CR, 'Résultat net de l’ensemble consolidé');
  return {
    etapes: [
      total('ca', 'Chiffre d’affaires', ca),
      variation('charges', 'Charges et autres éléments d’exploitation (chiffre d’affaires moins résultat d’exploitation)', re - ca, 'calcule'),
      total('re', 'Résultat d’exploitation', re),
      variation('rf', 'Résultat financier', rf),
      variation('is', 'Impôt sur les sociétés', is),
      total('rn', 'Résultat net de l’ensemble consolidé', rn),
    ],
    ecartM: rn - (re + rf + is),
  };
}

/** De la trésorerie d'ouverture à celle de clôture : toutes les lignes sont publiées. */
export function cascadeFlux(): Cascade {
  const ouverture = lire(FLUX, 'Disponibilités à l’ouverture');
  const lignes = [
    variation('exploitation', 'Activités d’exploitation', lire(FLUX, 'Trésorerie générée par les activités d’exploitation')),
    variation('investissement', 'Activités d’investissement', lire(FLUX, 'Trésorerie générée par les activités d’investissement')),
    variation('financement', 'Activités de financement', lire(FLUX, 'Trésorerie générée par les activités de financement')),
    variation('change', 'Effet des taux de change', lire(FLUX, 'Incidence des taux de change sur la trésorerie')),
  ];
  const cloture = lire(FLUX, 'Disponibilités à la clôture');
  const somme = lignes.reduce((s, l) => s + l.valeurM, 0);
  return {
    etapes: [total('ouverture', 'Trésorerie à l’ouverture', ouverture), ...lignes, total('cloture', 'Trésorerie à la clôture', cloture)],
    ecartM: cloture - (ouverture + somme),
  };
}

/** Somme des quatre flux, à comparer à la « variation nette » publiée. */
export function sommeDesFluxM(): number {
  return cascadeFlux()
    .etapes.filter((e) => e.nature === 'variation')
    .reduce((s, e) => s + e.valeurM, 0);
}

export interface BlocBilan {
  id: string;
  libelle: string;
  valeurM: number;
  chiffre: Chiffre;
}

/**
 * Bilan en blocs. « Autres passifs » se construit depuis les sous-totaux PUBLIÉS
 * (passifs non courants et courants, hors dettes financières) : rien n'est un solde
 * fourre-tout. Le communiqué arrondit : part du groupe + minoritaires = total des
 * capitaux propres moins un million. Cet écart est rendu (ecartPassifM), pas caché.
 */
export function blocsBilan(): { actif: BlocBilan[]; passif: BlocBilan[]; totalM: number; ecartPassifM: number } {
  const totalActif = lire(ACTIF, 'Total de l’actif');
  const totalPassif = lire(PASSIF, 'Total du passif et des capitaux propres');
  if (totalActif !== totalPassif) throw new Error('Bilan déséquilibré dans la source');
  const dispo = lire(ACTIF, 'Disponibilités et quasi-disponibilités');
  const courant = lire(ACTIF, 'Total de l’actif courant');
  const dettes = dettesFinancieresM();
  const autres =
    lire(PASSIF, 'Total des passifs non courants') - lire(PASSIF, 'Passifs financiers non courants') +
    (lire(PASSIF, 'Total des passifs courants') - lire(PASSIF, 'Passifs financiers courants'));
  const bloc = (id: string, libelle: string, valeurM: number, categorie: CategorieChiffre): BlocBilan => ({
    id,
    libelle,
    valeurM,
    chiffre: md(valeurM, categorie),
  });
  const resultat = {
    actif: [
      bloc('non-courant', 'Actif non courant', lire(ACTIF, 'Total de l’actif non courant'), 'publie'),
      bloc('courant', 'Actif courant hors disponibilités', courant - dispo, 'calcule'),
      bloc('dispo', 'Disponibilités', dispo, 'publie'),
    ],
    passif: [
      bloc('cp-groupe', 'Capitaux propres, part du groupe', lire(PASSIF, 'Capitaux propres part du groupe'), 'publie'),
      bloc('cp-minoritaires', 'Capitaux propres des minoritaires', lire(PASSIF, 'Capitaux propres des minoritaires'), 'publie'),
      bloc('dettes', 'Dettes financières', dettes, 'calcule'),
      bloc('autres', 'Autres passifs (fournisseurs, impôts, autres dettes)', autres, 'calcule'),
    ],
    totalM: totalActif,
    ecartPassifM: 0,
  };
  resultat.ecartPassifM = totalPassif - resultat.passif.reduce((t, b) => t + b.valeurM, 0);
  return resultat;
}

export interface CarteDividende {
  brut: Chiffre;
  net: Chiffre;
  retenue: Chiffre;
  brutApresFractionnement: Chiffre;
  netApresFractionnement: Chiffre;
  montantTotal: Chiffre;
  tauxDistribution: Chiffre;
  reliquat: Chiffre;
}

export function carteDividende(): CarteDividende {
  const mere = 'Sonatel SA, par action d’avant le fractionnement';
  const nouvelle = 'Sonatel SA, par action d’après le fractionnement';
  const brut = lire(AFFECT, 'dividende_brut_par_action_avant_fractionnement');
  const net = lire(AFFECT, 'dividende_net_par_action_avant_fractionnement');
  const avant = lire('titres', 'actions_avant_fractionnement');
  const apres = lire('titres', 'actions_apres_fractionnement');
  const ratio = apres / avant;
  const totalFcfa = brut * avant;
  const partGroupeM = lire(CR, 'Résultat net part du groupe (propriétaires de la maison mère)');
  const parAction = (valeur: number, categorie: CategorieChiffre, perimetre: string, decimales = 0): Chiffre => ({
    valeur,
    unite: 'FCFA',
    decimales,
    categorie,
    exercice: EXERCICE_SONATEL,
    perimetre,
  });
  return {
    brut: parAction(brut, 'publie', mere),
    net: parAction(net, 'publie', mere),
    retenue: { valeur: lire(AFFECT, 'retenue_irvm_pct'), unite: '%', categorie: 'publie', exercice: EXERCICE_SONATEL, perimetre: 'IRVM' },
    brutApresFractionnement: parAction(brut / ratio, 'calcule', nouvelle, 1),
    netApresFractionnement: parAction(net / ratio, 'calcule', nouvelle),
    montantTotal: md(totalFcfa / 1e6, 'calcule', 'Dividende brut × nombre d’actions'),
    tauxDistribution: pct((totalFcfa / 1e6 / partGroupeM) * 100, 'Rapporté au résultat part du groupe consolidé'),
    reliquat: md(lire(AFFECT, 'reliquat_reporte_en_reserves_libres_fcfa') / 1e6, 'publie', 'Sonatel SA'),
  };
}

/**
 * Géométrie d'une cascade, en % de la plus grande hauteur atteinte : un total part
 * de zéro, une variation part de là où la précédente s'est arrêtée. Pur, testé.
 */
export function geometrieCascade(etapes: readonly Pick<EtapeCascade, 'nature' | 'valeurM'>[]): { gauche: number; largeur: number }[] {
  let courant = 0;
  const segments = etapes.map((e) => {
    const debut = e.nature === 'total' ? 0 : courant;
    const fin = e.nature === 'total' ? e.valeurM : courant + e.valeurM;
    courant = fin;
    return [debut, fin] as const;
  });
  const max = Math.max(1, ...segments.flat().map(Math.abs));
  return segments.map(([a, b]) => ({
    gauche: Math.round((Math.min(a, b) / max) * 10000) / 100,
    largeur: Math.round((Math.abs(b - a) / max) * 10000) / 100,
  }));
}
