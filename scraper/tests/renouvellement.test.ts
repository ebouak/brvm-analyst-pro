import { describe, expect, it } from 'vitest';
import { aReprendre, composerRappelAssiste, composerReprise, rappelSuspendu, type LigneRenouvellement } from '../src/pass/renouvellement.js';

const l = (o: Partial<LigneRenouvellement> = {}): LigneRenouvellement => ({
  user_id: 'u1',
  actif: true,
  pause_jusqu_au: null,
  reprise_envoyee_le: null,
  ...o,
});

describe('rappelSuspendu', () => {
  it('suspendu seulement si une pause active couvre l’échéance', () => {
    expect(rappelSuspendu(undefined, '2026-12-02T10:00:00Z')).toBe(false);
    expect(rappelSuspendu(l(), '2026-12-02T10:00:00Z')).toBe(false);
    expect(rappelSuspendu(l({ pause_jusqu_au: '2026-12-28' }), '2026-12-02T10:00:00Z')).toBe(true);
    expect(rappelSuspendu(l({ pause_jusqu_au: '2026-11-30' }), '2026-12-02T10:00:00Z')).toBe(false);
    expect(rappelSuspendu(l({ actif: false, pause_jusqu_au: '2026-12-28' }), '2026-12-02')).toBe(false);
  });
});

describe('aReprendre', () => {
  it('pauses terminées, une seule reprise', () => {
    const lignes = [
      l({ user_id: 'a', pause_jusqu_au: '2026-11-28' }),
      l({ user_id: 'b', pause_jusqu_au: '2026-12-28' }),
      l({ user_id: 'c', pause_jusqu_au: '2026-11-01', reprise_envoyee_le: '2026-11-01T08:00:00Z' }),
      l({ user_id: 'd', actif: false, pause_jusqu_au: '2026-11-01' }),
      l({ user_id: 'e' }),
    ];
    expect(aReprendre(lignes, '2026-11-28').map((x) => x.user_id)).toEqual(['a']);
  });
});

describe('messages', () => {
  it('rappel assisté : date en toutes lettres, rien de prélevé, nom échappé dans le HTML', () => {
    const m = composerRappelAssiste({ plan: 'Premium <b>', echeance: '2026-12-02T10:00:00Z', lien: 'https://x/account/plan' });
    expect(m.sujet).toBe('Votre renouvellement Premium <b> WestBourse est prêt');
    expect(m.texte).toContain('le 2 décembre 2026');
    expect(m.texte).toContain('Rien n’est prélevé sans votre validation');
    expect(m.html).toContain('Premium &lt;b&gt;');
  });
  it('reprise : lien et moyen d’arrêter', () => {
    const m = composerReprise({ lien: 'https://x/account/plan' });
    expect(m.texte).toContain('https://x/account/plan');
    expect(m.texte).toContain('arrêtez le renouvellement');
  });
});
