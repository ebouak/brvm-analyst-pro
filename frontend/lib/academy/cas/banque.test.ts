import { describe, expect, it } from 'vitest';
import source from '@/lib/academy/contenus/niveau2/sources/cours-complet-2026-11-23.json';
import {
  bilanSgbc,
  calculerPerformance,
  cascadeSgbc,
  comparaisonSgbc,
  expliquerChangementBanque,
  exerciceSgbc,
  PREREGLAGES_BANQUE,
  variationPct,
  type EntreesBanque,
} from './banque';

const S = source.societes.SGBC.annuel;
const L = { pnb: 'PNB', frais: 'Frais', rbe: 'RBE', risque: 'Risque', autres: 'Autres', rn: 'RN' };
const r1 = (v: number) => Math.round(v * 10) / 10;

describe('SGBC : chaque montant publié est celui de la source', () => {
  it('2024 et 2025 : PNB, RBE, coût du risque, résultat, capitaux propres, bilan', () => {
    for (const a of ['2024', '2025'] as const) {
      const e = exerciceSgbc(a);
      expect(e.pnb.valeur).toBe(r1(S[a].revenu));
      expect(e.rbe.valeur).toBe(r1(S[a].rbe));
      expect(e.coutRisque.valeur).toBe(r1(S[a].cout_du_risque));
      expect(e.resultatNet.valeur).toBe(r1(S[a].rn));
      expect(e.capitauxPropres.valeur).toBe(r1(S[a].cp));
      expect(e.totalBilan.valeur).toBe(r1(S[a].actif));
      for (const c of [e.pnb, e.rbe, e.coutRisque, e.resultatNet]) expect(c.categorie).toBe('publie');
      expect(e.fraisGeneraux.categorie).toBe('calcule');
      expect(e.autres.categorie).toBe('calcule');
      expect(e.roe.categorie).toBe('calcule');
    }
  });
  it('frais généraux = PNB − RBE ; coefficient publié en 2025, calculé en 2024', () => {
    expect(exerciceSgbc('2025').fraisGeneraux.valeur).toBe(r1(r1(S['2025'].revenu) - r1(S['2025'].rbe)));
    expect(exerciceSgbc('2025').coefficient).toMatchObject({ valeur: S['2025'].coefficient_exploitation_pct, categorie: 'publie' });
    expect(exerciceSgbc('2024').coefficient).toMatchObject({ valeur: r1((1 - S['2024'].rbe / S['2024'].revenu) * 100), categorie: 'calcule' });
  });
  it('cohérent avec la Leçon 0.5 : ROE de clôture 2025 et coût du risque ÷ crédits', () => {
    expect(exerciceSgbc('2025').roe.valeur).toBe(20.5);
    expect(bilanSgbc().coutRisqueSurCredits.valeur).toBe(1.84);
  });
  it('la cascade arrive exactement au résultat net publié, sans résultat avant impôt', () => {
    for (const a of ['2024', '2025'] as const) {
      const c = cascadeSgbc(a, L);
      expect(c.etapes.map((e) => e.id)).toEqual(['pnb', 'frais', 'rbe', 'risque', 'autres', 'rn']);
      const pnb = c.etapes[0].valeurM;
      const somme = pnb + c.etapes[1].valeurM;
      expect(somme).toBeCloseTo(c.etapes[2].valeurM, 6);
      expect(c.etapes[2].valeurM + c.etapes[3].valeurM + c.etapes[4].valeurM).toBeCloseTo(c.etapes[5].valeurM, 6);
      expect(JSON.stringify(c)).not.toMatch(/avant impôt/i);
    }
  });
  it('diagnostic lu sur les données : activité en hausse, risque en hausse, bénéfice stable', () => {
    const c = comparaisonSgbc();
    expect(c.diagnostic).toEqual({ activite: 'hausse', risque: 'hausse', benefice: 'stable' });
    expect(c.variations.coutRisque.valeur).toBe(r1(((S['2025'].cout_du_risque - S['2024'].cout_du_risque) / S['2024'].cout_du_risque) * 100));
  });
  it('bilan 2025 : ressources et emplois bouclent sur le total publié', () => {
    const b = bilanSgbc();
    const t = S['2025'].actif;
    expect(b.ressources.reduce((s, x) => s + x.chiffre.valeur, 0)).toBeCloseTo(t, 1);
    expect(b.emplois.reduce((s, x) => s + x.chiffre.valeur, 0)).toBeCloseTo(t, 1);
    expect(b.ressources.find((x) => x.id === 'autresRessources')!.chiffre.categorie).toBe('calcule');
    expect(b.creditsSurDepots.valeur).toBe(r1((S['2025'].credits / S['2025'].depots) * 100));
    expect(b.tauxSouffrance.valeur).toBe(S['2025'].taux_creances_souffrance_pct);
    expect(b.couverture.valeur).toBe(S['2025'].couverture_pct);
  });
  it('variation : base nulle = null', () => {
    expect(variationPct(0, 5)).toBeNull();
    expect(variationPct(100, 110)).toBeCloseTo(10, 9);
  });
});

