import { describe, expect, it } from 'vitest';
import { influence, lireTriplet, melange, positionsGrille, reglages, tonSeance, trajetIntro } from './grillePoints';

describe('positionsGrille', () => {
  it('centre la grille et couvre toute la surface', () => {
    const p = positionsGrille(100, 50, 20);
    // 6 colonnes (0..100) × 3 lignes (0..40) : marge 0 en x, 5 en y.
    expect(p.length).toBe(6 * 3 * 2);
    expect(p[0]).toBe(0);
    expect(p[1]).toBe(5);
    expect(p[p.length - 2]).toBe(100);
    expect(p[p.length - 1]).toBe(45);
  });
  it('renvoie une grille vide sur une surface nulle ou un pas invalide', () => {
    expect(positionsGrille(0, 100, 10).length).toBe(0);
    expect(positionsGrille(100, 100, 0).length).toBe(0);
    expect(positionsGrille(Number.NaN, 100, 10).length).toBe(0);
  });
});

describe('influence', () => {
  it('vaut 1 au contact et 0 au-delà de la portée', () => {
    expect(influence(0, 100)).toBe(1);
    expect(influence(100, 100)).toBe(0);
    expect(influence(250, 100)).toBe(0);
    expect(influence(10, 0)).toBe(0);
  });
  it('décroît sans remonter', () => {
    let prev = 2;
    for (let d = 0; d <= 100; d += 5) {
      const v = influence(d, 100);
      expect(v).toBeLessThanOrEqual(prev);
      prev = v;
    }
  });
});

describe('tonSeance', () => {
  it('suit le signe de la variation', () => {
    expect(tonSeance(0.42)).toBe('up');
    expect(tonSeance(-1.1)).toBe('down');
    expect(tonSeance(0)).toBe('accent');
    expect(tonSeance(null)).toBe('accent');
    expect(tonSeance(Number.NaN)).toBe('accent');
  });
});

describe('lireTriplet', () => {
  it('lit un jeton RGB et retombe sur le repli sinon', () => {
    expect(lireTriplet(' 63 225 139 ', [0, 0, 0])).toEqual([63, 225, 139]);
    expect(lireTriplet('', [1, 2, 3])).toEqual([1, 2, 3]);
    expect(lireTriplet('300 0 0', [1, 2, 3])).toEqual([1, 2, 3]);
    expect(lireTriplet('#fff', [1, 2, 3])).toEqual([1, 2, 3]);
  });
});

describe('melange', () => {
  it('borne t et interpole', () => {
    expect(melange([0, 0, 0], [100, 200, 50], 0.5)).toEqual([50, 100, 25]);
    expect(melange([0, 0, 0], [100, 200, 50], 3)).toEqual([100, 200, 50]);
    expect(melange([0, 0, 0], [100, 200, 50], -1)).toEqual([0, 0, 0]);
  });
});

describe('trajetIntro et reglages', () => {
  it('traverse de gauche à droite en restant dans la surface', () => {
    const a = trajetIntro(0, 1000, 500);
    const b = trajetIntro(1, 1000, 500);
    expect(a.x).toBeLessThan(b.x);
    for (let t = 0; t <= 1; t += 0.1) {
      const p = trajetIntro(t, 1000, 500);
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.x).toBeLessThanOrEqual(1000);
      expect(p.y).toBeGreaterThanOrEqual(0);
      expect(p.y).toBeLessThanOrEqual(500);
    }
  });
  it('resserre la grille sur petit écran', () => {
    expect(reglages('lueur', 390).pas).toBeLessThan(reglages('lueur', 1440).pas);
    expect(reglages('revele', 1440).poussee).toBe(0);
  });
});
