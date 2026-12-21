import { fmtNumber } from '@/lib/format';
import { LIQUIDITES_CODE } from '@/lib/portfolio/constantes';
import { lignesLiquiditePositions, type LiquiditeSource } from './liquiditeBloc';
import { normaliserPaysUemoa } from './uemoa';

export type NiveauSante = 'solide' | 'equilibre' | 'vigilance' | 'concentre';

export interface AxeSante {
  cle: 'diversification' | 'liquidite' | 'dividendes' | 'equilibre';
  libelle: string;
  note: number; // 0..25
  max: 25;
  statut: 'ok' | 'warn' | 'risk';
  constat: string;
}

export interface ResultatSantePortefeuille {
  score: number; // 0..100
  niveau: NiveauSante;
  libelleNiveau: string;
  axes: AxeSante[];
  recommandations: string[];
}

export interface PositionSanteInput {
  code: string;
  secteur: string;
  valeur: number;
  quantite: number;
  isLiquidites?: boolean;
}

export interface CalculSanteInput {
  positions: PositionSanteInput[];
  liquidite: LiquiditeSource[];
  dividendes: Record<string, { montant: number }>;
  paysParCode: Record<string, string | null>;
}

const statutDe = (note: number): 'ok' | 'warn' | 'risk' =>
  note >= 18 ? 'ok' : note >= 12 ? 'warn' : 'risk';

const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, Math.round(n)));

