import { describe, expect, it } from 'vitest';
import * as E from '@/components/academy/lecon/rapport-annuel/editorial';

function textes(v: unknown): string[] {
  if (typeof v === 'string') return [v];
  if (Array.isArray(v)) return v.flatMap(textes);
  if (v && typeof v === 'object') return Object.values(v).flatMap(textes);
  return [];
}

describe('éditorial de la Leçon 1', () => {
  it('aucun chiffre écrit à la main, hors années', () => {
    for (const t of textes(E)) {
      expect(t.replace(/\b(19|20)\d{2}\b/g, ''), t).not.toMatch(/\d/);
    }
  });
  it('les liens restent sur le site', () => {
    for (const l of E.LIENS_CAS) expect(l.href.startsWith('/')).toBe(true);
  });
});
