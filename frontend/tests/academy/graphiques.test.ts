import { describe, expect, it } from 'vitest';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import FinancialWaterfallChart from '@/components/academy/finance/FinancialWaterfallChart';
import BalanceSheetVisualization from '@/components/academy/finance/BalanceSheetVisualization';
import DividendCard from '@/components/academy/finance/DividendCard';
import FinancialKpiCard from '@/components/academy/finance/FinancialKpiCard';
import {
  blocsBilan,
  carteDividende,
  cascadeFlux,
  cascadeResultat,
  geometrieCascade,
  indicateursResultat,
} from '@/lib/academy/cas/derivations';

const nu = (html: string) => html.replace(/<!-- -->/g, '');

describe('géométrie de la cascade', () => {
  it('les barres restent dans la piste, une variation part où la précédente s’arrête', () => {
    const c = cascadeFlux();
    const g = geometrieCascade(c.etapes);
    for (const s of g) {
      expect(s.gauche).toBeGreaterThanOrEqual(0);
      expect(s.gauche + s.largeur).toBeLessThanOrEqual(100.01);
    }
    // ouverture (total) puis exploitation (positive) : celle-ci démarre au bout de l'ouverture
    expect(g[1].gauche).toBeCloseTo(g[0].gauche + g[0].largeur, 1);
  });
});

describe('graphiques de la Leçon 1', () => {
  it('cascade des flux : six lignes, signes écrits, écart d’arrondi dit', () => {
    const html = nu(
      renderToStaticMarkup(
        h(FinancialWaterfallChart, { titre: 'Flux', cascade: cascadeFlux(), noteArrondi: 'Écart de', legende: 'Légende' }),
      ),
    );
    expect(html.match(/class="fin-cascade-ligne /g)).toHaveLength(6);
    expect(html).toMatch(/\+681,6 Md FCFA/);
    expect(html).toMatch(/−273,5 Md FCFA/);
    expect(html).toMatch(/Écart de <span class="tabular">\+1 M FCFA<\/span>/);
    expect(html).toContain('aria-hidden="true"');
  });

  it('cascade du résultat : la ligne déduite est marquée « Calculé par WestBourse »', () => {
    const html = renderToStaticMarkup(
      h(FinancialWaterfallChart, { titre: 'CR', cascade: cascadeResultat(), noteArrondi: 'Écart', legende: 'L' }),
    );
    expect(html.match(/Calculé par WestBourse/g)).toHaveLength(1);
    expect(nu(html)).toMatch(/413,6 Md FCFA/);
  });

  it('bilan : sept blocs, deux colonnes, arrondi du passif dit', () => {
    const b = blocsBilan();
    const html = nu(
      renderToStaticMarkup(
        h(BalanceSheetVisualization, {
          titre: 'Bilan',
          actif: b.actif,
          passif: b.passif,
          ecartPassifM: b.ecartPassifM,
          noteArrondi: 'Écart de',
          legende: 'L',
        }),
      ),
    );
    expect(html.match(/class="fin-bilan-bloc /g)).toHaveLength(7);
    expect(html).toContain('Actif');
    expect(html).toContain('Passif');
    expect(html).toMatch(/\+1 M FCFA/);
  });

  it('dividende : publié et calculé distingués', () => {
    const d = carteDividende();
    const html = nu(
      renderToStaticMarkup(
        h(DividendCard, {
          titre: 'Dividende',
          idTitre: 'd',
          note: 'Note',
          lignes: [
            { libelle: 'Brut', chiffre: d.brut },
            { libelle: 'Taux', chiffre: d.tauxDistribution },
          ],
        }),
      ),
    );
    expect(html).toMatch(/1\s933 FCFA/);
    expect(html).toContain('Publié');
    expect(html).toContain('Calculé par WestBourse');
    expect(html).toMatch(/56,5 %/);
  });

  it('indicateur : valeur, évolution signée, étiquette', () => {
    const ca = indicateursResultat()[0];
    const html = nu(renderToStaticMarkup(h(FinancialKpiCard, { libelle: ca.libelle, chiffre: ca.chiffre, variation: ca.variation })));
    expect(html).toMatch(/1\s923,1 Md FCFA/);
    expect(html).toMatch(/\+8,3 %<\/span> sur un an/);
    expect(html).toContain('Publié');
  });
});
