import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { courseContentSchema, type CourseContent } from './types';
import { calculerSimulation } from './calculerSimulation';
import {
  SaisieInvalide,
  calculerBudget,
  calculerCoutCredit,
  calculerRendementPromis,
} from './simulateurs';

/**
 * Trois cours « fondations » pour débutants (2026-12-03), source de la
 * migration 0282. Chaque chiffre écrit dans un texte est recalculé ici : si
 * une donnée change, le test échoue avant le lecteur.
 */
const SLUGS = [
  'epargne-et-budget-les-fondations-avant-d-investir',
  'psychologie-de-l-investisseur',
  'securite-financiere-et-arnaques',
] as const;
type Slug = (typeof SLUGS)[number];
const LECONS: Record<Slug, number> = {
  'epargne-et-budget-les-fondations-avant-d-investir': 4,
  'psychologie-de-l-investisseur': 3,
  'securite-financiere-et-arnaques': 3,
};

const dossier = join(__dirname, 'contenus/autres');
const brut = (slug: string): unknown => JSON.parse(readFileSync(join(dossier, `${slug}.json`), 'utf8'));
const lire = (slug: Slug): CourseContent => courseContentSchema.parse(brut(slug));
const texte = (slug: Slug) => JSON.stringify(lire(slug));
const colonnes = JSON.parse(readFileSync(join(dossier, 'colonnes.json'), 'utf8')) as Record<string, { resume: string }>;
const sql = readFileSync(join(__dirname, '../../../supabase/migrations/0292_academy_cours_fondations.sql'), 'utf8');
const cagr = (a: number, b: number, ans: number) => (Math.pow(b / a, 1 / ans) - 1) * 100;

describe('schéma et structure', () => {
  for (const slug of SLUGS) {
    it(`${slug} : schéma servi en production`, () => {
      const r = courseContentSchema.safeParse(brut(slug));
      expect(r.success ? [] : r.error.issues.map((i) => `${i.path.join('.')} ${i.message}`)).toEqual([]);
      const c = lire(slug);
      expect(c.niveau).toBe('debutant');
      expect(c.lessons).toHaveLength(LECONS[slug]);
    });
  }
  it('chaque cours a un résumé de colonne court', () => {
    for (const slug of SLUGS) {
      expect(colonnes[slug]!.resume.length).toBeGreaterThan(40);
      expect(colonnes[slug]!.resume.length).toBeLessThanOrEqual(280);
    }
  });
  it('les cours renvoient les uns aux autres', () => {
    for (const slug of SLUGS) {
      const liens = (lire(slug).relatedLinks ?? []).map((l) => l.slug);
      for (const autre of SLUGS) if (autre !== slug) expect(liens, slug).toContain(autre);
    }
  });
});

describe('conformité', () => {
  it('chaque leçon porte un avertissement', () => {
    for (const slug of SLUGS) {
      for (const l of lire(slug).lessons) expect(l.avertissement, `${slug} · ${l.titre}`).toMatch(/pas un conseil en investissement/);
    }
  });
  it('« conseil » n’apparaît que dans l’avertissement', () => {
    for (const slug of SLUGS) {
      expect(texte(slug).replace(/n’est pas un conseil en investissement/g, ''), slug).not.toMatch(/conseil/i);
    }
  });
  it('aucun signal, aucune conviction, aucune incitation, aucun emoji', () => {
    for (const slug of SLUGS) {
      const t = texte(slug);
      expect(t, slug).not.toMatch(/\bsignaux?\b/i);
      expect(t, slug).not.toMatch(/conviction|surveiller\b|achetez|vendez|recommand(?!ations\.)/i);
      expect(t, slug).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}①-⓿]/u);
    }
  });
  it('quiz : bonne réponse dans les options, longueur non révélatrice (< 40 % par cours)', () => {
    for (const slug of SLUGS) {
      let total = 0;
      let plusLongue = 0;
      for (const l of lire(slug).lessons) {
        for (const q of [...(l.quiz ?? []), ...(l.qcm ? [l.qcm] : [])]) {
          expect(q.correct, `${slug} · ${q.question}`).toBeLessThan(q.options.length);
          total += 1;
          const autres = q.options.filter((_, i) => i !== q.correct).map((o) => o.length);
          if (q.options[q.correct]!.length > Math.max(...autres)) plusLongue += 1;
        }
      }
      expect(total, slug).toBeGreaterThan(0);
      expect(plusLongue / total, slug).toBeLessThan(0.4);
    }
  });
});

