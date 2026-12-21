/**
 * Le parcours en quatre niveaux, raconté au défilement sur /formations.
 *
 * Module PUR (ni React ni Remotion) : les textes des étapes et la
 * correspondance défilement → image du lecteur Remotion. Testé par
 * parcoursNiveaux.test.ts.
 *
 * Les intitulés reprennent les leçons RÉELLES de chaque niveau
 * (lib/academy/contenus/). Le seul nombre affiché, le seuil de réussite de
 * l'examen, est lu dans le moteur d'examen, jamais recopié.
 */
import { PASS_THRESHOLD } from '../academy/exam';

export interface EtapeParcours {
  cle: 'n1' | 'n2' | 'n3' | 'n4';
  niveau: string;
  /** Cours publié du niveau (slug en base). */
  href: string;
  titre: string;
  accroche: string;
  points: readonly string[];
}

export const ETAPES_PARCOURS: readonly EtapeParcours[] = [
  {
    cle: 'n1',
    niveau: 'Niveau 1 · Initiation',
    href: '/formations/academy/academy-niveau-1-initiation',
    titre: 'Comprendre le chemin d’un ordre',
    accroche:
      'Qui fait quoi entre votre décision et la ligne qui apparaît sur votre compte-titres : la SGI, la Bourse, le dépositaire central.',
    points: [
      'Ce qu’est la BRVM et comment elle fonctionne',
      'Les acteurs clés du marché',
      'Ouvrir un compte et passer son premier ordre',
      'Les dividendes, un revenu régulier',
    ],
  },
  {
    cle: 'n2',
    niveau: 'Niveau 2 · Analyse fondamentale',
    href: '/formations/academy/academy-niveau-2-fondamental',
    titre: 'Lire les comptes d’une société',
    accroche:
      'Du rapport annuel aux ratios : ce que gagne une entreprise, ce qu’elle vaut, et comment comparer deux banques ou deux opérateurs.',
    points: [
      'Lire un rapport annuel, sur un cas coté',
      'PER, P/B et ROE',
      'Analyser une banque',
      'Fiscalité, obligations et OPCVM',
    ],
  },
  {
    cle: 'n3',
    niveau: 'Niveau 3 · Analyse technique',
    href: '/formations/academy/academy-niveau-3-technique',
    titre: 'Lire un graphique sans s’y laisser prendre',
    accroche:
      'Bougies, moyennes mobiles, RSI et MACD, mesurés sur l’historique de la BRVM : ce qu’ils montrent, et ce qu’ils ne prédisent pas.',
    points: [
      'Lire un graphique et ses chandeliers',
      'Moyennes mobiles, RSI, MACD',
      'Les pièges d’un marché peu liquide',
      'La gestion du risque',
    ],
  },
  {
    cle: 'n4',
    niveau: 'Niveau 4 · Expert',
    href: '/formations/academy/academy-niveau-4-expert',
    titre: 'Connaître les rouages du marché régional',
    accroche:
      'Régulateur, infrastructures, compartiments et indices, puis la procédure d’une introduction en bourse, du visa à la première cotation.',
    points: [
      'L’architecture du marché financier régional',
      'L’information et l’intégrité du marché',
      'Les compartiments et les indices',
      'La procédure d’introduction à la BRVM',
    ],
  },
];

/** Chaque niveau se conclut par un examen (lib/academy/exam.ts). */
export const SEUIL_EXAMEN_POURCENT = PASS_THRESHOLD;

// ── Minutage du lecteur Remotion ───────────────────────────────────────────
export const FPS_PARCOURS = 30;
/**
 * Images par scène : une scène par niveau. Chaque scène finit de se dessiner
 * vers l'image 90 ; la pose (80 %) tombe à 96, le fondu de sortie à 108.
 */
export const IMAGES_PAR_SCENE = 120;
export const DUREE_PARCOURS = IMAGES_PAR_SCENE * ETAPES_PARCOURS.length;

const borne = (x: number, min: number, max: number) => Math.min(max, Math.max(min, x));
const N = ETAPES_PARCOURS.length;

/**
 * Image « posée » d'une étape : sa scène entièrement dessinée, avant la
 * transition vers la suivante. C'est l'image montrée quand le texte de
 * l'étape est sous la ligne de lecture, et la seule montrée en mouvement
 * réduit (on passe d'un état final à l'autre sans rien animer).
 */
export function imagePoseeEtape(i: number): number {
  const k = borne(Math.trunc(Number.isFinite(i) ? i : 0), 0, N - 1);
  return k * IMAGES_PAR_SCENE + Math.round(IMAGES_PAR_SCENE * 0.8);
}

/**
 * Position continue de lecture, en « étapes » : 0 quand le centre du texte de
 * la première étape est sur la ligne de lecture, 1 pour la deuxième, etc.
 * Négative avant la première, au-delà de n−1 après la dernière.
 * `centres` = position verticale (viewport) du centre de chaque étape,
 * croissante ; `ligne` = hauteur de la ligne de lecture dans le viewport.
 */
export function positionLecture(ligne: number, centres: readonly number[]): number {
  const c = centres.filter(Number.isFinite);
  if (!Number.isFinite(ligne) || c.length === 0) return 0;
  if (c.length === 1) return 0;
  const premier = c[1] - c[0];
  if (ligne <= c[0]) return premier > 0 ? (ligne - c[0]) / premier : 0;
  for (let k = 0; k < c.length - 1; k++) {
    if (ligne <= c[k + 1]) {
      const ecart = c[k + 1] - c[k];
      return ecart > 0 ? k + (ligne - c[k]) / ecart : k + 1;
    }
  }
  const dernier = c[c.length - 1] - c[c.length - 2];
  return c.length - 1 + (dernier > 0 ? (ligne - c[c.length - 1]) / dernier : 0);
}

/**
 * Image du lecteur pour une position de lecture. Entre deux étapes, l'image
 * avance d'une scène posée à la suivante (fondu compris) ; avant la première
 * étape, la première scène se construit sur la dernière étape d'approche.
 */
export function imageDepuisPosition(s: number): number {
  if (!Number.isFinite(s)) return 0;
  if (s <= 0) return Math.round(imagePoseeEtape(0) * borne(1 + s, 0, 1));
  if (s >= N - 1) return imagePoseeEtape(N - 1);
  const k = Math.floor(s);
  const a = imagePoseeEtape(k);
  const b = imagePoseeEtape(k + 1);
  return Math.round(a + (b - a) * (s - k));
}

/** Étape active : celle dont le texte est le plus près de la ligne de lecture. */
export function etapeDepuisPosition(s: number): number {
  if (!Number.isFinite(s)) return 0;
  return borne(Math.round(s), 0, N - 1);
}
