import { describe, expect, it } from 'vitest';
import { prochesDuPlusBas, publicationsUniques, type LigneCours } from './outilsCalcul';

/** `n` séances consécutives d'une valeur, la dernière au cours `dernier`. */
function serie(code: string, n: number, bas: number, haut: number, dernier: number): LigneCours[] {
  return Array.from({ length: n }, (_, i) => ({
    code,
    date_marche: new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10),
    cours_jour: i === 0 ? bas : i === 1 ? haut : i === n - 1 ? dernier : (bas + haut) / 2,
  }));
}

const noms = [{ code: 'AAAA', designation: 'Société A', secteur: 'Banques' }];

describe('prochesDuPlusBas', () => {
  it('classe de la plus proche à la plus éloignée de son plus bas', () => {
    const r = prochesDuPlusBas([...serie('BBBB', 30, 100, 300, 150), ...serie('AAAA', 30, 100, 200, 102)], noms, []);
    expect(r.map((x) => x.code)).toEqual(['AAAA', 'BBBB']);
    expect(r[0]).toMatchObject({ designation: 'Société A', cours_actuel: 102, cours_bas_52s: 100, cours_haut_52s: 200 });
    expect(r[0]!.distance_pct).toBeCloseTo(2);
  });

  it("prend le cours de la dernière séance, quel que soit l'ordre des lignes reçues", () => {
    const lignes = serie('AAAA', 30, 100, 200, 120);
    expect(prochesDuPlusBas([...lignes].reverse(), noms, [])[0]!.cours_actuel).toBe(120);
    expect(prochesDuPlusBas(lignes, noms, [])[0]!.cours_actuel).toBe(120);
  });

  it('écarte une valeur de moins de 20 séances, et les cours nuls ou absents', () => {
    expect(prochesDuPlusBas(serie('AAAA', 19, 100, 200, 110), noms, [])).toEqual([]);
    const trous: LigneCours[] = [
      { code: 'AAAA', date_marche: '2026-06-01', cours_jour: 0 },
      { code: 'AAAA', date_marche: '2026-06-02', cours_jour: null },
    ];
    const r = prochesDuPlusBas([...serie('AAAA', 30, 100, 200, 110), ...trous], noms, []);
    expect(r[0]).toMatchObject({ cours_bas_52s: 100, cours_actuel: 110 });
  });

  it('retient le signal le plus récent', () => {
    const r = prochesDuPlusBas(serie('AAAA', 30, 100, 200, 110), noms, [
      { code: 'AAAA', signal: 'BUY', date_marche: '2026-01-10' },
      { code: 'AAAA', signal: 'HOLD', date_marche: '2026-01-30' },
    ]);
    expect(r[0]!.signal).toBe('HOLD');
  });
});

describe('publicationsUniques', () => {
  it("ne garde qu'une ligne par société et par jour : trois documents le même jour = une réaction", () => {
    const r = publicationsUniques([
      { instrument_code: 'STBC', event_date: '2026-10-30' },
      { instrument_code: 'STBC', event_date: '2026-10-30' },
      { instrument_code: 'STBC', event_date: '2026-11-12' },
      { instrument_code: null, event_date: '2026-11-12' },
    ]);
    expect(r).toEqual([
      { code: 'STBC', date: '2026-10-30' },
      { code: 'STBC', date: '2026-11-12' },
    ]);
  });
});
