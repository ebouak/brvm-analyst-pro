import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { aUnAccesPayant, accesCoursGratuit, ANCIENS_COURS_FONDATIONS, COURS_GRATUITS, coursGratuitsPublics, coursOuvert } from './coursGratuits';
import { LECONS_OFFERTES } from './leconsOffertes';

const titreEnBase = (slug: string) =>
  (JSON.parse(readFileSync(join(__dirname, 'contenus/autres', `${slug}.json`), 'utf8')) as { titre: string }).titre;

describe('cours offerts en entier', () => {
  it('chaque cours existe, avec le titre de son contenu', () => {
    for (const c of COURS_GRATUITS) expect(c.titre, c.slug).toBe(titreEnBase(c.slug));
  });
  it('le cours « fondations » (trois modules) est ouvert sans compte', () => {
    expect(accesCoursGratuit('fondations-de-l-investisseur')).toBe('public');
    expect(coursOuvert('fondations-de-l-investisseur', false)).toBe(true);
    expect(coursGratuitsPublics().map((c) => c.slug)).toEqual(['fondations-de-l-investisseur']);
  });
  it('les trois anciens cours ne sont plus offerts : leurs adresses redirigent', () => {
    const config = readFileSync(join(__dirname, '../../next.config.js'), 'utf8');
    for (const slug of ANCIENS_COURS_FONDATIONS) {
      expect(accesCoursGratuit(slug)).toBeNull();
      expect(config).toContain(`'${slug}'`);
    }
    expect(config).toContain("destination: '/formations/academy/fondations-de-l-investisseur'");
  });
  it('un cours gratuit ne compte pas comme un accès acquis (bandeau d’essai des visiteurs)', () => {
    expect(aUnAccesPayant([])).toBe(false);
    expect(aUnAccesPayant(['fondations-de-l-investisseur'])).toBe(false);
    expect(aUnAccesPayant(['fondations-de-l-investisseur', 'academy-niveau-1-initiation'])).toBe(true);
  });
  it('un cours payant reste fermé, connecté ou non', () => {
    for (const slug of ['academy-niveau-1-initiation', 'academy-niveau-2-fondamental', 'inconnu']) {
      expect(accesCoursGratuit(slug)).toBeNull();
      expect(coursOuvert(slug, false)).toBe(false);
      expect(coursOuvert(slug, true)).toBe(false);
    }
  });
  it('aucun cours payant à leçon offerte n’est ouvert en entier par erreur', () => {
    const offerts = new Set(COURS_GRATUITS.map((c) => c.slug));
    for (const o of LECONS_OFFERTES) expect(offerts.has(o.slug), o.slug).toBe(false);
  });
});
