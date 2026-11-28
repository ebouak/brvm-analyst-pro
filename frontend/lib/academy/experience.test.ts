import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { lessonSchema } from './types';

const L01 = JSON.parse(readFileSync(join(__dirname, 'contenus/niveau2/l01-rapport-annuel.json'), 'utf8'));

describe('experience de leçon', () => {
  it('accepte rapport-annuel', () => {
    expect(lessonSchema.parse({ ...L01, experience: 'rapport-annuel' }).experience).toBe('rapport-annuel');
  });
  it('refuse une valeur inconnue', () => {
    expect(lessonSchema.safeParse({ ...L01, experience: 'inconnue' }).success).toBe(false);
  });
});
