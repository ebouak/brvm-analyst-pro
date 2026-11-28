import { describe, expect, it } from 'vitest';
import { reperesLecon } from './reperes';

const base = {
  duree_min: 22,
  module: 'Module 1 — Lire et analyser une entreprise',
  sections: [{ reel: true }],
  quiz: [{}, {}],
};

describe('repères du bandeau', () => {
  it('ne dérive que ce qui existe', () => {
    expect(reperesLecon(base, { cas: 'Sonatel, exercice 2025', extraitAuthentique: true })).toEqual([
      'Module 1 — Lire et analyser une entreprise',
      '22 min de lecture',
      'Cas réel : Sonatel, exercice 2025',
      'Extrait authentique du document officiel',
      'Quiz de 2 questions',
    ]);
  });
  it('omet un repère sans donnée', () => {
    expect(reperesLecon({ sections: [] }, {})).toEqual([]);
  });
  it('accorde une question unique', () => {
    expect(reperesLecon({ sections: [], quiz: [{}] }, {})).toEqual(['Quiz d’une question']);
  });
});
