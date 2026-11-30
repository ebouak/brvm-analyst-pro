import { describe, expect, it } from 'vitest';
import { calculerBilan, ligneJson, texteBilan, type LigneAnomalie } from '../src/coherence/bilan.js';

const l = (code: string, detectee_le: string, resolue_le: string | null, regle = 'notation_perimee'): LigneAnomalie =>
  ({ code, regle, message: `m ${code} ${detectee_le}`, detectee_le, resolue_le });

describe('bilan quotidien du contrôle de cohérence', () => {
  const J = '2026-12-01';
  const lignes = [
    // TTLC : vue chaque semaine depuis le 2026-11-15, fermée puis réinscrite chaque jour
    l('TTLC', '2026-11-15', '2026-11-22'), l('TTLC', '2026-11-22', J), l('TTLC', J, null),
    // BOAC : nouvelle aujourd'hui
    l('BOAC', J, null),
    // SPHC : vue hier, plus aujourd'hui → résolue
    l('SPHC', '2026-11-30', J),
    // PALC : depuis 3 jours, pas urgente
    l('PALC', '2026-11-28', J), l('PALC', J, null),
  ];
  const b = calculerBilan(lignes, J);

  it('compte les ouvertes une fois par (valeur, règle), quel que soit le nombre de lignes', () => {
    expect(b.total).toBe(3);
  });
  it('nouvelles / persistantes / résolues', () => {
    expect(b.nouvelles.map((e) => e.code)).toEqual(['BOAC']);
    expect(b.persistantes.map((e) => e.code)).toEqual(['TTLC', 'PALC']);
    expect(b.resolues).toEqual([{ code: 'SPHC', regle: 'notation_perimee' }]);
  });
  it('URGENT au-delà de 7 jours, mesuré depuis la PREMIÈRE détection', () => {
    expect(b.urgentes.map((e) => [e.code, e.jours])).toEqual([['TTLC', 16]]);
  });
  it('texte Telegram et ligne JSON', () => {
    expect(texteBilan(b)).toContain('URGENT');
    expect(JSON.parse(ligneJson(b))).toEqual({ total: 3, nouvelles: 1, resolues: 1, urgentes: 1 });
  });
  it('rien d’ouvert : total 0, rien d’urgent', () => {
    expect(calculerBilan([l('X', '2026-11-30', J)], J)).toMatchObject({ total: 0, urgentes: [] });
  });
});