describe('chaque simulation se calcule avec ses paramètres par défaut', () => {
  for (const slug of SLUGS) {
    it(slug, () => {
      let n = 0;
      for (const l of lire(slug).lessons) {
        for (const s of l.sections) {
          for (const sim of [s.simulation, ...(s.simulations ?? [])]) {
            if (!sim) continue;
            n += 1;
            expect(calculerSimulation(sim).lecture.length, `${slug} · ${s.titre}`).toBeGreaterThan(0);
          }
        }
      }
      expect(n).toBeGreaterThan(0);
    });
  }
});

describe('Épargne et budget : chiffres recalculés', () => {
  const c = lire('epargne-et-budget-les-fondations-avant-d-investir');
  const t = texte('epargne-et-budget-les-fondations-avant-d-investir');
  it('budget d’Awa : 50 000 FCFA d’épargne, 14,3 %, réserve de 6 mois en 29 mois', () => {
    const r = calculerBudget({ revenu: 350_000, besoins: 215_000, envies: 60_000, remboursements: 25_000, deja_epargne: 0, mois_precaution: 6 });
    expect(r.epargneMensuelle).toBe(50_000);
    expect(r.epargnePct).toBeCloseTo(14.3, 1);
    expect(r.objectifPrecaution).toBe(1_440_000);
    expect(r.moisPourAtteindre).toBe(29);
    expect(t).toMatch(/14,3 %/);
    expect(t).toMatch(/29 mois/);
  });
  it('inflation UEMOA cumulée 2022-2024 : 100 000 FCFA ne valent plus qu’environ 86 750 FCFA', () => {
    const g = c.lessons[1]!.sections.flatMap((s) => s.graphiques ?? [])[0]!;
    expect(g.labels.slice(0, 3)).toEqual(['2022', '2023', '2024']);
    const [a, b, d] = g.valeurs as number[];
    expect(Math.round(100_000 / ((1 + a! / 100) * (1 + b! / 100) * (1 + d! / 100)) / 10) * 10).toBe(86_750);
    expect(t).toMatch(/86 750 FCFA/);
  });
  it('coût d’un crédit de 500 000 FCFA à 14 % : mensualités et intérêts du tableau', () => {
    const cas = [
      { duree_mois: 12, mensualite: 44_894, interets: 38_723 },
      { duree_mois: 24, mensualite: 24_006, interets: 76_155 },
      { duree_mois: 36, mensualite: 17_089, interets: 115_197 },
    ];
    for (const k of cas) {
      const r = calculerCoutCredit({ capital: 500_000, taux_annuel_pct: 14, duree_mois: k.duree_mois, frais: 0 });
      expect(Math.round(r.mensualite)).toBe(k.mensualite);
      expect(Math.round(r.interets)).toBe(k.interets);
    }
    const frais = calculerCoutCredit({ capital: 500_000, taux_annuel_pct: 14, duree_mois: 24, frais: 10_000 });
    expect(Math.round(frais.coutTotal)).toBe(86_155);
    expect(frais.coutPct).toBeCloseTo(17.2, 1);
    expect(Math.round(calculerCoutCredit({ capital: 500_000, taux_annuel_pct: 24, duree_mois: 24, frais: 0 }).interets)).toBe(134_453);
    expect(t).toMatch(/86 155/);
    expect(t).toMatch(/134 453/);
  });
  it('variations annuelles du Composite : huit années de baisse sur dix-huit, de −29,1 % à +39,3 %', () => {
    const g = c.lessons[3]!.sections.flatMap((s) => s.graphiques ?? [])[0]!;
    const v = g.valeurs as number[];
    expect(v).toHaveLength(18);
    expect(v.filter((x) => x < 0)).toHaveLength(8);
    expect(Math.min(...v)).toBe(-29.1);
    expect(Math.max(...v)).toBe(39.3);
    expect(t).toMatch(/Huit années sur dix-huit sont en baisse/);
  });
});

