/**
 * Correction du contrôle « notation périmée » (2026-11-30) — un groupe de
 * tests par catégorie du diagnostic :
 *  A. ingestion manquante   B. mauvais rattachement   C. mauvaise date
 *  D. affichage (forme lue par le site)   E. faux positif (doublon, notice non lue)
 */
import { describe, expect, it } from 'vitest';
import { collecterAnomalies, verifierNotation, type Publication } from '../src/coherence/pure/regles.js';
import { dateFiable, deciderNotation, noticeDeReference, type NoticeEnBase } from '../src/notations/appliquer.js';

const notice = (p: Partial<NoticeEnBase>): NoticeEnBase => ({
  source_url: 'https://bfin.brvm.org/x.pdf', date_publication: '2026-10-01', agence: 'Bloomfield',
  date_reference: '2026-09-01', note_lt: 'A+', note_ct: 'A1', perspective: 'Stable', ...p,
});
const affichee = (date_notation: string, source_url = 'https://www.richbourse.com/common/notation-financiere/index/TTLC') =>
  ({ agence: 'GCR Ratings', note: 'A+', perspective: 'Stable', date_notation, source_url, history: [{ date_notation, note: 'A+' }] });
const pub = (date_publication: string, libelle: string, date_reference?: string | null): Publication =>
  ({ date_publication, libelle, ...(date_reference !== undefined ? { date_reference } : {}) });

describe('A — ingestion manquante : une notice plus récente est lue et reprise', () => {
  it('TTLC : notice GCR de septembre 2026 contre une notation affichée de septembre 2025 → remplacée', () => {
    const d = deciderNotation(affichee('2025-09-01'), [notice({ agence: 'GCR', date_reference: '2026-09-30' })]);
    expect(d.action).toBe('remplacer');
    if (d.action !== 'remplacer') return;
    expect(d.apres).toMatchObject({ agence: 'GCR Ratings', note: 'A+', date_notation: '2026-09-30', source: 'notice-brvm' });
  });
  it('le contrôle l’accuse tant qu’elle n’est pas reprise, en citant la date que la notice porte', () => {
    const a = verifierNotation({ dateNotation: '2025-09-01', publications: [pub('2026-10-01', 'Notation financière - TTLC', '2026-09-30')] });
    expect(a?.regle).toBe('notation_perimee');
    expect(a?.preuve.date_reference).toBe('2026-09-30');
    expect(a?.message).toContain('porte une notation de septembre 2026');
  });
});

describe('B — mauvais rattachement : une notice d’une autre société cotée n’accuse pas', () => {
  it('notice « SAFCA CI » rangée sur PALC : attribution récusée, pas de notation périmée', () => {
    const anomalies = collecterAnomalies({
      code: 'PALC', designation: 'PALM CI', dateNotation: '2025-07-01',
      publications: [pub('2026-03-03', 'Notation Financière - SAFCA CI', '2026-09-01')],
      autresSocietes: [{ code: 'SAFC', designation: 'SAFCA CI' }],
      explication: null, sousScores: {}, dernierExercice: null,
    } as never);
    const regles = anomalies.map((x) => x.regle);
    expect(regles).toContain('publication_mal_attribuee');
    expect(regles).not.toContain('notation_perimee');
  });
});

describe('C — mauvaise date : la date de mise en ligne n’est plus comparée à un mois de notation', () => {
  it.each([
    ['SPHC', '2025-10-01', '2025-10-16', '2025-10-16'],
    ['NSBC', '2025-09-01', '2025-10-28', '2025-09-01'],
    ['BOAS', '2025-07-01', '2025-10-22', '2025-07-01'],
    ['SAFC', '2025-09-01', '2026-03-03', '2025-09-01'],
  ])('%s : notation de %s publiée le %s (même notation, référence %s) → aucune anomalie', (_c, dn, dp, ref) => {
    expect(verifierNotation({ dateNotation: dn, publications: [pub(dp, 'Notation Financière - X', ref)] })).toBeNull();
  });
  it('date de collecte (RichBourse un autre jour que le 1er) jugée non fiable, et corrigée par la notice', () => {
    expect(dateFiable(affichee('2026-06-07'))).toBe(false);
    expect(dateFiable(affichee('2025-07-01'))).toBe(true);
    // Date du jour FIGÉE : avec la date réelle, la notice de 2025-12 a dépassé
    // ses 12 mois de vigueur le 2026-12-02 et le cas est devenu « a_verifier »
    // (la CI est tombée sans qu'aucun code ne change).
    const d = deciderNotation(affichee('2026-06-07'), [notice({ date_reference: '2025-12-01', note_lt: 'A' })], '2026-06-15');
    expect(d.action).toBe('remplacer');
    if (d.action === 'remplacer') {
      expect(d.apres.date_notation).toBe('2025-12-01');
      // la date inventée ne survit pas dans l'historique
      expect((d.apres.history as { date_notation: string }[]).map((h) => h.date_notation)).not.toContain('2026-06-07');
    }
  });
});

