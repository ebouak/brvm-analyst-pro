import { describe, expect, it } from 'vitest';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { remplir, simulerDividende, valeursExercices } from '@/lib/academy/cas/derivations';
import { EXERCICES } from '@/components/academy/lecon/rapport-annuel/editorial';
import DividendSimulator from '@/components/academy/finance/DividendSimulator';
import PracticalExercise from '@/components/academy/premium/PracticalExercise';
import LessonSummary from '@/components/academy/premium/LessonSummary';

const nu = (html: string) => html.replace(/<!-- -->/g, '');

describe('simulateur de dividende', () => {
  it('cent actions d’après le fractionnement = dix d’avant', () => {
    const apres = simulerDividende(100, 'apres');
    const avant = simulerDividende(10, 'avant');
    expect(apres.brut.valeur).toBe(19330);
    expect(apres.net.valeur).toBe(17400);
    expect(apres.retenue.valeur).toBe(1930);
    expect(avant.brut.valeur).toBe(apres.brut.valeur);
    expect(avant.net.valeur).toBe(apres.net.valeur);
    expect(apres.brut.categorie).toBe('exemple');
  });
  it('une saisie impossible ne produit ni NaN ni montant négatif', () => {
    for (const n of [Number.NaN, -5, Number.POSITIVE_INFINITY]) {
      const r = simulerDividende(n, 'apres');
      expect(r.brut.valeur).toBe(0);
      expect(r.net.valeur).toBe(0);
    }
    expect(simulerDividende(1, 'apres').brut).toMatchObject({ valeur: 193.3, decimales: 1 });
  });
  it('rendu : saisie étiquetée, résultat annoncé, nature « Exemple »', () => {
    const html = nu(renderToStaticMarkup(h(DividendSimulator, { titre: 'T', consigne: 'C', avertissement: 'A' })));
    expect(html).toMatch(/<label for="[^"]+">Nombre d’actions<\/label>/);
    expect(html).toContain('aria-live="polite"');
    expect(html).toMatch(/19\s330 FCFA/);
    expect(html).toContain('Exemple');
  });
});

describe('mises en situation', () => {
  it('chaque {clé} est remplie depuis les données, une clé inconnue est une erreur', () => {
    const v = valeursExercices();
    for (const e of EXERCICES) {
      for (const t of [e.question, e.explication, ...e.choix]) expect(remplir(t, v)).not.toMatch(/\{\w+\}/);
      expect(e.correct).toBeGreaterThanOrEqual(0);
      expect(e.correct).toBeLessThan(e.choix.length);
    }
    expect(v.var_re).toMatch(/^\+8,1 %$/);
    expect(v.ca_md).toBe('1 923,1 milliards de FCFA'.replace(' ', (1923.1).toLocaleString('fr-FR').charAt(1)));
    expect(() => remplir('{inconnue}', v)).toThrow();
  });
  it('rendu : groupe de choix légendé, retour annoncé, bouton désactivé avant choix', () => {
    const e = EXERCICES[2];
    const html = renderToStaticMarkup(
      h(PracticalExercise, { numero: 3, titre: e.titre, question: remplir(e.question, valeursExercices()), choix: e.choix, correct: e.correct, explication: e.explication }),
    );
    expect(html).toContain('<fieldset>');
    expect(html).toContain('<legend>');
    expect(html.match(/type="radio"/g)).toHaveLength(3);
    expect(html).toContain('role="status"');
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>Vérifier<\/button>/);
  });
});

describe('fiche mémo', () => {
  it('questions, ordre de lecture, chiffres et bouton d’impression', () => {
    const html = nu(
      renderToStaticMarkup(
        h(LessonSummary, {
          titre: 'Fiche',
          questions: ['Q1 ?', 'Q2 ?'],
          ordre: ['Commissaires', 'Compte de résultat'],
          chiffres: [{ libelle: 'CA', chiffre: { valeur: 1923.1, unite: 'Md FCFA', decimales: 1, categorie: 'publie' } }],
          source: 'Source',
        }),
      ),
    );
    expect(html).toContain('class="fiche-memo"');
    expect(html).toContain('Imprimer ou enregistrer en PDF');
    expect(html).toContain('<li>Commissaires</li>');
    expect(html).toMatch(/1\s923,1 Md FCFA/);
  });
});
