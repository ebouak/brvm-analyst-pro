import donnees from '@/lib/academy/contenus/niveau2/sources/sonatel-2025.json';
import type { CategorieChiffre, Chiffre } from './chiffre';
import { EXERCICE_SONATEL, valeurSonatel2025 } from './sonatel2025';

/**
 * Leçon 2 « Le PER » — calculs purs. Le PER dépend du COURS : le pas à pas est
 * figé à la séance de référence de la source (cours_reference), et le dit ; le
 * PER du jour reste lu en base par les blocs « données réelles » de la leçon.
 */
export interface ResultatPer {
  bpa: number | null;
  per: number | null;
  rendementPct: number | null;
}

/** BPA = résultat ÷ actions ; PER = cours ÷ BPA ; rendement = 1 ÷ PER. Perte : PER sans signification (null). */
export function calculerPer(resultat: number, actions: number, cours: number): ResultatPer {
  if (!Number.isFinite(resultat) || !(actions > 0) || !(cours > 0)) return { bpa: null, per: null, rendementPct: null };
  const bpa = resultat / actions;
  if (bpa <= 0) return { bpa, per: null, rendementPct: null };
  const per = cours / bpa;
  return { bpa, per, rendementPct: 100 / per };
}

/**
 * Bénéfice par action affiché par le calculateur : une décimale d'ordinaire, mais un
 * BPA minuscule (quelques francs de perte sur des millions d'actions) garde deux
 * chiffres significatifs. Arrondi à une décimale, il s'afficherait « -0,0 » : un
 * zéro signé qui ne dit ni l'ordre de grandeur ni qu'il y a perte.
 */
export function formaterBpa(bpa: number): string {
  const a = Math.abs(bpa);
  const decimales = a === 0 || a >= 0.1 ? 1 : Math.min(8, 1 - Math.floor(Math.log10(a)));
  return bpa.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: decimales });
}

function lire(tableau: string, ligne: string, colonne = 0): number {
  const v = valeurSonatel2025(tableau, ligne, colonne);
  if (v === null) throw new Error(`Donnée absente de la source : ${tableau} / ${ligne}`);
  return v;
}

export interface EtapePer {
  id: string;
  libelle: string;
  formule: string;
  chiffre: Chiffre;
}

const nombre = (v: number, d = 0) => v.toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d });

/** Le PER de Sonatel pas à pas, au cours de clôture de référence de la source. */
export function perSonatelPasAPas(): { date: string; etapes: EtapePer[] } {
  const ref = donnees.cours_reference;
  const cours = ref.cloture_fcfa;
  const actions = lire('titres', 'actions_apres_fractionnement');
  const groupeM = lire('compte_de_resultat', 'Résultat net part du groupe (propriétaires de la maison mère)');
  const consoM = lire('compte_de_resultat', 'Résultat net de l’ensemble consolidé');
  const capMd = (cours * actions) / 1e9;
  const bpaG = (groupeM * 1e6) / actions;
  const bpaC = (consoM * 1e6) / actions;
  const perG = cours / bpaG;
  const perC = cours / bpaC;
  const c = (valeur: number, unite: string, categorie: CategorieChiffre, perimetre: string, decimales = 0): Chiffre => ({
    valeur: decimales ? Math.round(valeur * 10 ** decimales) / 10 ** decimales : Math.round(valeur),
    unite,
    categorie,
    exercice: EXERCICE_SONATEL,
    perimetre,
    decimales,
  });
  const date = new Date(`${ref.date}T00:00:00Z`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  return {
    date: ref.date,
    etapes: [
      { id: 'cours', libelle: 'Cours de clôture', formule: `Séance du ${date}`, chiffre: c(cours, 'FCFA', 'publie', 'Clôture BRVM, base WestBourse') },
      { id: 'actions', libelle: 'Nombre d’actions', formule: 'Après le fractionnement d’octobre', chiffre: c(actions, 'actions', 'publie', 'Sonatel SA') },
      { id: 'capitalisation', libelle: 'Capitalisation', formule: `${nombre(cours)} × ${nombre(actions)}`, chiffre: c(capMd, 'Md FCFA', 'calcule', 'Cours × nombre d’actions') },
      { id: 'bpa-groupe', libelle: 'Bénéfice par action, part du groupe', formule: `${nombre(groupeM / 1000, 1)} Md ÷ ${nombre(actions)}`, chiffre: c(bpaG, 'FCFA', 'calcule', 'Résultat part du groupe ÷ actions', 1) },
      { id: 'bpa-conso', libelle: 'Bénéfice par action, résultat consolidé', formule: `${nombre(consoM / 1000, 1)} Md ÷ ${nombre(actions)}`, chiffre: c(bpaC, 'FCFA', 'calcule', 'Résultat consolidé ÷ actions', 1) },
      { id: 'per-groupe', libelle: 'PER sur la part du groupe', formule: `${nombre(cours)} ÷ ${nombre(bpaG, 1)}`, chiffre: c(perG, 'fois', 'calcule', 'Cours ÷ BPA part du groupe', 1) },
      { id: 'per-conso', libelle: 'PER sur le résultat consolidé', formule: `${nombre(cours)} ÷ ${nombre(bpaC, 1)}`, chiffre: c(perC, 'fois', 'calcule', 'Cours ÷ BPA consolidé', 1) },
    ],
  };
}

/**
 * Seuils des zones de lecture, LUS dans le contenu de la leçon (bloc « stats » du §2 :
 * « Moins de 8 », « 8 à 20 », « Plus de 20 »). Incohérents ou absents : null, rien n'est deviné.
 */
export function zonesPer(stats: readonly { valeur: string }[]): { bas: number; haut: number } | null {
  const nombres = stats.map((s) => [...s.valeur.matchAll(/\d+(?:[.,]\d+)?/g)].map((m) => Number(m[0].replace(',', '.'))));
  if (nombres.length !== 3) return null;
  const [faible, milieu, eleve] = nombres;
  if (faible.length !== 1 || milieu.length !== 2 || eleve.length !== 1) return null;
  if (faible[0] !== milieu[0] || milieu[1] !== eleve[0] || milieu[0] >= milieu[1]) return null;
  return { bas: milieu[0], haut: milieu[1] };
}

/** Valeurs injectées dans les mises en situation de la Leçon 2 : jamais écrites à la main. */
export function valeursExercicesPer(): Record<string, string> {
  const bpaAvant = lire('compte_de_resultat', 'Résultat net par action part du groupe, en FCFA, AVANT fractionnement (100 millions d’actions)');
  const pas = perSonatelPasAPas().etapes;
  const val = (id: string) => pas.find((e) => e.id === id)!.chiffre;
  return {
    bpa_avant: `${nombre(bpaAvant)} FCFA`,
    bpa_apres: `${nombre(val('bpa-groupe').valeur, 1)} FCFA`,
  };
}
