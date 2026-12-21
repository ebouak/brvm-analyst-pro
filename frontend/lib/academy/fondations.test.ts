import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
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
 * Cours « Les fondations de l’investisseur » pour débutants : trois cours créés
 * le 2026-12-03 (migrations 0292, puis 0293 pour les cas documentés), réunis le
 * 2026-12-04 en UN cours à trois modules (migration 0294). Chaque chiffre écrit
 * dans un texte est recalculé ici : si une donnée change, le test échoue avant le
 * lecteur. Les contrôles restent faits module par module (ex-cours).
 */
const COURS = 'fondations-de-l-investisseur';
const MODULES = {
  'epargne-et-budget-les-fondations-avant-d-investir': { nom: 'Module 1 — Épargne et budget', lecons: 4 },
  'psychologie-de-l-investisseur': { nom: 'Module 2 — Psychologie de l’investisseur', lecons: 3 },
  'securite-financiere-et-arnaques': { nom: 'Module 3 — Sécurité financière et arnaques', lecons: 3 },
} as const;
type Slug = keyof typeof MODULES;
const SLUGS = Object.keys(MODULES) as Slug[];

const dossier = join(__dirname, 'contenus/autres');
const brut = (): unknown => JSON.parse(readFileSync(join(dossier, `${COURS}.json`), 'utf8'));
const cours = (): CourseContent => courseContentSchema.parse(brut());
/** Un module, vu comme l'ancien cours : mêmes champs, ses seules leçons. */
const lire = (slug: Slug): CourseContent => {
  const c = cours();
  return { ...c, lessons: c.lessons.filter((l) => l.module === MODULES[slug].nom) };
};
const texte = (slug: Slug) => JSON.stringify(lire(slug).lessons);
const colonnes = JSON.parse(readFileSync(join(dossier, 'colonnes.json'), 'utf8')) as Record<string, { resume: string }>;
const sql = readFileSync(join(__dirname, '../../../supabase/migrations/0294_academy_fondations_un_cours.sql'), 'utf8');
const cagr = (a: number, b: number, ans: number) => (Math.pow(b / a, 1 / ans) - 1) * 100;

