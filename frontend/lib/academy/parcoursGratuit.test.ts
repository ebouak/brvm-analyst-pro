import { describe, expect, it } from 'vitest';
import { cleOffre, parcoursGratuit, voisins } from './parcoursGratuit';
import { LECONS_OFFERTES } from './leconsOffertes';
import { isPublicPath } from '@/lib/auth/cheminsPublics';

describe('parcoursGratuit', () => {
  const p = parcoursGratuit();

  it('ordonne les quatre leçons gratuites : 0, Niveau 1, guide SGI, Niveau 2', () => {
    expect(p.map((e) => e.cle)).toEqual([
      'lecon-0',
      'academy-niveau-1-initiation#1',
      'simulateur-sgi',
      'academy-niveau-2-fondamental#9',
    ]);
  });

  it('ne donne une URL canonique qu’aux leçons ouvertes sans compte', () => {
    for (const e of p) {
      if (e.acces === 'compte') expect(e.canonique).toBeNull();
      else expect(e.canonique).not.toBeNull();
    }
  });

  it('chaque URL canonique passe le mur du middleware et ne porte aucun paramètre', () => {
    for (const e of p.filter((x) => x.canonique)) {
      expect(e.canonique).not.toContain('?');
      expect(isPublicPath(e.canonique!)).toBe(true);
    }
  });

  it('la Leçon 1 du Niveau 1 pointe sur la page du cours, la leçon du Niveau 2 sur son numéro', () => {
    expect(p[1].href).toBe('/formations/academy/academy-niveau-1-initiation');
    expect(p[3].href).toBe('/formations/academy/academy-niveau-2-fondamental?lecon=9');
  });

  it('relie chaque leçon à ses voisines, rien aux extrémités', () => {
    expect(voisins('lecon-0').precedente).toBeNull();
    expect(voisins('lecon-0').suivante?.cle).toBe('academy-niveau-1-initiation#1');
    expect(voisins('simulateur-sgi').precedente?.cle).toBe('academy-niveau-1-initiation#1');
    expect(voisins('academy-niveau-2-fondamental#9').suivante).toBeNull();
    expect(voisins('inconnue')).toEqual({ precedente: null, suivante: null });
  });

  it('reconnaît une leçon offerte par son cours et son numéro', () => {
    const o = LECONS_OFFERTES[0];
    expect(cleOffre(o.slug, o.numero)).toBe(`${o.slug}#${o.numero}`);
    expect(cleOffre(o.slug, o.numero + 1)).toBeNull();
  });
});
