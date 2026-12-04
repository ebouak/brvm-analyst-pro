import { describe, expect, it } from 'vitest';
import brvmSectors from '@/lib/brvmSectors.json';
import { PAGES_PAYS, pagePays, paysDuCode, societesParPays } from './paysBrvm';
import { FAQ_PILIER, GUIDES, PARCOURS, PILIER, cheminGuide, guide } from './guides';
import { fourchettesFrais, plusPetitsCours, sgiParPays } from './agregats';
import { cleTerme, construireLexique, lettre, SOURCES_LEXIQUE } from './lexique';

/**
 * Pays en base (brvm_instruments.pays, relevé le 2026-12-04), normalisés en code.
 * SVOC n'a pas de pays en base : il n'est pas dans cette liste.
 */
const PAYS_EN_BASE: Record<string, string> = {
  ABJC: 'CI', BBGC: 'CI', BICB: 'BJ', BICC: 'CI', BNBC: 'CI', BOAB: 'BJ', BOABF: 'BF', BOAC: 'CI', BOAM: 'ML',
  BOAN: 'NE', BOAS: 'SN', CABC: 'CI', CBIBF: 'BF', CFAC: 'CI', CIEC: 'CI', ECOC: 'CI', ETIT: 'TG', FTSC: 'CI',
  LNBB: 'BJ', NEIC: 'CI', NSBC: 'CI', NTLC: 'CI', ONTBF: 'BF', ORAC: 'CI', ORGT: 'TG', PALC: 'CI', PRSC: 'CI',
  SAFC: 'CI', SCRC: 'CI', SDCC: 'CI', SDSC: 'CI', SEMC: 'CI', SGBC: 'CI', SHEC: 'CI', SIBC: 'CI', SICC: 'CI',
  SIVC: 'CI', SLBC: 'CI', SMBC: 'CI', SNTS: 'SN', SOGC: 'CI', SPHC: 'CI', STAC: 'CI', STBC: 'CI', TTLC: 'CI',
  TTLS: 'SN', UNLC: 'CI', UNXC: 'CI',
};

describe('paysDuCode', () => {
  it('concorde avec le pays connu en base pour chaque société', () => {
    for (const [code, pays] of Object.entries(PAYS_EN_BASE)) expect(paysDuCode(code), code).toBe(pays);
  });

  it('rattache chaque code du référentiel à un pays', () => {
    for (const code of Object.keys(brvmSectors)) expect(paysDuCode(code), code).not.toBeNull();
  });

  it('refuse un code hors convention', () => {
    expect(paysDuCode('')).toBeNull();
    expect(paysDuCode('SN1')).toBeNull();
    expect(paysDuCode('ABCX')).toBeNull();
  });

  it('range chaque société dans un seul pays', () => {
    const g = societesParPays();
    const total = Object.values(g).reduce((s, l) => s + l.length, 0);
    expect(total).toBe(Object.keys(brvmSectors).length);
    expect(g.SN).toEqual(['BOAS', 'SNTS', 'TTLS']);
  });
});

describe('pages pays', () => {
  it('slugs uniques, titres et descriptions dans les limites des moteurs', () => {
    const slugs = PAGES_PAYS.map((p) => p.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const p of PAGES_PAYS) {
      expect(p.title.length, p.slug).toBeLessThanOrEqual(60);
      expect(p.description.length, p.slug).toBeLessThanOrEqual(160);
    }
  });

  it('couvre les huit pays de l’UEMOA et la diaspora', () => {
    expect(PAGES_PAYS.map((p) => p.pays).filter(Boolean).sort()).toEqual(['BF', 'BJ', 'CI', 'GW', 'ML', 'NE', 'SN', 'TG']);
    expect(pagePays('depuis-l-etranger')?.pays).toBeNull();
    expect(pagePays('guine-bissau')?.langue).toBe('pt');
    expect(pagePays('inconnu')).toBeUndefined();
  });
});

const INTERDITS = /\b(achetez|vendez|recommand|conviction|garanti)/i;
const CHIFFRE = /\d/;

