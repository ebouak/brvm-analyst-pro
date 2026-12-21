import { describe, expect, it } from 'vitest';
import {
  AVERTISSEMENT,
  DELAI_RAPPEL_J5_APRES_BILAN_JOURS,
  ENCOURAGEMENT,
  bornesDeSemaine,
  bornesSemainePrecedente,
  cleIdempotence,
  composerEmailBilan,
  dansFenetreEnvoi,
  estCleSemaine,
  isoSemaine,
  recentDe,
  selectionnerBilans,
  type BilanSelectionne,
  type CandidatBilan,
  type CoursPublie,
} from './bilanHebdo';

const JETON = 'b'.repeat(48);

describe('isoSemaine — fins d’année (UTC)', () => {
  it.each([
    ['2027-01-03T12:00:00Z', '2026-W53'],
    ['2027-01-04T00:00:00Z', '2027-W01'],
    ['2026-12-28T00:00:00Z', '2026-W53'],
    ['2026-01-01T00:00:00Z', '2026-W01'],
    ['2025-12-29T08:00:00Z', '2026-W01'],
    ['2021-01-03T23:59:59Z', '2020-W53'],
    ['2026-12-07T06:00:00Z', '2026-W50'],
  ])('%s → %s', (d, cle) => {
    expect(isoSemaine(new Date(d))).toBe(cle);
  });

  it('suit l’UTC, pas l’heure locale : dimanche 23:59:59 UTC reste dans sa semaine', () => {
    expect(isoSemaine(new Date('2026-12-06T23:59:59.999Z'))).toBe('2026-W49');
    expect(isoSemaine(new Date('2026-12-07T00:00:00.000Z'))).toBe('2026-W50');
  });
});

describe('bornes de semaine', () => {
  it('semaine précédente complète, lundi 00:00 → lundi 00:00 (exclu)', () => {
    const b = bornesSemainePrecedente(new Date('2026-12-07T06:00:00Z'));
    expect(b.cle).toBe('2026-W49');
    expect(b.debut.toISOString()).toBe('2026-11-30T00:00:00.000Z');
    expect(b.fin.toISOString()).toBe('2026-12-07T00:00:00.000Z');
  });

  it('un lundi de janvier rapporte la semaine 53 de l’année précédente', () => {
    const b = bornesSemainePrecedente(new Date('2027-01-04T06:00:00Z'));
    expect(b.cle).toBe('2026-W53');
    expect(b.debut.toISOString()).toBe('2026-12-28T00:00:00.000Z');
    expect(b.fin.toISOString()).toBe('2027-01-04T00:00:00.000Z');
  });

  it('un dimanche rapporte la semaine qui précède la sienne', () => {
    expect(bornesSemainePrecedente(new Date('2026-12-13T22:00:00Z')).cle).toBe('2026-W49');
  });

  it('clé explicite : bornes exactes, semaines inexistantes refusées', () => {
    const b = bornesDeSemaine('2026-W01')!;
    expect(b.debut.toISOString()).toBe('2025-12-29T00:00:00.000Z');
    expect(bornesDeSemaine('2026-W53')!.debut.toISOString()).toBe('2026-12-28T00:00:00.000Z');
    expect(bornesDeSemaine('2027-W53')).toBeNull(); // 2027 n'a que 52 semaines
    expect(bornesDeSemaine('2026-W00')).toBeNull();
    expect(bornesDeSemaine('2026-W5')).toBeNull();
    expect(bornesDeSemaine('2026-49')).toBeNull();
    expect(estCleSemaine('2026-W49')).toBe(true);
    expect(estCleSemaine("2026-W49' or 1=1")).toBe(false);
    expect(estCleSemaine(undefined)).toBe(false);
  });

  it('fenêtre d’envoi réel : lundi 00:00 → mardi 00:00 UTC suivant la semaine rapportée', () => {
    const b = bornesDeSemaine('2026-W49')!;
    expect(dansFenetreEnvoi(new Date('2026-12-07T00:00:00Z'), b)).toBe(true);
    expect(dansFenetreEnvoi(new Date('2026-12-07T23:59:59Z'), b)).toBe(true);
    expect(dansFenetreEnvoi(new Date('2026-12-08T00:00:00Z'), b)).toBe(false);
    expect(dansFenetreEnvoi(new Date('2026-12-06T23:00:00Z'), b)).toBe(false);
    expect(dansFenetreEnvoi(new Date('2026-12-10T10:00:00Z'), b)).toBe(false);
  });
});