describe('D — affichage : la notation écrite a la forme que le site lit, et garde l’ancienne', () => {
  it('champs lus par /actions/[code], /notations et le dossier ; ancienne valeur dans « precedente »', () => {
    const avant = affichee('2025-09-01');
    const d = deciderNotation(avant, [notice({ date_reference: '2026-09-01' })]);
    if (d.action !== 'remplacer') throw new Error('attendu : remplacer');
    for (const champ of ['agence', 'note', 'perspective', 'date_notation', 'long_terme', 'court_terme', 'history']) {
      expect(d.apres).toHaveProperty(champ);
    }
    expect(d.apres.precedente).toMatchObject({ note: 'A+', date_notation: '2025-09-01' });
    expect(d.apres.precedente).not.toHaveProperty('history');
  });
  it('notation déjà à jour → inchangée (idempotent : un second passage n’écrit rien)', () => {
    expect(deciderNotation({ ...affichee('2026-09-01'), source: 'notice-brvm' }, [notice({ date_reference: '2026-09-01' })]).action).toBe('inchange');
  });
});

describe('E — faux positifs : doublons et notices non lues', () => {
  it('même fichier relisté plus tard par BDFIN : la date de publication la plus ancienne fait foi', () => {
    const ref = noticeDeReference([
      notice({ source_url: 'a', date_publication: '2026-04-17', date_reference: '2025-09-01' }),
      notice({ source_url: 'b', date_publication: '2026-02-02', date_reference: '2025-09-01' }),
    ]);
    expect(ref?.date_publication).toBe('2026-02-02');
  });
  it('ORAC : deux publications de la même notation (sept. 2025) → aucune anomalie', () => {
    const pubs = [pub('2026-02-02', 'Notation Financière - ORANGE CI', '2025-09-01'), pub('2026-04-17', 'Notation Financière - ORANGE CI', '2025-09-01')];
    expect(verifierNotation({ dateNotation: '2025-09-01', publications: pubs })).toBeNull();
  });
  it('notice pas encore lue (date_reference absente) → n’accuse rien', () => {
    expect(verifierNotation({ dateNotation: '2025-01-01', publications: [pub('2026-11-01', 'Notation Financière - X')] })).toBeNull();
  });
  it('publication qui n’est pas une notation → ignorée', () => {
    expect(verifierNotation({ dateNotation: '2025-01-01', publications: [pub('2026-11-01', 'Rapport annuel 2025', '2026-11-01')] })).toBeNull();
  });
});

describe('Prudence : jamais une note périmée à la place d’une note possiblement plus récente', () => {
  const avant = { agence: 'GCR Ratings', note: 'AA+', date_notation: '2026-06-07', source_url: 'https://www.richbourse.com/x/ABJC' };
  it('ABJC : date affichée inventée + dernière notice expirée d’une AUTRE note → à vérifier, rien remplacé', () => {
    const d = deciderNotation(avant, [notice({ agence: 'GCR', date_reference: '2024-07-15', note_lt: 'A' })], '2026-11-30');
    expect(d.action).toBe('a_verifier');
  });
  it('même note, notice expirée → seule la date est corrigée (SGBC, SDCC)', () => {
    const d = deciderNotation({ ...avant, note: 'AAA' }, [notice({ date_reference: '2025-07-01', fin_validite: '2026-06-01', note_lt: 'AAA' })], '2026-11-30');
    expect(d.action).toBe('remplacer');
  });
  it('notice Bloomfield dont le mois de fin est le mois courant : encore en vigueur (SDSC, fin novembre 2026)', () => {
    const d = deciderNotation({ ...avant, note: 'A+' }, [notice({ date_reference: '2025-12-01', fin_validite: '2026-11-01', note_lt: 'A' })], '2026-11-30');
    expect(d.action).toBe('remplacer');
  });
});