describe('laboratoire de performance bancaire (fictif)', () => {
  const base = PREREGLAGES_BANQUE[0].entrees;
  it('banque équilibrée : chaque indicateur', () => {
    const r = calculerPerformance(base);
    expect(r.creditsDepots).toBeCloseTo(80, 9);
    expect(r.encoursSouffrance).toBeCloseTo(64, 9);
    expect(r.provisions).toBeCloseTo(48, 9);
    expect(r.coefficient).toBeCloseTo(55, 9);
    expect(r.rbe).toBeCloseTo(45, 9);
    expect(r.coutRisqueCredits).toBeCloseTo(1.5, 9);
    expect(r.resultatAvantImpot).toBeCloseTo(33, 9);
    expect(r.impot).toBeCloseTo(8.25, 9);
    expect(r.resultatNet).toBeCloseTo(24.75, 9);
  });
  it('PNB nul ou négatif : coefficient non interprétable, résultat calculé quand même', () => {
    const r = calculerPerformance({ ...base, pnb: 0 });
    expect(r.coefficient).toBeNull();
    expect(r.raisons.coefficient).toBe('pnb-non-positif');
    expect(r.resultatNet).not.toBeNull();
    expect(calculerPerformance({ ...base, pnb: -10 }).coefficient).toBeNull();
  });
  it('dépôts nuls : pas de ratio crédits ÷ dépôts ; crédits nuls : encours nul, coût du risque ÷ crédits sans objet', () => {
    expect(calculerPerformance({ ...base, depots: 0 }).raisons.creditsDepots).toBe('depots-nuls');
    const c = calculerPerformance({ ...base, credits: 0 });
    expect(c.creditsDepots).toBe(0);
    expect(c.encoursSouffrance).toBe(0);
    expect(c.provisions).toBe(0);
    expect(c.coutRisqueCredits).toBeNull();
  });
  it('perte : aucun impôt, résultat net = résultat avant impôt', () => {
    const r = calculerPerformance({ ...base, coutRisque: 60 });
    expect(r.resultatAvantImpot).toBeCloseTo(-15, 9);
    expect(r.impot).toBe(0);
    expect(r.resultatNet).toBeCloseTo(-15, 9);
  });
  it('saisie illisible : données manquantes, jamais NaN affiché', () => {
    const r = calculerPerformance({ ...base, pnb: Number.NaN });
    expect(r.coefficient).toBeNull();
    expect(r.resultatNet).toBeNull();
    expect(r.raisons.resultatNet).toBe('donnee-manquante');
  });
  it('explication du dernier changement', () => {
    const plus = (k: keyof EntreesBanque, v: number) => expliquerChangementBanque(base, { ...base, [k]: v });
    expect(plus('coutRisque', 20)).toMatch(/^Le coût du risque augmente : .*le résultat net baisse/);
    expect(plus('depots', 1200)).toMatch(/collecter plus de dépôts ne rapporte rien/);
    expect(plus('pnb', 0)).toMatch(/coefficient d’exploitation n’a plus de sens/);
    expect(plus('coutRisque', 60)).toMatch(/ne calcule alors plus d’impôt/);
    expect(expliquerChangementBanque(base, base)).toBe('');
    expect(expliquerChangementBanque(base, PREREGLAGES_BANQUE[1].entrees)).toMatch(/Nouvelles hypothèses/);
  });
});
