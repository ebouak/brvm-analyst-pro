import { describe, expect, it } from 'vitest';
import { AFRIQUE_FOND, PAYS_UEMOA, UEMOA_VIEWBOX, normaliserPaysUemoa, type CodePaysUemoa } from './uemoa';

describe('uemoa — carte géographique & normalisation', () => {
  it('contient exactement les 8 pays UEMOA avec des tracés SVG détaillés', () => {
    expect(UEMOA_VIEWBOX).toBe('0 0 640 420');
    const codesAttendus: CodePaysUemoa[] = ['CI', 'SN', 'BF', 'BJ', 'TG', 'ML', 'NE', 'GW'];
    expect(PAYS_UEMOA).toHaveLength(8);
    expect(new Set(PAYS_UEMOA.map((p) => p.code))).toEqual(new Set(codesAttendus));

    for (const pays of PAYS_UEMOA) {
      expect(pays.path.startsWith('M')).toBe(true);
      expect(pays.path.endsWith('Z')).toBe(true);
      expect(pays.path.length).toBeGreaterThan(40);
      expect(pays.labelX).toBeGreaterThanOrEqual(40);
      expect(pays.labelX).toBeLessThanOrEqual(600);
      expect(pays.labelY).toBeGreaterThanOrEqual(40);
      expect(pays.labelY).toBeLessThanOrEqual(400);
    }
  });

  it('inclut le fond continental africain autour de la zone UEMOA', () => {
    expect(AFRIQUE_FOND.length).toBeGreaterThanOrEqual(12);
    for (const pays of AFRIQUE_FOND) {
      expect(pays.code.length).toBeGreaterThanOrEqual(2);
      expect(pays.path.startsWith('M')).toBe(true);
      expect(pays.path.endsWith('Z')).toBe(true);
    }
  });

  it('normalise ISO-2, ISO-3 et libellés français avec ou sans accents', () => {
    expect(normaliserPaysUemoa("Côte d'Ivoire")).toBe('CI');
    expect(normaliserPaysUemoa('Côte d’Ivoire')).toBe('CI');
    expect(normaliserPaysUemoa('CIV')).toBe('CI');
    expect(normaliserPaysUemoa('SENEGAL')).toBe('SN');
    expect(normaliserPaysUemoa('Sénégal')).toBe('SN');
    expect(normaliserPaysUemoa('BFA')).toBe('BF');
    expect(normaliserPaysUemoa('Guinée-Bissau')).toBe('GW');
    expect(normaliserPaysUemoa('GNB')).toBe('GW');
    expect(normaliserPaysUemoa('France')).toBeNull();
    expect(normaliserPaysUemoa('')).toBeNull();
    expect(normaliserPaysUemoa(null)).toBeNull();
  });
});
