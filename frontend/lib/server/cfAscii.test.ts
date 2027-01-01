import { describe, expect, it } from 'vitest';
// @ts-expect-error script .mjs sans déclaration de types
import { enAscii } from '../../scripts/cf-ascii.mjs';

const evalue = (code: string) => new Function(`return (${code})`)();

describe('cf-ascii — même sens, sans caractère accentué', () => {
  it.each([
    ['chaîne', `"séance du 1ᵉʳ — 4 100 FCFA"`],
    ['emoji (deux unités)', `"📈 hausse"`],
    ['gabarit', '`résultat ${1 + 1} €`'],
    ['expression régulière', `"Été 2026".replace(/[éè]/g, "e")`],
    ['classe unicode avec emoji', `"a📈b".replace(/[📈]/u, "-")`],
  ])('%s', (_nom, code) => {
    const ascii = enAscii(code);
    expect(/^[\x00-\x7f]*$/.test(ascii)).toBe(true);
    expect(evalue(ascii)).toBe(evalue(code));
  });
});
