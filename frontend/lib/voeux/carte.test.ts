import { describe, it, expect } from 'vitest';
import { CAMPAGNES, composerCarte, dansFenetre, estCampagne, selectionnerDestinataires, type SourcesDestinataires } from './carte';

const JETON = 'a'.repeat(48);
const SITE = 'https://www.westbourse.com';

function sources(p: Partial<SourcesDestinataires> = {}): SourcesDestinataires {
  return { comptes: [], abonnes: [], oppositions: new Set(), spams: new Set(), ...p };
}
const compte = (email: string, o: Partial<{ confirme: boolean; test: boolean; admin: boolean }> = {}) =>
  ({ email, confirme: true, test: false, admin: false, ...o });

describe('dansFenetre', () => {
  it('Noël part le 24 décembre UTC, pas la veille ni le lendemain', () => {
    const c = CAMPAGNES['noel-2026'];
    expect(dansFenetre(c, new Date('2026-12-24T00:00:00Z'))).toBe(true);
    expect(dansFenetre(c, new Date('2026-12-24T23:59:59Z'))).toBe(true);
    expect(dansFenetre(c, new Date('2026-12-23T23:59:59Z'))).toBe(false);
    expect(dansFenetre(c, new Date('2026-12-25T00:00:00Z'))).toBe(false);
  });
  it('Nouvel An part le 1er janvier 2027', () => {
    expect(dansFenetre(CAMPAGNES['nouvel-an-2027'], new Date('2027-01-01T08:00:00Z'))).toBe(true);
    expect(dansFenetre(CAMPAGNES['nouvel-an-2027'], new Date('2026-01-01T08:00:00Z'))).toBe(false);
  });
});

describe('estCampagne', () => {
  it('refuse une campagne inconnue ou un nom de propriété', () => {
    expect(estCampagne('noel-2026')).toBe(true);
    expect(estCampagne('noel-2027')).toBe(false);
    expect(estCampagne('toString')).toBe(false);
    expect(estCampagne(undefined)).toBe(false);
  });
});

describe('selectionnerDestinataires', () => {
  it('réunit comptes et abonnés confirmés, sans doublon ni casse', () => {
    const s = selectionnerDestinataires(sources({
      comptes: [compte('Awa@Exemple.com'), compte('kofi@exemple.com')],
      abonnes: [{ email: 'awa@exemple.com ', confirmed: true }, { email: 'ines@exemple.com', confirmed: true }],
    }));
    expect(s.retenus).toEqual(['awa@exemple.com', 'ines@exemple.com', 'kofi@exemple.com']);
  });

  it('exclut opposition, refus de newsletter, spam, test, admin, adresse non confirmée', () => {
    const s = selectionnerDestinataires(sources({
      comptes: [
        compte('oppose@x.com'), compte('refus@x.com'), compte('spam@x.com'),
        compte('qa@x.com', { test: true }), compte('admin@x.com', { admin: true }),
        compte('neuf@x.com', { confirme: false }), compte('ok@x.com'),
      ],
      abonnes: [{ email: 'refus@x.com', confirmed: false }, { email: 'admin@x.com', confirmed: true }, { email: 'qa@x.com', confirmed: true }],
      oppositions: new Set(['oppose@x.com']),
      spams: new Set(['spam@x.com']),
    }));
    expect(s.retenus).toEqual(['ok@x.com']);
    expect(s.exclus).toMatchObject({ opposition: 1, newsletter_refusee: 1, spam: 1, test: 1, admin: 1, non_confirme: 1 });
  });

  it('écarte une adresse mal formée', () => {
    const s = selectionnerDestinataires(sources({ abonnes: [{ email: 'pas-une-adresse', confirmed: true }] }));
    expect(s.retenus).toEqual([]);
    expect(s.exclus.invalide).toBe(1);
  });
});

describe('composerCarte', () => {
  it('porte le GIF hébergé, le lien d’arrêt et l’en-tête List-Unsubscribe', () => {
    const m = composerCarte(CAMPAGNES['noel-2026'], { jetonOpposition: JETON, siteUrl: SITE + '/' });
    expect(m.subject).toBe("Joyeux Noël de toute l'équipe WESTBOURSE");
    expect(m.html).toContain(`src="${SITE}/voeux/noel.gif"`);
    expect(m.html).toContain(`${SITE}/crm/opposition?t=${JETON}`);
    expect(m.text).toContain(`${SITE}/crm/opposition?t=${JETON}`);
    expect(m.headers['List-Unsubscribe']).toBe(`<${SITE}/crm/opposition?t=${JETON}>`);
  });

  it('le Nouvel An porte son titre', () => {
    const m = composerCarte(CAMPAGNES['nouvel-an-2027'], { jetonOpposition: JETON, siteUrl: SITE });
    expect(m.html).toContain('Bonne année 2027 !');
    expect(m.html).toContain('/voeux/nouvel-an.gif');
  });

  it('refuse de composer sans jeton valide ou sans https', () => {
    expect(() => composerCarte(CAMPAGNES['noel-2026'], { jetonOpposition: 'abc', siteUrl: SITE })).toThrow();
    expect(() => composerCarte(CAMPAGNES['noel-2026'], { jetonOpposition: JETON, siteUrl: 'http://x.com' })).toThrow();
  });

  it('aucun chiffre de marché ni prix dans le texte des cartes', () => {
    for (const c of Object.values(CAMPAGNES)) {
      const texte = [c.sujet, c.apercu, c.titre ?? '', ...c.paragraphes].join(' ').replace(/2026|2027/g, '');
      expect(texte).not.toMatch(/\d/);
    }
  });
});
