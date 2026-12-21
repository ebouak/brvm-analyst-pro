export type IdProfilModele = 'dividende' | 'banques' | 'equilibre';

export interface TitreModeleInput {
  code: string;
  designation: string | null;
  cours: number;
  variationPct: number | null;
  secteur: string | null;
  pays: string | null;
  valeurEchangee: number | null;
  dividende: number | null;
}

export interface LignePortefeuilleModele {
  code: string;
  designation: string | null;
  secteur: string;
  pays: string | null;
  cours: number;
  quantite: number;
  montant: number;
  poidsPct: number;
  dividendeAnnuel: number;
  rendementPct: number | null;
  variationJourPct: number | null;
}

export interface SimulationModele {
  profil: IdProfilModele;
  titre: string;
  description: string;
  capitalCible: number;
  capitalInvesti: number;
  liquiditesReliquat: number;
  dividendeAnnuelEstime: number;
  rendementMoyenPct: number;
  variationJourFcfa: number;
  variationJourPct: number;
  nbSecteurs: number;
  nbPays: number;
  lignes: LignePortefeuilleModele[];
}

export const PROFILS_MODELES: Record<IdProfilModele, { titre: string; description: string }> = {
  dividende: {
    titre: 'Profil Dividende',
    description: 'Top 5 des valeurs payeuses selon le dernier dividende annuel connu.',
  },
  banques: {
    titre: 'Banques & Finance UEMOA',
    description: 'Valeurs bancaires et financières les plus activement échangées.',
  },
  equilibre: {
    titre: 'Équilibré multi-secteurs',
    description: '1 valeur liquide par secteur distinct (jusqu’à 5 secteurs BRVM).',
  },
};

function rdtTitre(t: TitreModeleInput): number | null {
  if (!t.dividende || t.dividende <= 0 || t.cours <= 0) return null;
  const rdt = (t.dividende / t.cours) * 100;
  return rdt > 0 && rdt < 35 ? rdt : null;
}

function estBancaire(secteur: string | null): boolean {
  if (!secteur) return false;
  const s = secteur.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  return s.includes('financ') || s.includes('banq') || s.includes('assur');
}

function selectionnerTitres(titres: TitreModeleInput[], profil: IdProfilModele): TitreModeleInput[] {
  const valides = titres.filter((t) => Number.isFinite(t.cours) && t.cours > 0);
  if (valides.length === 0) return [];

  if (profil === 'dividende') {
    const avecRdt = valides
      .map((t) => ({ t, rdt: rdtTitre(t) }))
      .filter((x): x is { t: TitreModeleInput; rdt: number } => x.rdt != null)
      .sort((a, b) => b.rdt - a.rdt)
      .slice(0, 5)
      .map((x) => x.t);
    if (avecRdt.length > 0) return avecRdt;
  }

  if (profil === 'banques') {
    const banques = valides
      .filter((t) => estBancaire(t.secteur))
      .sort((a, b) => (b.valeurEchangee ?? 0) - (a.valeurEchangee ?? 0) || (rdtTitre(b) ?? 0) - (rdtTitre(a) ?? 0))
      .slice(0, 5);
    if (banques.length > 0) return banques;
  }

  // Profil équilibré multi-secteurs (et fallback si un filtre spécialisé est vide)
  const triesLiquidite = [...valides].sort(
    (a, b) => (b.valeurEchangee ?? 0) - (a.valeurEchangee ?? 0) || (rdtTitre(b) ?? 0) - (rdtTitre(a) ?? 0),
  );
  const choisis: TitreModeleInput[] = [];
  const secteursVus = new Set<string>();
  for (const t of triesLiquidite) {
    const sec = (t.secteur ?? 'Autres').trim() || 'Autres';
    if (secteursVus.has(sec)) continue;
    secteursVus.add(sec);
    choisis.push(t);
    if (choisis.length >= 5) break;
  }
  return choisis;
}

/**
 * Construit une simulation pédagogique de portefeuille modèle sur les cours du jour.
 * Pure et déterministe, sans frais cachés ni conseil d'investissement.
 */
export function construireSimulationModele(
  titres: TitreModeleInput[],
  profil: IdProfilModele,
  capitalCible: number,
): SimulationModele {
  const meta = PROFILS_MODELES[profil];
  const cible = Number.isFinite(capitalCible) && capitalCible > 0 ? capitalCible : 5_000_000;
  const selection = selectionnerTitres(titres, profil).filter((t) => t.cours <= cible);

  if (selection.length === 0) {
    return {
      profil,
      titre: meta.titre,
      description: meta.description,
      capitalCible: cible,
      capitalInvesti: 0,
      liquiditesReliquat: cible,
      dividendeAnnuelEstime: 0,
      rendementMoyenPct: 0,
      variationJourFcfa: 0,
      variationJourPct: 0,
      nbSecteurs: 0,
      nbPays: 0,
      lignes: [],
    };
  }

  const budgetLigne = cible / selection.length;
  const lignesBrutes = selection
    .map((t) => {
      const quantite = Math.floor(budgetLigne / t.cours);
      if (quantite <= 0) return null;
      const montant = quantite * t.cours;
      const rdt = rdtTitre(t);
      const dividendeAnnuel = rdt != null && t.dividende ? quantite * t.dividende : 0;
      return {
        code: t.code.trim().toUpperCase(),
        designation: t.designation,
        secteur: (t.secteur ?? 'Autres').trim() || 'Autres',
        pays: t.pays,
        cours: t.cours,
        quantite,
        montant,
        dividendeAnnuel,
        rendementPct: rdt,
        variationJourPct: t.variationPct,
      };
    })
    .filter((x): x is NonNullable<typeof x> => x != null);

  const capitalInvesti = lignesBrutes.reduce((s, l) => s + l.montant, 0);
  const liquiditesReliquat = Math.max(0, cible - capitalInvesti);
  const dividendeAnnuelEstime = lignesBrutes.reduce((s, l) => s + l.dividendeAnnuel, 0);
  const variationJourFcfa = lignesBrutes.reduce((s, l) => {
    if (l.variationJourPct == null || !Number.isFinite(l.variationJourPct)) return s;
    const prevMontant = l.montant / (1 + l.variationJourPct / 100);
    return s + (l.montant - prevMontant);
  }, 0);

  const lignes: LignePortefeuilleModele[] = lignesBrutes.map((l) => ({
    ...l,
    poidsPct: capitalInvesti > 0 ? (l.montant / capitalInvesti) * 100 : 0,
  }));

  const secteursUniques = new Set(lignes.map((l) => l.secteur));
  const paysUniques = new Set(lignes.map((l) => l.pays).filter((p): p is string => Boolean(p)));

  return {
    profil,
    titre: meta.titre,
    description: meta.description,
    capitalCible: cible,
    capitalInvesti,
    liquiditesReliquat,
    dividendeAnnuelEstime,
    rendementMoyenPct: capitalInvesti > 0 ? (dividendeAnnuelEstime / capitalInvesti) * 100 : 0,
    variationJourFcfa,
    variationJourPct: capitalInvesti > 0 ? (variationJourFcfa / capitalInvesti) * 100 : 0,
    nbSecteurs: secteursUniques.size,
    nbPays: paysUniques.size,
    lignes,
  };
}
