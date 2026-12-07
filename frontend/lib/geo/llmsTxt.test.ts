import { describe, expect, it } from 'vitest';
import { construireLlmsTxt, type DonneesLlms } from './llmsTxt';

const base: DonneesLlms = {
  site: 'https://www.westbourse.com',
  genereLe: new Date('2026-12-03T10:00:00Z'),
  societes: [
    { code: 'SNTS', nom: 'SONATEL', secteur: 'Télécommunications' },
    { code: 'ABJC', nom: 'SERVAIR ABIDJAN', secteur: null },
  ],
  briefs: ['2026-12-03', '2026-12-02'],
  hebdos: ['2026-11-27'],
  articles: [{ slug: 'seance-boan-2026-12-02', titre: 'BRVM : [BOAN] perd 6,56 %\nsur un volume' }],
  analyses: [{ slug: 'rendement-dividende', titre: 'Rendement du dividende', question: 'Quelles actions BRVM versent le plus ?' }],
};

describe('construireLlmsTxt', () => {
  const txt = construireLlmsTxt(base);

  it('suit la structure llms.txt : titre H1 puis résumé en citation', () => {
    const lignes = txt.split('\n');
    expect(lignes[0]).toBe('# WESTBOURSE');
    expect(lignes[2].startsWith('> ')).toBe(true);
  });

  it('liste chaque société avec son URL absolue', () => {
    expect(txt).toContain('- [SONATEL (SNTS)](https://www.westbourse.com/societes/SNTS): secteur Télécommunications');
    expect(txt).toContain('- [SERVAIR ABIDJAN (ABJC)](https://www.westbourse.com/societes/ABJC)');
  });

  it('dérive le nombre de sociétés de la donnée, jamais saisi', () => {
    expect(txt).toContain('2 sociétés cotées');
  });

  it('neutralise crochets et retours à la ligne des titres (lien Markdown intact)', () => {
    expect(txt).toContain('- [BRVM : (BOAN) perd 6,56 % sur un volume](https://www.westbourse.com/actualites/seance-boan-2026-12-02)');
  });

  it('place la formation gratuite (leçon 0) en tête de section, avant les données', () => {
    const iFormation = txt.indexOf('## Formation gratuite');
    expect(iFormation).toBeGreaterThan(0);
    expect(iFormation).toBeLessThan(txt.indexOf('## Données et méthode'));
    expect(txt).toMatch(/^- \[Formation BRVM gratuite : leçon 0, [^\]]+\]\(https:\/\/www\.westbourse\.com\/formations\/academy\/lecon-0\): cours vidéo gratuit/m);
  });

  it('liste les leçons et les cours gratuits PUBLICS, pas la leçon qui exige un compte', () => {
    const section = txt.slice(txt.indexOf('## Formation gratuite'), txt.indexOf('## Guides pour investir à la BRVM'));
    expect(section).toContain('https://www.westbourse.com/formations/academy/lecon-0)');
    expect(section).toContain('https://www.westbourse.com/formations/academy/academy-niveau-1-initiation)');
    expect(section).toContain('https://www.westbourse.com/formations/academy/simulateur-sgi)');
    expect(section).not.toContain('academy-niveau-2-fondamental');
    // Le cours « fondations » (trois modules), offert en entier sans compte (coursGratuits.ts).
    expect(section).toContain('https://www.westbourse.com/formations/academy/fondations-de-l-investisseur)');
    expect(section).not.toContain('psychologie-de-l-investisseur');
    expect(section.match(/^- \[Cours gratuit — /gm)).toHaveLength(1);
    expect(section.match(/^- \[/gm)).toHaveLength(4);
  });

  it('liste le pilier, ses guides, le lexique et les pages pays dans leur propre section', () => {
    const section = txt.slice(txt.indexOf('## Guides pour investir à la BRVM'), txt.indexOf('## Données et méthode'));
    expect(section).toContain('https://www.westbourse.com/formation-bourse-brvm)');
    expect(section).toContain('https://www.westbourse.com/formation-bourse-brvm/sgi-brvm)');
    expect(section).toContain('https://www.westbourse.com/lexique-bourse-brvm)');
    expect(section).toContain('https://www.westbourse.com/investir-bourse/senegal)');
    expect(section).toContain('https://www.westbourse.com/investir-bourse/guine-bissau)');
  });

  it('date la génération', () => {
    expect(txt).toContain('2026-12-03');
  });

  it('reste valide sans aucune donnée de base', () => {
    const vide = construireLlmsTxt({ ...base, societes: [], briefs: [], hebdos: [], articles: [], analyses: [] });
    expect(vide).toContain('# WESTBOURSE');
    expect(vide).not.toContain('## Sociétés cotées');
    expect(vide).toContain('https://www.westbourse.com/methodologie');
  });

  it('expose la section API en préparation (/developers en liste d’attente et /openapi.json)', () => {
    const section = txt.slice(txt.indexOf('## API (en préparation)'), txt.indexOf('## Contact'));
    expect(section).toContain('liste d’attente');
    expect(section).toContain('https://www.westbourse.com/developers)');
    expect(section).toContain('https://www.westbourse.com/openapi.json)');
  });
});
