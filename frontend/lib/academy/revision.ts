import type { FlashcardMemo } from './capsules';

/**
 * Répétition espacée (Leitner simplifié) pour les flashcards de l'Academy.
 * Module PUR et testé (revision.test.ts) — aucun import React ni serveur.
 *
 * Les clés de carte sont dérivées du CONTENU (catégorie + recto normalisés),
 * jamais de l'index `fc-1`, pour qu'ajouter ou réordonner une leçon ne décale
 * pas la progression de l'apprenant.
 */

export const PALIERS_JOURS = [0, 1, 3, 7, 21] as const;
export const PALIER_MAX = PALIERS_JOURS.length - 1;
const JOUR_MS = 86_400_000;

export type QualiteReponse = 'a_revoir' | 'maitrisee';

export interface EtatCarteRevision {
  /** 0 = à revoir, 1 = J+1, 2 = J+3, 3 = J+7, 4 = J+21 (maîtrisée). */
  palier: number;
  revues: number;
  prochaineRevue: string;
  derniereRevue: string;
}

export type EtatRevision = Record<string, EtatCarteRevision>;

/** Normalise un texte pour produire une clé déterministe indépendante de l'ordre des leçons. */
function normaliserCle(texte: string): string {
  return texte
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 96);
}

export function cleCarte(card: Pick<FlashcardMemo, 'categorie' | 'recto'>): string {
  return `${normaliserCle(card.categorie)}:${normaliserCle(card.recto)}`;
}

export function cleStockageCours(courseKey: string): string {
  return `wb_academy_rev_${normaliserCle(courseKey) || 'cours'}`;
}

export function enregistrerReponse(
  etat: EtatRevision,
  key: string,
  qualite: QualiteReponse,
  now: Date = new Date(),
): EtatRevision {
  const prev = etat[key];
  const revues = (prev?.revues ?? 0) + 1;
  const palier = qualite === 'a_revoir' ? 0 : Math.min((prev?.palier ?? 0) + 1, PALIER_MAX);
  const delaiJours = PALIERS_JOURS[palier] ?? 0;
  const nowIso = now.toISOString();
  const prochaineRevue = new Date(now.getTime() + delaiJours * JOUR_MS).toISOString();

  return {
    ...etat,
    [key]: {
      palier,
      revues,
      prochaineRevue,
      derniereRevue: nowIso,
    },
  };
}

export function estDue(entry: EtatCarteRevision | undefined, now: Date = new Date()): boolean {
  if (!entry) return true;
  const ms = Date.parse(entry.prochaineRevue);
  if (!Number.isFinite(ms)) return true;
  return ms <= now.getTime();
}

export function libelleDelaiPalier(palier: number): string {
  const j = PALIERS_JOURS[Math.max(0, Math.min(palier, PALIER_MAX))] ?? 0;
  return j === 0 ? 'Maintenant' : `J+${j}`;
}

export function libelleEcheance(entry: EtatCarteRevision | undefined, now: Date = new Date()): string {
  if (!entry || entry.revues === 0) return 'Nouvelle';
  const diffMs = Date.parse(entry.prochaineRevue) - now.getTime();
  if (!Number.isFinite(diffMs) || diffMs <= 0) return 'À revoir';
  const jours = Math.ceil(diffMs / JOUR_MS);
  if (jours <= 1) return 'Dans 1 j';
  return `Dans ${jours} j`;
}

export interface StatsRevision {
  total: number;
  dues: number;
  /** Palier >= 1 et non due (ou en consolidation avant palier max). */
  enCours: number;
  /** Palier maximal (J+21) atteint. */
  maitrisees: number;
  /** Déjà vues mais remises à 0 ou en retard. */
  aRevoir: number;
}

export function statsRevision(
  cards: readonly Pick<FlashcardMemo, 'categorie' | 'recto'>[],
  etat: EtatRevision,
  now: Date = new Date(),
): StatsRevision {
  let dues = 0;
  let enCours = 0;
  let maitrisees = 0;
  let aRevoir = 0;

  for (const c of cards) {
    const entry = etat[cleCarte(c)];
    if (estDue(entry, now)) {
      dues += 1;
      if (entry && entry.revues > 0) aRevoir += 1;
    } else if (entry && entry.palier >= PALIER_MAX) {
      maitrisees += 1;
    } else {
      enCours += 1;
    }
  }

  return { total: cards.length, dues, enCours, maitrisees, aRevoir };
}

export function filtrerCartesRevision(
  cards: readonly FlashcardMemo[],
  etat: EtatRevision,
  options: { cat: 'Toutes' | FlashcardMemo['categorie']; seulementDues: boolean },
  now: Date = new Date(),
): FlashcardMemo[] {
  const base = options.cat === 'Toutes' ? cards : cards.filter((c) => c.categorie === options.cat);
  if (!options.seulementDues) return [...base];

  return base
    .filter((c) => estDue(etat[cleCarte(c)], now))
    .sort((a, b) => {
      const ea = etat[cleCarte(a)];
      const eb = etat[cleCarte(b)];
      // Les cartes déjà ratées (palier 0, vues) puis les nouvelles, puis les plus en retard.
      const pa = ea?.palier ?? 0;
      const pb = eb?.palier ?? 0;
      if (pa !== pb) return pa - pb;
      const ta = ea ? Date.parse(ea.prochaineRevue) || 0 : 0;
      const tb = eb ? Date.parse(eb.prochaineRevue) || 0 : 0;
      return ta - tb;
    });
}

export function parseEtatRevision(raw: string | null | undefined): EtatRevision {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: EtatRevision = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (!v || typeof v !== 'object' || Array.isArray(v)) continue;
      const obj = v as Record<string, unknown>;
      const palier = typeof obj.palier === 'number' && Number.isFinite(obj.palier)
        ? Math.max(0, Math.min(Math.floor(obj.palier), PALIER_MAX))
        : 0;
      const revues = typeof obj.revues === 'number' && Number.isFinite(obj.revues) && obj.revues >= 0
        ? Math.floor(obj.revues)
        : 0;
      if (typeof obj.prochaineRevue !== 'string' || typeof obj.derniereRevue !== 'string') continue;
      out[k] = {
        palier,
        revues,
        prochaineRevue: obj.prochaineRevue,
        derniereRevue: obj.derniereRevue,
      };
    }
    return out;
  } catch {
    return {};
  }
}
