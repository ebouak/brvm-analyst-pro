import { describe, expect, it } from 'vitest';
import type { FlashcardMemo } from './capsules';
import {
  PALIER_MAX,
  cleCarte,
  cleStockageCours,
  enregistrerReponse,
  estDue,
  filtrerCartesRevision,
  libelleEcheance,
  parseEtatRevision,
  statsRevision,
} from './revision';

const BASE = new Date('2026-12-22T10:00:00.000Z');
const JOUR = 86_400_000;

const CARTES: FlashcardMemo[] = [
  { id: 'fc-1', categorie: 'Formule', recto: 'PER', verso: 'Cours / BPA', source: 'L2' },
  { id: 'fc-2', categorie: 'Lexique', recto: 'SGI', verso: 'Société de Gestion', source: 'Glossaire' },
  { id: 'fc-3', categorie: 'Piège', recto: 'Piège : Brut vs Net', verso: 'Vérifier la base', source: 'L5' },
];

describe('cleCarte et cleStockageCours', () => {
  it('produit une clé stable indépendante de la casse, des accents et de l’id', () => {
    const a = cleCarte({ categorie: 'Piège', recto: 'Brut  vs   Net !' });
    const b = cleCarte({ categorie: 'Piège', recto: 'brut vs net' });
    expect(a).toBe(b);
    expect(cleCarte({ categorie: 'Formule', recto: 'PER' })).not.toBe(
      cleCarte({ categorie: 'Lexique', recto: 'PER' }),
    );
    expect(cleStockageCours('academy-niveau-2')).toBe('wb_academy_rev_academy-niveau-2');
  });
});

describe('enregistrerReponse (Leitner J+1 / J+3 / J+7 / J+21)', () => {
  it('monte progressivement jusqu’au palier max avec les bons délais', () => {
    const k = cleCarte(CARTES[0]!);
    let etat = enregistrerReponse({}, k, 'maitrisee', BASE);
    expect(etat[k]!.palier).toBe(1);
    expect(Date.parse(etat[k]!.prochaineRevue) - BASE.getTime()).toBe(1 * JOUR);

    etat = enregistrerReponse(etat, k, 'maitrisee', BASE);
    expect(etat[k]!.palier).toBe(2);
    expect(Date.parse(etat[k]!.prochaineRevue) - BASE.getTime()).toBe(3 * JOUR);

    etat = enregistrerReponse(etat, k, 'maitrisee', BASE);
    expect(etat[k]!.palier).toBe(3);
    expect(Date.parse(etat[k]!.prochaineRevue) - BASE.getTime()).toBe(7 * JOUR);

    etat = enregistrerReponse(etat, k, 'maitrisee', BASE);
    expect(etat[k]!.palier).toBe(PALIER_MAX);
    expect(Date.parse(etat[k]!.prochaineRevue) - BASE.getTime()).toBe(21 * JOUR);

    // Plafond respecté au-delà du palier max.
    etat = enregistrerReponse(etat, k, 'maitrisee', BASE);
    expect(etat[k]!.palier).toBe(PALIER_MAX);
    expect(etat[k]!.revues).toBe(5);
  });

  it('remet le palier à 0 et rend la carte immédiatement due sur « à revoir »', () => {
    const k = cleCarte(CARTES[0]!);
    let etat = enregistrerReponse({}, k, 'maitrisee', BASE);
    etat = enregistrerReponse(etat, k, 'maitrisee', BASE);
    etat = enregistrerReponse(etat, k, 'a_revoir', BASE);

    expect(etat[k]!.palier).toBe(0);
    expect(estDue(etat[k], BASE)).toBe(true);
    expect(libelleEcheance(etat[k], BASE)).toBe('À revoir');
  });
});

describe('estDue, statsRevision et filtrerCartesRevision', () => {
  it('distingue nouvelles, à revoir, en cours et maîtrisées selon la date', () => {
    const k0 = cleCarte(CARTES[0]!);
    const k1 = cleCarte(CARTES[1]!);

    let etat = enregistrerReponse({}, k0, 'maitrisee', BASE); // J+1
    etat = enregistrerReponse(etat, k1, 'maitrisee', BASE);
    etat = enregistrerReponse(etat, k1, 'maitrisee', BASE);
    etat = enregistrerReponse(etat, k1, 'maitrisee', BASE);
    etat = enregistrerReponse(etat, k1, 'maitrisee', BASE); // J+21

    const sNow = statsRevision(CARTES, etat, BASE);
    expect(sNow).toEqual({ total: 3, dues: 1, enCours: 1, maitrisees: 1, aRevoir: 0 });

    const demain = new Date(BASE.getTime() + JOUR + 1000);
    const sDemain = statsRevision(CARTES, etat, demain);
    expect(sDemain).toEqual({ total: 3, dues: 2, enCours: 0, maitrisees: 1, aRevoir: 1 });

    const dues = filtrerCartesRevision(CARTES, etat, { cat: 'Toutes', seulementDues: true }, demain);
    expect(dues.map((c) => c.id)).toEqual(['fc-3', 'fc-1']);
  });
});

describe('parseEtatRevision', () => {
  it('ignore un JSON invalide et borne les valeurs hors plage', () => {
    expect(parseEtatRevision(null)).toEqual({});
    expect(parseEtatRevision('pas du json')).toEqual({});
    expect(parseEtatRevision('[]')).toEqual({});

    const parsed = parseEtatRevision(
      JSON.stringify({
        ok: { palier: 99, revues: -2, prochaineRevue: BASE.toISOString(), derniereRevue: BASE.toISOString() },
        bad: { palier: 1 },
      }),
    );
    expect(parsed.ok).toEqual({
      palier: PALIER_MAX,
      revues: 0,
      prochaineRevue: BASE.toISOString(),
      derniereRevue: BASE.toISOString(),
    });
    expect(parsed.bad).toBeUndefined();
  });
});
