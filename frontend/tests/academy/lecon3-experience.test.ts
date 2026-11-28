import { describe, expect, it } from 'vitest';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { lessonSchema, type Lesson } from '@/lib/academy/types';
import Lecon3PbRoeExperience from '@/components/academy/lecon/pb-roe/Lecon3PbRoeExperience';
import { ANCRES_PB_ROE, ancreDePbRoe, ancresManquantesPbRoe } from '@/components/academy/lecon/pb-roe/ancres';
import * as E from '@/components/academy/lecon/pb-roe/editorial';
import { missionsSonatel } from '@/lib/academy/cas/valorisation';

const lesson = lessonSchema.parse(
  JSON.parse(readFileSync(join(__dirname, '../../lib/academy/contenus/niveau2/l03-pb-roe.json'), 'utf8')),
);
const echapper = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const rendre = (l: Lesson = lesson) =>
  renderToStaticMarkup(h(Lecon3PbRoeExperience, { lesson: l, quizPassed: null, onQuizAnswer: () => {} })).replace(/<!-- -->/g, '');

function textes(v: unknown): string[] {
  if (typeof v === 'string') return [v];
  if (Array.isArray(v)) return v.flatMap(textes);
  if (v && typeof v === 'object') return Object.values(v).flatMap(textes);
  return [];
}

describe('Leçon 3 premium (P/B, ROE, rendement)', () => {
  it('l’expérience est déclarée dans la source', () => {
    expect(lesson.experience).toBe('pb-roe');
  });
  it('chaque ancre trouve sa section ; un titre retouché la détache', () => {
    for (const a of ANCRES_PB_ROE) expect(ancreDePbRoe(lesson.sections, a.index)?.id).toBe(a.id);
    expect(ancresManquantesPbRoe(lesson.sections)).toEqual([]);
    const sections = lesson.sections.map((s, i) => (i === 3 ? { ...s, titre: 'Autre chose' } : s));
    expect(ancresManquantesPbRoe(sections)).toEqual(['sonatel']);
  });
  it('aucun chiffre écrit à la main dans les textes ajoutés', () => {
    for (const t of textes(E)) expect(t.replace(/\b(19|20)\d{2}\b/g, ''), t).not.toMatch(/\d/);
  });
  it('chaque choix des missions a son explication', () => {
    for (const m of missionsSonatel()) for (const c of m.choix) expect(E.MISSIONS[m.id].explications[c.zone], c.zone).toBeTruthy();
  });
  it('texte intégral, un seul H1, avertissement, note de distribution précisée', () => {
    const html = rendre();
    for (const s of lesson.sections) expect(html).toContain(echapper(s.titre));
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toContain(echapper(lesson.avertissement ?? ''));
    expect(html).toContain('convention d’analyste');
  });
  it('ouverture : panneau Sonatel sur une seule base, accroche, parcours de quatre ateliers', () => {
    const html = rendre();
    expect(html).toContain('class="ra-panneau"');
    expect(html).toMatch(/3,48\sfois/);
    expect(html).toMatch(/29,5\s%/);
    expect(html).toMatch(/11,8\sfois/);
    expect(html).toContain('20 novembre 2026');
    expect(html).toContain(echapper(E.ACCROCHE));
    expect(html.match(/class="ra-parcours-num tabular"/g)).toHaveLength(4);
    for (const a of ['pbroe-atelier-ratios', 'pbroe-atelier-labo', 'pbroe-atelier-comptes', 'pbroe-atelier-enquete']) {
      expect(html).toContain(`href="#${a}"`);
      expect(html).toContain(`id="${a}"`);
    }
  });
  it('trois ratios, identité, laboratoire sur l’exemple fictif, missions sur les vrais documents, enquête, fiche', () => {
    const html = rendre();
    expect(html.match(/class="fin-trio-ratio"/g)).toHaveLength(3);
    expect(html).toContain('class="fin-identite"');
    expect(html).toContain('class="fin-lab"');
    expect(html).toMatch(/1,50\sfois/); // P/B de l’exemple fictif 60 ÷ 40
    expect(html).toMatch(/20,0\s%/); // ROE de l’exemple 8 ÷ 40
    expect(html).toContain(echapper(E.LAB.badgeExemple));
    expect(html.match(/class="fin-mission"/g)).toHaveLength(2);
    expect(html).toContain('/academy/documents/sonatel-2025/bilan-passif.webp');
    expect(html).toContain('/academy/documents/sonatel-2025/compte-de-resultat.webp');
    expect(html).toContain('class="fin-enquete"');
    expect(html.match(/class="fin-enquete-etape"/g)).toHaveLength(4);
    expect(html).toContain('class="fiche-memo"');
    expect(html).toContain('href="/societes/SNTS"');
  });
  it('l’atelier précède le cas corrigé', () => {
    const html = rendre();
    expect(html.indexOf('id="pbroe-etape-enquete"')).toBeLessThan(html.indexOf('id="pbroe-etape-s3"'));
    expect(html.indexOf('id="pbroe-etape-s2"')).toBeLessThan(html.indexOf('id="pbroe-etape-enquete"'));
  });
  it('un titre retouché : la section garde son rendu standard, rien ne casse', () => {
    const l = { ...lesson, sections: lesson.sections.map((s, i) => (i === 1 ? { ...s, titre: 'Titre retouché' } : s)) };
    const html = rendre(l);
    expect(html).toContain('Titre retouché');
    expect(html).not.toContain('class="fin-lab"');
    expect(html).not.toContain('href="#pbroe-atelier-labo"');
    expect(html).toContain('href="#pbroe-atelier-ratios"');
  });
});
