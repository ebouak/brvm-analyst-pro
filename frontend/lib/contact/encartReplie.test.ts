import { describe, expect, it } from 'vitest';
import { encartReplieSurMobile } from './encartReplie';

describe('encartReplieSurMobile', () => {
  it('replie l’encart sur /formations, avec ou sans barre finale', () => {
    expect(encartReplieSurMobile('/formations')).toBe(true);
    expect(encartReplieSurMobile('/formations/')).toBe(true);
  });

  it('ne change rien ailleurs', () => {
    for (const p of ['/', '/actions', '/formations-bourse', '/formations/simulateur', null]) {
      expect(encartReplieSurMobile(p)).toBe(false);
    }
  });
});
