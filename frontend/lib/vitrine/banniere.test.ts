import { describe, expect, it } from 'vitest';
import { composerBanniere, dateLongueFr, indexVoisin, MAX_VUES, VUE_CORIS, vueArticle, vuePublicite, type ArticleBanniere } from './banniere';
import type { Slide } from '@/lib/landing/slides';

const NOW = new Date('2026-12-17T12:00:00Z');
const art = (slug: string, publie_le: string | null, type = 'dividende_annonce'): ArticleBanniere => ({ slug, type, titre: `Titre ${slug}`, chapo: 'Chapô', publie_le });
const pub = (id: string, extra: Partial<Slide> = {}): Slide => ({ id, kind: 'ad', title: `Pub ${id}`, imageUrl: '/x.jpg', linkUrl: 'https://annonceur.example', sponsorName: 'Annonceur', ...extra });

describe('composerBanniere', () => {
  it('ouvre sur l’analyse, met les actualités récentes ensuite et la publicité en troisième', () => {
    const v = composerBanniere({ analyses: [VUE_CORIS], articles: [art('a', '2026-12-10'), art('b', '2026-12-15'), art('c', '2026-12-12')], publicites: [pub('p1')] }, NOW);
    expect(v.map((x) => x.id)).toEqual(['analyse-coris', 'article-b', 'pub-p1', 'article-c', 'article-a']);
  });
  it('plafonne à cinq vues et à une publicité', () => {
    const arts = ['a', 'b', 'c', 'd', 'e'].map((s, k) => art(s, `2026-12-1${k}`));
    const v = composerBanniere({ analyses: [VUE_CORIS], articles: arts, publicites: [pub('p1'), pub('p2')] }, NOW);
    expect(v.length).toBeLessThanOrEqual(MAX_VUES);
    expect(v.filter((x) => x.type === 'publicite')).toHaveLength(1);
  });
  it('ne s’ouvre jamais sur une publicité', () => {
    expect(composerBanniere({ analyses: [], articles: [], publicites: [pub('p1')] }, NOW)).toEqual([]);
    const v = composerBanniere({ analyses: [], articles: [art('a', '2026-12-16')], publicites: [pub('p1')] }, NOW);
    expect(v.map((x) => x.type)).toEqual(['actualite', 'publicite']);
  });
  it('écarte les articles trop anciens, datés dans le futur ou sans date', () => {
    const v = composerBanniere({ analyses: [VUE_CORIS], articles: [art('vieux', '2026-10-01'), art('futur', '2027-01-10'), art('sans', null)], publicites: [] }, NOW);
    expect(v.map((x) => x.id)).toEqual(['analyse-coris']);
  });
  it('écarte une publicité sans image ou sans lien, et ce qui n’est pas une publicité', () => {
    const v = composerBanniere({ analyses: [VUE_CORIS], articles: [], publicites: [pub('a', { imageUrl: null }), pub('b', { linkUrl: null }), pub('c', { kind: 'house' })] }, NOW);
    expect(v.map((x) => x.id)).toEqual(['analyse-coris']);
  });
});

describe('vues', () => {
  it('une publicité est toujours annoncée comme telle et part en lien sponsorisé', () => {
    const v = vuePublicite(pub('p1'))!;
    expect(v.surtitre.startsWith('Publicité')).toBe(true);
    expect(v.externe).toBe(true);
  });
  it('un article pointe vers sa page et son image tirée de la donnée', () => {
    const v = vueArticle(art('sonatel-dividende', '2026-12-15T08:00:00Z'));
    expect(v.lien).toBe('/actualites/sonatel-dividende');
    expect(v.image?.src).toBe('/api/articles/sonatel-dividende/image');
    expect(v.surtitre).toBe('Actualité · Dividende · 15 décembre 2026');
  });
  it('dateLongueFr', () => {
    expect(dateLongueFr('2026-01-05')).toBe('5 janvier 2026');
    expect(dateLongueFr('n’importe quoi')).toBeNull();
  });
  it('indexVoisin boucle dans les deux sens', () => {
    expect(indexVoisin(4, 5, 1)).toBe(0);
    expect(indexVoisin(0, 5, -1)).toBe(4);
    expect(indexVoisin(0, 0, 1)).toBe(0);
  });
});