export function calculerSantePortefeuille(input: CalculSanteInput): ResultatSantePortefeuille | null {
  const actions = input.positions.filter(
    (p) => !p.isLiquidites && p.code.trim().toUpperCase() !== LIQUIDITES_CODE && p.valeur > 0,
  );
  if (actions.length === 0) return null;

  const valeurActions = actions.reduce((s, p) => s + p.valeur, 0);
  const valeurLiquidites = input.positions
    .filter((p) => p.isLiquidites || p.code.trim().toUpperCase() === LIQUIDITES_CODE)
    .reduce((s, p) => s + Math.max(0, p.valeur), 0);
  const valeurTotale = valeurActions + valeurLiquidites;

  // Agrégation par titre et par secteur
  const parTitre = new Map<string, number>();
  const parSecteur = new Map<string, number>();
  for (const p of actions) {
    const code = p.code.trim().toUpperCase();
    parTitre.set(code, (parTitre.get(code) ?? 0) + p.valeur);
    const sec = p.secteur || 'Autres';
    parSecteur.set(sec, (parSecteur.get(sec) ?? 0) + p.valeur);
  }

  // 1) Axe Diversification (0..25)
  const nbTitres = parTitre.size;
  const maxTitre = Math.max(...parTitre.values());
  const poidsMaxTitre = maxTitre / valeurActions;
  const [topSecteurNom, topSecteurVal] = [...parSecteur.entries()].sort((a, b) => b[1] - a[1])[0]!;
  const poidsMaxSecteur = topSecteurVal / valeurActions;

  const ptsNb = Math.min(8, (nbTitres / 5) * 8);
  const ptsMaxTitre = poidsMaxTitre <= 0.3 ? 9 : Math.max(0, 9 * (1 - (poidsMaxTitre - 0.3) / 0.55));
  const ptsMaxSecteur = poidsMaxSecteur <= 0.45 ? 8 : Math.max(0, 8 * (1 - (poidsMaxSecteur - 0.45) / 0.55));
  const noteDiv = clamp(ptsNb + ptsMaxTitre + ptsMaxSecteur, 0, 25);
  const axeDiversification: AxeSante = {
    cle: 'diversification',
    libelle: 'Diversification',
    note: noteDiv,
    max: 25,
    statut: statutDe(noteDiv),
    constat: `${nbTitres} titre${nbTitres > 1 ? 's' : ''} · 1er secteur : ${topSecteurNom} (${fmtNumber(poidsMaxSecteur * 100, 0)} %)`,
  };

  // 2) Axe Liquidité (0..25)
  const lignesLiq = lignesLiquiditePositions(
    actions.map((p) => ({ code: p.code, valeur: p.valeur })),
    input.liquidite,
  );
  const mesurees = lignesLiq.filter((l) => l.mesuree && l.valeurPosition != null);
  let noteLiq = 12;
  let constatLiq = 'Liquidité non mesurée sur vos titres';
  if (mesurees.length > 0) {
    const valMesuree = mesurees.reduce((s, l) => s + (l.valeurPosition ?? 0), 0);
    const sansAlerte = mesurees
      .filter((l) => !l.duree.alerte)
      .reduce((s, l) => s + (l.valeurPosition ?? 0), 0);
    const rapide = mesurees
      .filter((l) => l.duree.seances != null && l.duree.seances <= 5)
      .reduce((s, l) => s + (l.valeurPosition ?? 0), 0);
    const nbAlertes = mesurees.filter((l) => l.duree.alerte).length;
    const partSaine = valMesuree > 0 ? sansAlerte / valMesuree : 0;
    const partRapide = valMesuree > 0 ? rapide / valMesuree : 0;
    noteLiq = clamp(partSaine * 17 + partRapide * 8, 0, 25);
    constatLiq =
      nbAlertes > 0
        ? `${fmtNumber(partSaine * 100, 0)} % liquidables sans alerte · ${nbAlertes} position${nbAlertes > 1 ? 's' : ''} peu liquide${nbAlertes > 1 ? 's' : ''}`
        : `${fmtNumber(partRapide * 100, 0)} % sortables en ≤ 5 séances`;
  }
  const axeLiquidite: AxeSante = {
    cle: 'liquidite',
    libelle: 'Liquidité de sortie',
    note: noteLiq,
    max: 25,
    statut: statutDe(noteLiq),
    constat: constatLiq,
  };

  // 3) Axe Dividendes (0..25)
  let valDistributrice = 0;
  let cashDiv = 0;
  for (const p of actions) {
    const code = p.code.trim().toUpperCase();
    const div = input.dividendes[code];
    if (div && div.montant > 0) {
      valDistributrice += p.valeur;
      cashDiv += p.quantite * div.montant;
    }
  }
  const partDiv = valDistributrice / valeurActions;
  const rdtBrut = (cashDiv / valeurActions) * 100;
  const ptsCouv = Math.min(18, (partDiv / 0.75) * 18);
  const ptsRdt = Math.min(7, (rdtBrut / 6) * 7);
  const noteDivs = clamp(ptsCouv + ptsRdt, 0, 25);
  const axeDividendes: AxeSante = {
    cle: 'dividendes',
    libelle: 'Couverture dividendes',
    note: noteDivs,
    max: 25,
    statut: statutDe(noteDivs),
    constat: `${fmtNumber(partDiv * 100, 0)} % sur valeurs distributrices · rdt est. ${fmtNumber(rdtBrut, 1)} %`,
  };

  // 4) Axe Équilibre géographique UEMOA & coussin (0..25)
  const parPays = new Map<string, number>();
  for (const p of actions) {
    const code = p.code.trim().toUpperCase();
    const pays = normaliserPaysUemoa(input.paysParCode[code]);
    if (pays) parPays.set(pays, (parPays.get(pays) ?? 0) + p.valeur);
  }
  const nbPays = parPays.size;
  const topPays = [...parPays.entries()].sort((a, b) => b[1] - a[1])[0] ?? null;
  const poidsTopPays = topPays ? topPays[1] / valeurActions : 1;
  const partLiq = valeurTotale > 0 ? valeurLiquidites / valeurTotale : 0;

  let ptsGeo = 8;
  if (nbPays >= 3 || (nbPays >= 2 && poidsTopPays <= 0.7)) ptsGeo = 16;
  else if (nbPays === 2) ptsGeo = 11;
  else if (nbPays === 1) ptsGeo = 6;

  const ptsCoussin = parSecteur.size >= 3 || partLiq >= 0.05 ? 9 : parSecteur.size === 2 ? 5 : 2;
  const noteEq = clamp(ptsGeo + ptsCoussin, 0, 25);
  const axeEquilibre: AxeSante = {
    cle: 'equilibre',
    libelle: 'Équilibre UEMOA',
    note: noteEq,
    max: 25,
    statut: statutDe(noteEq),
    constat:
      nbPays > 0 && topPays
        ? `${nbPays} pays UEMOA · 1er pays : ${topPays[0]} (${fmtNumber(poidsTopPays * 100, 0)} %)`
        : `${parSecteur.size} secteur${parSecteur.size > 1 ? 's' : ''} représenté${parSecteur.size > 1 ? 's' : ''}`,
  };

  const axes = [axeDiversification, axeLiquidite, axeDividendes, axeEquilibre];
  const score = clamp(axes.reduce((s, a) => s + a.note, 0), 0, 100);

  let niveau: NiveauSante = 'concentre';
  let libelleNiveau = 'Risque concentré';
  if (score >= 75) {
    niveau = 'solide';
    libelleNiveau = 'Portefeuille solide';
  } else if (score >= 55) {
    niveau = 'equilibre';
    libelleNiveau = 'Équilibre correct';
  } else if (score >= 35) {
    niveau = 'vigilance';
    libelleNiveau = 'Points de vigilance';
  }

  const recommandations: string[] = [];
  if (axeDiversification.note < 18) {
    recommandations.push(
      `Concentration élevée (${topSecteurNom} à ${fmtNumber(poidsMaxSecteur * 100, 0)} %) : élargir à d’autres secteurs réduit la volatilité spécifique.`,
    );
  }
  if (axeLiquidite.note < 18) {
    recommandations.push(
      'Une part notable du portefeuille présente une liquidité limitée sur les 30 dernières séances.',
    );
  }
  if (axeDividendes.note < 18) {
    recommandations.push(
      'Part limitée de valeurs à dividende régulier : le rendement récurrent reste modeste.',
    );
  }
  if (axeEquilibre.note < 18 && recommandations.length < 3) {
    recommandations.push(
      'Exposition géographique concentrée sur un seul pays de l’UEMOA.',
    );
  }

  return {
    score,
    niveau,
    libelleNiveau,
    axes,
    recommandations: recommandations.slice(0, 3),
  };
}
