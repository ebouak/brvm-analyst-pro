import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ANCRES, ancreDe, ancresManquantes } from '@/components/academy/lecon/rapport-annuel/ancres';

const L01 = JSON.parse(
  readFileSync(join(__dirname, '../../lib/academy/contenus/niveau2/l01-rapport-annuel.json'), 'utf8'),
);

describe('ancres de la Leçon 1', () => {
  it('chaque ancre trouve sa section dans la source', () => {
    for (const a of ANCRES) expect(ancreDe(L01.sections, a.index)?.id).toBe(a.id);
    expect(ancresManquantes(L01.sections)).toEqual([]);
  });
  it('un titre retouché détache l’ancre au lieu de la deviner', () => {
    const sections = L01.sections.map((s: { titre: string }, i: number) =>
      i === 3 ? { ...s, titre: 'Autre chose' } : s,
    );
    expect(ancreDe(sections, 3)).toBeNull();
    expect(ancresManquantes(sections)).toEqual(['resultat']);
  });
  it('index hors ancres : null', () => {
    expect(ancreDe(L01.sections, 42)).toBeNull();
  });
});
