import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { lireNotice } from '../src/notations/notice.js';
import type { FragmentPdf } from '../src/carnet/parse.js';

/** Notices officielles RÉELLES (page 1, fragments pdfjs figés le 2026-11-30). */
const lire = (nom: string) => {
  const f = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/notations', `${nom}.json`), 'utf8')) as FragmentPdf[];
  const r = lireNotice(f);
  if (!r.ok) throw new Error(`${nom} : ${r.erreur}`);
  return r.notice;
};

describe('lireNotice — Bloomfield (période de validité)', () => {
  it.each([
    ['BOAC_2026-07-03', '2026-05-01', 'A+', 'A+', 'A1'],
    ['BOAN_2026-10-15', '2026-08-01', 'A-', 'A-', 'A2'],
    ['BOAS_2025-10-22', '2025-07-01', 'A', 'A', 'A1-'],
    ['CBIBF_2026-08-26', '2026-06-01', 'AA', 'AA', 'A1'],
    ['CIEC_2026-11-12', '2026-08-01', 'AA+', 'AA+', 'A1+'],
    ['NTLC_2026-06-05', '2025-11-01', 'A+', 'A+', 'A1'],
    ['ORGT_2026-05-04', '2025-08-01', 'A', 'A', 'A2'],
    ['SDSC_2026-06-23', '2025-12-01', 'A', 'A', 'A1-'],
    ['SIVC_2026-05-04', '2025-11-01', 'BBB', 'BBB', 'A3'],
    // « juillet » découpé en trois fragments PDF : « j » « ui » « llet ».
    ['PALC_2026-08-26', '2026-07-01', 'AA-', 'AA-', 'A1'],
  ])('%s → début %s, LT %s (préc. %s), CT %s', (nom, debut, lt, prec, ct) => {
    const n = lire(nom);
    expect(n).toMatchObject({ agence: 'Bloomfield', date_reference: debut, debut_validite: debut, note_lt: lt, note_lt_precedente: prec, note_ct: ct, perspective: 'Stable' });
  });

  it('LNBB 2026 : la note coupée « A » + « + » se lit A+, et la note précédente n’est pas collée derrière', () => {
    // Le texte brut donnait « A1- A+ » sur la ligne long terme.
    expect(lire('LNBB_2026-10-23')).toMatchObject({ note_lt: 'A+', note_lt_precedente: 'A+', note_ct: 'A1-', date_reference: '2026-08-01' });
  });

  it('première notation (note précédente « NA » ou « N/A ») : précédente nulle, jamais inventée', () => {
    expect(lire('LNBB_2025-08-28').note_lt_precedente).toBeNull();
    expect(lire('STBC_2026-05-04')).toMatchObject({ note_lt: 'AA+', note_lt_precedente: null, note_ct: 'A1+' });
  });

  it('colonnes « Note préc. » avant « Note actu » (BOAN, ORGT) : l’ordre est lu, pas supposé', () => {
    expect(lire('BOAN_2026-10-15').note_lt).toBe('A-');
    expect(lire('ORGT_2026-05-04').note_lt).toBe('A');
  });
});

describe('lireNotice — GCR (date de l’acte)', () => {
  it.each([
    ['TTLC_2026-10-01', '2026-09-30', 'A+', 'A1'],
    ['SNTS_2026-06-30', '2026-06-30', 'AAA', 'A1+'],
    ['SPHC_2025-10-16', '2025-10-16', 'BBB+', 'A2'],
  ])('%s → acte du %s, LT %s, CT %s', (nom, acte, lt, ct) => {
    expect(lire(nom)).toMatchObject({ agence: 'GCR', date_reference: acte, date_acte: acte, note_lt: lt, note_ct: ct, perspective: 'Stable' });
  });
});

describe('lireNotice — jamais deviner', () => {
  it('page vide → erreur nommée', () => {
    expect(lireNotice([])).toEqual({ ok: false, erreur: 'page vide (PDF scanné ou illisible)' });
  });
  it('agence inconnue → erreur nommée', () => {
    expect(lireNotice([{ x: 0, y: 0, texte: 'Communiqué quelconque' }]).ok).toBe(false);
  });
  it('Bloomfield sans période lisible → erreur, aucune date du jour', () => {
    const r = lireNotice([{ x: 0, y: 700, texte: 'Bloomfield Investment' }, { x: 0, y: 680, texte: 'Validité : bientôt' }]);
    expect(r).toEqual({ ok: false, erreur: 'bloomfield : période de validité illisible' });
  });
});
