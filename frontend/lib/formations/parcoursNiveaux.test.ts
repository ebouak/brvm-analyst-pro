import { describe, expect, it } from 'vitest';
import {
  DUREE_PARCOURS,
  ETAPES_PARCOURS,
  IMAGES_PAR_SCENE,
  SEUIL_EXAMEN_POURCENT,
  etapeDepuisPosition,
  imageDepuisPosition,
  imagePoseeEtape,
  positionLecture,
} from './parcoursNiveaux';
import { NIVEAUX } from '../academy/types';
import { PASS_THRESHOLD } from '../academy/exam';

describe('parcours en quatre niveaux', () => {
  it('une étape par niveau de l’Academy, dans l’ordre', () => {
    expect(ETAPES_PARCOURS).toHaveLength(NIVEAUX.length);
    ETAPES_PARCOURS.forEach((e, i) => expect(e.niveau.startsWith(`Niveau ${i + 1}`)).toBe(true));
  });

  it('aucun chiffre écrit à la main dans les textes', () => {
    for (const e of ETAPES_PARCOURS) {
      for (const t of [e.titre, e.accroche, ...e.points]) expect(t).not.toMatch(/\d/);
    }
  });

  it('chaque étape mène au cours de son niveau', () => {
    ETAPES_PARCOURS.forEach((e, i) =>
      expect(e.href).toMatch(new RegExp(`^/formations/academy/academy-niveau-${i + 1}-[a-z-]+$`)),
    );
  });

  it('le seuil d’examen vient du moteur d’examen', () => {
    expect(SEUIL_EXAMEN_POURCENT).toBe(PASS_THRESHOLD);
  });
});

describe('positionLecture', () => {
  const centres = [500, 1100, 1700, 2300];

  it('vaut l’index de l’étape quand son centre est sur la ligne', () => {
    centres.forEach((c, i) => expect(positionLecture(c, centres)).toBe(i));
  });

  it('interpole entre deux centres, même inégalement espacés', () => {
    expect(positionLecture(800, centres)).toBe(0.5);
    expect(positionLecture(300, [100, 500, 1500])).toBe(0.5);
    expect(positionLecture(1000, [100, 500, 1500])).toBe(1.5);
  });

  it('négative avant, au-delà de n−1 après', () => {
    expect(positionLecture(200, centres)).toBe(-0.5);
    expect(positionLecture(2600, centres)).toBe(3.5);
  });

  it('entrées dégénérées : 0, jamais NaN', () => {
    expect(positionLecture(Number.NaN, centres)).toBe(0);
    expect(positionLecture(10, [])).toBe(0);
    expect(positionLecture(10, [400])).toBe(0);
    expect(positionLecture(10, [400, 400])).toBe(0);
  });
});

describe('image et étape', () => {
  it('chaque étape centrée montre sa scène posée', () => {
    ETAPES_PARCOURS.forEach((_, i) => expect(imageDepuisPosition(i)).toBe(imagePoseeEtape(i)));
  });

  it('bornes : première image loin avant, scène finale après', () => {
    expect(imageDepuisPosition(-5)).toBe(0);
    expect(imageDepuisPosition(99)).toBe(imagePoseeEtape(ETAPES_PARCOURS.length - 1));
    expect(imageDepuisPosition(Number.NaN)).toBe(0);
  });

  it('l’image avance toujours avec la lecture, sans dépasser la durée', () => {
    let avant = -1;
    for (let s = -1.5; s <= 4.5; s += 0.05) {
      const f = imageDepuisPosition(s);
      expect(f).toBeGreaterThanOrEqual(avant);
      expect(f).toBeLessThan(DUREE_PARCOURS);
      avant = f;
    }
  });

  it('étape active = la plus proche de la ligne', () => {
    expect(etapeDepuisPosition(-2)).toBe(0);
    expect(etapeDepuisPosition(0.49)).toBe(0);
    expect(etapeDepuisPosition(0.51)).toBe(1);
    expect(etapeDepuisPosition(7)).toBe(3);
  });

  it('l’image posée reste dans la scène de son étape', () => {
    ETAPES_PARCOURS.forEach((_, i) => {
      const f = imagePoseeEtape(i);
      expect(Math.floor(f / IMAGES_PAR_SCENE)).toBe(i);
    });
    expect(imagePoseeEtape(99)).toBe(imagePoseeEtape(ETAPES_PARCOURS.length - 1));
  });
});
