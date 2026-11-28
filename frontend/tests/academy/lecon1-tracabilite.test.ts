import { describe, expect, it } from 'vitest';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { lessonSchema } from '@/lib/academy/types';
import donnees from '@/lib/academy/contenus/niveau2/sources/sonatel-2025.json';
import type { Chiffre } from '@/lib/academy/cas/chiffre';
import {
  blocsBilan,
  carteDividende,
  cascadeFlux,
  cascadeResultat,
  indicateursBilan,
  indicateursResultat,
  simulerDividende,
} from '@/lib/academy/cas/derivations';
import Lecon1RapportAnnuelExperience from '@/components/academy/lecon/rapport-annuel/Lecon1RapportAnnuelExperience';

/**
 * Critère 11 du cahier (« données exactes, sources authentiques ») : TOUT chiffre
 * affiché par les composants premium (marqués `tabular`) doit venir de la source
 * vérifiée ou d'un calcul testé de derivations.ts. Un chiffre saisi à la main,
 * ou mal recopié, fait échouer ce test en le nommant.
 */
const lesson = lessonSchema.parse(
  JSON.parse(readFileSync(join(__dirname, '../../lib/academy/contenus/niveau2/l01-rapport-annuel.json'), 'utf8')),
);

const r1 = (v: number) => Math.round(Math.abs(v) * 10) / 10;

function autorises(): Set<number> {
  const s = new Set<number>();
  const ajouter = (v: number) => {
    s.add(r1(v));
    s.add(r1(v / 1000)); // millions → milliards
    s.add(r1(v / 1e6)); // FCFA → millions
    s.add(r1(v / 1e9)); // FCFA → milliards
  };
  const parcourir = (x: unknown): void => {
    if (typeof x === 'number') ajouter(x);
    else if (Array.isArray(x)) x.forEach(parcourir);
    else if (x && typeof x === 'object') Object.values(x).forEach(parcourir);
  };
  parcourir(donnees);
  const chiffres: (Chiffre | undefined)[] = [
    ...indicateursResultat().flatMap((i) => [i.chiffre, i.variation]),
    ...indicateursBilan().map((i) => i.chiffre),
    ...cascadeResultat().etapes.map((e) => e.chiffre),
    ...cascadeFlux().etapes.map((e) => e.chiffre),
    ...Object.values(blocsBilan()).flatMap((v) => (Array.isArray(v) ? v.map((b) => b.chiffre) : [])),
    ...Object.values(carteDividende()),
    ...Object.values(simulerDividende(100, 'apres')),
  ];
  for (const c of chiffres) if (c) s.add(r1(c.valeur));
  for (let i = 0; i <= 20; i++) s.add(i); // numéros d'étapes, repères, écarts d'arrondi
  return s;
}

function chiffresAffiches(html: string): string[] {
  const propre = html.replace(/<!-- -->/g, '');
  const motif = /<(\w+)[^>]*class="[^"]*\btabular\b[^"]*"[^>]*>([^<]*)<\/\1>/g;
  return [...propre.matchAll(motif)].map((m) => m[2].trim()).filter((t) => /\d/.test(t));
}

function nombre(texte: string): number {
  const m = texte.match(/\d[\d\s  ]*(?:,\d+)?/);
  if (!m) return Number.NaN;
  return r1(Number(m[0].replace(/[\s  ]/g, '').replace(',', '.')));
}

describe('traçabilité de chaque chiffre affiché (Leçon 1)', () => {
  const html = renderToStaticMarkup(
    h(Lecon1RapportAnnuelExperience, { lesson, quizPassed: null, onQuizAnswer: () => {} }),
  );
  const affiches = chiffresAffiches(html);

  it('les composants affichent bien des chiffres (le test n’est pas vide)', () => {
    expect(affiches.length).toBeGreaterThan(60);
  });

  it('chaque chiffre vient de la source vérifiée ou d’un calcul testé', () => {
    const ok = autorises();
    const orphelins = affiches.filter((t) => !ok.has(nombre(t)));
    expect(orphelins).toEqual([]);
  });
});
