import { describe, expect, it } from 'vitest';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { lessonSchema } from '@/lib/academy/types';
import donnees from '@/lib/academy/contenus/niveau2/sources/sonatel-2025.json';
import type { Chiffre } from '@/lib/academy/cas/chiffre';
import { calculerRatios, casSonatelValorisation, etapesEnquete, missionsSonatel } from '@/lib/academy/cas/valorisation';
import Lecon3PbRoeExperience from '@/components/academy/lecon/pb-roe/Lecon3PbRoeExperience';

/**
 * Données exactes (modèle de lecon1-tracabilite) : TOUT chiffre affiché en
 * `tabular` vient de la source vérifiée, d'un calcul testé de valorisation.ts, ou
 * du texte de la leçon lui-même (exemples fictifs). Un chiffre saisi à la main,
 * ou mal recopié, fait échouer ce test en le nommant.
 */
const brut = JSON.parse(readFileSync(join(__dirname, '../../lib/academy/contenus/niveau2/l03-pb-roe.json'), 'utf8'));
const lesson = lessonSchema.parse(brut);

const r1 = (v: number) => Math.round(Math.abs(v) * 10) / 10;

function autorises(): Set<number> {
  const s = new Set<number>();
  const ajouter = (v: number) => {
    s.add(r1(v));
    s.add(r1(v / 1000));
    s.add(r1(v / 1e6));
    s.add(r1(v / 1e9));
  };
  const parcourir = (x: unknown): void => {
    if (typeof x === 'number') ajouter(x);
    else if (typeof x === 'string') for (const m of x.matchAll(/\d[\d\s  ]*(?:,\d+)?/g)) ajouter(Number(m[0].replace(/[\s  ]/g, '').replace(',', '.')));
    else if (Array.isArray(x)) x.forEach(parcourir);
    else if (x && typeof x === 'object') Object.values(x).forEach(parcourir);
  };
  parcourir(donnees);
  parcourir(brut);
  const cas = casSonatelValorisation();
  const chiffres: Chiffre[] = [
    ...Object.values(cas).filter((v): v is Chiffre => !!v && typeof v === 'object' && 'categorie' in v),
    ...etapesEnquete().map((e) => e.chiffre),
    ...missionsSonatel().flatMap((m) => m.choix.map((c) => c.chiffre)),
  ];
  for (const c of chiffres) s.add(r1(c.valeur));
  const exemple = calculerRatios({ resultat: 8, fondsPropres: 40, capitalisation: 60 });
  for (const v of [exemple.pb, exemple.per, exemple.identite, exemple.roe! * 100]) if (v !== null) s.add(r1(v));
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

describe('traçabilité de chaque chiffre affiché (Leçon 3)', () => {
  const html = renderToStaticMarkup(h(Lecon3PbRoeExperience, { lesson, quizPassed: null, onQuizAnswer: () => {} }));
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
