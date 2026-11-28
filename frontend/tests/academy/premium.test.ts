import { describe, expect, it } from 'vitest';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import LessonHero from '@/components/academy/premium/LessonHero';
import LessonStepper from '@/components/academy/premium/LessonStepper';
import LearningObjectives from '@/components/academy/premium/LearningObjectives';
import LearningTimeline from '@/components/academy/premium/LearningTimeline';

describe('chrome premium', () => {
  it('hero : un seul H1, repères, visuel annoté et lien vers l’original', () => {
    const html = renderToStaticMarkup(
      h(LessonHero, {
        titre: 'Leçon 1 — Lire un rapport annuel',
        sousTitre: 'Sous-titre',
        reperes: ['22 min de lecture'],
        visuel: {
          src: '/x.webp',
          largeur: 10,
          hauteur: 5,
          alt: 'Texte alternatif',
          legende: 'Légende',
          lien: { href: 'https://exemple.org/doc.pdf', libelle: 'Document original' },
          zone: { id: 'z', x: 0, y: 87, largeur: 100, hauteur: 5 },
          annotation: 'Ligne clé',
        },
      }),
    );
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toContain('22 min de lecture');
    expect(html).toContain('alt="Texte alternatif"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain('Ligne clé');
  });
  it('stepper : étape active, étapes lues, progression', () => {
    const html = renderToStaticMarkup(
      h(LessonStepper, {
        libelle: 'Plan de la leçon',
        prefixe: 'ra-',
        etapes: [
          { id: 's0', court: 'Un' },
          { id: 's1', court: 'Deux' },
          { id: 's2', court: 'Trois' },
        ],
        active: 's1',
        visitees: new Set(['s0', 's1']),
      }),
    );
    expect(html).toContain('aria-current="step"');
    expect(html).toContain('href="#ra-s2"');
    expect(html.replace(/<!-- -->/g, '')).toContain('2 sur 3');
  });
  it('objectifs et frise', () => {
    expect(renderToStaticMarkup(h(LearningObjectives, { objectifs: ['A', 'B'] }))).toContain('<li>B</li>');
    const frise = renderToStaticMarkup(
      h(LearningTimeline, {
        etapes: [
          { titre: 'Commissaires', detail: 'Lire d’abord', cle: true },
          { titre: 'Compte de résultat', detail: 'Ensuite', cle: true },
        ],
      }),
    );
    expect(frise).toContain('Commissaires');
    expect(frise.match(/À lire en premier/g)).toHaveLength(1);
  });
});
