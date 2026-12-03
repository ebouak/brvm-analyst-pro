import { describe, expect, it } from 'vitest';
import { fmtPct, reponseRendement } from './reponse';
import type { YieldRow } from './dividendYield';

const ligne = (code: string, nom: string, rendementPct: number): YieldRow => ({
  code,
  nom,
  rendementPct,
  dividende: 100,
  exercice: 2025,
  cours: 1000,
});

const rows = [
  ligne('NEIC', "NEI-CEDA COTE D'IVOIRE", 8.26),
  ligne('STBC', "SITAB COTE D'IVOIRE", 8.13),
  ligne('ABJC', "SERVAIR ABIDJAN COTE D'IVOIRE", 7.8),
  ligne('SNTS', 'SONATEL', 4.42),
  ligne('ORAC', "ORANGE COTE D'IVOIRE", 1.05),
];

describe('fmtPct', () => {
  it('écrit les pourcentages à la française', () => {
    expect(fmtPct(8.26)).toBe('8,26 %');
    expect(fmtPct(7.8)).toBe('7,80 %');
  });
});

describe('reponseRendement', () => {
  const texte = reponseRendement({ rows, asOf: '2026-12-03', exerciceRef: 2025 })!;

  it('cite les trois premières valeurs dans l’ordre du tableau', () => {
    const a = texte.indexOf("NEI-CEDA COTE D'IVOIRE (NEIC), 8,26 %");
    const b = texte.indexOf("SITAB COTE D'IVOIRE (STBC), 8,13 %");
    const c = texte.indexOf("SERVAIR ABIDJAN COTE D'IVOIRE (ABJC), 7,80 %");
    expect(a).toBeGreaterThanOrEqual(0);
    expect(b).toBeGreaterThan(a);
    expect(c).toBeGreaterThan(b);
    expect(texte).not.toContain('SONATEL');
  });

  it('date la séance, l’exercice et donne l’étendue', () => {
    expect(texte).toContain('3 décembre 2026');
    expect(texte).toContain('exercice 2025');
    expect(texte).toContain('5 actions');
    expect(texte).toContain('de 1,05 % à 8,26 %');
  });

  it('ne contient aucun chiffre absent des données', () => {
    const permis = new Set(['3', '2026', '2025', '5', '8,26', '8,13', '7,80', '1,05']);
    const nombres = texte.match(/\d+(?:,\d+)?/g) ?? [];
    for (const n of nombres) expect(permis.has(n), n).toBe(true);
  });

  it('renonce sans données ou sans date', () => {
    expect(reponseRendement({ rows: [], asOf: '2026-12-03', exerciceRef: 2025 })).toBeNull();
    expect(reponseRendement({ rows, asOf: null, exerciceRef: 2025 })).toBeNull();
  });

  it('s’accorde au nombre de valeurs disponibles', () => {
    const deux = reponseRendement({ rows: rows.slice(0, 2), asOf: '2026-12-03', exerciceRef: 2025 })!;
    expect(deux).toContain('les deux actions');
    expect(deux).not.toContain('ABJC');
  });
});
