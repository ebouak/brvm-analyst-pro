import { describe, expect, it } from 'vitest';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { lessonSchema, type Lesson } from '@/lib/academy/types';
import Lecon4BanqueExperience from '@/components/academy/lecon/banque/Lecon4BanqueExperience';
import { ANCRES_BANQUE, ancreDeBanque, ancresManquantesBanque } from '@/components/academy/lecon/banque/ancres';
import * as E from '@/components/academy/lecon/banque/editorial';
import { comparaisonSgbc } from '@/lib/academy/cas/banque';
import regl from '@/lib/academy/contenus/niveau2/sources/reglementation-umoa.json';

const brut = readFileSync(join(__dirname, '../../lib/academy/contenus/niveau2/l04-banques.json'), 'utf8');
const lesson = lessonSchema.parse(JSON.parse(brut));
const echapper = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const rendre = (l: Lesson = lesson) =>
  renderToStaticMarkup(h(Lecon4BanqueExperience, { lesson: l, quizPassed: null, onQuizAnswer: () => {} })).replace(/<!-- -->/g, '');

function textes(v: unknown): string[] {
  if (typeof v === 'string') return [v];
  if (Array.isArray(v)) return v.flatMap(textes);
  if (v && typeof v === 'object') return Object.values(v).flatMap(textes);
  return [];
}
const fr = (n: number, d: number) => n.toFixed(d).replace('.', ',');

describe('Leçon 4 premium (analyser une banque cotée)', () => {
  it('l’expérience est déclarée dans la source', () => {
    expect(lesson.experience).toBe('banque');
  });
  it('chaque ancre trouve sa section ; un titre retouché la détache', () => {
    for (const a of ANCRES_BANQUE) expect(ancreDeBanque(lesson.sections, a.index)?.id, a.id).toBe(a.id);
    expect(ancresManquantesBanque(lesson.sections)).toEqual([]);
    const sections = lesson.sections.map((s, i) => (i === 4 ? { ...s, titre: 'Autre chose' } : s));
    expect(ancresManquantesBanque(sections)).toEqual(['resultat']);
  });
  it('aucun chiffre écrit à la main dans les textes ajoutés (années exceptées)', () => {
    for (const t of textes(E)) expect(t.replace(/\b(19|20)\d{2}\b/g, ''), t).not.toMatch(/\d/);
  });
  it('texte intégral, un seul H1, avertissement', () => {
    const html = rendre();
    for (const s of lesson.sections) {
      expect(html).toContain(echapper(s.titre));
      for (const p of s.contenu.split(/\n+/)) expect(html, p.slice(0, 60)).toContain(echapper(p));
    }
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toContain(echapper(lesson.avertissement ?? ''));
  });
  it('ouverture : panneau SGBC sur une seule base, accroche, quatre ateliers reliés à leur ancre', () => {
    const html = rendre();
    expect(html).toContain('class="ra-panneau"');
    expect(html).toMatch(/276,0\sMd FCFA/);
    expect(html).toMatch(/101,4\sMd FCFA/);
    expect(html).toMatch(/38,8\s%/);
    expect(html).toContain(echapper(E.ACCROCHE));
    expect(html.match(/class="ra-parcours-num tabular"/g)).toHaveLength(4);
    for (const a of ['banque-atelier-bilan', 'banque-atelier-cascade', 'banque-atelier-labo', 'banque-atelier-pieges']) {
      expect(html).toContain(`href="#${a}"`);
      expect(html).toContain(`id="${a}"`);
    }
  });
  it('bilan cliquable, cascade sans résultat avant impôt, laboratoire fictif, huit pièges, fiche mémo', () => {
    const html = rendre();
    expect(html.match(/class="fin-bilan-bouton"/g)).toHaveLength(5);
    expect(html).toContain('class="fin-cascade"');
    expect(html).not.toMatch(/fin-cascade-libelle">[^<]*avant impôt/i);
    expect(html).toContain('class="fin-lab fin-lab-banque"');
    expect(html).toContain(echapper(E.LAB.badge));
    expect(html).toContain('pas un ratio réglementaire');
    expect(html.match(/class="fin-piege"/g)).toHaveLength(8);
    expect(html).toContain('class="fiche-memo"');
    expect(html).toContain('href="/societes/SGBC"');
  });
  it('le diagnostic écrit correspond aux données : activité, frais et risque en hausse, bénéfice stable', () => {
    const c = comparaisonSgbc();
    expect(c.diagnostic).toEqual({ activite: 'hausse', risque: 'hausse', benefice: 'stable' });
    expect(c.variations.fraisGeneraux.valeur).toBeGreaterThan(c.variations.pnb.valeur);
    expect(c.variations.coutRisque.valeur).toBeGreaterThan(c.variations.fraisGeneraux.valeur);
  });
  it('corrections : aucun seuil universel de ROE, coût du risque ≠ prêts non remboursés, interbancaire et refinancement', () => {
    expect(brut).not.toMatch(/15 à 25 %/);
    expect(brut).not.toMatch(/"detail": "Prêts qui ne seront pas remboursés"/);
    expect(brut).toMatch(/n’est pas « les prêts non remboursés »/);
    expect(brut).toMatch(/interbancaire/);
    expect(brut).toMatch(/refinance/);
    expect(brut).toMatch(/reconstitution pédagogique, pas un compte audité/);
  });
  it('chiffres réglementaires : ceux du fichier source vérifié, rien d’autre', () => {
    const v = regl.valeurs;
    expect(brut).toContain(`${fr(v.solvabilite_moyenne_2025_pct.valeur, 1)} %`);
    expect(brut).toContain(`${fr(v.solvabilite_moyenne_2024_pct.valeur, 1)} %`);
    expect(brut).toContain(`${fr(v.solvabilite_minimum_pct.valeur, 1)} %`);
    expect(brut).toContain(`${v.injonctions_2025.valeur} injonctions, contre ${v.injonctions_2024.valeur}`);
    expect(brut).toContain(`${fr(v.taux_moyen_credits_2026_09_pct.valeur, 2)} %`);
    expect(brut).toContain(`${fr(v.taux_moyen_nouveaux_depots_2026_09_pct.valeur, 2)} %`);
    expect(brut).toContain(`${fr(v.marge_moyenne_interet_2026_09_points.valeur, 2)} point`);
    expect(brut).toContain(`${v.division_des_risques_max_pct.valeur} % au plus`);
    expect(brut).toContain(`au moins ${v.coefficient_liquidite_min_pct.valeur} %`);
    expect(brut).toContain('n°013/24/06/2016/CM/UMOA');
    expect(brut).toContain('24 juin 2016');
    expect(brut).toContain('1er janvier 2018');
    expect(brut).toMatch(/ne sont pas encore applicables/);
    expect(JSON.stringify(regl)).not.toMatch(/sika|rich ?bourse|financialafrik|agence ecofin/i);
  });
  it('un titre retouché : la section garde son rendu standard, rien ne casse', () => {
    const l = { ...lesson, sections: lesson.sections.map((s, i) => (i === 5 ? { ...s, titre: 'Titre retouché' } : s)) };
    const html = rendre(l);
    expect(html).toContain('Titre retouché');
    expect(html).not.toContain('class="fin-lab fin-lab-banque"');
    expect(html).not.toContain('href="#banque-atelier-labo"');
    expect(html).toContain('href="#banque-atelier-bilan"');
  });
});
