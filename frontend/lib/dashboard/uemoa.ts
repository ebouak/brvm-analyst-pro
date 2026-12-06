export type CodePaysUemoa = 'CI' | 'SN' | 'BF' | 'BJ' | 'TG' | 'ML' | 'NE' | 'GW';

export interface PaysUemoaMeta {
  code: CodePaysUemoa;
  nom: string;
  /** Coordonnées stylisées dans le viewBox 0 0 560 340 pour carte interactive UEMOA. */
  path: string;
  cx: number;
  cy: number;
}

/**
 * Carte schématique géographique des 8 pays membres de l'UEMOA
 * (disposition fidèle Ouest → Est / Nord → Sud, optimisée lisibilité).
 */
export const PAYS_UEMOA: PaysUemoaMeta[] = [
  {
    code: 'SN',
    nom: 'Sénégal',
    path: 'M32,126 L98,118 L114,158 L92,184 L38,176 L24,150 Z',
    cx: 72,
    cy: 150,
  },
  {
    code: 'GW',
    nom: 'Guinée-Bissau',
    path: 'M34,182 L84,186 L80,214 L32,208 Z',
    cx: 58,
    cy: 198,
  },
  {
    code: 'ML',
    nom: 'Mali',
    path: 'M104,64 L276,44 L298,124 L250,158 L194,162 L154,184 L118,162 Z',
    cx: 204,
    cy: 112,
  },
  {
    code: 'NE',
    nom: 'Niger',
    path: 'M284,42 L512,32 L532,148 L434,166 L354,156 L302,124 Z',
    cx: 418,
    cy: 102,
  },
  {
    code: 'BF',
    nom: 'Burkina Faso',
    path: 'M198,166 L298,136 L342,164 L322,208 L234,208 L194,192 Z',
    cx: 268,
    cy: 176,
  },
  {
    code: 'CI',
    nom: "Côte d'Ivoire",
    path: 'M142,204 L232,212 L248,298 L168,306 L138,266 Z',
    cx: 192,
    cy: 256,
  },
  {
    code: 'TG',
    nom: 'Togo',
    path: 'M296,212 L322,212 L326,296 L298,296 Z',
    cx: 311,
    cy: 254,
  },
  {
    code: 'BJ',
    nom: 'Bénin',
    path: 'M328,186 L368,176 L372,296 L332,296 Z',
    cx: 351,
    cy: 242,
  },
];

const PAR_NOM: Record<string, CodePaysUemoa> = {
  CI: 'CI',
  CIV: 'CI',
  "COTE D'IVOIRE": 'CI',
  'COTE DIVOIRE': 'CI',
  SN: 'SN',
  SEN: 'SN',
  SENEGAL: 'SN',
  BF: 'BF',
  BFA: 'BF',
  'BURKINA FASO': 'BF',
  BURKINA: 'BF',
  BJ: 'BJ',
  BEN: 'BJ',
  BENIN: 'BJ',
  TG: 'TG',
  TGO: 'TG',
  TOGO: 'TG',
  ML: 'ML',
  MLI: 'ML',
  MALI: 'ML',
  NE: 'NE',
  NER: 'NE',
  NIGER: 'NE',
  GW: 'GW',
  GNB: 'GW',
  'GUINEE-BISSAU': 'GW',
  'GUINEE BISSAU': 'GW',
};

export function normaliserPaysUemoa(raw: string | null | undefined): CodePaysUemoa | null {
  if (!raw) return null;
  const cle = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’`]/g, "'")
    .trim()
    .toUpperCase();
  return PAR_NOM[cle] ?? null;
}
