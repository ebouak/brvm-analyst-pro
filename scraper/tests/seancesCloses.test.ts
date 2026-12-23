import { describe, it, expect } from 'vitest';
import { seancesCloses, seancesARecalculer, type SeanceClose } from '../src/cloture/seancesCloses.js';
import type { RunDaily } from '../src/cloture/confirmation.js';

const run = (date_marche: string, finished_at: string, nb = 46, status = 'success'): RunDaily => ({
  status,
  finished_at,
  metadata: { date_marche, nb_actions: nb },
});

describe('seancesCloses', () => {
  it('ne déclare jamais close la séance en cours (dernière date, non confirmée)', () => {
    const c = seancesCloses(['2026-12-22', '2026-12-23'], [run('2026-12-22', '2026-12-22T15:30:00Z')]);
    expect(c.map((x) => x.seance)).toEqual(['2026-12-22']);
  });

  it('cas du 02/12 : cron tombé le lendemain en séance → la veille est la cible, pas le jour', () => {
    const c = seancesCloses(['2026-12-01', '2026-12-02'], [run('2026-12-01', '2026-12-01T15:25:00Z')]);
    expect(c.at(-1)).toEqual({ seance: '2026-12-01', mode: 'confirmee', fermeLe: '2026-12-01T15:25:00.000Z' });
  });

  it('cas du 14/12 : BDFIN bloqué sur une séance ancienne → close par succession', () => {
    const runs = [run('2026-12-11', '2026-12-14T15:21:00Z'), run('2026-12-15', '2026-12-15T20:30:00Z')];
    const c = seancesCloses(['2026-12-11', '2026-12-14', '2026-12-15'], runs);
    expect(c).toEqual([
      { seance: '2026-12-11', mode: 'confirmee', fermeLe: '2026-12-14T15:21:00.000Z' },
      { seance: '2026-12-14', mode: 'succession', fermeLe: '2026-12-15T00:00:00.000Z' },
      { seance: '2026-12-15', mode: 'confirmee', fermeLe: '2026-12-15T20:30:00.000Z' },
    ]);
  });

  it('heure de clôture = PREMIER run qui confirme, stable quand d’autres suivent', () => {
    const runs = [
      run('2026-12-22', '2026-12-22T17:31:00Z'),
      run('2026-12-22', '2026-12-22T15:21:00Z'),
      run('2026-12-22', '2026-12-22T16:31:00Z'),
    ];
    expect(seancesCloses(['2026-12-22'], runs)[0]?.fermeLe).toBe('2026-12-22T15:21:00.000Z');
  });

  it('applique la règle de confirmation : ni run avant 15:00, ni run incomplet, ni échec ne confirment', () => {
    const runs = [
      run('2026-12-22', '2026-12-22T14:50:00Z'),
      run('2026-12-22', '2026-12-22T15:40:00Z', 12),
      run('2026-12-22', '2026-12-22T16:00:00Z', 46, 'failed'),
    ];
    expect(seancesCloses(['2026-12-22'], runs)).toEqual([]);
  });

  it('ignore les dates mal formées et les runs vides', () => {
    expect(seancesCloses(['', 'x', '2026-12-21', '2026-12-22'], null)).toEqual([
      { seance: '2026-12-21', mode: 'succession', fermeLe: '2026-12-22T00:00:00.000Z' },
    ]);
  });
});

describe('seancesARecalculer', () => {
  const closes: SeanceClose[] = [
    { seance: '2026-12-01', mode: 'confirmee', fermeLe: '2026-12-01T15:25:00.000Z' },
    { seance: '2026-12-02', mode: 'confirmee', fermeLe: '2026-12-02T15:30:00.000Z' },
    { seance: '2026-12-03', mode: 'confirmee', fermeLe: '2026-12-03T15:30:00.000Z' },
  ];

  it('reprend les séances absentes et celles calculées avant leur clôture, pas les autres', () => {
    const calcule = new Map([
      ['2026-12-02', '2026-12-02T13:38:00Z'], // calcul en séance (cas réel)
      ['2026-12-03', '2026-12-03T18:00:00Z'], // à jour
    ]);
    expect(seancesARecalculer(closes, calcule).map((c) => c.seance)).toEqual(['2026-12-01', '2026-12-02']);
  });

  it('rien à faire quand tout est à jour', () => {
    const calcule = new Map(closes.map((c) => [c.seance, '2026-12-04T00:00:00Z']));
    expect(seancesARecalculer(closes, calcule)).toEqual([]);
  });
});