describe('Psychologie de l’investisseur : chiffres recalculés', () => {
  const c = lire('psychologie-de-l-investisseur');
  const t = texte('psychologie-de-l-investisseur');
  it('Composite : 3,1 % (2007-2025), 1,3 % (2015-2025), 18,9 % (2020-2025) par an', () => {
    const g = c.lessons[0]!.sections.flatMap((s) => s.graphiques ?? [])[0]!;
    const v = Object.fromEntries(g.labels.map((l, i) => [l, (g.valeurs as number[])[i]!]));
    expect(cagr(v['2007']!, v['2025']!, 18)).toBeCloseTo(3.1, 1);
    expect(cagr(v['2015']!, v['2025']!, 10)).toBeCloseTo(1.3, 1);
    expect(cagr(v['2020']!, v['2025']!, 5)).toBeCloseTo(18.9, 1);
  });
  it('une baisse de 61,85 % exige +162,1 % pour revenir', () => {
    expect((1 / (1 - 0.6185) - 1) * 100).toBeCloseTo(162.1, 1);
    expect(t).toMatch(/61,85 %/);
    expect(t).toMatch(/162,1 %/);
  });
  it('écart des épargnants : 8,2 % contre 7,0 % sur dix ans, 232 089 FCFA', () => {
    expect(Math.round(1_000_000 * 1.082 ** 10)).toBe(2_199_240);
    expect(Math.round(1_000_000 * 1.07 ** 10)).toBe(1_967_151);
    expect(2_199_240 - 1_967_151).toBe(232_089);
    expect(t).toMatch(/232 089 FCFA/);
  });
  it('investissement régulier : 210 actions, PRU 761,9 FCFA contre 825 FCFA de moyenne', () => {
    const cours = [1_000, 800, 500, 1_000];
    const actions = cours.reduce((s, p) => s + 40_000 / p, 0);
    expect(actions).toBe(210);
    expect((160_000 / actions).toFixed(1)).toBe('761.9');
    expect(cours.reduce((s, p) => s + p, 0) / cours.length).toBe(825);
    expect(((210_000 / 160_000 - 1) * 100).toFixed(2)).toBe('31.25');
    expect(t).toMatch(/761,9/);
  });
});

describe('Sécurité financière et arnaques : corrections du texte d’origine', () => {
  const t = texte('securite-financiere-et-arnaques');
  it('10 % par mois font 213,8 % par an, pas 120 %', () => {
    const r = calculerRendementPromis({ montant: 100_000, taux_mensuel_pct: 10, mois: 12 });
    expect(r.tauxAnnuelPct).toBeCloseTo(213.8, 1);
    expect(r.tauxAnnuelSimplePct).toBeCloseTo(120, 10);
    expect(Math.round(r.valeurPromise)).toBe(313_843);
    expect(r.moisPourDoubler!).toBeCloseTo(7.3, 1);
    expect(t).toMatch(/213,8 % par an/);
    expect(t).toMatch(/313 843 FCFA/);
  });
  it('4 % par mois font 60,1 % par an', () => {
    expect(calculerRendementPromis({ montant: 500_000, taux_mensuel_pct: 4, mois: 12 }).tauxAnnuelPct).toBeCloseTo(60.1, 1);
    expect(t).toMatch(/60,1 % par an/);
  });
  it('le repère réel est calculé (3,1 %/an), le « 8-12 % » non vérifié a disparu', () => {
    expect(cagr(199.45, 345.75, 18)).toBeCloseTo(3.1, 1);
    expect(t).toMatch(/3,1 % par an/);
    expect(t).not.toMatch(/8-12 %|8 à 12 %/);
  });
  it('le régulateur s’appelle AMF-UMOA ; le CREPMF n’est cité que comme ancien nom', () => {
    expect(t).toMatch(/AMF-UMOA/);
    expect(t).not.toMatch(/crepmf\.org/i);
    for (const m of t.matchAll(/CREPMF/g)) {
      const autour = t.slice(Math.max(0, m.index! - 80), m.index! + 80);
      expect(autour).toMatch(/ancien|succédé|devenu|remplacé|s’appelle-t-il|se réclame/);
    }
  });
});

