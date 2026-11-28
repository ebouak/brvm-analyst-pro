import { describe, expect, it } from 'vitest';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { lessonSchema, type Lesson } from '@/lib/academy/types';
import Lecon1RapportAnnuelExperience from '@/components/academy/lecon/rapport-annuel/Lecon1RapportAnnuelExperience';

const lesson = lessonSchema.parse(
  JSON.parse(readFileSync(join(__dirname, '../../lib/academy/contenus/niveau2/l01-rapport-annuel.json'), 'utf8')),
);
const echapper = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const rendre = (l: Lesson = lesson) =>
  renderToStaticMarkup(h(Lecon1RapportAnnuelExperience, { lesson: l, quizPassed: null, onQuizAnswer: () => {} }));

describe('expérience Leçon 1', () => {
  it('rend le texte intégral : 10 sections, étapes, avertissement, un seul H1', () => {
    const html = rendre();
    expect(lesson.sections).toHaveLength(10);
    for (const s of lesson.sections) expect(html).toContain(echapper(s.titre));
    for (const e of lesson.sections[2].etapes) expect(html).toContain(echapper(e.titre));
    expect(html).toContain('Ceci n’est pas un conseil en investissement');
    expect(html.match(/<h1/g)).toHaveLength(1);
  });
  it('bandeau, navigation, objectifs, lien vers l’original, fiche société', () => {
    const html = rendre();
    expect(html).toContain('class="ra-hero"');
    expect(html).toContain('aria-label="Plan de la leçon"');
    expect(html).toContain('Ce que vous saurez faire');
    expect(html).toContain('https://sonatel.sn/');
    expect(html).toContain('href="/societes/SNTS"');
  });
  it('phase 2 : quatre cartes authentiques, quatre visionneuses, une bibliothèque', () => {
    const html = rendre();
    expect(html.match(/class="fin-carte"/g)).toHaveLength(4);
    expect(html.match(/-vignette\.webp/g)).toHaveLength(4);
    expect(html.match(/<figure class="fv"/g)).toHaveLength(4);
    expect(html).toContain('href="/calendrier"');
    expect(html).toContain('Où lire ces documents');
  });
  it('phase 3 : repères, deux cascades, bilan à l’échelle, carte du dividende', () => {
    const html = rendre();
    expect(html.match(/class="fin-kpi"/g)).toHaveLength(8);
    expect(html.match(/<figure class="fin-cascade"/g)).toHaveLength(2);
    expect(html.match(/<figure class="fin-bilan"/g)).toHaveLength(1);
    expect(html.match(/class="fin-dividende"/g)).toHaveLength(1);
  });
  it('phase 4 : simulateur, quatre mises en situation, fiche mémo', () => {
    const html = rendre();
    expect(html.match(/class="fin-simulateur"/g)).toHaveLength(1);
    expect(html.match(/class="fin-exercice"/g)).toHaveLength(4);
    expect(html.match(/class="fiche-memo"/g)).toHaveLength(1);
    expect(html).not.toMatch(/\{\w+\}/);
  });
  it('le texte des quatre pièces reste entier dans les cartes', () => {
    const html = rendre();
    for (const p of lesson.sections[0].points) {
      expect(html).toContain(echapper(p.titre));
      if (p.detail) expect(html).toContain(echapper(p.detail));
      if (p.verifier) expect(html).toContain(echapper(p.verifier));
    }
  });
  it('titre retouché : la section reste, en rendu standard', () => {
    const sections = lesson.sections.map((s, i) => (i === 2 ? { ...s, titre: 'Lire autrement' } : s));
    const html = rendre({ ...lesson, sections });
    expect(html).toContain('Lire autrement');
    expect(html).not.toContain('class="ra-frise"');
  });
});
