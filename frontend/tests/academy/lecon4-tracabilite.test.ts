import { describe, expect, it } from 'vitest';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { lessonSchema } from '@/lib/academy/types';
import source from '@/lib/academy/contenus/niveau2/sources/cours-complet-2026-11-23.json';
import regl from '@/lib/academy/contenus/niveau2/sources/reglementation-umoa.json';
import type { Chiffre } from '@/lib/academy/cas/chiffre';
import { ANNEES_SGBC, bilanSgbc, calculerPerformance, comparaisonSgbc, exerciceSgbc, PREREGLAGES_BANQUE } from '@/lib/academy/cas/banque';
import Lecon4BanqueExperience from '@/components/academy/lecon/banque/Lecon4BanqueExperience';

/**
 * Données exactes (modèle de lecon3-tracabilite) : TOUT chiffre affiché en
 * `tabular` vient de la source SGBC, d'un calcul testé de banque.ts, du fichier
 * réglementaire vérifié, ou du texte de la leçon (exemples fictifs). Un chiffre
 * saisi à la main, ou mal recopié, fait échouer ce test en le nommant.
 */
const brut = JSON.parse(readFileSync(join(__dirname, '../../lib/academy/contenus/niveau2/l04-banques.json'), 'utf8'));
const lesson = lessonSchema.parse(brut);
const r1 = (v: number) => Math.round(Math.abs(v) * 10) / 10;

function autorises(): Set<number> {
  const s = new Set<number>();
  const parcourir = (x: unknown): void => {
    if (typeof x === 'number') s.add(r1(x));
    else if (typeof x === 'string') for (const m of x.matchAll(/\d[\d\s  ]*(?:,\d+)?/g)) s.add(r1(Number(m[0].replace(/[\s  ]/g, '').replace(',', '.'))));
    else if (Array.isArray(x)) x.forEach(parcourir);
    else if (x && typeof x === 'object') Object.values(x).forEach(parcourir);
  };
  parcourir(source.societes.SGBC);
  parcourir(regl.valeurs);
  parcourir(brut);
  const estChiffre = (v: unknown): v is Chiffre => !!v && typeof v === 'object' && 'categorie' in v;
  const chiffres: Chiffre[] = [
    ...ANNEES_SGBC.flatMap((a) => Object.values(exerciceSgbc(a)).filter(estChiffre)),
    ...Object.values(comparaisonSgbc().variations),
    ...Object.values(bilanSgbc()).filter(estChiffre),
    ...[...bilanSgbc().ressources, ...bilanSgbc().emplois].map((b) => b.chiffre),
  ];
  for (const c of chiffres) s.add(r1(c.valeur));
  for (const p of PREREGLAGES_BANQUE) {
    for (const v of Object.values(p.entrees)) s.add(r1(v));
    const r = calculerPerformance(p.entrees);
    for (const [k, v] of Object.entries(r)) if (k !== 'raisons' && typeof v === 'number') s.add(r1(v));
  }
  for (let i = 0; i <= 20; i++) s.add(i);
  return s;
}

function chiffresAffiches(html: string): string[] {
  const motif = /<(\w+)[^>]*class="[^"]*\btabular\b[^"]*"[^>]*>([^<]*)<\/\1>/g;
  return [...html.replace(/<!-- -->/g, '').matchAll(motif)].map((m) => m[2].trim()).filter((t) => /\d/.test(t));
}

function nombre(texte: string): number {
  const m = texte.match(/\d[\d\s  ]*(?:,\d+)?/);
  if (!m) return Number.NaN;
  return r1(Number(m[0].replace(/[\s  ]/g, '').replace(',', '.')));
}

describe('traçabilité de chaque chiffre affiché (Leçon 4)', () => {
  const html = renderToStaticMarkup(h(Lecon4BanqueExperience, { lesson, quizPassed: null, onQuizAnswer: () => {} }));
  const affiches = chiffresAffiches(html);

  it('les composants affichent bien des chiffres (le test n’est pas vide)', () => {
    expect(affiches.length).toBeGreaterThan(20);
  });

  it('chaque chiffre vient de la source, d’un calcul testé ou du texte de la leçon', () => {
    const ok = autorises();
    const inconnus = affiches.filter((t) => !ok.has(nombre(t)));
    expect(inconnus).toEqual([]);
  });
});
