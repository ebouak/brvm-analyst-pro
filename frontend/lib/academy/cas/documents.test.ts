import { describe, expect, it } from 'vitest';
import { statSync } from 'node:fs';
import { join } from 'node:path';
import { EXTRAITS, SOURCE_SONATEL_2025 } from './documents';

const PUBLIC = join(__dirname, '../../../public');

describe('manifeste des extraits Sonatel 2025', () => {
  it.each(Object.values(EXTRAITS))('$id : fichier présent, léger, zones valides', (e) => {
    const taille = statSync(join(PUBLIC, e.fichier)).size;
    expect(taille).toBeGreaterThan(10_000);
    expect(taille).toBeLessThan(300_000);
    for (const a of e.annotations) {
      for (const v of [a.x, a.y, a.x + a.largeur, a.y + a.hauteur]) {
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(100);
      }
    }
  });
  it('la source pointe vers le document officiel', () => {
    expect(SOURCE_SONATEL_2025.url).toMatch(/^https:\/\/sonatel\.sn\/.+\.pdf$/);
    expect(SOURCE_SONATEL_2025.sha256).toMatch(/^[0-9a-f]{64}$/);
  });
});
