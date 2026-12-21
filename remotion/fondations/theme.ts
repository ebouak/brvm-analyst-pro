import { continueRender, delayRender, Easing, interpolate, staticFile } from 'remotion';

/**
 * Langage visuel des leçons Fondations, celui de l'habillage d'ouverture et de fin
 * (video/habillage) : papier crème, encre, UNE couleur d'accent (sarcelle), Geist grasse,
 * beaucoup de vide. Le rouge ne sert qu'au danger (promesse frauduleuse, perte).
 *
 * Mouvement : une courbe d'entrée, une de sortie, une de caméra ; unité de temps 0,4 s ;
 * aucun dépassement (contenu financier : un rebond ferait jouet).
 */
export const FPS = 30;
export const W = 1920;
export const H = 1080;

export const C = {
  creme: '#F6F2E7',
  creme2: '#EDE7D8',
  encre: '#0B1016',
  encre2: '#2A3038',
  gris: '#8B9097',
  grisClair: '#C9C2B2',
  trait: 'rgba(11,16,22,.10)',
  teal: '#16B6A4',
  rouge: '#C2412D',
  marine: '#0C1D2E',
};

export const POLICE = '"Geist", "Helvetica Neue", Arial, sans-serif';

export const E_ENTREE = Easing.bezier(0.16, 1, 0.3, 1);
export const E_SORTIE = Easing.bezier(0.7, 0, 0.84, 0);
export const E_CAMERA = Easing.bezier(0.65, 0, 0.35, 1);
export const U = 0.4;

/** Progression 0 → 1 entre t0 et t0 + d (secondes absolues), bornée. */
export function prog(s: number, t0: number, d = U, e = E_ENTREE): number {
  return interpolate(s, [t0, t0 + d], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: e });
}

/** Nombre à la française : espace insécable des milliers, virgule décimale. */
export function fr(n: number, dec = 0): string {
  const neg = n < 0;
  const [ent, frac] = Math.abs(n).toFixed(dec).split('.');
  const groupes = ent.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return `${neg ? '−' : ''}${groupes}${frac ? `,${frac}` : ''}`;
}

// Geist (OFL), la police de l'habillage, attendue avant la première image.
if (typeof document !== 'undefined' && !document.getElementById('wb-geist')) {
  const marque = document.createElement('meta');
  marque.id = 'wb-geist';
  document.head.appendChild(marque);
  const attente = delayRender('Police Geist');
  const face = new FontFace('Geist', `url(${staticFile('fondations/Geist-latin.woff2')}) format('woff2')`, {
    weight: '100 900',
  });
  face
    .load()
    .then((f) => {
      document.fonts.add(f);
      continueRender(attente);
    })
    .catch((err) => {
      throw new Error(`Police Geist introuvable : ${err}`);
    });
}
