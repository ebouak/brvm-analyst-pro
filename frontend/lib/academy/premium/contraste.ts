/** Palette de l'expérience « rapport annuel » (cahier de l'exploitant, 2026-11-28). */
export const PALETTE_RA = {
  nuit: '#071D32',
  profond: '#0B304B',
  turquoise: '#16C7BD',
  dore: '#C6A66A',
  blanc: '#FFFFFF',
  fond: '#F5F7F7',
  gris: '#E9EFF2',
  surNuit: '#B8C7D3',
  accentTexte: '#0a6f83',
  doreTexte: '#8a6a12',
  encre: '#0f1f33',
  texte: '#2b3a4d',
  doux: '#5d6b7d',
} as const;
export type JetonRa = keyof typeof PALETTE_RA;

/** Paires texte/fond réellement employées par rapport-annuel.css. */
export const PAIRES_TEXTE: ReadonlyArray<readonly [JetonRa, JetonRa]> = [
  ['blanc', 'nuit'],
  ['surNuit', 'nuit'],
  ['turquoise', 'nuit'],
  ['dore', 'nuit'],
  ['turquoise', 'profond'],
  ['blanc', 'profond'],
  ['surNuit', 'profond'],
  ['encre', 'fond'],
  ['texte', 'fond'],
  ['doux', 'fond'],
  ['accentTexte', 'fond'],
  ['doreTexte', 'fond'],
  ['texte', 'blanc'],
  ['accentTexte', 'blanc'],
  ['doux', 'gris'],
];

function luminance(hex: string): number {
  const n = Number.parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Rapport de contraste WCAG 2 entre deux couleurs #RRGGBB. */
export function contraste(a: string, b: string): number {
  const [clair, sombre] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (clair + 0.05) / (sombre + 0.05);
}
