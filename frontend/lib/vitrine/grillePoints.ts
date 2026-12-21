// Logique pure de la grille de points interactive de la vitrine (testée, sans DOM).
// Le composant `components/vitrine/mouvement/GrillePoints.tsx` ne fait que dessiner
// ce que ces fonctions calculent.

export type TonGrille = 'up' | 'down' | 'accent';
export type VarianteGrille = 'lueur' | 'revele';

/** Réglages d'une variante. Distances en pixels CSS. */
export interface ReglagesGrille {
  /** Écart entre deux points. */
  pas: number;
  /** Rayon d'un point au repos. */
  rayon: number;
  /** Rayon d'un point pleinement allumé. */
  rayonMax: number;
  /** Portée du curseur. */
  portee: number;
  /** Poussée maximale (0 = les points ne bougent pas). */
  poussee: number;
  /** Opacité d'un point au repos. */
  opaciteRepos: number;
  /** Suivi du curseur, 0..1 par image (1 = immédiat ; plus bas = traîne). */
  suivi: number;
  /** Retour à l'état de repos, 0..1 par image. */
  extinction: number;
}

/**
 * « lueur » : grille aérée, points qui grossissent, s'allument et s'écartent du curseur.
 * « revele » : grille serrée presque invisible, révélée en halo doux qui traîne derrière le curseur.
 */
export function reglages(variante: VarianteGrille, largeur: number): ReglagesGrille {
  const etroit = largeur < 640;
  if (variante === 'revele') {
    return { pas: etroit ? 11 : 13, rayon: 0.9, rayonMax: 1.7, portee: etroit ? 150 : 210, poussee: 0, opaciteRepos: 0.1, suivi: 0.12, extinction: 0.06 };
  }
  return { pas: etroit ? 22 : 28, rayon: 1.4, rayonMax: 3.2, portee: etroit ? 110 : 150, poussee: 9, opaciteRepos: 0.28, suivi: 0.35, extinction: 0.09 };
}

/** Points d'une grille centrée dans la surface (marge égale des deux côtés). */
export function positionsGrille(largeur: number, hauteur: number, pas: number): Float32Array {
  if (!(largeur > 0) || !(hauteur > 0) || !(pas > 0)) return new Float32Array(0);
  const nx = Math.floor(largeur / pas) + 1;
  const ny = Math.floor(hauteur / pas) + 1;
  const x0 = (largeur - (nx - 1) * pas) / 2;
  const y0 = (hauteur - (ny - 1) * pas) / 2;
  const out = new Float32Array(nx * ny * 2);
  let k = 0;
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      out[k++] = x0 + i * pas;
      out[k++] = y0 + j * pas;
    }
  }
  return out;
}

/** Influence du curseur à une distance donnée : 1 au contact, 0 au-delà de la portée, sans cassure. */
export function influence(distance: number, portee: number): number {
  if (!(portee > 0) || !(distance < portee)) return 0;
  const t = 1 - Math.max(0, distance) / portee;
  return t * t * (3 - 2 * t);
}

/** Teinte tirée de la séance : vert si le Composite monte, rouge s'il baisse, accent sinon. */
export function tonSeance(variation: number | null | undefined): TonGrille {
  if (variation == null || !Number.isFinite(variation) || variation === 0) return 'accent';
  return variation > 0 ? 'up' : 'down';
}

/** Lit un jeton « R G B » de globals.css. Valeur illisible = repli. */
export function lireTriplet(valeur: string | null | undefined, repli: [number, number, number]): [number, number, number] {
  const p = (valeur ?? '').trim().split(/[\s,]+/).map(Number);
  if (p.length !== 3 || p.some((n) => !Number.isFinite(n) || n < 0 || n > 255)) return repli;
  return [p[0]!, p[1]!, p[2]!];
}

/** Mélange linéaire de deux couleurs, t borné à 0..1. */
export function melange(a: [number, number, number], b: [number, number, number], t: number): [number, number, number] {
  const x = Math.min(1, Math.max(0, t));
  return [Math.round(a[0] + (b[0] - a[0]) * x), Math.round(a[1] + (b[1] - a[1]) * x), Math.round(a[2] + (b[2] - a[2]) * x)];
}

/**
 * Trajet du passage d'introduction (t de 0 à 1) : une courbe douce de gauche à droite,
 * qui montre l'effet une fois, même sans souris (téléphone).
 */
export function trajetIntro(t: number, largeur: number, hauteur: number): { x: number; y: number } {
  const x = Math.min(1, Math.max(0, t));
  const e = x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
  return { x: largeur * (0.08 + 0.84 * e), y: hauteur * (0.62 - 0.22 * Math.sin(Math.PI * e)) };
}