const NOW = new Date('2026-12-07T06:00:00Z');
const SEMAINE = bornesSemainePrecedente(NOW); // 2026-W49 : 30/11 → 07/12

const COURS: CoursPublie[] = [
  {
    id: 'c1',
    slug: 'academy-niveau-1-initiation',
    titre: 'Niveau 1 — Initiation',
    lessons: Array.from({ length: 10 }, (_, i) => ({ titre: `Leçon ${i + 1} — Sujet ${i + 1}` })),
  },
  {
    id: 'c2',
    slug: 'academy-niveau-2-fondamental',
    titre: 'Niveau 2 — Fondamental',
    lessons: Array.from({ length: 4 }, (_, i) => ({ titre: `Module ${i + 1}` })),
  },
];

function candidat(o: Partial<CandidatBilan> = {}): CandidatBilan {
  return {
    userId: 'u-1',
    email: 'apprenant@example.com',
    displayName: 'Aminata',
    acheteur: true,
    prefBilan: true,
    oppose: false,
    exclu: false,
    bilanDejaCetteSemaine: false,
    dernierRappelJ5At: null,
    progression: [
      { courseId: 'c1', lessonIdx: 0, completed: true, completedAt: null }, // historique inconnu
      { courseId: 'c1', lessonIdx: 1, completed: true, completedAt: '2026-11-20T10:00:00Z' }, // avant
      { courseId: 'c1', lessonIdx: 2, completed: true, completedAt: '2026-12-01T10:00:00Z' }, // dans
      { courseId: 'c1', lessonIdx: 3, completed: true, completedAt: '2026-12-06T23:59:59Z' }, // dans
    ],
    ...o,
  };
}

