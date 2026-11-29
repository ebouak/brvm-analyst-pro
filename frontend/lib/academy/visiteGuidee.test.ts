import { describe, it, expect } from 'vitest';
import {
  CHAPITRES,
  DUREE,
  TRANSCRIPTION,
  VERSION,
  VISITE_GUIDEE,
  chapitre,
  chapitreCourant,
  formatTemps,
} from './visiteGuidee';

describe('chapitres', () => {
  it('sont triés par début strictement croissant', () => {
    for (let i = 1; i < CHAPITRES.length; i++) {
      expect(CHAPITRES[i]!.t).toBeGreaterThan(CHAPITRES[i - 1]!.t);
    }
  });

  it('commencent tous avant la fin du film et après 0', () => {
    for (const c of CHAPITRES) {
      expect(c.t).toBeGreaterThan(0);
      expect(c.t).toBeLessThan(DUREE);
    }
  });

  it('ont des clés uniques et un titre', () => {
    expect(new Set(CHAPITRES.map((c) => c.cle)).size).toBe(CHAPITRES.length);
    for (const c of CHAPITRES) expect(c.titre.length).toBeGreaterThan(0);
  });

  it('sont au nombre de 12', () => {
    expect(CHAPITRES).toHaveLength(12);
  });
});

describe('formatTemps', () => {
  it.each([
    [0, '0:00'],
    [5, '0:05'],
    [59.9, '0:59'],
    [60, '1:00'],
    [65, '1:05'],
    [118, '1:58'],
    [600, '10:00'],
  ])('%s s → %s', (s, attendu) => {
    expect(formatTemps(s)).toBe(attendu);
  });

  it('refuse proprement les valeurs invalides', () => {
    expect(formatTemps(-3)).toBe('0:00');
    expect(formatTemps(NaN)).toBe('0:00');
    expect(formatTemps(Infinity)).toBe('0:00');
  });
});

describe('chapitre()', () => {
  it('rend le début de chaque chapitre par sa clé', () => {
    for (const c of CHAPITRES) expect(chapitre(c.cle)).toBe(c.t);
  });

  it('valeurs de référence utilisées par les liens de contexte', () => {
    expect(chapitre('lecon')).toBe(41.8);
    expect(chapitre('examen')).toBe(88.9);
  });

  it('clé inconnue → 0', () => {
    expect(chapitre('inconnu')).toBe(0);
    expect(chapitre('')).toBe(0);
  });
});

describe('chapitreCourant()', () => {
  it('null avant le premier chapitre', () => {
    expect(chapitreCourant(0)).toBeNull();
    expect(chapitreCourant(7.4)).toBeNull();
  });

  it('bascule exactement au début de chaque chapitre', () => {
    for (const c of CHAPITRES) {
      expect(chapitreCourant(c.t)?.cle).toBe(c.cle);
      expect(chapitreCourant(c.t + 0.1)?.cle).toBe(c.cle);
    }
  });

  it('reste sur le précédent juste avant un début', () => {
    expect(chapitreCourant(41.7)?.cle).toBe('niveaux');
  });

  it('dernier chapitre jusqu’à la fin', () => {
    expect(chapitreCourant(DUREE)?.cle).toBe('commencer');
  });
});

describe('médias', () => {
  it('chemins versionnés', () => {
    expect(VISITE_GUIDEE.video).toContain(`/visite-guidee/${VERSION}/visite-guidee.mp4`);
    expect(VISITE_GUIDEE.affiche).toContain(`/visite-guidee/${VERSION}/affiche.jpg`);
    expect(VISITE_GUIDEE.vtt).toBe(`/academy/visite-guidee/${VERSION}/sous-titres.vtt`);
  });

  it('la transcription porte 13 lignes, avec la ligne du présentateur après v06', () => {
    expect(TRANSCRIPTION).toHaveLength(13);
    expect(TRANSCRIPTION[5]).toBe('Ici, elle s’ouvre sur une vidéo.');
    expect(TRANSCRIPTION[6]).toBe('Nous allons apprendre à lire un rapport annuel.');
    expect(TRANSCRIPTION.join(' ')).not.toMatch(/Leçon zéro/);
  });
});
