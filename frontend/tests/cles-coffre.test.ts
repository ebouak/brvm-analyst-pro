import { describe, expect, it } from 'vitest';
// @ts-expect-error script .mjs sans types
import { chiffrer, dechiffrer, nouvellePaire } from '../scripts/cles-coffre.mjs';

describe('coffre du transfert des clés', () => {
  const a = nouvellePaire();
  const cles = { A: 'valeur-très-privée', B: 'x'.repeat(5000) };
  it('se rouvre avec la clé privée, et sans rien laisser en clair', () => {
    const c = chiffrer(a.publicKey, cles);
    expect(c).not.toContain('privée');
    expect(dechiffrer(a.privateKey, c)).toEqual(cles);
  });
  it('refuse une autre clé et un contenu modifié', () => {
    const c = chiffrer(a.publicKey, cles);
    expect(() => dechiffrer(nouvellePaire().privateKey, c)).toThrow();
    const m = JSON.parse(c);
    m.donnees = `AAAA${m.donnees.slice(4)}`;
    expect(() => dechiffrer(a.privateKey, JSON.stringify(m))).toThrow();
  });
});
