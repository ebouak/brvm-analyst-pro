import { describe, expect, it } from 'vitest';
import { construireSimulationModele, type TitreModeleInput } from './bacASable';

const TITRES: TitreModeleInput[] = [
  { code: 'SNTS', designation: 'Sonatel', cours: 22000, variationPct: 1.2, secteur: 'Télécoms', pays: 'SN', valeurEchangee: 50_000_000, dividende: 1760 },
  { code: 'SGBC', designation: 'SG CI', cours: 19000, variationPct: 0.5, secteur: 'Services Financiers', pays: 'CI', valeurEchangee: 30_000_000, dividende: 1520 },
  { code: 'CBIBF', designation: 'Coris Bank', cours: 10000, variationPct: -0.5, secteur: 'Services Financiers', pays: 'BF', valeurEchangee: 15_000_000, dividende: 800 },
  { code: 'PALC', designation: 'Palm CI', cours: 6000, variationPct: 2.0, secteur: 'Agriculture', pays: 'CI', valeurEchangee: 20_000_000, dividende: 540 },
  { code: 'TTLS', designation: 'Total Sénégal', cours: 2500, variationPct: 0, secteur: 'Distribution', pays: 'SN', valeurEchangee: 12_000_000, dividende: 225 },
  { code: 'CABC', designation: 'Sicables', cours: 1200, variationPct: 0, secteur: 'Industrie', pays: 'CI', valeurEchangee: 8_000_000, dividende: 96 },
  { code: 'ANOM', designation: 'Aberrant', cours: 1000, variationPct: 0, secteur: 'Autres', pays: 'CI', valeurEchangee: 100_000, dividende: 600 }, // rdt 60% exclu (>35%)
];

describe('bacASable — portefeuille modèle', () => {
  it('profil dividende sélectionne les meilleurs rendements valides et garde un reliquat positif', () => {
    const sim = construireSimulationModele(TITRES, 'dividende', 5_000_000);
    expect(sim.lignes.length).toBe(5);
    expect(sim.lignes.some((l) => l.code === 'ANOM')).toBe(false);
    expect(sim.capitalInvesti + sim.liquiditesReliquat).toBe(5_000_000);
    expect(sim.liquiditesReliquat).toBeGreaterThanOrEqual(0);
    expect(sim.dividendeAnnuelEstime).toBeGreaterThan(0);
    expect(sim.rendementMoyenPct).toBeGreaterThan(7);
  });

  it('profil banques filtre uniquement le secteur financier/bancaire', () => {
    const sim = construireSimulationModele(TITRES, 'banques', 5_000_000);
    expect(sim.lignes.map((l) => l.code)).toEqual(['SGBC', 'CBIBF']);
    expect(sim.nbPays).toBe(2);
  });

  it('profil équilibré garantit 1 valeur par secteur distinct', () => {
    const sim = construireSimulationModele(TITRES, 'equilibre', 5_000_000);
    const secteurs = sim.lignes.map((l) => l.secteur);
    expect(new Set(secteurs).size).toBe(sim.lignes.length);
    expect(sim.lignes.length).toBe(5);
  });

  it('retourne une simulation vide propre sans valeurs', () => {
    const sim = construireSimulationModele([], 'equilibre', 5_000_000);
    expect(sim.lignes).toEqual([]);
    expect(sim.capitalInvesti).toBe(0);
    expect(sim.liquiditesReliquat).toBe(5_000_000);
    expect(sim.rendementMoyenPct).toBe(0);
  });
});