describe('selectionnerBilans', () => {
  it('compte les seules leçons terminées dans la semaine, avec avancement et leçon suivante', () => {
    const { selection } = selectionnerBilans([candidat()], COURS, SEMAINE, NOW);
    expect(selection).toHaveLength(1);
    const b = selection[0]!;
    expect(b.semaine).toBe('2026-W49');
    expect(b.nbLecons).toBe(2);
    expect(b.lecons.map((l) => l.idx)).toEqual([2, 3]);
    expect(b.cours).toEqual([
      expect.objectContaining({ slug: 'academy-niveau-1-initiation', done: 4, total: 10, pct: 40, nextIdx: 4, termine: false }),
    ]);
  });

  it('semaine vide = aucun e-mail ; acheteur sans aucune progression = rien', () => {
    const { selection, ecartes } = selectionnerBilans(
      [
        candidat({ userId: 'vide', progression: [{ courseId: 'c1', lessonIdx: 0, completed: true, completedAt: '2026-11-01T10:00:00Z' }] }),
        candidat({ userId: 'rien', progression: [] }),
        candidat({ userId: 'inconnu', progression: [{ courseId: 'c1', lessonIdx: 0, completed: true, completedAt: null }] }),
        candidat({
          userId: 'lundi-suivant',
          progression: [{ courseId: 'c1', lessonIdx: 0, completed: true, completedAt: '2026-12-07T00:00:00Z' }],
        }),
        candidat({
          userId: 'decochee',
          progression: [{ courseId: 'c1', lessonIdx: 0, completed: false, completedAt: '2026-12-02T10:00:00Z' }],
        }),
      ],
      COURS,
      SEMAINE,
      NOW,
    );
    expect(selection).toEqual([]);
    expect(ecartes.semaine_vide).toBe(5);
  });

  it('écarte non-acheteurs, exclus (admin / qa_e2e), préférence décochée, opposants, sans adresse, déjà traités', () => {
    const { selection, ecartes } = selectionnerBilans(
      [
        candidat({ userId: 'non-acheteur', acheteur: false }),
        candidat({ userId: 'admin', exclu: true }),
        candidat({ userId: 'pref', prefBilan: false }),
        candidat({ userId: 'oppose', oppose: true }),
        candidat({ userId: 'sans-adresse', email: null }),
        candidat({ userId: 'deja', bilanDejaCetteSemaine: true }),
        candidat({ userId: 'ok' }),
      ],
      COURS,
      SEMAINE,
      NOW,
    );
    expect(selection.map((s) => s.userId)).toEqual(['ok']);
    expect(ecartes).toMatchObject({
      non_acheteur: 1,
      exclu: 1,
      preference: 1,
      opposition: 1,
      sans_adresse: 1,
      deja_traite: 1,
    });
  });

  it('délai symétrique : un rappel J+5 de moins de 3 jours bloque le bilan, pas au-delà', () => {
    const { selection, ecartes } = selectionnerBilans(
      [
        candidat({ userId: 'j5-hier', dernierRappelJ5At: '2026-12-06T10:00:00Z' }),
        candidat({ userId: 'j5-2j23', dernierRappelJ5At: '2026-12-04T07:00:00Z' }),
        candidat({ userId: 'j5-3j', dernierRappelJ5At: '2026-12-04T06:00:00Z' }),
        candidat({ userId: 'j5-5j', dernierRappelJ5At: '2026-12-02T06:00:00Z' }),
      ],
      COURS,
      SEMAINE,
      NOW,
    );
    expect(selection.map((s) => s.userId)).toEqual(['j5-3j', 'j5-5j']);
    expect(ecartes.rappel_j5_recent).toBe(2);
  });

  it('réciproque côté J+5 : un bilan de moins de 5 jours compte comme récent', () => {
    const now = new Date('2026-12-10T10:00:00Z');
    expect(DELAI_RAPPEL_J5_APRES_BILAN_JOURS).toBe(5);
    expect(recentDe('2026-12-07T06:00:00Z', now, DELAI_RAPPEL_J5_APRES_BILAN_JOURS)).toBe(true);
    expect(recentDe('2026-12-05T09:00:00Z', now, DELAI_RAPPEL_J5_APRES_BILAN_JOURS)).toBe(false);
    expect(recentDe(null, now, 5)).toBe(false);
    expect(recentDe('pas une date', now, 5)).toBe(false);
  });

  it('ignore les cours non publiés et les indices hors cours, sans doublon par personne', () => {
    const { selection } = selectionnerBilans(
      [
        candidat({
          progression: [
            { courseId: 'brouillon', lessonIdx: 0, completed: true, completedAt: '2026-12-02T10:00:00Z' },
            { courseId: 'c2', lessonIdx: 99, completed: true, completedAt: '2026-12-02T10:00:00Z' },
            { courseId: 'c2', lessonIdx: 0, completed: true, completedAt: '2026-12-02T10:00:00Z' },
            { courseId: 'c2', lessonIdx: 1, completed: true, completedAt: '2026-12-03T10:00:00Z' },
            { courseId: 'c2', lessonIdx: 2, completed: true, completedAt: '2026-12-03T11:00:00Z' },
            { courseId: 'c2', lessonIdx: 3, completed: true, completedAt: '2026-12-03T12:00:00Z' },
          ],
        }),
        candidat(), // même userId : ignoré
      ],
      COURS,
      SEMAINE,
      NOW,
    );
    expect(selection).toHaveLength(1);
    expect(selection[0]!.nbLecons).toBe(4);
    expect(selection[0]!.cours[0]).toMatchObject({ slug: 'academy-niveau-2-fondamental', termine: true, pct: 100 });
  });
});

function bilan(o: Partial<BilanSelectionne> = {}): BilanSelectionne {
  return {
    userId: 'u-1',
    email: 'apprenant@example.com',
    displayName: 'Aminata',
    semaine: '2026-W49',
    nbLecons: 2,
    lecons: [
      { coursTitre: 'Niveau 1 — Initiation', idx: 2, titre: 'Leçon 3 — Sujet 3' },
      { coursTitre: 'Niveau 1 — Initiation', idx: 3, titre: 'Leçon 4 — Sujet 4' },
    ],
    cours: [
      {
        slug: 'academy-niveau-1-initiation',
        titre: 'Niveau 1 — Initiation',
        done: 4,
        total: 10,
        pct: 40,
        termine: false,
        nextIdx: 4,
        nextTitre: 'Leçon 5 — Sujet 5',
      },
    ],
    ...o,
  };
}

