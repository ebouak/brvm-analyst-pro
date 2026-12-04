/**
 * Agrégats affichés dans les guides SEO (plan du 2026-12-04). PUR et testé
 * (agregats.test.ts) : les pages ne font que lire la base et appeler ces fonctions.
 * Une donnée absente renvoie `null` : le bloc disparaît, jamais de chiffre supposé.
 */
import type { PaysUemoa } from '@/lib/tax/rates';

export interface Fourchette {
  min: number;
  max: number;
  /** Nombre de SGI dont la valeur est connue. */
  n: number;
}

const fourchette = (valeurs: (number | null | undefined)[], n: number): Fourchette | null => {
  const v = valeurs.filter((x): x is number => typeof x === 'number' && Number.isFinite(x) && x >= 0);
  if (v.length === 0) return null;
  return { min: Math.min(...v), max: Math.max(...v), n };
};

export interface FraisSgiLigne {
  courtagePctMin: number | null;
  courtagePctMax: number | null;
  droitsGardePctMin: number | null;
  droitsGardePctMax: number | null;
  depotMinimum: number | null;
  verifieLe: string | null;
}

export interface FourchettesFrais {
  courtagePct: Fourchette | null;
  gardePct: Fourchette | null;
  depotMinimum: Fourchette | null;
  /** Date de vérification la plus récente des barèmes retenus. */
  verifieLe: string | null;
}

const connu = (...v: (number | null)[]) => v.some((x) => x != null);

/** Fourchettes de frais sur l'ensemble des barèmes connus. `null` si aucun barème exploitable. */
export function fourchettesFrais(lignes: readonly FraisSgiLigne[]): FourchettesFrais | null {
  const res: FourchettesFrais = {
    courtagePct: fourchette(
      lignes.flatMap((l) => [l.courtagePctMin, l.courtagePctMax]),
      lignes.filter((l) => connu(l.courtagePctMin, l.courtagePctMax)).length,
    ),
    gardePct: fourchette(
      lignes.flatMap((l) => [l.droitsGardePctMin, l.droitsGardePctMax]),
      lignes.filter((l) => connu(l.droitsGardePctMin, l.droitsGardePctMax)).length,
    ),
    depotMinimum: fourchette(
      lignes.map((l) => l.depotMinimum),
      lignes.filter((l) => connu(l.depotMinimum)).length,
    ),
    verifieLe: lignes.map((l) => l.verifieLe).filter((d): d is string => !!d).sort().at(-1) ?? null,
  };
  if (!res.courtagePct && !res.gardePct && !res.depotMinimum) return null;
  return res;
}

/** Nombre de SGI par pays, dans l'ordre décroissant (pays sans SGI omis). */
export function sgiParPays(sgi: readonly { pays: string | null }[]): { pays: PaysUemoa; n: number }[] {
  const compte = new Map<PaysUemoa, number>();
  for (const s of sgi) {
    const p = s.pays as PaysUemoa | null;
    if (!p) continue;
    compte.set(p, (compte.get(p) ?? 0) + 1);
  }
  return [...compte].map(([pays, n]) => ({ pays, n })).sort((a, b) => b.n - a.n || a.pays.localeCompare(b.pays));
}

export interface CoursSeance {
  code: string;
  cours: number;
}

/** Les `n` cours les plus bas d'une séance (cours nuls ou absents écartés : un zéro est un trou de collecte). */
export function plusPetitsCours(lignes: readonly { code: string; cours_jour: number | string | null }[], n = 5): CoursSeance[] {
  return lignes
    .map((l) => ({ code: l.code, cours: l.cours_jour == null ? NaN : Number(l.cours_jour) }))
    .filter((l) => Number.isFinite(l.cours) && l.cours > 0)
    .sort((a, b) => a.cours - b.cours || a.code.localeCompare(b.code))
    .slice(0, n);
}
