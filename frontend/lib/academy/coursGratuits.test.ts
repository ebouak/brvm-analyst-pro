import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { accesCoursGratuit, COURS_GRATUITS, coursGratuitsPublics, coursOuvert } from './coursGratuits';
import { LECONS_OFFERTES } from './leconsOffertes';

const titreEnBase = (slug: string) =>
  (JSON.parse(readFileSync(join(__dirname, 'contenus/autres', `${slug}.json`), 'utf8')) as { titre: string }).titre;

describe('cours offerts en entier', () => {
  it('chaque cours existe, avec le titre de son contenu', () => {
    for (const c of COURS_GRATUITS) expect(c.titre, c.slug).toBe(titreEnBase(c.slug));
  });
  it('les trois cours « fondations » sont ouverts sans compte', () => {
    for (const slug of [
      'epargne-et-budget-les-fondations-avant-d-investir',
      'psychologie-de-l-investisseur',
      'securite-financiere-et-arnaques',
    ]) {
      expect(accesCoursGratuit(slug)).toBe('public');
      expect(coursOuvert(slug, false)).toBe(true);
    }
    expect(coursGratuitsPublics()).toHaveLength(3);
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