function urls(s: string): string[] {
  return [...s.matchAll(/https?:\/\/[^\s"'<>)]+/g)].map((m) => m[0]);
}

describe('composerEmailBilan', () => {
  it('refuse sans jeton d’arrêt valide, et refuse une semaine vide', () => {
    expect(() => composerEmailBilan(bilan(), { jetonArret: 'court' })).toThrow();
    expect(() => composerEmailBilan(bilan(), { jetonArret: 'G'.repeat(48) })).toThrow();
    expect(() => composerEmailBilan(bilan({ nbLecons: 0, lecons: [] }), { jetonArret: JETON })).toThrow();
  });

  it('contient le nombre de leçons, leurs titres, l’avancement, la leçon suivante, l’encouragement fixe et le pied', () => {
    const m = composerEmailBilan(bilan(), { jetonArret: JETON });
    expect(m.subject).toBe('Votre bilan de la semaine : 2 leçons terminées — WESTBOURSE Academy');
    for (const corps of [m.text, m.html]) {
      expect(corps).toContain('Semaine 49 de 2026 : vous avez terminé 2 leçons.');
      expect(corps).toContain('Leçon 3 — Sujet 3');
      expect(corps).toContain('4 / 10 leçons (40 %)');
      expect(corps).toContain('Leçon 5 — Sujet 5');
      expect(corps).toContain(ENCOURAGEMENT);
      expect(corps).toContain(AVERTISSEMENT);
      expect(corps).toContain(`/academy/rappels/arret?t=${JETON}`);
      expect(corps).toContain('/formations/academy/academy-niveau-1-initiation?lecon=5');
    }
    expect(m.headers['List-Unsubscribe']).toBe(`<https://www.westbourse.com/api/academy/rappels/arret?t=${JETON}>`);
    expect(m.headers['List-Unsubscribe-Post']).toBe('List-Unsubscribe=One-Click');
  });

  it('singulier pour une seule leçon', () => {
    const m = composerEmailBilan(bilan({ nbLecons: 1, lecons: [bilan().lecons[0]!] }), { jetonArret: JETON });
    expect(m.subject).toBe('Votre bilan de la semaine : 1 leçon terminée — WESTBOURSE Academy');
  });

  it('aucun lien hors westbourse.com, aucun prix ni offre, aucun chiffre de marché, aucune urgence', () => {
    const m = composerEmailBilan(bilan(), { jetonArret: JETON });
    const liens = [...urls(m.text), ...urls(m.html), ...urls(m.headers['List-Unsubscribe']!)];
    expect(liens.length).toBeGreaterThan(0);
    for (const u of liens) expect(new URL(u).hostname).toBe('www.westbourse.com');
    const tout = `${m.subject}\n${m.text}\n${m.html}`;
    expect(tout).not.toMatch(/pricing|FCFA|XOF|€|prix|offre|promo|remise|tarif/i);
    expect(tout).not.toMatch(/BRVM|composite|cours de bourse|dividende|rendement|\bMd\b/i);
    expect(tout).not.toMatch(/dernière chance|vite|urgent|aujourd’hui|maintenant|bravo|excellent|incroyable|exceptionnel/i);
    expect(tout).not.toMatch(/\+\s?\d+\s?(points|pts)/i);
    // Aucun jour de semaine ni mois en toutes lettres.
    expect(tout).not.toMatch(/lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|janvier|décembre|novembre/i);
  });

  it('échappe le HTML des titres et du prénom', () => {
    const m = composerEmailBilan(
      bilan({
        displayName: '<script>alert(1)</script>',
        lecons: [{ coursTitre: 'A & B', idx: 0, titre: '<img src=x onerror=alert(1)>' }],
        nbLecons: 1,
        cours: [{ ...bilan().cours[0]!, titre: '"><b>gras</b>', nextTitre: "L'<i>suite</i>" }],
      }),
      { jetonArret: JETON },
    );
    expect(m.html).not.toContain('<script>');
    expect(m.html).not.toContain('<img src=x');
    expect(m.html).not.toContain('<b>gras</b>');
    expect(m.html).not.toContain('<i>suite</i>');
    expect(m.html).toContain('&lt;script&gt;');
    expect(m.html).toContain('A &amp; B');
  });

  it('parcours terminé : pas de lien de leçon suivante pour ce cours', () => {
    const m = composerEmailBilan(
      bilan({ cours: [{ ...bilan().cours[0]!, done: 10, pct: 100, termine: true, nextIdx: 9 }] }),
      { jetonArret: JETON },
    );
    expect(m.text).toContain('parcours terminé (10 / 10 leçons)');
    expect(m.text).not.toContain('?lecon=');
    expect(m.html).not.toContain('?lecon=');
  });

  it('limite la liste nommée et résume le reste', () => {
    const lecons = Array.from({ length: 15 }, (_, i) => ({ coursTitre: 'N1', idx: i, titre: `L${i + 1}` }));
    const m = composerEmailBilan(bilan({ lecons, nbLecons: 15 }), { jetonArret: JETON });
    expect(m.text).toContain('- et 3 autres leçons');
  });

  it('clé d’idempotence Resend', () => {
    expect(cleIdempotence('u-1', '2026-W49')).toBe('academy-bilan/u-1/2026-W49');
  });
});