describe('simulateurs ajoutés', () => {
  it('budget : déficit et dépassements de repères signalés', () => {
    const r = calculerBudget({ revenu: 200_000, besoins: 150_000, envies: 70_000, remboursements: 0, deja_epargne: 0, mois_precaution: 3 });
    expect(r.epargneMensuelle).toBe(-20_000);
    expect(r.moisPourAtteindre).toBeNull();
    expect(r.alertes.join(' ')).toMatch(/dépassent le revenu/);
    expect(r.alertes.join(' ')).toMatch(/50 %/);
    expect(r.alertes.join(' ')).toMatch(/30 %/);
  });
  it('budget : réserve déjà constituée', () => {
    const r = calculerBudget({ revenu: 300_000, besoins: 100_000, envies: 50_000, remboursements: 0, deja_epargne: 1_000_000, mois_precaution: 6 });
    expect(r.moisPourAtteindre).toBe(0);
  });
  it('budget : saisies invalides refusées', () => {
    expect(() => calculerBudget({ revenu: 0, besoins: 0, envies: 0, remboursements: 0, deja_epargne: 0, mois_precaution: 6 })).toThrow(SaisieInvalide);
    expect(() => calculerBudget({ revenu: 100_000, besoins: 0, envies: 0, remboursements: 0, deja_epargne: 0, mois_precaution: 25 })).toThrow(SaisieInvalide);
  });
  it('coût du crédit : taux nul et alertes d’usure', () => {
    expect(calculerCoutCredit({ capital: 120_000, taux_annuel_pct: 0, duree_mois: 12, frais: 0 }).mensualite).toBe(10_000);
    expect(calculerCoutCredit({ capital: 100_000, taux_annuel_pct: 18, duree_mois: 12, frais: 0 }).alertes.join(' ')).toMatch(/usure des banques/);
    expect(calculerCoutCredit({ capital: 100_000, taux_annuel_pct: 30, duree_mois: 12, frais: 0 }).alertes.join(' ')).toMatch(/deux taux d’usure/);
    expect(calculerCoutCredit({ capital: 100_000, taux_annuel_pct: 10, duree_mois: 12, frais: 0 }).alertes).toEqual([]);
    expect(() => calculerCoutCredit({ capital: 100_000, taux_annuel_pct: 10, duree_mois: 0, frais: 0 })).toThrow(SaisieInvalide);
    expect(() => calculerCoutCredit({ capital: 100_000, taux_annuel_pct: 101, duree_mois: 12, frais: 0 })).toThrow(SaisieInvalide);
  });
  it('rendement promis : taux nul sans doublement, alerte au-delà de 20 %/an', () => {
    const nul = calculerRendementPromis({ montant: 100_000, taux_mensuel_pct: 0, mois: 12 });
    expect(nul.moisPourDoubler).toBeNull();
    expect(nul.alertes).toEqual([]);
    expect(calculerRendementPromis({ montant: 100_000, taux_mensuel_pct: 2, mois: 12 }).alertes.join(' ')).toMatch(/montages frauduleux/);
    expect(() => calculerRendementPromis({ montant: 100_000, taux_mensuel_pct: 5, mois: 121 })).toThrow(SaisieInvalide);
  });
});

describe('migration 0282 synchronisée avec les JSON', () => {
  it('contient chaque cours tel quel, avec son résumé et son nombre de leçons', () => {
    const blocs = [...sql.matchAll(/\$wb\$(\{"titre".*?\})\$wb\$/g)].map((m) => JSON.parse(m[1]!) as unknown);
    expect(blocs).toHaveLength(SLUGS.length);
    SLUGS.forEach((slug, i) => {
      expect(blocs[i]).toEqual(brut(slug));
      expect(sql).toContain(`$wb$${slug}$wb$`);
      expect(sql).toContain(colonnes[slug]!.resume);
      expect(sql).toContain(`jsonb_array_length(academy_courses.content->'lessons') = ${LECONS[slug]}`);
    });
  });
  it('ne touche jamais à la progression', () => {
    expect(sql).not.toMatch(/(update|from|into|truncate|delete)\s+(public\.)?academy_progress/i);
  });
});
