import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import donnees from '@/lib/academy/contenus/niveau2/sources/sonatel-2025.json';
import { calculerPer, formaterBpa, perSonatelPasAPas, valeursExercicesPer, zonesPer } from './per';

const R = donnees.ratios_calcules;
const L02 = JSON.parse(readFileSync(join(__dirname, '../contenus/niveau2/l02-per.json'), 'utf8'));

describe('PER : affichage du bénéfice par action', () => {
  it('une décimale d’ordinaire, mais jamais un « -0,0 » pour une perte minuscule', () => {
    expect(formaterBpa(200)).toBe('200,0');
    expect(formaterBpa(342.0)).toBe('342,0');
    expect(formaterBpa(0)).toBe('0,0');
    expect(formaterBpa(-0.001)).toBe('-0,001');
    expect(formaterBpa(0.0234)).toBe('0,023');
    expect(formaterBpa(0.1)).toBe('0,1');
  });
});

describe('PER : calculs de la Leçon 2', () => {
  it('reproduit l’exemple fictif de la leçon (BPA 200, PER 15, rendement ≈ 6,7 %)', () => {
    const r = calculerPer(2_000_000_000, 10_000_000, 3000);
    expect(r.bpa).toBe(200);
    expect(r.per).toBe(15);
    expect(Math.round(r.rendementPct! * 10) / 10).toBe(6.7);
  });
  it('une perte ne donne pas de PER (et une saisie impossible non plus)', () => {
    expect(calculerPer(-1e9, 1e7, 3000).per).toBeNull();
    expect(calculerPer(1e9, 0, 3000)).toEqual({ bpa: null, per: null, rendementPct: null });
  });
  it('Sonatel pas à pas = ratios consignés dans la source', () => {
    const { date, etapes } = perSonatelPasAPas();
    const v = (id: string) => etapes.find((e) => e.id === id)!.chiffre;
    expect(date).toBe(donnees.cours_reference.date);
    expect(Math.round(v('capitalisation').valeur)).toBe(R.capitalisation_md);
    expect(v('per-groupe').valeur).toBe(R.per_part_du_groupe);
    expect(v('per-conso').valeur).toBe(R.per_sur_resultat_consolide);
    expect(v('bpa-groupe').valeur).toBe(342);
    expect(v('per-groupe').categorie).toBe('calcule');
  });
  it('les zones de lecture sont lues dans le contenu de la leçon, sinon rien', () => {
    expect(zonesPer(L02.sections[1].stats)).toEqual({ bas: 8, haut: 20 });
    expect(zonesPer([{ valeur: 'Moins de 8' }, { valeur: '9 à 20' }, { valeur: 'Plus de 20' }])).toBeNull();
    expect(zonesPer([])).toBeNull();
  });
  it('valeurs des mises en situation : BPA avant (publié) et après le fractionnement', () => {
    const v = valeursExercicesPer();
    expect(v.bpa_avant).toMatch(/^3\s420 FCFA$/);
    expect(v.bpa_apres).toMatch(/^342,0 FCFA$/);
  });
});