describe('schéma et structure', () => {
  it('un seul cours, schéma servi en production', () => {
    const r = courseContentSchema.safeParse(brut());
    expect(r.success ? [] : r.error.issues.map((i) => `${i.path.join('.')} ${i.message}`)).toEqual([]);
    expect(cours().niveau).toBe('debutant');
    expect(cours().lessons).toHaveLength(10);
  });
  it('trois modules, dans l’ordre, chaque leçon rangée dans l’un d’eux', () => {
    const noms = cours().lessons.map((l) => l.module);
    expect([...new Set(noms)]).toEqual(SLUGS.map((s) => MODULES[s].nom));
    for (const slug of SLUGS) expect(lire(slug).lessons, slug).toHaveLength(MODULES[slug].lecons);
  });
  it('les anciens cours ont disparu, aucun lien n’y renvoie', () => {
    for (const slug of SLUGS) {
      expect(existsSync(join(dossier, `${slug}.json`)), slug).toBe(false);
      expect(colonnes[slug], slug).toBeUndefined();
    }
    expect(JSON.stringify(cours())).not.toMatch(/epargne-et-budget-les-fondations|psychologie-de-l-investisseur|securite-financiere-et-arnaques/);
    expect(JSON.stringify(cours())).not.toMatch(/ce cours|Le cours «/);
  });
  it('un résumé de colonne court', () => {
    expect(colonnes[COURS]!.resume.length).toBeGreaterThan(40);
    expect(colonnes[COURS]!.resume.length).toBeLessThanOrEqual(280);
  });
  it('un glossaire sans doublon', () => {
    const termes = cours().glossaire.map((g) => g.terme.toLowerCase());
    expect(new Set(termes).size).toBe(termes.length);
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

describe('migration 0294 (la plus récente) synchronisée avec le JSON', () => {
  it('contient le cours tel quel, avec son résumé et son nombre de leçons', () => {
    const blocs = [...sql.matchAll(/\$wb\$(\{"titre".*?\})\$wb\$/g)].map((m) => JSON.parse(m[1]!) as unknown);
    expect(blocs).toHaveLength(1);
    expect(blocs[0]).toEqual(brut());
    expect(sql).toContain(`$wb$${COURS}$wb$`);
    expect(sql).toContain(colonnes[COURS]!.resume);
    expect(sql).toContain(`jsonb_array_length(academy_courses.content->'lessons') = 10`);
  });
  it('dépublie les trois anciens cours sans les supprimer', () => {
    for (const slug of SLUGS) expect(sql).toContain(`$wb$${slug}$wb$`);
    expect(sql).toMatch(/set published = false/);
    expect(sql).not.toMatch(/delete\s+from/i);
  });
  it('ne touche jamais à la progression', () => {
    expect(sql).not.toMatch(/(update|from|into|truncate|delete)\s+(public\.)?academy_progress/i);
  });
});

/**
 * BRVM Composite à la première séance de chaque mois, d'avril 2016 à août 2025
 * (base WESTBOURSE, table stress_indices_history, code BRVMC), relevé le
 * 2026-12-03 : la source du cas « Investir chaque mois depuis le sommet de 2016 ».
 */
const BRVMC_MENSUEL = [
  315.03, 318.68, 307.74, 304.68, 290.11, 290.76, 280.95, 272.78, 277.4, 285.18, 277.21, 290.44,
  284.82, 274.01, 266.38, 255.78, 251.93, 239.98, 234.77, 231.04, 223.47, 238.19, 229.36, 233.84,
  242.54, 236.57, 217.72, 219.51, 212.03, 204.52, 193.01, 177.5, 165.04, 171.73, 165.42, 178.72,
  172.57, 176.85, 161.1, 157.98, 157.15, 150.52, 141.91, 141.87, 141.71, 159.24, 151.5, 148.61,
  134.27, 136.84, 135.03, 135.81, 126.9, 130.05, 125.24, 129.82, 131.63, 141.57, 134.94, 140.42,
  141.24, 150.78, 155.87, 159.28, 168.1, 176.12, 184.88, 194.93, 197.27, 202.08, 204.51, 218.79,
  218.81, 220.25, 209.45, 206.09, 209.3, 204.76, 203.11, 201.89, 192.41, 206.34, 200.75, 206.09,
  200.04, 198.02, 195.04, 199.99, 207.91, 210.89, 209.92, 208.02, 209.92, 214.15, 207.4, 212.54,
  215.6, 220.67, 225.2, 229.08, 238, 255.79, 263.73, 271.09, 273.36, 276.02, 277.24, 292.75,
  288.02, 287.07, 302.8, 308.45, 313.1,
];
const fr = (n: number, d = 0) =>
  n.toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d }).replace(/\u202f|\u00a0/g, ' ');
const section = (slug: Slug, titre: RegExp) => {
  for (const l of lire(slug).lessons) for (const s of l.sections) if (titre.test(s.titre)) return s;
  throw new Error(`section introuvable : ${titre}`);
};

describe('cas documentés', () => {
  it('chaque leçon porte un cas sourcé', () => {
    for (const slug of SLUGS) {
      for (const l of lire(slug).lessons) {
        const cas = l.sections.filter(
          (s) =>
            s.type === 'cas' &&
            (s.encadres.some((e) => e.titre === 'Sources') ||
              (s.reel && [s.tableau?.note ?? '', ...s.graphiques.map((g) => g.note)].some((n) => /base WESTBOURSE/.test(n)))),
        );
        expect(cas.length, `${slug} · ${l.titre}`).toBeGreaterThan(0);
      }
    }
  });

  it('MMM : 30 % par mois font 2 229,8 % par an', () => {
    const s = section('securite-financiere-et-arnaques', /ICC Services au Bénin/);
    const an = (Math.pow(1.3, 12) - 1) * 100;
    expect(fr(an, 1)).toBe('2 229,8');
    expect(JSON.stringify(s)).toContain('2 229,8 % par an');
  });

  it('ICC Services : 8,3 Md rendus, « à peine plus d’un vingtième » des 155,6 à 161 Md collectés', () => {
    for (const collecte of [155.6, 161]) {
      expect(8.3 / collecte).toBeGreaterThan(1 / 20);
      expect(8.3 / collecte).toBeLessThan(0.06);
    }
  });

  it('Nasdaq : de 5 048,62 à 1 114,11, soit −77,9 %', () => {
    expect(fr((1114.11 / 5048.62 - 1) * 100, 1)).toBe('-77,9');
    expect(JSON.stringify(section('psychologie-de-l-investisseur', /Newton en 1720/))).toContain('−77,9 %');
  });

  it('horizons : le tableau se recalcule depuis les clôtures de fin d’année publiées', () => {
    const graphe = lire('psychologie-de-l-investisseur')
      .lessons.flatMap((l) => l.sections)
      .flatMap((s) => s.graphiques)
      .find((g) => /clôture de fin d’année \(2007-2025\)/.test(g.titre))!;
    const fa = graphe.valeurs as number[];
    expect(fa).toHaveLength(19);
    const pct = (x: number) => `${x > 0 ? '+' : '−'}${fr(Math.abs(x), 1)} %`;
    const lignes = [1, 3, 5, 10].map((h) => {
      const fen = fa.slice(0, fa.length - h).map((v, i) => ({ debut: 2007 + i, fin: 2007 + i + h, p: (fa[i + h]! / v - 1) * 100 }));
      const min = fen.reduce((a, b) => (b.p < a.p ? b : a));
      const max = fen.reduce((a, b) => (b.p > a.p ? b : a));
      return [
        h === 1 ? '1 an' : `${h} ans`,
        String(fen.length),
        String(fen.filter((f) => f.p > 0).length),
        `${pct(min.p)} (${min.debut}-${min.fin})`,
        `${pct(max.p)} (${max.debut}-${max.fin})`,
      ];
    });
    const s = section('epargne-et-budget-les-fondations-avant-d-investir', /L’horizon change la donne/);
    expect(s.tableau!.lignes).toEqual(lignes);
  });

  it('investissement régulier depuis avril 2016 : chaque chiffre se recalcule', () => {
    expect(BRVMC_MENSUEL).toHaveLength(113);
    const fin = 320.91; // clôture du 26/08/2025
    let parts = 0;
    let pire = { ratio: Infinity, verse: 0, valeur: 0 };
    const points: { verse: number; valeur: number }[] = [];
    BRVMC_MENSUEL.forEach((v, i) => {
      parts += 10_000 / v;
      const verse = 10_000 * (i + 1);
      const valeur = parts * v;
      if (valeur / verse < pire.ratio) pire = { ratio: valeur / verse, verse, valeur: Math.round(valeur) };
      // Première séance de décembre (indices 8, 20, …) puis août 2025.
      if ((i - 8) % 12 === 0 || i === 112) points.push({ verse, valeur: Math.round(valeur) });
    });
    const verse = 1_130_000;
    const dca = Math.round(parts * fin);
    const unique = Math.round((verse / BRVMC_MENSUEL[0]!) * fin);
    const s = section('psychologie-de-l-investisseur', /depuis le sommet de 2016/);
    const t = JSON.stringify(s);
    expect(t).toContain(`${fr(dca)} FCFA`);
    expect(t).toContain(`+${fr((dca / verse - 1) * 100, 1)} %`);
    expect(t).toContain(`${fr(unique)} FCFA`);
    expect(t).toContain(`+${fr((unique / verse - 1) * 100, 1)} %`);
    expect(t).toContain(`${fr(verse / parts, 2)} points`);
    expect(dca).toBe(1_823_326);
    expect(unique).toBe(1_151_091);
    expect(pire).toMatchObject({ verse: 530_000, valeur: 338_286 });
    expect(fr((pire.ratio - 1) * 100, 1)).toBe('-36,2');
    const g = s.graphiques[0]!;
    expect(g.series[0]!.valeurs).toEqual(points.map((p) => p.verse));
    expect(g.series[1]!.valeurs).toEqual(points.map((p) => p.valeur));
  });
});