describe('guides', () => {
  it('slugs uniques, titres ≤ 60 et descriptions ≤ 160 caractères', () => {
    const slugs = GUIDES.map((g) => g.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const t of [PILIER, ...GUIDES]) {
      expect(t.title.length, t.title).toBeLessThanOrEqual(60);
      expect(t.description.length, t.title).toBeLessThanOrEqual(160);
    }
  });

  it('aucun conseil ni chiffre écrit à la main dans les textes', () => {
    const textes = [
      ...GUIDES.flatMap((g) => [g.h1, g.chapo, ...g.sections.flatMap((s) => [s.titre, ...s.paragraphes, ...(s.points ?? [])]), ...g.faq.flatMap((f) => [f.q, f.a])]),
      ...FAQ_PILIER.flatMap((f) => [f.q, f.a]),
      ...PARCOURS.map((p) => p.resume),
    ];
    for (const t of textes) {
      expect(t, t).not.toMatch(INTERDITS);
      // « Leçon 0 » est un nom de leçon, pas un chiffre.
      expect(t.replace('Leçon 0', ''), t).not.toMatch(CHIFFRE);
    }
  });

  it('les liens internes vers les guides désignent des guides existants', () => {
    const liens = [...PARCOURS.map((p) => p.href), ...GUIDES.flatMap((g) => g.sections.flatMap((s) => (s.liens ?? []).map((l) => l.href)))];
    for (const href of liens) {
      expect(href.startsWith('/'), href).toBe(true);
      if (href.startsWith(`${PILIER.chemin}/`)) expect(guide(href.slice(PILIER.chemin.length + 1)), href).toBeDefined();
    }
    expect(cheminGuide('sgi-brvm')).toBe('/formation-bourse-brvm/sgi-brvm');
  });
});

describe('agrégats', () => {
  const l = (o: Partial<Parameters<typeof fourchettesFrais>[0][number]>) => ({
    courtagePctMin: null, courtagePctMax: null, droitsGardePctMin: null, droitsGardePctMax: null, depotMinimum: null, verifieLe: null, ...o,
  });

  it('fourchettes sur les seules valeurs connues', () => {
    const f = fourchettesFrais([
      l({ courtagePctMin: 0.5, courtagePctMax: 1.2, depotMinimum: 50000, verifieLe: '2026-10-01' }),
      l({ courtagePctMax: 0.9, droitsGardePctMin: 0.1, verifieLe: '2026-11-15' }),
      l({}),
    ]);
    expect(f?.courtagePct).toEqual({ min: 0.5, max: 1.2, n: 2 });
    expect(f?.gardePct).toEqual({ min: 0.1, max: 0.1, n: 1 });
    expect(f?.depotMinimum).toEqual({ min: 50000, max: 50000, n: 1 });
    expect(f?.verifieLe).toBe('2026-11-15');
  });

  it('aucun barème exploitable → null', () => {
    expect(fourchettesFrais([])).toBeNull();
    expect(fourchettesFrais([l({ verifieLe: '2026-01-01' })])).toBeNull();
  });

  it('SGI par pays, décroissant, sans pays inconnu', () => {
    expect(sgiParPays([{ pays: 'CI' }, { pays: 'SN' }, { pays: 'CI' }, { pays: null }])).toEqual([
      { pays: 'CI', n: 2 },
      { pays: 'SN', n: 1 },
    ]);
  });

  it('plus petits cours : zéros et nuls écartés', () => {
    const r = plusPetitsCours([
      { code: 'A', cours_jour: 0 },
      { code: 'B', cours_jour: '450' },
      { code: 'C', cours_jour: null },
      { code: 'D', cours_jour: 120 },
    ], 2);
    expect(r).toEqual([{ code: 'D', cours: 120 }, { code: 'B', cours: 450 }]);
  });
});

describe('lexique', () => {
  it('dédoublonne sans tenir compte des accents et garde le premier cours', () => {
    const lx = construireLexique([
      { slug: 'a', titre: 'A', glossaire: [{ terme: 'Côte', definition: 'un' }] },
      { slug: 'b', titre: 'B', glossaire: [{ terme: 'cote', definition: 'deux' }, { terme: 'Action', definition: 'trois' }] },
    ]);
    expect(lx.map((e) => e.terme)).toEqual(['Action', 'Côte']);
    expect(lx[1]!.cours.slug).toBe('a');
  });

  it('lexique réel : ancres uniques, définitions non vides', () => {
    const lx = construireLexique();
    expect(lx.length).toBeGreaterThan(150);
    expect(new Set(lx.map((e) => e.ancre)).size).toBe(lx.length);
    for (const e of lx) expect(e.definition.length).toBeGreaterThan(0);
  });

  it('cours ouverts d’abord, puis les quatre niveaux dans l’ordre', () => {
    const slugs = SOURCES_LEXIQUE.map((s) => s.slug);
    expect(slugs[0]).toBe('fondations-de-l-investisseur');
    expect(slugs.filter((s) => s.startsWith('academy-niveau-'))).toEqual([
      'academy-niveau-1-initiation',
      'academy-niveau-2-fondamental',
      'academy-niveau-3-technique',
      'academy-niveau-4-expert',
    ]);
    for (const s of SOURCES_LEXIQUE) expect(s.glossaire.length, s.slug).toBeGreaterThan(0);
  });

  it('lettres et clés', () => {
    expect(lettre('Épargne')).toBe('E');
    expect(lettre('50/30/20')).toBe('#');
    expect(cleTerme('  BPA (ou BNPA) ')).toBe('bpa ou bnpa');
  });
});
