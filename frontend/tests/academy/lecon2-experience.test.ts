import { describe, expect, it } from 'vitest';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { lessonSchema, type Lesson } from '@/lib/academy/types';
import Lecon2PerExperience from '@/components/academy/lecon/per/Lecon2PerExperience';
import { ANCRES_PER, ancreDePer, ancresManquantesPer } from '@/components/academy/lecon/per/ancres';
import * as E from '@/components/academy/lecon/per/editorial';
import { remplir } from '@/lib/academy/cas/derivations';
import { valeursExercicesPer } from '@/lib/academy/cas/per';

const lesson = lessonSchema.parse(
  JSON.parse(readFileSync(join(__dirname, '../../lib/academy/contenus/niveau2/l02-per.json'), 'utf8')),
);
const echapper = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const rendre = (l: Lesson = lesson) =>
  renderToStaticMarkup(h(Lecon2PerExperience, { lesson: l, quizPassed: null, onQuizAnswer: () => {} })).replace(/<!-- -->/g, '');

function textes(v: unknown): string[] {
  if (typeof v === 'string') return [v];
  if (Array.isArray(v)) return v.flatMap(textes);
  if (v && typeof v === 'object') return Object.values(v).flatMap(textes);
  return [];
}

describe('Leçon 2 premium (PER)', () => {
  it('l’expérience est déclarée dans la source', () => {
    expect(lesson.experience).toBe('per');
  });
  it('chaque ancre trouve sa section ; un titre retouché la détache', () => {
    for (const a of ANCRES_PER) expect(ancreDePer(lesson.sections, a.index)?.id).toBe(a.id);
    expect(ancresManquantesPer(lesson.sections)).toEqual([]);
    const sections = lesson.sections.map((s, i) => (i === 3 ? { ...s, titre: 'Autre chose' } : s));
    expect(ancresManquantesPer(sections)).toEqual(['sonatel']);
  });
  it('aucun chiffre écrit à la main dans les textes ajoutés, toutes les clés remplies', () => {
    for (const t of textes(E)) expect(t.replace(/\b(19|20)\d{2}\b/g, ''), t).not.toMatch(/\d/);
    const v = valeursExercicesPer();
    for (const e of E.EXERCICES) for (const t of [e.question, ...e.choix, e.explication]) expect(remplir(t, v)).not.toMatch(/\{\w+\}/);
  });
  it('texte intégral, un seul H1, avertissement', () => {
    const html = rendre();
    for (const s of lesson.sections) expect(html).toContain(echapper(s.titre));
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toContain(echapper(lesson.avertissement ?? ''));
  });
  it('calculateur sur l’exemple de la leçon, pas à pas de Sonatel, règle, exercices, fiche', () => {
    const html = rendre();
    expect(html).toMatch(/200,0 FCFA/); // BPA de l’exemple fictif
    expect(html).toMatch(/15,0 fois/);
    expect(html).toMatch(/11,8 fois/);
    expect(html).toMatch(/9,8 fois/);
    expect(html).toContain('class="fin-regle"');
    expect(html.match(/class="fin-exercice"/g)).toHaveLength(5);
    expect(html).toContain('class="fiche-memo"');
    expect(html).toContain('href="/societes/SNTS"');
  });
});
